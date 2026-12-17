import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { exec, q } from '@/lib/db';
import type { Card } from '@/lib/loyalty';
import { applePass, appleReady, passTypeId, serialOf } from '@/lib/wallet';

// Apple's Wallet web service: iPhones call this to register a card and to fetch its newest version.
// https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ path: string[] }> };
const empty = (status: number) => new NextResponse(null, { status });

async function cardFor(req: NextRequest, serial: string) {
  const id = Number(serial?.match(/^TB-(\d+)$/)?.[1]);
  const card = id ? (await q<Card>('SELECT * FROM loyalty_cards WHERE id = ?', [id]))[0] : null;
  const got = Buffer.from((req.headers.get('authorization') || '').replace(/^ApplePass /, ''));
  const want = Buffer.from(card?.auth || '');
  return card && got.length === want.length && timingSafeEqual(got, want) ? card : null;
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const p = (await params).path;
  if (!appleReady()) return empty(404);
  if (p[0] === 'passes' && p.length === 3 && p[1] === passTypeId()) {
    const card = await cardFor(req, p[2]);
    if (!card) return empty(401);
    const changed = Math.floor(Number(card.rev) / 1000) * 1000;
    const since = Date.parse(req.headers.get('if-modified-since') || '');
    if (since && since >= changed) return empty(304);
    return new NextResponse(new Uint8Array(await applePass(card)), { headers: { 'Content-Type': 'application/vnd.apple.pkpass', 'Last-Modified': new Date(changed).toUTCString(), 'Cache-Control': 'no-store' } });
  }
  if (p[0] === 'devices' && p[2] === 'registrations' && p.length === 4 && p[3] === passTypeId()) {
    const since = Number(req.nextUrl.searchParams.get('passesUpdatedSince')) || 0;
    const rows = await q<Card>('SELECT k.* FROM loyalty_cards k JOIN loyalty_devices d ON d.card_id = k.id WHERE d.device_id = ? AND k.rev > ?', [p[1], since]);
    if (!rows.length) return empty(204);
    return NextResponse.json({ serialNumbers: rows.map(serialOf), lastUpdated: String(Math.max(...rows.map((r) => Number(r.rev)))) });
  }
  return empty(404);
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const p = (await params).path;
  if (p[0] === 'log') return empty(200);
  if (p[0] !== 'devices' || p[2] !== 'registrations' || p.length !== 5 || p[3] !== passTypeId()) return empty(404);
  const card = await cardFor(req, p[4]);
  if (!card) return empty(401);
  const push = String(((await req.json().catch(() => ({}))) as { pushToken?: string }).pushToken || '');
  if (!/^[0-9a-fA-F]{32,200}$/.test(push) || p[1].length > 100) return empty(400);
  const res = await exec('INSERT INTO loyalty_devices (device_id, card_id, push_token) VALUES (?,?,?) ON DUPLICATE KEY UPDATE push_token = VALUES(push_token)', [p[1], card.id, push]);
  return empty(res.affectedRows === 1 ? 201 : 200);
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const p = (await params).path;
  if (p[0] !== 'devices' || p[2] !== 'registrations' || p.length !== 5 || p[3] !== passTypeId()) return empty(404);
  const card = await cardFor(req, p[4]);
  if (!card) return empty(401);
  await exec('DELETE FROM loyalty_devices WHERE device_id = ? AND card_id = ?', [p[1], card.id]);
  return empty(200);
}
