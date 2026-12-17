import { NextResponse, type NextRequest } from 'next/server';
import { badAgent, probePath } from '@/lib/bots';

// Turns away bad bots before any page or database work is done.
// Good bots (Google, Bing, ChatGPT, Claude, Perplexity, social previews) pass straight through;
// where they may go is set in app/robots.ts.
export function proxy(req: NextRequest) {
  if (probePath(req.nextUrl.pathname)) return new NextResponse(null, { status: 404 });
  if (badAgent(req.headers.get('user-agent'))) return new NextResponse('Forbidden', { status: 403 });
  const res = NextResponse.next();
  const p = req.nextUrl.pathname;
  if (p.startsWith('/admin') || p.startsWith('/api/') || p.startsWith('/g/') || p.startsWith('/card/') || p.startsWith('/invoice/') || p.startsWith('/confirm/')) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png).*)'],
};
