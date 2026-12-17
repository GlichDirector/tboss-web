import 'server-only';
import { readFile } from 'node:fs/promises';
import { connect } from 'node:http2';
import path from 'node:path';
import { importPKCS8, SignJWT } from 'jose';
import { PKPass } from 'passkit-generator';
import { siteOrigin } from './auth';
import { exec, q } from './db';
import { cardUrl, cardView, getLoyalty, liveOffer, scanUrl, type Card, type CardView } from './loyalty';
import { fullAddress, studio } from './site';
import { longDate } from './studio';

const OXBLOOD = '#7A2E2A';
// Keys may be pasted into Hostinger as they are, or as base64. Pasted certificates can lose their line breaks, so those are put back.
const b64 = (k: string) => {
  const v = (process.env[k] || '').trim();
  if (v.startsWith('{')) return v;
  const pem = v.match(/-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/);
  if (pem) return `-----BEGIN ${pem[1]}-----\n${pem[2].replace(/\\n|\s/g, '').match(/.{1,64}/g)!.join('\n')}\n-----END ${pem[1]}-----\n`;
  return Buffer.from(v, 'base64').toString('utf8');
};
const readyLine = (v: CardView) => (v.ready.length ? v.ready.map((r) => r.reward).join(', ') : 'None yet');
const nextLine = (v: CardView) => (v.progress.next ? v.progress.next.reward : 'Ask the studio');
const ladder = (v: CardView) => v.settings.rewards.map((r, i) => `${i + 1}. ${r || 'Stamp'}`).join('\n');

// ======================== Google Wallet ========================

export const googleReady = () => Boolean(process.env.GOOGLE_WALLET_ISSUER_ID && process.env.GOOGLE_WALLET_KEY);
const googleApi = () => process.env.GOOGLE_WALLET_BASE_URL || 'https://walletobjects.googleapis.com/walletobjects/v1';
const classId = () => `${process.env.GOOGLE_WALLET_ISSUER_ID!.trim()}.tboss_loyalty`;
const objectId = (c: Card) => `${process.env.GOOGLE_WALLET_ISSUER_ID!.trim()}.tboss_card_${c.id}`;

type ServiceKey = { client_email: string; private_key: string; token_uri: string };
const serviceKey = () => JSON.parse(b64('GOOGLE_WALLET_KEY')) as ServiceKey;
let access: { token: string; until: number } | null = null;

async function googleToken() {
  if (access && access.until > Date.now()) return access.token;
  const k = serviceKey();
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/wallet_object.issuer' })
    .setProtectedHeader({ alg: 'RS256' }).setIssuer(k.client_email).setAudience(k.token_uri).setIssuedAt().setExpirationTime('1h')
    .sign(await importPKCS8(k.private_key, 'RS256'));
  const res = await fetch(k.token_uri, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }), signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Google sign-in refused (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  access = { token: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 };
  return access.token;
}
async function google(method: string, url: string, body: unknown) {
  return fetch(`${googleApi()}/${url}`, { method, headers: { Authorization: `Bearer ${await googleToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
}
// Change it if Google already has it, otherwise create it.
async function upsert(kind: 'loyaltyClass' | 'loyaltyObject', id: string, body: object) {
  let res = await google('PATCH', `${kind}/${id}`, body);
  if (res.status === 404) res = await google('POST', kind, body);
  if (!res.ok) throw new Error(`Google Wallet ${kind} (${res.status}): ${(await res.text()).slice(0, 300)}`);
}

async function googleClass() {
  const s = await getLoyalty();
  return {
    id: classId(), issuerName: studio.name, programName: s.cardName, reviewStatus: 'UNDER_REVIEW', hexBackgroundColor: OXBLOOD,
    programLogo: { sourceUri: { uri: `${siteOrigin()}/wallet/google-logo.png` }, contentDescription: { defaultValue: { language: 'en', value: studio.name } } },
    merchantLocations: s.places.map((p) => ({ latitude: p.lat, longitude: p.lng })),
  };
}
function googleObject(v: CardView) {
  const offer = liveOffer(v.settings);
  return {
    id: objectId(v.card), classId: classId(), state: 'ACTIVE', accountId: `TB-${v.card.id}`, accountName: v.client.name,
    loyaltyPoints: { label: 'Stamps', balance: { string: `${v.progress.filled} of ${v.progress.size}` } },
    barcode: { type: 'QR_CODE', value: scanUrl(v.card), alternateText: `TB-${v.card.id}` },
    textModulesData: [
      { id: 'next', header: 'Next reward', body: nextLine(v) }, { id: 'ready', header: 'Ready to use', body: readyLine(v) },
      ...(offer ? [{ id: 'offer', header: 'Offer', body: offer }] : []),
      { id: 'ladder', header: 'All rewards', body: ladder(v) },
    ],
    linksModuleData: { uris: [{ id: 'card', uri: cardUrl(v.card), description: 'Open your card' }, { id: 'book', uri: `${siteOrigin()}/contact`, description: 'Book a shoot' }] },
    heroImage: { sourceUri: { uri: `${siteOrigin()}/wallet/art/hero-${v.progress.size}-${v.progress.filled}.png` }, contentDescription: { defaultValue: { language: 'en', value: `${v.progress.filled} of ${v.progress.size} stamps` } } },
    notifyPreference: 'NOTIFY_ON_UPDATE',
  };
}
// The link behind "Add to Google Wallet".
export async function googleSaveUrl(card: Card) {
  const v = (await cardView(card))!;
  await upsert('loyaltyClass', classId(), await googleClass());
  await upsert('loyaltyObject', objectId(card), googleObject(v));
  await exec('UPDATE loyalty_cards SET in_google = 1 WHERE id = ?', [card.id]);
  const k = serviceKey();
  const jwt = await new SignJWT({ typ: 'savetowallet', origins: [siteOrigin()], payload: { loyaltyObjects: [{ id: objectId(card), classId: classId() }] } })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuer(k.client_email).setAudience('google').setIssuedAt()
    .sign(await importPKCS8(k.private_key, 'RS256'));
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

// ======================== Apple Wallet ========================

export const appleReady = () => ['APPLE_PASS_TYPE_ID', 'APPLE_TEAM_ID', 'APPLE_PASS_CERT', 'APPLE_PASS_KEY', 'APPLE_WWDR_CERT'].every((k) => Boolean(process.env[k]));
export const passTypeId = () => (process.env.APPLE_PASS_TYPE_ID || '').trim();
export const serialOf = (c: Pick<Card, 'id'>) => `TB-${c.id}`;

export function applePassJson(v: CardView) {
  const { filled, size } = v.progress;
  const offer = liveOffer(v.settings);
  return {
    formatVersion: 1, passTypeIdentifier: passTypeId(), teamIdentifier: (process.env.APPLE_TEAM_ID || '').trim(), serialNumber: serialOf(v.card),
    organizationName: studio.name, description: `${v.settings.cardName} card`, logoText: v.settings.cardName,
    backgroundColor: 'rgb(122,46,42)', foregroundColor: 'rgb(251,248,243)', labelColor: 'rgb(233,201,168)', sharingProhibited: true,
    webServiceURL: `${siteOrigin()}/api/wallet`, authenticationToken: v.card.auth,
    barcodes: [{ format: 'PKBarcodeFormatQR', message: scanUrl(v.card), messageEncoding: 'iso-8859-1', altText: serialOf(v.card) }],
    ...(v.settings.places.length ? { locations: v.settings.places.map((p) => ({ latitude: p.lat, longitude: p.lng, relevantText: v.settings.nearbyText })) } : {}),
    storeCard: {
      headerFields: [{ key: 'stamps', label: 'STAMPS', value: `${filled} of ${size}`, changeMessage: 'You now have %@ stamps.' }],
      primaryFields: [], // the cartoon strip picture shows the stamps
      secondaryFields: [{ key: 'next', label: 'NEXT REWARD', value: nextLine(v) }],
      auxiliaryFields: [{ key: 'ready', label: 'READY TO USE', value: readyLine(v) }],
      backFields: [
        { key: 'offer', label: 'Offer', value: offer || 'No offer right now', ...(offer ? { changeMessage: '%@' } : {}) },
        { key: 'member', label: 'Card holder', value: v.client.name },
        { key: 'ladder', label: 'All rewards', value: ladder(v) },
        ...(v.ready.length ? [{ key: 'dates', label: 'Use before', value: v.ready.map((r) => `${r.reward}: ${r.expires_on ? longDate(r.expires_on) : 'no end date'}`).join('\n') }] : []),
        { key: 'card', label: 'Your card online', value: cardUrl(v.card) },
        { key: 'studio', label: 'Studio', value: `${fullAddress}\n${studio.phoneDisplay}` },
      ],
    },
  };
}
export async function applePass(card: Card) {
  const v = (await cardView(card))!;
  const dir = path.join(process.cwd(), 'public', 'wallet');
  const names = ['icon.png', 'icon@2x.png', 'icon@3x.png', 'logo.png', 'logo@2x.png', 'logo@3x.png'];
  const files = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await readFile(path.join(dir, n))] as const)));
  const { size, filled } = v.progress;
  for (const x of ['@2x', '@3x']) files[`strip${x}.png`] = await readFile(path.join(dir, 'art', `strip-${size}-${filled}${x}.png`));
  const pass = new PKPass({ ...files, 'pass.json': Buffer.from(JSON.stringify(applePassJson(v))) },
    { wwdr: b64('APPLE_WWDR_CERT'), signerCert: b64('APPLE_PASS_CERT'), signerKey: b64('APPLE_PASS_KEY'), signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSWORD || undefined });
  return pass.getAsBuffer();
}

// Tells Apple the card changed; each iPhone then fetches the new version from /api/wallet.
async function applePush(tokens: string[]) {
  if (!tokens.length) return;
  const url = process.env.APPLE_PUSH_URL || 'https://api.push.apple.com';
  const client = connect(url, url.startsWith('https') ? { cert: b64('APPLE_PASS_CERT'), key: b64('APPLE_PASS_KEY'), passphrase: process.env.APPLE_PASS_KEY_PASSWORD || undefined } : {});
  try {
    await Promise.race([
      new Promise((_, no) => { client.on('error', no); }),
      Promise.all(tokens.map((t) => new Promise<void>((ok, no) => {
        const r = client.request({ ':method': 'POST', ':path': `/3/device/${t}`, 'apns-topic': passTypeId() });
        r.setTimeout(15000, () => { r.close(); no(new Error('Apple push timed out')); });
        r.on('response', (h) => {
          if (h[':status'] === 410) exec('DELETE FROM loyalty_devices WHERE push_token = ?', [t]).catch(() => {}); // card was removed from that phone
          else if (h[':status'] !== 200) console.error('Apple push refused', h[':status']);
        });
        r.on('error', no); r.on('end', () => ok()); r.resume(); r.end('{}');
      }))),
    ]);
  } finally { client.close(); }
}

// ======================== Both ========================

export async function pushCard(card: Card) {
  const jobs: Promise<unknown>[] = [];
  if (googleReady() && card.in_google) jobs.push(cardView(card).then((v) => v && upsert('loyaltyObject', objectId(card), googleObject(v))));
  if (appleReady()) jobs.push(q<{ push_token: string }>('SELECT DISTINCT push_token FROM loyalty_devices WHERE card_id = ?', [card.id]).then((d) => applePush(d.map((x) => x.push_token))));
  for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') console.error('Wallet update failed', r.reason);
}
// Name, places and offers are shared by every card.
export async function pushProgram(offer?: string) {
  if (!googleReady()) return;
  await upsert('loyaltyClass', classId(), await googleClass());
  if (!offer) return;
  const res = await google('POST', `loyaltyClass/${classId()}/addMessage`, { message: { header: studio.name, body: offer, messageType: 'TEXT_AND_NOTIFY', id: `offer-${Date.now()}` } });
  if (!res.ok) console.error('Google offer message refused', res.status, (await res.text()).slice(0, 300));
}
