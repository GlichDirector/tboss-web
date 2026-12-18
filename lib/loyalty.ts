import 'server-only';
import { randomBytes } from 'node:crypto';
import { after } from 'next/server';
import { exec, q } from './db';
import { siteOrigin } from './auth';
import { sendTemplate } from './mail';
import { cardProgress, rewardForStamp } from './rules';
import { getClient, getSetting, lagosDate, logEvent, orderState, setSetting, type Client } from './studio';

export type Place = { name: string; lat: number; lng: number };
export type LoyaltySettings = {
  enabled: boolean; cardName: string; rewards: string[]; validMonths: number; referrals: boolean;
  places: Place[]; nearbyText: string; offer: string; offerUntil: string | null;
};
const defaults: LoyaltySettings = {
  enabled: false, cardName: 'Tboss Rewards',
  rewards: ['5% off your next shoot', '2 extra edited photos', 'A free framed print', '15% off any session', 'A free mini portrait session'],
  validMonths: 12, referrals: true, places: [], nearbyText: 'You’re near the Tboss studio. Come and say hello.', offer: '', offerUntil: null,
};
export const getLoyalty = () => getSetting<LoyaltySettings>('loyalty', defaults);
export const saveLoyalty = (s: LoyaltySettings) => setSetting('loyalty', s);
// An offer disappears by itself after its last day.
export const liveOffer = (s: LoyaltySettings) => (s.offer && (!s.offerUntil || s.offerUntil >= lagosDate()) ? s.offer : '');

export type Card = { id: number; client_id: number; token: string; auth: string; referred_by: number | null; in_google: number; rev: number; created_at: string };
export type Stamp = { id: number; client_id: number; kind: 'order' | 'referral' | 'manual'; order_id: number | null; friend_id: number | null; note: string | null; reward: string | null; expires_on: string | null; redeemed_at: string | null; redeemed_by: string | null; created_at: string };
export type CardView = { card: Card; client: Client; settings: LoyaltySettings; stamps: Stamp[]; ready: Stamp[]; progress: ReturnType<typeof cardProgress> };

const token = () => randomBytes(18).toString('base64url');
export const cardUrl = (c: Pick<Card, 'token'>) => `${siteOrigin()}/card/${c.token}`;
// What the card's QR code holds: opens the client in the studio admin (staff sign-in needed).
export const scanUrl = (c: Pick<Card, 'token'>) => `${siteOrigin()}/admin/loyalty/${c.token}`;

export const cardByToken = async (t: string) => (await q<Card>('SELECT * FROM loyalty_cards WHERE token = ?', [t]))[0] || null;
export const cardForClient = async (id: number) => (await q<Card>('SELECT * FROM loyalty_cards WHERE client_id = ?', [id]))[0] || null;
export const stampsFor = (clientId: number) => q<Stamp>('SELECT * FROM loyalty_stamps WHERE client_id = ? ORDER BY id', [clientId]);
export const isReady = (s: Stamp) => Boolean(s.reward && !s.redeemed_at && (!s.expires_on || s.expires_on >= lagosDate()));

export async function createCard(clientId: number, referredBy: number | null = null) {
  await exec('INSERT IGNORE INTO loyalty_cards (client_id, token, auth, referred_by, rev) VALUES (?,?,?,?,?)', [clientId, token(), token(), referredBy, Date.now()]);
  return (await cardForClient(clientId))!;
}

export async function cardView(card: Card): Promise<CardView | null> {
  const [client, settings, stamps] = await Promise.all([getClient(card.client_id), getLoyalty(), stampsFor(card.client_id)]);
  if (!client) return null;
  return { card, client, settings, stamps, ready: stamps.filter(isReady), progress: cardProgress(stamps.length, settings.rewards) };
}

export async function listCards() {
  return q<Card & { name: string; stamps: number; ready: number }>(
    `SELECT k.*, c.name, COUNT(s.id) AS stamps,
      COALESCE(SUM(s.reward IS NOT NULL AND s.redeemed_at IS NULL AND (s.expires_on IS NULL OR s.expires_on >= ?)), 0) AS ready
     FROM loyalty_cards k JOIN clients c ON c.id = k.client_id LEFT JOIN loyalty_stamps s ON s.client_id = k.client_id
     GROUP BY k.id ORDER BY k.rev DESC LIMIT 500`, [lagosDate()]);
}

function expiry(months: number) {
  if (!months) return null;
  const d = new Date(`${lagosDate()}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) d.setUTCDate(0); // 31 Aug + 6 months → the last day of February
  return d.toISOString().slice(0, 10);
}

// Adds one stamp. Returns false when this order or friend already earned one.
export async function addStamp(clientId: number, kind: Stamp['kind'], o: { orderId?: number; friendId?: number; note?: string | null } = {}) {
  const s = await getLoyalty();
  const n = Number((await q<{ n: number }>('SELECT COUNT(*) AS n FROM loyalty_stamps WHERE client_id = ?', [clientId]))[0].n) + 1;
  const reward = rewardForStamp(n, s.rewards);
  const res = await exec('INSERT IGNORE INTO loyalty_stamps (client_id, kind, order_id, friend_id, note, reward, expires_on) VALUES (?,?,?,?,?,?,?)',
    [clientId, kind, o.orderId ?? null, o.friendId ?? null, o.note || null, reward, reward ? expiry(s.validMonths) : null]);
  if (res.affectedRows) refreshCard(clientId);
  return res.affectedRows > 0;
}

// Only the newest stamp can come off, and only while its reward is unused.
export async function removeLastStamp(clientId: number, onlyOrder?: number) {
  const last = (await stampsFor(clientId)).at(-1);
  if (!last || last.redeemed_at || (onlyOrder && last.order_id !== onlyOrder)) return false;
  await exec('DELETE FROM loyalty_stamps WHERE id = ?', [last.id]);
  refreshCard(clientId);
  return true;
}

export async function redeem(clientId: number, stampId: number, by: string) {
  const res = await exec('UPDATE loyalty_stamps SET redeemed_at = NOW(), redeemed_by = ? WHERE id = ? AND client_id = ? AND reward IS NOT NULL AND redeemed_at IS NULL AND (expires_on IS NULL OR expires_on >= ?)',
    [by, stampId, clientId, lagosDate()]);
  if (res.affectedRows) refreshCard(clientId);
  return res.affectedRows > 0;
}
export async function unredeem(clientId: number, stampId: number) {
  await exec('UPDATE loyalty_stamps SET redeemed_at = NULL, redeemed_by = NULL WHERE id = ? AND client_id = ?', [stampId, clientId]);
  refreshCard(clientId);
}

// Keeps an order's stamp in step with its payments: fully paid earns one; undoing the payment takes it back.
// A problem here must never stop a payment from being recorded.
export async function syncOrderStamp(orderId: number): Promise<'added' | 'removed' | null> {
  try {
    const s = await getLoyalty();
    if (!s.enabled) return null;
    const st = await orderState(orderId);
    if (!st) return null;
    const earned = !st.order.cancelled_at && Number(st.invoice?.total) > 0 && st.balance === 0;
    const has = (await q('SELECT id FROM loyalty_stamps WHERE order_id = ?', [orderId])).length > 0;
    if (earned === has) return null;
    if (!earned) {
      if (!(await removeLastStamp(st.client.id, orderId))) return null;
      await logEvent(orderId, 'Loyalty stamp taken back');
      return 'removed';
    }
    const hadCard = await cardForClient(st.client.id);
    if (!(await addStamp(st.client.id, 'order', { orderId, note: st.order.title }))) return null;
    await logEvent(orderId, 'Loyalty stamp added');
    // First paid shoot: give them a card and email it, so they can see the stamp they just earned.
    if (!hadCard && st.client.email) {
      const sent = await emailCard(st.client, await createCard(st.client.id));
      await logEvent(orderId, sent ? 'Loyalty card emailed to the client' : 'Loyalty card created, but the email didn’t go');
    }
    const friend = await cardForClient(st.client.id);
    if (s.referrals && friend?.referred_by) await addStamp(friend.referred_by, 'referral', { friendId: st.client.id, note: 'A friend you sent booked with us' });
    return 'added';
  } catch (e) {
    console.error('Loyalty stamp failed', e);
    return null;
  }
}

// Marks the card as changed, then updates the copies in clients' phones once the page has answered.
export function refreshCard(clientId: number) {
  after(async () => {
    try {
      const card = await cardForClient(clientId);
      if (!card) return;
      await exec('UPDATE loyalty_cards SET rev = GREATEST(rev + 1, ?) WHERE id = ?', [Date.now(), card.id]);
      await (await import('./wallet')).pushCard((await cardForClient(clientId))!);
    } catch (e) { console.error('Wallet update failed', e); }
  });
}
export function refreshAll(offer?: string) {
  after(async () => {
    try {
      await exec('UPDATE loyalty_cards SET rev = GREATEST(rev + 1, ?)', [Date.now()]);
      const w = await import('./wallet');
      await w.pushProgram(offer);
      for (const card of await q<Card>('SELECT * FROM loyalty_cards')) await w.pushCard(card).catch((e) => console.error('Wallet update failed', card.id, e));
    } catch (e) { console.error('Wallet update failed', e); }
  });
}

export async function emailCard(c: Client, card: Card) {
  if (!c.email) return false;
  return sendTemplate('loyalty', c.email, { first_name: c.name.split(/\s+/)[0], card_name: (await getLoyalty()).cardName }, { url: cardUrl(card) });
}
