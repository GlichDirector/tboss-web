import Link from 'next/link';
import QRCode from 'qrcode';
import { sendOfferAction } from '@/app/admin/loyalty-actions';
import ActionForm from '@/components/admin/ActionForm';
import LoyaltySettingsForm from '@/components/admin/LoyaltySettingsForm';
import { siteOrigin } from '@/lib/auth';
import { getLoyalty, listCards, liveOffer } from '@/lib/loyalty';
import { cardProgress } from '@/lib/rules';
import { lagosDate } from '@/lib/studio';
import { requireArea } from '@/lib/team';
import { appleReady, googleReady } from '@/lib/wallet';

export default async function LoyaltyPage() {
  const staff = await requireArea('clients');
  const [s, cards] = await Promise.all([getLoyalty(), listCards()]);
  const join = `${siteOrigin()}/rewards`;
  const qr = await QRCode.toDataURL(join, { margin: 2, width: 1000, color: { dark: '#1F1A16', light: '#FFFFFF' } });
  const owner = staff.areas.has('settings');
  return (
    <>
      <div className="a-head"><div><p className="a-kicker">Clients</p><h1>Loyalty card</h1></div><span className={`a-badge ${s.enabled ? 'a-finished' : ''}`}>{s.enabled ? 'On' : 'Off'}</span></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {s.enabled && (
          <div className="a-card a-ljoin">
            <img src={qr} alt="QR code clients scan to join" width={132} height={132} />
            <div>
              <h2 className="a-h2">Get clients to join</h2>
              <p className="a-sub" style={{ margin: '0 0 10px' }}>Print this code for the studio, or share the link: <a className="a-link" href={join} target="_blank" rel="noopener noreferrer">{join.replace(/^https?:\/\//, '')}</a></p>
              <a className="btn btn-outline a-sm" href={qr} download="Tboss rewards QR.png">Download QR code</a>
            </div>
          </div>
        )}
        {s.enabled && (
          <div className="a-card" style={{ padding: 0, overflowX: 'auto' }}>
            <h2 className="a-h2" style={{ padding: '18px 18px 8px' }}>Card holders ({cards.length})</h2>
            {cards.length === 0 ? <p className="a-sub" style={{ margin: 0, padding: '0 18px 18px' }}>No one yet. Share the link above, or open a client and press “Give a card”.</p> : (
              <table className="a-table"><thead><tr><th>Client</th><th>Stamps</th><th>Rewards ready</th></tr></thead>
                <tbody>{cards.map((c) => { const p = cardProgress(Number(c.stamps), s.rewards); return <tr key={c.id}><td><Link className="a-link" href={`/admin/clients/${c.client_id}`}>{c.name}</Link></td><td>{p.filled} of {p.size}</td><td>{Number(c.ready) > 0 ? <span className="a-badge a-finished">{Number(c.ready)}</span> : '0'}</td></tr>; })}</tbody></table>
            )}
          </div>
        )}
        {owner && s.enabled && (
          <ActionForm action={sendOfferAction} submit="Send to all cards" className="a-card a-form">
            <div><h2 className="a-h2">Send an offer</h2><p className="a-sub" style={{ margin: 0 }}>Appears on every card, and as a notification on phones that have it in their wallet. Save it empty to remove it. Send sparingly, or people will switch it off.</p></div>
            <div className="a-grid">
              <div className="field span-2"><label htmlFor="offer">Offer</label><input className="input" id="offer" name="offer" maxLength={140} defaultValue={liveOffer(s)} placeholder="20% off family shoots this week" /></div>
              <div className="field"><label htmlFor="offerUntil">Last day (optional)</label><input className="input" id="offerUntil" name="offerUntil" type="date" min={lagosDate()} defaultValue={s.offerUntil || ''} /></div>
            </div>
          </ActionForm>
        )}
        {owner && <LoyaltySettingsForm initial={s} />}
        {owner && (
          <div className="a-card">
            <h2 className="a-h2">Phone wallets</h2>
            <p className="a-sub" style={{ margin: '0 0 8px' }}>The web card works without these. Connecting a wallet adds the pop-up near the studio and the notifications.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span className={`a-badge ${googleReady() ? 'a-finished' : ''}`}>Google Wallet: {googleReady() ? 'keys added' : 'not connected'}</span>
              <span className={`a-badge ${appleReady() ? 'a-finished' : ''}`}>Apple Wallet: {appleReady() ? 'keys added' : 'not connected'}</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
