import { NextResponse, type NextRequest } from 'next/server';
import { siteOrigin } from '@/lib/auth';
import { cardByToken, getLoyalty } from '@/lib/loyalty';
import { googleReady, googleSaveUrl } from '@/lib/wallet';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const card = await cardByToken((await params).token);
  if (!card || !googleReady() || !(await getLoyalty()).enabled) return new NextResponse('Not found', { status: 404 });
  try {
    return NextResponse.redirect(await googleSaveUrl(card));
  } catch (e) {
    console.error('Google Wallet', e);
    return NextResponse.redirect(`${siteOrigin()}/card/${card.token}?wallet=failed`);
  }
}
