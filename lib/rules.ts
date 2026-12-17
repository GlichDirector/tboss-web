// Small business rules with no database or network, kept here so tests can check them.
// (Plain relative imports only: tests run this file directly with Node.)

export type Item = { description: string; qty: number; price: number };

// "₦150,000" or "150000.4" → 150000 whole naira; never negative.
export const toNaira = (v: string) => Math.max(0, Math.round(Number(String(v).replace(/[^\d.]/g, '')) || 0));

export function invoiceTotal(items: Item[], discount: number) {
  return Math.max(0, items.reduce((s, i) => s + Math.round(i.qty * i.price), 0) - discount);
}

// Package picks are the first N hearted; anything after that is an extra (charged per photo).
export function splitPicks<T>(ids: T[], limit: number) {
  return limit > 0 ? { pkg: ids.slice(0, limit), extra: ids.slice(limit) } : { pkg: ids, extra: [] as T[] };
}

// "₦5,000" × 3 → "₦15,000". Returns null if the price isn't a plain amount.
export function extraTotal(price: string | null, count: number) {
  if (!price || !count) return null;
  const n = Number(price.replace(/[^\d.]/g, ''));
  if (!n) return null;
  const sym = price.trim().match(/^[^\d\s]+/)?.[0] || '';
  return `${sym}${(n * count).toLocaleString('en-NG')}`;
}

// A forgotten selection is handed in after a quiet day, or once the choose-by date has passed.
export function autoSendDue(lastHeartMs: number, chooseBy: string | null, nowMs: number) {
  const today = new Date(nowMs + 3600000).toISOString().slice(0, 10); // Lagos date
  const quiet = nowMs - lastHeartMs > 24 * 3600000;
  const deadline = chooseBy ? String(chooseBy).slice(0, 10) < today : false;
  return quiet || deadline;
}

export function isExpiredOn(expiresOn: string | null, nowMs = Date.now()) {
  return Boolean(expiresOn && expiresOn < new Date(nowMs).toISOString().slice(0, 10));
}

// Who may open a gallery: the studio always; others only while it's open and not expired,
// with the private link or as one of the gallery's client emails.
export function mayOpenGallery(o: { staff: boolean; stage: string; expired: boolean; listedEmail: boolean; keyOk: boolean }) {
  if (o.staff) return true;
  if (o.stage === 'draft' || o.expired) return false;
  return o.listedEmail || o.keyOk;
}

// Splits photos into zip parts of about 2 GB each (by full-size bytes, in gallery order),
// so a "download all" stays manageable on a phone. The gallery page and the zip route both use this,
// so "Part 2" always means the same photos.
export const ZIP_PART_BYTES = 2 * 1024 ** 3;
export function zipParts<T extends { bytes: number }>(photos: T[], max = ZIP_PART_BYTES): T[][] {
  const parts: T[][] = [];
  let cur: T[] = [];
  let size = 0;
  for (const p of photos) {
    const b = Number(p.bytes) || 0;
    if (cur.length && size + b > max) { parts.push(cur); cur = []; size = 0; }
    cur.push(p);
    size += b;
  }
  if (cur.length) parts.push(cur);
  return parts;
}

// Loyalty card: where a client stands. Rewards repeat in rounds once the card is full.
// A full card stays full until the next stamp starts a new round.
export function cardProgress(stamps: number, rewards: string[]) {
  const size = Math.max(1, rewards.length);
  const filled = stamps <= 0 ? 0 : ((stamps - 1) % size) + 1;
  let next: { reward: string; away: number } | null = null;
  for (let i = 0; i < size && !next; i++) {
    const reward = rewards[(Math.max(0, stamps) + i) % size];
    if (reward) next = { reward, away: i + 1 };
  }
  return { size, filled, round: stamps <= 0 ? 1 : Math.floor((stamps - 1) / size) + 1, next };
}
// The reward that the nth stamp earns (n starts at 1).
export const rewardForStamp = (n: number, rewards: string[]) => (rewards.length && n > 0 ? rewards[(n - 1) % rewards.length] || null : null);

// "7.3964, 3.9470" as copied from Google Maps → numbers, or null when it isn't a place on Earth.
export function parseLatLng(v: string): { lat: number; lng: number } | null {
  const m = v.trim().match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/);
  if (!m) return null;
  const lat = Number(m[1]); const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
