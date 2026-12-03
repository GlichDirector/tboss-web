import 'server-only';
import { exec, q } from './db';

// A daily cap on how much the studio uploads to photo storage (Cloudflare R2).
// Default 9 GB per Lagos day; change it with DAILY_UPLOAD_GB in Hostinger if ever needed.
const GB = 1024 ** 3;
export const dailyLimit = () => Math.max(0.1, Number(process.env.DAILY_UPLOAD_GB) || 9) * GB;
const today = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);

export const gb = (bytes: number) => `${(bytes / GB).toFixed(bytes >= 10 * GB ? 0 : 1).replace(/\.0$/, "")} GB`;

export async function usedToday() {
  return Number((await q<{ bytes: number }>('SELECT bytes FROM upload_usage WHERE day = ?', [today()]))[0]?.bytes || 0);
}

// Books space for one photo before it uploads. Returns false when it would pass today's cap.
// One UPDATE with the check inside it, so two uploads at once can't both slip past the limit.
export async function reserve(bytes: number) {
  const day = today();
  await exec('INSERT IGNORE INTO upload_usage (day, bytes) VALUES (?, 0)', [day]);
  const r = await exec('UPDATE upload_usage SET bytes = bytes + ? WHERE day = ? AND bytes + ? <= ?', [bytes, day, bytes, dailyLimit()]);
  return r.affectedRows === 1;
}

// Gives the space back when an upload fails.
export async function release(bytes: number) {
  await exec('UPDATE upload_usage SET bytes = GREATEST(0, bytes - ?) WHERE day = ?', [bytes, today()]);
}

// Everything kept in client galleries (full size + web copy + thumbnail). Older photos only know their full size.
export async function storedInGalleries() {
  return Number((await q<{ b: number }>('SELECT COALESCE(SUM(COALESCE(stored_bytes, bytes)), 0) AS b FROM photos WHERE ready = 1'))[0]?.b || 0);
}

export async function uploadStatus() {
  const [used, stored] = await Promise.all([usedToday(), storedInGalleries()]);
  return { used, limit: dailyLimit(), stored };
}
