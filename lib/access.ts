import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { getUser, type User } from './auth';
import { getStaff } from './team';
import { emailsOf, getGalleryBySlug, isExpired, type Gallery } from './galleries';
import { mayOpenGallery } from './rules';

export type Access = { gallery: Gallery; user: User | null; admin: boolean };

function keyMatches(given: string | null | undefined, real: string) {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(real);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Who may open a gallery: anyone with the private link, the client emails on the gallery, or the studio.
export async function galleryAccess(slug: string, key: string | null | undefined): Promise<Access | null> {
  const gallery = await getGalleryBySlug(slug);
  if (!gallery) return null;
  const user = await getUser();
  const staff = user ? await getStaff() : null;
  const admin = Boolean(staff?.areas.has('galleries'));
  const ok = mayOpenGallery({
    staff: admin, stage: gallery.stage, expired: isExpired(gallery),
    listedEmail: Boolean(user && emailsOf(gallery).includes(user.email.toLowerCase())),
    keyOk: keyMatches(key, gallery.access_key),
  });
  return ok ? { gallery, user, admin } : null;
}
