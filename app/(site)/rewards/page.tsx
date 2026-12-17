import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import JoinRewards from '@/components/JoinRewards';
import LoyaltyCard from '@/components/LoyaltyCard';
import { dbConfigured } from '@/lib/db';
import { getLoyalty } from '@/lib/loyalty';
import { cardProgress } from '@/lib/rules';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Rewards card', description: 'Collect a stamp for every shoot with Tboss Photography and earn rewards.' };

export default async function RewardsPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const s = dbConfigured() ? await getLoyalty() : null;
  if (!s?.enabled) notFound();
  const p = cardProgress(0, s.rewards);
  return (
    <div className="wrap lc-join">
      <div className="lc-join-text">
        <h1 className="h-section">A stamp for every shoot</h1>
        <p className="lede">Get the {s.cardName} card on your phone. Each paid shoot adds a stamp, and the card always shows what you’re working towards.</p>
        <LoyaltyCard name={s.cardName} holder="Your name" filled={0} rewards={s.rewards} next={p.next} />
        <ol className="lc-ladder">{s.rewards.map((r, i) => <li key={i}><span>{i + 1}</span>{r || 'Stamp'}</li>)}</ol>
      </div>
      <div className="lc-join-form"><JoinRewards refCode={String((await searchParams).ref || '').slice(0, 12)} /></div>
    </div>
  );
}
