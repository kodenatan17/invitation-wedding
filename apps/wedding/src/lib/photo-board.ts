/** Shared (client + server) shape and limits for the Papan Kenangan photo board */

export interface PhotoBoardEntry {
  id: string;
  guestName: string;
  imageUrl: string;
  thumbUrl: string;
  createdAt: string;
}

export const PHOTO_BOARD_LIMITS = {
  /** Mid-quality photo (≈720×900 JPEG 0.72 is usually 80–200 KB) */
  maxPhotoBytes: 400 * 1024,
  maxThumbBytes: 80 * 1024,
  /** Photos returned to the board / album */
  listLimit: 24,
} as const;

export type PhotoPose = 'couple' | 'frame';
export type PhotoSourceKind = 'camera' | 'studio';

export function isPhotoPose(v: unknown): v is PhotoPose {
  return v === 'couple' || v === 'frame';
}

export function isPhotoSourceKind(v: unknown): v is PhotoSourceKind {
  return v === 'camera' || v === 'studio';
}

/** JPEG files start with FF D8 FF; the declared MIME type alone is not trusted */
export function looksLikeJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export function sanitizeGuestCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.toLowerCase().replace(/[^a-z0-9-_]/g, '').slice(0, 48);
  return clean || null;
}
