'use server';

import { revalidatePath } from 'next/cache';
import { addStamp, cardForClient, createCard, emailCard, getLoyalty, redeem, refreshAll, removeLastStamp, saveLoyalty, unredeem, type Place } from '@/lib/loyalty';
import { lastMailError } from '@/lib/mail';
import { parseLatLng } from '@/lib/rules';
import { getClient, lagosDate } from '@/lib/studio';
import { assertArea } from '@/lib/team';
import type { R } from './studio-actions';

const s = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const page = (id: number) => { revalidatePath(`/admin/clients/${id}`); revalidatePath('/admin/loyalty'); };

export async function giveCardAction(clientId: number) {
  await assertArea('clients');
  const c = await getClient(clientId);
  if (!c) throw new Error('Client not found.');
  const card = await createCard(clientId);
  // Clients with an email get their card straight away; the "Email card" button resends it.
  if (c.email && !(await emailCard(c, card))) console.error('Loyalty card email failed:', lastMailError());
  page(clientId);
}
export async function addStampAction(clientId: number, _p: R, f: FormData): Promise<R> {
  await assertArea('clients');
  if (!(await cardForClient(clientId))) return { error: 'Give this client a card first.' };
  await addStamp(clientId, 'manual', { note: s(f, 'note', 200) || 'Added by the studio' });
  page(clientId);
  return { ok: 'Stamp added.' };
}
export async function removeStampAction(clientId: number, _p: R, _f: FormData): Promise<R> {
  await assertArea('clients');
  const ok = await removeLastStamp(clientId);
  page(clientId);
  return ok ? { ok: 'Last stamp removed.' } : { error: 'The last stamp can’t be removed because its reward has been used. Undo the reward first.' };
}
export async function redeemAction(clientId: number, stampId: number) {
  const staff = await assertArea('clients');
  await redeem(clientId, stampId, staff.user.email);
  page(clientId);
}
export async function unredeemAction(clientId: number, stampId: number) {
  await assertArea('clients');
  await unredeem(clientId, stampId);
  page(clientId);
}
export async function emailCardAction(clientId: number, _p: R, _f: FormData): Promise<R> {
  await assertArea('clients');
  const [c, card] = await Promise.all([getClient(clientId), cardForClient(clientId)]);
  if (!c || !card) return { error: 'Give this client a card first.' };
  if (!c.email) return { error: 'This client has no email address. Send the card on WhatsApp instead.' };
  return (await emailCard(c, card)) ? { ok: `Card sent to ${c.email}.` } : { error: `The email didn’t go. ${lastMailError()}` };
}

export async function saveLoyaltyAction(_p: R, f: FormData): Promise<R> {
  await assertArea('settings');
  const old = await getLoyalty();
  const size = Math.min(10, Math.max(3, Number(s(f, 'size')) || 5));
  const rewards = Array.from({ length: size }, (_, i) => s(f, `reward${i}`, 120));
  if (!rewards.some(Boolean)) return { error: 'Write at least one reward.' };
  const places: Place[] = [];
  for (let i = 0; i < 10; i++) {
    const at = s(f, `at${i}`, 80);
    if (!at) continue;
    const p = parseLatLng(at);
    if (!p) return { error: `“${at}” isn’t a map position. In Google Maps, press and hold on the place, then copy the two numbers, like 7.1234, 3.1234.` };
    places.push({ name: s(f, `place${i}`, 80) || `Place ${i + 1}`, ...p });
  }
  await saveLoyalty({
    ...old, enabled: s(f, 'enabled') === '1', cardName: s(f, 'cardName', 20) || 'Tboss Rewards', rewards,
    validMonths: Math.min(60, Math.max(0, Math.round(Number(s(f, 'validMonths'))) || 0)), referrals: s(f, 'referrals') === '1',
    places, nearbyText: s(f, 'nearbyText', 100) || old.nearbyText,
  });
  refreshAll();
  revalidatePath('/admin/loyalty');
  return { ok: 'Saved. Cards already on phones are being updated.' };
}

export async function sendOfferAction(_p: R, f: FormData): Promise<R> {
  await assertArea('settings');
  const old = await getLoyalty();
  if (!old.enabled) return { error: 'Turn the card on first.' };
  const offer = s(f, 'offer', 140);
  const until = s(f, 'offerUntil', 10);
  if (until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || until < lagosDate())) return { error: 'Choose a last day that hasn’t passed.' };
  await saveLoyalty({ ...old, offer, offerUntil: offer && until ? until : null });
  refreshAll(offer || undefined);
  revalidatePath('/admin/loyalty');
  return { ok: offer ? 'Offer sent to every card.' : 'Offer removed from every card.' };
}
