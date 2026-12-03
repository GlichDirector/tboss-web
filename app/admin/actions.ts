'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { siteOrigin } from '@/lib/auth';
import { assertArea } from '@/lib/team';
import {
  addSection, createGallery, deleteGallery, deletePhoto, deletePhotos, deleteSection, moveSection, renameSection, sectionIn, setPhotosSection, emailsOf, existingNames, getGallery, getPhoto, markReady, preparePhoto, updateGallery,
  type Folder, type Stage,
} from '@/lib/galleries';
import { lastMailError, sendTemplate } from '@/lib/mail';
import { photoKey, uploadUrl } from '@/lib/storage';
import { formatDate } from '@/lib/content';
import { dailyLimit, gb, release, reserve } from '@/lib/uploadLimit';

const admin = () => assertArea('galleries');

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
const dateOrNull = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function galleryFields(f: FormData) {
  return {
    title: str(f, 'title', 200),
    client_name: str(f, 'client_name', 160),
    client_emails: str(f, 'client_emails', 1000).toLowerCase(),
    session_date: dateOrNull(str(f, 'session_date')),
    location: str(f, 'location', 200) || null,
    selection_limit: Math.max(0, Number(str(f, 'selection_limit')) || 0),
    extra_price: str(f, 'extra_price', 40) || null,
    choose_by: dateOrNull(str(f, 'choose_by')),
    expires_on: dateOrNull(str(f, 'expires_on')),
  };
}

export type FormResult = { error?: string; ok?: boolean };

export async function createGalleryAction(_p: FormResult, f: FormData): Promise<FormResult> {
  await admin();
  const v = galleryFields(f);
  if (!v.client_name || !v.title) return { error: 'Add the client’s name and a session title.' };
  if (!emailsOf(v).length) return { error: 'Add at least one client email. This is who can sign in to the gallery.' };
  const id = await createGallery(v);
  redirect(`/admin/galleries/${id}?tab=unedited&new=1`);
}

export async function updateGalleryAction(id: number, _p: FormResult, f: FormData): Promise<FormResult> {
  await admin();
  const v = galleryFields(f);
  if (!v.client_name || !v.title) return { error: 'Add the client’s name and a session title.' };
  await updateGallery(id, v);
  revalidatePath(`/admin/galleries/${id}`);
  return { ok: true };
}

export async function deleteGalleryAction(id: number) {
  await admin();
  await deleteGallery(id);
  redirect('/admin/galleries');
}

export async function setCoverAction(galleryId: number, photoId: number) {
  await admin();
  await updateGallery(galleryId, { cover_photo_id: photoId });
  revalidatePath(`/admin/galleries/${galleryId}`);
}

export async function deletePhotoAction(galleryId: number, photoId: number) {
  await admin();
  await deletePhoto(galleryId, photoId);
  revalidatePath(`/admin/galleries/${galleryId}`);
}

// Emails every client on the gallery about its current stage. Reports failures in plain words.
async function emailStage(g: NonNullable<Awaited<ReturnType<typeof getGallery>>>, stage: Stage) {
  let sent = 0, failed = 0, reason = '';
  const link = `${siteOrigin()}/g/${g.slug}?k=${g.access_key}`;
  const vars = { first_name: g.client_name.split(' ')[0], session: g.title.toLowerCase() };
  const rows: [string, string][] = stage === 'selection'
    ? [
        ...(g.selection_limit ? [['Included in your package', `${g.selection_limit} edited photos`] as [string, string]] : []),
        ...(g.extra_price ? [['Each extra photo', g.extra_price] as [string, string]] : []),
        ...(g.choose_by ? [['Please choose by', formatDate(g.choose_by)] as [string, string]] : []),
      ]
    : g.expires_on ? [['Available until', formatDate(g.expires_on)]] : [];
  const to = emailsOf(g);
  if (!to.length) reason = 'This gallery has no client email address. Add one in the gallery’s details, then send again.';
  for (const t of to) {
    if (await sendTemplate(stage === 'selection' ? 'choose' : 'ready', t, vars, { url: link, rows })) sent++;
    else { failed++; reason = lastMailError(); }
  }
  return { sent, failed, reason, link };
}

// Moves the gallery to a new stage and, if asked, emails the client.
export async function setStageAction(galleryId: number, stage: Stage, notify: boolean) {
  await admin();
  const g = await getGallery(galleryId);
  if (!g) return { error: 'Gallery not found.' };
  await updateGallery(galleryId, { stage });
  const mail = notify && stage !== 'draft' ? await emailStage(g, stage) : null;
  revalidatePath(`/admin/galleries/${galleryId}`);
  revalidatePath('/admin/galleries');
  return { ok: true, mail };
}

// Sends the "choose your photos" or "your photos are ready" email again.
export async function resendStageEmailAction(galleryId: number) {
  await admin();
  const g = await getGallery(galleryId);
  if (!g || g.stage === 'draft') return { error: 'Open the gallery for the client first.' };
  return { ok: true, mail: await emailStage(g, g.stage) };
}

// ----- uploads -----

export async function checkNamesAction(galleryId: number, folder: Folder, names: string[]) {
  await admin();
  const have = new Set(await existingNames(galleryId, folder));
  return names.filter((n) => have.has(n));
}

export async function prepareUploadAction(galleryId: number, folder: Folder, filename: string, originalType: string, sectionId: number | null = null, sizeBytes = 0) {
  await admin();
  const g = await getGallery(galleryId);
  if (!g) throw new Error('Gallery not found.');
  const size = Math.max(0, Math.round(Number(sizeBytes) || 0));
  if (!(await reserve(size))) {
    return { error: `Today’s upload limit of ${gb(dailyLimit())} is reached. The rest can be uploaded tomorrow (it resets at midnight, Lagos time).` };
  }
  const name = filename.replace(/[\\/]/g, '_').slice(0, 250);
  const photoId = await preparePhoto(galleryId, folder, name, await sectionIn(galleryId, sectionId));
  return {
    photoId,
    original: await uploadUrl(photoKey(galleryId, folder, photoId, 'original'), originalType || 'image/jpeg'),
    web: await uploadUrl(photoKey(galleryId, folder, photoId, 'web')),
    thumb: await uploadUrl(photoKey(galleryId, folder, photoId, 'thumb')),
  };
}

// An upload that failed part-way gives its booked space back to today's allowance.
export async function releaseUploadAction(sizeBytes: number) {
  await admin();
  await release(Math.max(0, Math.round(Number(sizeBytes) || 0)));
}

export async function confirmUploadAction(galleryId: number, photoId: number, width: number, height: number, bytes: number, storedBytes = 0) {
  await admin();
  const p = await getPhoto(photoId);
  if (!p || p.gallery_id !== galleryId) throw new Error('Photo not found.');
  await markReady(photoId, galleryId, Math.round(width), Math.round(height), Math.round(bytes), Math.round(storedBytes) || null);
}

export async function refreshGallery(galleryId: number) {
  await admin();
  revalidatePath(`/admin/galleries/${galleryId}`);
}

// ----- sections inside a gallery -----
const sectionName = (v: string) => v.replace(/\s+/g, ' ').trim().slice(0, 80);

export async function addSectionAction(galleryId: number, name: string) {
  await admin();
  const n = sectionName(name);
  if (!n) return { error: 'Type a name for the section, like Reception.' };
  const id = await addSection(galleryId, n);
  revalidatePath(`/admin/galleries/${galleryId}`);
  return { id };
}

export async function renameSectionAction(galleryId: number, id: number, name: string) {
  await admin();
  const n = sectionName(name);
  if (!n) return;
  await renameSection(galleryId, id, n);
  revalidatePath(`/admin/galleries/${galleryId}`);
}

export async function deleteSectionAction(galleryId: number, id: number) {
  await admin();
  await deleteSection(galleryId, id);
  revalidatePath(`/admin/galleries/${galleryId}`);
}

export async function moveSectionAction(galleryId: number, id: number, dir: -1 | 1) {
  await admin();
  await moveSection(galleryId, id, dir);
  revalidatePath(`/admin/galleries/${galleryId}`);
}

export async function movePhotosAction(galleryId: number, photoIds: number[], sectionId: number | null) {
  await admin();
  await setPhotosSection(galleryId, photoIds, await sectionIn(galleryId, sectionId));
  revalidatePath(`/admin/galleries/${galleryId}`);
}

export async function deletePhotosAction(galleryId: number, photoIds: number[]) {
  await admin();
  const n = await deletePhotos(galleryId, photoIds.slice(0, 5000));
  revalidatePath(`/admin/galleries/${galleryId}`);
  return n;
}
