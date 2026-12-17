// The card itself, shown to clients and previewed in the admin.
export default function LoyaltyCard({ name, holder, filled, size, next, number }: {
  name: string; holder: string; filled: number; size: number; next: { reward: string; away: number } | null; number?: string;
}) {
  return (
    <div className="lc">
      <div className="lc-top">
        <img src="/brand/logo-cream.png" alt="Tboss Photography" width={70} height={48} />
        <span>{name}</span>
      </div>
      <div className="lc-dots" role="img" aria-label={`${filled} of ${size} stamps`}>
        {Array.from({ length: size }, (_, i) => <span key={i} className={i < filled ? 'on' : ''}>{i < filled ? '✓' : i + 1}</span>)}
      </div>
      <div className="lc-next">
        <span>{next ? (next.away === 1 ? 'Next stamp' : `In ${next.away} stamps`) : 'Stamps'}</span>
        <strong>{next ? next.reward : `${filled} of ${size}`}</strong>
      </div>
      <div className="lc-foot"><span>{holder}</span>{number && <span>{number}</span>}</div>
    </div>
  );
}
