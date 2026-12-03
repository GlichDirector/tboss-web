import type { Metadata } from 'next';
import Link from 'next/link';
import GalleryView from '@/components/GalleryView';
import { galleryAccess } from '@/lib/access';
import { coverUrl, emailsOf, favouriteIds, latestSelection, listPhotos, listSections } from '@/lib/galleries';
import { formatDate } from '@/lib/content';
import { siteUrl, studio } from '@/lib/site';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ k?: string }> };

// Link previews (WhatsApp, iMessage, email) show this gallery's own cover photo and title.
// Only someone holding the private link sees them; the page is never indexed.
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { k = '' } = await searchParams;
  const robots = { index: false, follow: false };
  const a = k ? await galleryAccess(slug, k).catch(() => null) : null;
  if (!a) return { title: 'Your gallery', robots };
  const g = a.gallery;
  const title = `${g.title} · ${studio.name}`;
  const description = `${g.client_name}, your private photo gallery from ${studio.name} is ready. Tap to view your photos.`;
  const image = { url: `${siteUrl}/g/${slug}/cover?k=${encodeURIComponent(k)}`, width: 1200, alt: g.title };
  return {
    title: { absolute: title }, description, robots,
    openGraph: { type: 'website', title, description, url: `${siteUrl}/g/${slug}?k=${encodeURIComponent(k)}`, siteName: studio.name, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

export default async function ClientGallery({ params, searchParams }: Props) {
  const { slug } = await params;
  const { k = '' } = await searchParams;
  const a = await galleryAccess(slug, k);

  if (!a) {
    return (
      <div className="g-shell" id="main" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <div style={{ maxWidth: 460, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          <img src="/brand/logo-cream.png" alt="Tboss Photography" width={102} height={70} />
          <h1 className="serif" style={{ margin: 0, fontSize: 40 }}>This gallery isn’t available</h1>
          <p style={{ margin: 0, color: '#C9C0B4' }}>The link may be incomplete, or the gallery may have closed. Please use the full link from your email, or contact the studio on {studio.phoneDisplay}.</p>
          <Link href={`/api/auth/google?next=${encodeURIComponent(`/g/${slug}`)}`} className="btn btn-light">Sign in with Google</Link>
          <Link href="/" style={{ color: '#C9C0B4', fontSize: 14 }}>← Tboss Photography</Link>
        </div>
      </div>
    );
  }

  const g = a.gallery;
  const [unedited, edited, cover, favs, sel, sections] = await Promise.all([
    listPhotos(g.id, 'unedited'),
    listPhotos(g.id, 'edited'),
    coverUrl(g),
    a.user ? favouriteIds(g.id, a.user.email) : Promise.resolve([] as number[]),
    a.user ? latestSelection(g.id, a.user.email) : Promise.resolve(null),
    listSections(g.id),
  ]);
  const meta = [g.session_date ? formatDate(g.session_date) : null, g.location, `${unedited.length + edited.length} photos`].filter(Boolean).join(' · ');

  return (
    <GalleryView
      slug={slug}
      accessKey={k}
      title={g.title}
      clientName={g.client_name}
      meta={meta}
      cover={cover}
      stage={g.stage}
      admin={a.admin}
      user={a.user ? { email: a.user.email, name: a.user.name } : null}
      unedited={unedited.map(({ id, filename, width, height, thumb, web, section_id, bytes }) => ({ id, filename, width, height, thumb, web, section: section_id, bytes }))}
      edited={edited.map(({ id, filename, width, height, thumb, web, section_id, bytes }) => ({ id, filename, width, height, thumb, web, section: section_id, bytes }))}
      sections={sections.map(({ id, name }) => ({ id, name }))}
      initialFavs={favs}
      limit={g.selection_limit}
      extraPrice={g.extra_price}
      chooseBy={g.choose_by ? formatDate(g.choose_by) : null}
      expires={g.expires_on ? formatDate(g.expires_on) : null}
      sentAt={sel ? formatDate(sel.submitted_at.slice(0, 10)) : null}
      registered={Boolean(a.user && emailsOf(g).includes(a.user.email.toLowerCase()))}
    />
  );
}
