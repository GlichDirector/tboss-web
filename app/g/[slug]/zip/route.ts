import { NextResponse, type NextRequest } from 'next/server';
import { downloadZip } from 'client-zip';
import { galleryAccess } from '@/lib/access';
import { siteOrigin } from '@/lib/auth';
import { favouriteIds, listSections, logDownload, zipParts, type Folder } from '@/lib/galleries';
import { q } from '@/lib/db';
import { objectStream, photoKey } from '@/lib/storage';

export const dynamic = 'force-dynamic';
export const maxDuration = 3600;

type Row = { id: number; filename: string; bytes: number; section_id: number | null };

// "Download all": streams the full-size photos as a zip, straight from storage to the client,
// without holding the files in memory. Big sets come in parts of about 2 GB (see zipParts).
// ?folder=edited&scope=all|favs|other|<section id>&part=1
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sp = req.nextUrl.searchParams;
  const key = sp.get('k') || '';
  const back = `/g/${slug}${key ? `?k=${encodeURIComponent(key)}` : ''}`;
  const a = await galleryAccess(slug, key);
  if (!a) return NextResponse.json({ error: 'This gallery link is no longer valid.' }, { status: 403 });
  if (!a.user) return NextResponse.redirect(`${siteOrigin()}/api/auth/google?next=${encodeURIComponent(back)}`);

  const g = a.gallery;
  const folder: Folder = sp.get('folder') === 'unedited' ? 'unedited' : 'edited';
  const allowed = a.admin || (folder === 'edited' && g.stage === 'finished');
  if (!allowed) return NextResponse.json({ error: 'Downloads open when your edited photos are delivered.' }, { status: 403 });

  let rows = await q<Row>('SELECT id, filename, bytes, section_id FROM photos WHERE gallery_id = ? AND folder = ? AND ready = 1 ORDER BY sort_order, filename', [g.id, folder]);
  const scope = sp.get('scope') || 'all';
  if (scope === 'favs') {
    const favs = new Set(await favouriteIds(g.id, a.user.email));
    rows = rows.filter((r) => favs.has(r.id));
  } else if (scope === 'other') {
    const secs = new Set((await listSections(g.id)).map((s) => s.id));
    rows = rows.filter((r) => !r.section_id || !secs.has(r.section_id));
  } else if (/^\d+$/.test(scope)) {
    rows = rows.filter((r) => r.section_id === Number(scope));
  }
  const parts = zipParts(rows);
  const n = Math.max(1, Math.floor(Number(sp.get('part')) || 1));
  const list = parts[n - 1];
  if (!list?.length) return NextResponse.json({ error: 'No photos to download.' }, { status: 404 });

  if (!a.admin) for (const p of list) await logDownload(g.id, p.id, a.user.email);

  // Two photos with the same name get " (2)" so neither overwrites the other in the zip.
  const used = new Map<string, number>();
  const nameFor = (f: string) => {
    const c = (used.get(f.toLowerCase()) || 0) + 1;
    used.set(f.toLowerCase(), c);
    return c === 1 ? f : f.replace(/(\.[^.]*)?$/, (ext) => ` (${c})${ext}`);
  };
  async function* files() {
    for (const p of list) {
      yield { name: nameFor(p.filename), input: await objectStream(photoKey(g.id, folder, p.id, 'original')) };
    }
  }

  const base = `${g.client_name} ${g.title}`.replace(/[^\w\- ]+/g, '').replace(/\s+/g, ' ').trim() || 'Tboss photos';
  const fname = `${base}${parts.length > 1 ? ` part ${n} of ${parts.length}` : ''}.zip`;
  const res = downloadZip(files());
  return new NextResponse(res.body, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${fname}"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
