import { NextResponse, type NextRequest } from 'next/server';
import { siteOrigin } from '@/lib/auth';
import { cardByToken, getLoyalty } from '@/lib/loyalty';
import { applePass, appleReady } from '@/lib/wallet';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const card = await cardByToken((await params).token);
  if (!card || !appleReady() || !(await getLoyalty()).enabled) return new NextResponse('Not found', { status: 404 });
  try {
    return new NextResponse(new Uint8Array(await applePass(card)), { headers: { 'Content-Type': 'application/vnd.apple.pkpass', 'Content-Disposition': 'attachment; filename="tboss-card.pkpass"', 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('Apple Wallet', e);
    return NextResponse.redirect(`${siteOrigin()}/card/${card.token}?wallet=failed`);
  }
}
