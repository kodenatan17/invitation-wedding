import { createSupabaseServerClient } from '@repo/database';
import { defaultWeddingContent } from '@/content/wedding';
import { PHOTO_BOARD_LIMITS, type PhotoBoardEntry, type PhotoPose, type PhotoSourceKind } from './photo-board';

const BUCKET = 'photo-booth';

interface PhotoRow {
  id: string;
  guest_name: string;
  image_path: string;
  thumb_path: string;
  created_at: string;
}

/**
 * In-memory board used only when Supabase is not connected (local dev / previews without env).
 * Holds data URLs, capped so a dev server never grows without bound.
 */
const globalForBoard = globalThis as unknown as {
  __photoBoard?: PhotoBoardEntry[];
  __photoBoardRate?: Map<string, number[]>;
};

function memoryBoard(): PhotoBoardEntry[] {
  if (!globalForBoard.__photoBoard) globalForBoard.__photoBoard = [];
  return globalForBoard.__photoBoard;
}

export async function listBoardPhotos(
  slug = defaultWeddingContent.slug,
): Promise<{ entries: PhotoBoardEntry[]; source: 'supabase' | 'memory' }> {
  const client = createSupabaseServerClient();
  if (!client) return { entries: memoryBoard().slice(0, PHOTO_BOARD_LIMITS.listLimit), source: 'memory' };

  const { data, error } = await client
    .from('photo_booth_photos')
    .select('id, guest_name, image_path, thumb_path, created_at')
    .eq('wedding_slug', slug)
    .eq('is_hidden', false)
    .order('created_at', { ascending: false })
    .limit(PHOTO_BOARD_LIMITS.listLimit);
  if (error) throw new Error(`Supabase listBoardPhotos error: ${error.message}`);

  const storage = client.storage.from(BUCKET);
  const entries = ((data ?? []) as PhotoRow[]).map((row) => ({
    id: row.id,
    guestName: row.guest_name,
    imageUrl: storage.getPublicUrl(row.image_path).data.publicUrl,
    thumbUrl: storage.getPublicUrl(row.thumb_path).data.publicUrl,
    createdAt: row.created_at,
  }));
  return { entries, source: 'supabase' };
}

export async function saveBoardPhoto(input: {
  slug?: string;
  guestName: string;
  guestCode: string | null;
  pose: PhotoPose;
  source: PhotoSourceKind;
  photo: Uint8Array;
  thumb: Uint8Array;
}): Promise<{ entry: PhotoBoardEntry; source: 'supabase' | 'memory' }> {
  const slug = input.slug ?? defaultWeddingContent.slug;
  const client = createSupabaseServerClient();

  if (!client) {
    const entry: PhotoBoardEntry = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      guestName: input.guestName,
      imageUrl: `data:image/jpeg;base64,${Buffer.from(input.photo).toString('base64')}`,
      thumbUrl: `data:image/jpeg;base64,${Buffer.from(input.thumb).toString('base64')}`,
      createdAt: new Date().toISOString(),
    };
    const board = memoryBoard();
    board.unshift(entry);
    if (board.length > PHOTO_BOARD_LIMITS.listLimit) board.length = PHOTO_BOARD_LIMITS.listLimit;
    return { entry, source: 'memory' };
  }

  const id = crypto.randomUUID();
  const imagePath = `${slug}/${id}.jpg`;
  const thumbPath = `${slug}/${id}-thumb.jpg`;
  const storage = client.storage.from(BUCKET);
  const options = { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' };

  const [up1, up2] = await Promise.all([
    storage.upload(imagePath, input.photo, options),
    storage.upload(thumbPath, input.thumb, options),
  ]);
  if (up1.error || up2.error) {
    await storage.remove([imagePath, thumbPath]);
    throw new Error(`Supabase storage upload error: ${(up1.error ?? up2.error)?.message}`);
  }

  const { data, error } = await client
    .from('photo_booth_photos')
    .insert({
      id,
      wedding_slug: slug,
      guest_name: input.guestName,
      guest_code: input.guestCode,
      pose: input.pose,
      source: input.source,
      image_path: imagePath,
      thumb_path: thumbPath,
    })
    .select('id, guest_name, image_path, thumb_path, created_at')
    .single();
  if (error) {
    await storage.remove([imagePath, thumbPath]);
    throw new Error(`Supabase insert photo error: ${error.message}`);
  }

  const row = data as PhotoRow;
  return {
    entry: {
      id: row.id,
      guestName: row.guest_name,
      imageUrl: storage.getPublicUrl(row.image_path).data.publicUrl,
      thumbUrl: storage.getPublicUrl(row.thumb_path).data.publicUrl,
      createdAt: row.created_at,
    },
    source: 'supabase',
  };
}

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX = 4;

/** At most 4 pinned photos per IP per 10 minutes */
export function checkPhotoRateLimit(ipKey: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
  if (!globalForBoard.__photoBoardRate) globalForBoard.__photoBoardRate = new Map();
  const map = globalForBoard.__photoBoardRate;
  const recent = (map.get(ipKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    map.set(ipKey, recent);
    const oldest = recent[0] ?? now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)) };
  }
  recent.push(now);
  map.set(ipKey, recent);
  return { allowed: true, retryAfterSec: 0 };
}
