import type { PhotoBoardEntry, PhotoPose, PhotoSourceKind } from '@/lib/photo-board';
import { BOARD_PHOTO, BOARD_THUMB, downscalePhoto } from './composePhoto';

export async function fetchBoardPhotos(): Promise<PhotoBoardEntry[]> {
  const res = await fetch('/api/photo-booth', { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat papan foto');
  const json = (await res.json()) as { entries?: PhotoBoardEntry[] };
  return Array.isArray(json.entries) ? json.entries : [];
}

/** Uploads a mid-quality copy (+ thumbnail) of the composed photo to the board */
export async function pinPhotoToBoard(input: {
  photo: Blob;
  guestName: string;
  guestCode: string | null;
  pose: PhotoPose;
  source: PhotoSourceKind;
}): Promise<PhotoBoardEntry> {
  const [mid, thumb] = await Promise.all([
    downscalePhoto(input.photo, BOARD_PHOTO),
    downscalePhoto(input.photo, BOARD_THUMB),
  ]);
  const form = new FormData();
  form.set('photo', mid, 'photo.jpg');
  form.set('thumb', thumb, 'thumb.jpg');
  form.set('guestName', input.guestName);
  if (input.guestCode) form.set('guestCode', input.guestCode);
  form.set('pose', input.pose);
  form.set('source', input.source);
  form.set('website', '');
  const res = await fetch('/api/photo-booth', { method: 'POST', body: form });
  const json = (await res.json().catch(() => ({}))) as { entry?: PhotoBoardEntry; error?: string };
  if (!res.ok || !json.entry) throw new Error(json.error ?? 'Gagal memajang foto.');
  return json.entry;
}
