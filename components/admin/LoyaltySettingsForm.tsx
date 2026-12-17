'use client';

import { useEffect, useRef, useState } from 'react';
import { saveLoyaltyAction } from '@/app/admin/loyalty-actions';
import type { LoyaltySettings } from '@/lib/loyalty';
import LoyaltyCard from '../LoyaltyCard';
import ActionForm from './ActionForm';

export default function LoyaltySettingsForm({ initial: s }: { initial: LoyaltySettings }) {
  const [on, setOn] = useState(s.enabled);
  const [refs, setRefs] = useState(s.referrals);
  const [name, setName] = useState(s.cardName);
  const [size, setSize] = useState(s.rewards.length);
  const [rewards, setRewards] = useState([...s.rewards, ...Array(10).fill('')].slice(0, 10) as string[]);
  const [places, setPlaces] = useState(s.places.length ? s.places.map((p) => ({ name: p.name, at: `${p.lat}, ${p.lng}` })) : [{ name: 'Studio', at: '' }]);
  const [nearby, setNearby] = useState(s.nearbyText);
  const [months, setMonths] = useState(String(s.validMonths));
  const first = rewards.slice(0, size).findIndex(Boolean);
  // React clears a form after it is sent, which would untick boxes and lose the stamp count on an error. Keep what was typed.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current; const keep = (e: Event) => e.preventDefault();
    el?.addEventListener('reset', keep, true);
    return () => el?.removeEventListener('reset', keep, true);
  }, []);
  return (
    <div className="a-lset" ref={box}>
      <ActionForm action={saveLoyaltyAction} submit="Save card" className="a-card a-form">
        <label className="a-check"><input type="checkbox" name="enabled" value="1" checked={on} onChange={(e) => setOn(e.target.checked)} /><span><strong>Card is on</strong><br /><span className="a-sub">Clients can join, and every shoot that becomes fully paid adds a stamp.</span></span></label>
        <div className="a-grid">
          <div className="field"><label htmlFor="cardName">Card name</label><input className="input" id="cardName" name="cardName" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label htmlFor="size">Stamps to fill the card</label><select className="input" id="size" name="size" value={size} onChange={(e) => setSize(Number(e.target.value))}>{[3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n}>{n}</option>)}</select></div>
        </div>
        <fieldset className="a-lrewards">
          <legend className="legend">Rewards</legend>
          {rewards.slice(0, size).map((r, i) => (
            <div key={i}><label htmlFor={`reward${i}`}>{i + 1}</label><input className="input" id={`reward${i}`} name={`reward${i}`} maxLength={120} value={r} placeholder="No reward at this stamp" onChange={(e) => setRewards(rewards.map((x, k) => (k === i ? e.target.value : x)))} /></div>
          ))}
          <span className="a-hint">Rewards a client has already earned stay as they were. After the last stamp, the card starts again.</span>
        </fieldset>
        <div className="field"><label htmlFor="validMonths">Months to use a reward (0 = no end date)</label><input className="input" id="validMonths" name="validMonths" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} style={{ maxWidth: 120 }} /></div>
        <label className="a-check"><input type="checkbox" name="referrals" value="1" checked={refs} onChange={(e) => setRefs(e.target.checked)} /><span><strong>Stamp for referrals</strong><br /><span className="a-sub">When a new client joins with a friend’s link and pays for a first shoot, the friend gets a stamp.</span></span></label>
        <fieldset className="a-lrewards">
          <legend className="legend">Places where the card pops up</legend>
          <span className="a-hint">In Google Maps, press and hold on the studio, then copy the two numbers here. The phone decides exactly when to show the card.</span>
          {places.map((p, i) => (
            <div key={i} className="a-lplace">
              <input className="input" aria-label={`Place ${i + 1} name`} name={`place${i}`} value={p.name} placeholder="Name" onChange={(e) => setPlaces(places.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
              <input className="input" aria-label={`Place ${i + 1} map position`} name={`at${i}`} value={p.at} placeholder="7.1234, 3.1234" onChange={(e) => setPlaces(places.map((x, k) => (k === i ? { ...x, at: e.target.value } : x)))} />
            </div>
          ))}
          {places.length < 10 && <button type="button" className="a-link" style={{ alignSelf: 'flex-start' }} onClick={() => setPlaces([...places, { name: '', at: '' }])}>+ Add a place</button>}
        </fieldset>
        <div className="field"><label htmlFor="nearbyText">Message when they’re nearby (iPhone)</label><input className="input" id="nearbyText" name="nearbyText" maxLength={100} value={nearby} onChange={(e) => setNearby(e.target.value)} /></div>
      </ActionForm>
      <div className="a-lprev"><LoyaltyCard name={name || 'Tboss Rewards'} holder="Client name" filled={Math.min(2, size)} size={size} next={(() => { for (let i = 0; i < size; i++) { const r = rewards[(2 + i) % size]; if (r) return { reward: r, away: i + 1 }; } return first < 0 ? null : { reward: rewards[first], away: 1 }; })()} number="TB-24" /><span className="a-hint">Preview with 2 stamps</span></div>
    </div>
  );
}
