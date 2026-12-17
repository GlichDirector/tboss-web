import { notFound, redirect } from 'next/navigation';
import { cardByToken } from '@/lib/loyalty';
import { requireArea } from '@/lib/team';

// Staff scan a client's card with their phone camera and land on that client.
export default async function ScanPage({ params }: { params: Promise<{ token: string }> }) {
  await requireArea('clients');
  const card = await cardByToken((await params).token);
  if (!card) notFound();
  redirect(`/admin/clients/${card.client_id}#loyalty`);
}
