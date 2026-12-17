import ActionForm from './ActionForm';
import { addStampAction, emailCardAction, giveCardAction, redeemAction, removeStampAction, unredeemAction } from '@/app/admin/loyalty-actions';
import { cardForClient, cardUrl, cardView, getLoyalty, isReady } from '@/lib/loyalty';
import { longDate, type Client } from '@/lib/studio';

const KIND = { order: 'Paid shoot', referral: 'Referral', manual: 'Added by hand' };

// The client's loyalty card, on their profile.
export default async function LoyaltyPanel({ client }: { client: Client }) {
  if (!(await getLoyalty()).enabled) return null;
  const card = await cardForClient(client.id);
  if (!card) {
    return (
      <form action={giveCardAction.bind(null, client.id)} className="a-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div><h2 className="a-h2">Loyalty card</h2><span className="a-sub">No card yet. Stamps from paid shoots are kept and appear once they have one.</span></div>
        <button className="btn btn-outline a-sm">Give a card</button>
      </form>
    );
  }
  const v = (await cardView(card))!;
  const url = cardUrl(card);
  const wa = client.phone?.replace(/\D/g, '').replace(/^0/, '234');
  return (
    <section className="a-card" id="loyalty" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="a-sec-h">
        <h2 className="a-h2">Loyalty card</h2>
        <span className="a-sub"><strong style={{ color: 'var(--ink)' }}>{v.progress.filled} of {v.progress.size}</strong> stamps{v.progress.round > 1 ? ` · round ${v.progress.round}` : ''}</span>
      </div>
      {v.progress.next && <span className="a-sub">Next: {v.progress.next.reward} ({v.progress.next.away === 1 ? 'next stamp' : `${v.progress.next.away} stamps away`})</span>}
      {v.ready.map((r) => (
        <form key={r.id} action={redeemAction.bind(null, client.id, r.id)} className="a-lready">
          <div><strong>{r.reward}</strong><div className="a-sub">{r.expires_on ? `Use by ${longDate(r.expires_on)}` : 'No end date'}</div></div>
          <button className="btn btn-accent a-sm">Mark as used</button>
        </form>
      ))}
      <ActionForm action={addStampAction.bind(null, client.id)} submit="Add a stamp" className="a-lstamp">
        <div className="field"><label htmlFor="stampnote">Extra stamp, for a studio visit or a thank-you</label><input className="input" id="stampnote" name="note" placeholder="Reason (the studio sees this)" /></div>
      </ActionForm>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <a className="a-link" href={url} target="_blank" rel="noopener noreferrer">Open card</a>
        {wa && <a className="a-link" href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi ${client.name.split(/\s+/)[0]}, here is your ${v.settings.cardName} card: ${url}`)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>}
      </div>
      {client.email && <ActionForm action={emailCardAction.bind(null, client.id)} submit="Email the card" className="a-lstamp"><></></ActionForm>}
      {v.stamps.length > 0 && (
        <details>
          <summary className="a-link">Stamp history</summary>
          <ul className="a-log">
            {[...v.stamps].reverse().map((st) => (
              <li key={st.id}>
                <span>{KIND[st.kind]}{st.note ? `: ${st.note}` : ''}</span>
                <span className="a-sub">{longDate(st.created_at.slice(0, 10))}{st.reward ? ` · ${st.reward}: ${st.redeemed_at ? `used ${longDate(st.redeemed_at.slice(0, 10))}` : isReady(st) ? 'ready' : 'expired'}` : ''}</span>
                {st.redeemed_at && <form action={unredeemAction.bind(null, client.id, st.id)}><button className="a-link">Undo used</button></form>}
              </li>
            ))}
          </ul>
          <ActionForm action={removeStampAction.bind(null, client.id)} submit="Remove last stamp" className="a-lstamp" style={{ marginTop: 12 }}><></></ActionForm>
        </details>
      )}
    </section>
  );
}
