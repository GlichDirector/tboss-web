'use client';

import { useActionState } from 'react';
import { joinRewards, type JoinState } from '@/lib/loyaltyActions';

export default function JoinRewards({ refCode }: { refCode: string }) {
  const [state, action, pending] = useActionState<JoinState, FormData>(joinRewards, {});
  if (state.sent) {
    return <div role="status" className="form-card"><h2 className="serif" style={{ margin: 0, fontSize: 34 }}>Check your email</h2><p className="lede" style={{ fontSize: 17 }}>You’re already a Tboss client, so we’ve emailed the link to your card.</p></div>;
  }
  return (
    <form action={action} className="form-card" aria-label="Get the card">
      <input type="hidden" name="ref" value={refCode} />
      <div className="field"><label htmlFor="rn">Full name</label><input className="input" id="rn" name="name" autoComplete="name" required /></div>
      <div className="field"><label htmlFor="re">Email</label><input className="input" id="re" name="email" type="email" autoComplete="email" required /></div>
      <div className="field"><label htmlFor="rp">Phone / WhatsApp</label><input className="input" id="rp" name="phone" type="tel" autoComplete="tel" /></div>
      <div className="hp" aria-hidden><label>Company<input name="company" tabIndex={-1} autoComplete="off" /></label></div>
      {state.error && <div role="alert" className="alert">{state.error}</div>}
      <button type="submit" className="btn btn-accent" disabled={pending}>{pending ? 'One moment…' : 'Get my card'}</button>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>We use these details for your card and bookings. <a href="/privacy" style={{ textDecoration: 'underline' }}>Privacy</a></p>
    </form>
  );
}
