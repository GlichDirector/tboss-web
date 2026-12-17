'use client';

import { useEffect, useRef, useState } from 'react';
import { cloud, mascot, print, sun, town } from '@/lib/cardArt';

const LINES = ['Oya, strike a pose!', 'Say cheese!', 'Fine picture!', 'Chin up. Hold it… perfect!', 'One more, one more!'];
const BITS = ['#F2A72E', '#E8694A', '#1F7A74', '#D9457B', '#FFF6E6'];
const svg = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } }); // fixed drawings from lib/cardArt.ts only

// The living cartoon card: the camera lady takes your picture for every stamp and pegs it on the line.
// Tap her for a flash, tap a photo to see its reward.
export default function LoyaltyCard({ name, holder, filled, rewards, next, number, total }: {
  name: string; holder: string; filled: number; rewards: string[]; next: { reward: string; away: number } | null; number?: string; total?: number;
}) {
  const size = rewards.length;
  const [say, setSay] = useState<{ small: string; big: string } | null>(null);
  const [snap, setSnap] = useState(0); // counts flashes; a new number replays the animation
  const [busy, setBusy] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const line = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flash = (small: string, big: string) => {
    setSay({ small, big }); setSnap((n) => n + 1); setBusy(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBusy(false), 760);
  };
  // A stamp earned since this phone last looked gets a celebration.
  useEffect(() => {
    if (total === undefined || !number) return;
    let seen = 0;
    try { seen = Number(localStorage.getItem(`lc-${number}`)) || 0; localStorage.setItem(`lc-${number}`, String(total)); } catch { /* private browsing */ }
    if (total <= seen) return;
    const t = setTimeout(() => { setIsNew(true); flash('New stamp!', rewards[filled - 1] || 'Looking good!'); }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const idle = next ? { small: next.away === 1 ? 'Your next stamp gets you' : `${next.away} more stamps gets you`, big: next.reward } : { small: 'Your stamps', big: `${filled} of ${size}` };
  const b = say || idle;
  const perRow = size > 5 ? Math.ceil(size / 2) : size;
  const rows = Array.from({ length: Math.ceil(size / perRow) }, (_, r) => Array.from({ length: Math.min(perRow, size - r * perRow) }, (_, c) => r * perRow + c));

  return (
    <div className="lc" role="group" aria-label={`${name}: ${filled} of ${size} stamps`}>
      <svg className="lc-cloud" viewBox="0 0 62 36" aria-hidden {...svg(cloud)} /><svg className="lc-cloud" viewBox="0 0 62 36" aria-hidden {...svg(cloud)} />
      <div className="lc-top"><img src="/brand/logo-brown.png" alt="Tboss Photography" width={61} height={42} /><span>{name}</span></div>
      {rows.map((row, r) => (
        <div className="lc-row" key={r}>
          <svg className="lc-string" viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden><path d="M-5 2Q200 32 405 2" fill="none" stroke="#2B1714" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg>
          {row.map((i) => {
            const on = i < filled;
            return (
              <button type="button" key={i} className={`lc-print${on && isNew && i === filled - 1 ? ' new' : ''}${i === filled ? ' next' : ''}`} style={{ animationDelay: `${-i * 0.7}s` }}
                aria-label={`Stamp ${i + 1}, ${on ? 'collected' : 'not yet'}: ${rewards[i] || 'no reward'}`}
                onClick={() => setSay({ small: `Stamp ${i + 1}${on ? ', collected' : ''}`, big: rewards[i] || 'Just for the album' })}>
                <svg viewBox="0 0 60 78" aria-hidden {...svg(print(i, on))} />
              </button>
            );
          })}
        </div>
      ))}
      <div className="lc-stage">
        <svg className="lc-sun" viewBox="0 0 80 80" aria-hidden {...svg(sun)} />
        <svg className="lc-town" viewBox="0 0 400 170" preserveAspectRatio="xMidYMax slice" aria-hidden {...svg(town)} />
        <button type="button" className={`lc-lady${busy ? ' snap' : ''}`} aria-label="Take a picture" onClick={() => flash(LINES[line.current++ % LINES.length], idle.big)}>
          <svg viewBox="0 0 160 190" aria-hidden {...svg(mascot)} />
        </button>
        <div className="lc-bubble" key={`${snap}${b.small}`} aria-live="polite"><span>{b.small}</span><strong>{b.big}</strong></div>
      </div>
      <div className="lc-foot"><span>{holder}</span>{number && <span>{number}</span>}</div>
      {snap > 0 && <div key={snap} aria-hidden><div className="lc-flash" /><div className="lc-bits">{Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2;
        return <i key={i} style={{ '--c': BITS[i % 5], '--x': `${Math.round(Math.cos(a) * (90 + (i % 4) * 34) + 50)}px`, '--y': `${Math.round(Math.sin(a) * (80 + (i % 3) * 40) - 60)}px`, '--r': `${i * 97}deg`, '--d': `${0.12 + (i % 4) * 0.04}s` } as React.CSSProperties} />;
      })}</div></div>}
    </div>
  );
}
