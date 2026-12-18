'use server';

import { redirect } from 'next/navigation';
import { q } from './db';
import { createCard, emailCard, getLoyalty } from './loyalty';
import { tooMany } from './rateLimit';
import { createClient, findClientByEmail } from './studio';

export type JoinState = { error?: string; sent?: boolean };
const s = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);

// Public "get the card" form.
export async function joinRewards(_p: JoinState, f: FormData): Promise<JoinState> {
  if (s(f, 'company', 50)) return { sent: true }; // spam trap
  if (!(await getLoyalty()).enabled) return { error: 'The card isn’t open right now. Please ask the studio.' };
  const name = s(f, 'name', 160); const email = s(f, 'email', 200).toLowerCase(); const phone = s(f, 'phone', 40);
  if (!name) return { error: 'Please add your name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: 'Please check your email address.' };
  // Generous limit: several clients may join on the studio's own Wi-Fi.
  if (await tooMany('rewards', 20)) return { error: 'Too many tries from this connection. Please try again in an hour, or ask the studio.' };
  const existing = await findClientByEmail(email);
  if (existing) {
    // Never open someone's card just because their email was typed: send it to that email instead.
    const ok = await emailCard(existing, await createCard(existing.id));
    return ok ? { sent: true } : { error: 'You’re already on our list, but we couldn’t email your card just now. Please ask the studio for your link.' };
  }
  const ref = s(f, 'ref', 12);
  const friend = /^[\w-]{12}$/.test(ref) ? (await q<{ client_id: number }>('SELECT client_id FROM loyalty_cards WHERE LEFT(token, 12) = BINARY ?', [ref]))[0] : null;
  const id = await createClient({ name, email, phone: phone || null, source: 'website', notes: 'Joined the loyalty card' });
  const card = await createCard(id, friend?.client_id ?? null);
  // Email the link too, so they still have their card after closing this page.
  await emailCard({ id, name, email } as Parameters<typeof emailCard>[0], card).catch((e) => console.error('Loyalty card email failed', e));
  redirect(`/card/${card.token}`);
}
