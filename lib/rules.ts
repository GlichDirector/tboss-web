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
