import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import LoyaltyCard from '@/components/LoyaltyCard';
import { siteOrigin } from '@/lib/auth';
import { cardByToken, cardView, liveOffer, scanUrl } from '@/lib/loyalty';
import { studio } from '@/lib/site';
import { longDate } from '@/lib/studio';
import { appleReady, googleReady } from '@/lib/wallet';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your loyalty card', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function CardPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ wallet?: string }> }) {
  const card = await cardByToken((await params).token);
  const v = card && (await cardView(card));
  if (!v || !v.settings.enabled) notFound();
  const { settings: s, progress: p } = v;
  const offer = liveOffer(s);
  const qr = await QRCode.toDataURL(scanUrl(v.card), { margin: 1, width: 440, color: { dark: '#1F1A16', light: '#FFFFFF' } });
  const invite = `${siteOrigin()}/rewards?ref=${v.card.token.slice(0, 12)}`;
  const failed = (await searchParams).wallet === 'failed';
  return (
    <main id="main" className="lc-page">
      <h1 className="serif">Hi {v.client.name.split(/\s+/)[0]}, this is your card</h1>
      <LoyaltyCard name={s.cardName} holder={v.client.name} filled={p.filled} rewards={s.rewards} next={p.next} number={`TB-${v.card.id}`} total={v.stamps.length} />
      {failed && <div role="alert" className="alert">Your phone’s wallet didn’t answer. Please try again in a moment. Your stamps are safe here.</div>}
      {(appleReady() || googleReady()) && (
        <div className="lc-add">
          {appleReady() && <a className="btn btn-dark" href={`/card/${v.card.token}/apple`}>Add to Apple Wallet</a>}
          {googleReady() && <a className="btn btn-dark" href={`/card/${v.card.token}/google`}>Add to Google Wallet</a>}
        </div>
      )}
      {offer && <section className="lc-offer"><strong>{offer}</strong>{s.offerUntil && <span>Until {longDate(s.offerUntil)}</span>}<Link className="link-line" href="/contact">Book a shoot</Link></section>}
      {v.ready.length > 0 && (
        <section>
          <h2>Ready to use</h2>
          <ul className="lc-list">{v.ready.map((r) => <li key={r.id}><strong>{r.reward}</strong>{r.expires_on && <span>Use by {longDate(r.expires_on)}</span>}</li>)}</ul>
        </section>
      )}
      <section className="lc-scan">
        <img src={qr} alt="Your card’s QR code" width={150} height={150} />
        <p>Show this at the studio to use a reward. You earn a stamp for every shoot once it’s fully paid.</p>
      </section>
      <section>
        <h2>All rewards</h2>
        <ol className="lc-ladder">{s.rewards.map((r, i) => <li key={i} className={i < p.filled ? 'on' : ''}><span>{i + 1}</span>{r || 'Stamp'}</li>)}</ol>
      </section>
      {s.referrals && (
        <section>
          <h2>Send a friend, earn a stamp</h2>
          <p>When someone new joins with your link and pays for their first shoot, you get a stamp.</p>
          <a className="btn btn-outline" href={`https://wa.me/?text=${encodeURIComponent(`I shoot with Tboss Photography. Join their rewards card with my link: ${invite}`)}`} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
        </section>
      )}
      <p className="lc-help">Questions? Call or WhatsApp <a href={studio.whatsapp}>{studio.phoneDisplay}</a>.</p>
    </main>
  );
}
