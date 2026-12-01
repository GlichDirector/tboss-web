import 'server-only';
import { headers } from 'next/headers';

// A simple per-visitor limit for the public forms, kept in this server's memory.
// It stops a bot from using the forms to send hundreds of emails.
const hits = new Map<string, number[]>();

export async function tooMany(form: string, max = 5, windowMs = 3600_000) {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
  const key = `${form}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) { hits.set(key, recent); return true; }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return false;
}
