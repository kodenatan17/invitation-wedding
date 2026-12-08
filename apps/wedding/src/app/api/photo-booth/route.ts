import { NextRequest, NextResponse } from 'next/server';
import { parseGuestName } from '@repo/utils';
import { checkPhotoRateLimit, listBoardPhotos, saveBoardPhoto } from '@/lib/photo-booth-store';
import {
  isPhotoPose,
  isPhotoSourceKind,
  looksLikeJpeg,
  PHOTO_BOARD_LIMITS,
  sanitizeGuestCode,
} from '@/lib/photo-board';

export const dynamic = 'force-dynamic';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip') ?? 'local';
}

/** Latest photos pinned on the Papan Kenangan board */
export async function GET() {
  try {
    const { entries, source } = await listBoardPhotos();
    return NextResponse.json({ entries, source });
  } catch (err) {
    console.error('[GET /api/photo-booth]', err);
    return NextResponse.json({ error: 'Gagal memuat papan foto.' }, { status: 500 });
  }
}

async function readJpeg(value: FormDataEntryValue | null, maxBytes: number): Promise<Uint8Array | null> {
  if (!value || typeof value === 'string') return null;
  if (value.size === 0 || value.size > maxBytes) return null;
  const bytes = new Uint8Array(await value.arrayBuffer());
  return looksLikeJpeg(bytes) ? bytes : null;
}

/**
 * Pins one Photo Booth photo on the board. multipart/form-data:
 * photo (JPEG ≤ 400 KB), thumb (JPEG ≤ 80 KB), guestName, guestCode?, pose, source, website (honeypot).
 */
export async function POST(req: NextRequest) {
  const limit = checkPhotoRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak foto dipajang. Coba lagi dalam ${Math.ceil(limit.retryAfterSec / 60)} menit.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Format unggahan tidak valid.' }, { status: 400 });
  }

  // Bots fill every field; people never see this one
  const honeypot = form.get('website');
  if (typeof honeypot === 'string' && honeypot.trim() !== '') {
    return NextResponse.json({ ok: true }, { status: 202 });
  }

  const pose = form.get('pose');
  const source = form.get('source');
  if (!isPhotoPose(pose) || !isPhotoSourceKind(source)) {
    return NextResponse.json({ error: 'Data foto belum lengkap.' }, { status: 400 });
  }

  const [photo, thumb] = await Promise.all([
    readJpeg(form.get('photo'), PHOTO_BOARD_LIMITS.maxPhotoBytes),
    readJpeg(form.get('thumb'), PHOTO_BOARD_LIMITS.maxThumbBytes),
  ]);
  if (!photo || !thumb) {
    return NextResponse.json({ error: 'Foto harus JPEG dan berukuran kecil.' }, { status: 400 });
  }

  const rawName = form.get('guestName');
  const guestName = parseGuestName(typeof rawName === 'string' ? rawName : undefined);

  try {
    const { entry, source: storedIn } = await saveBoardPhoto({
      guestName,
      guestCode: sanitizeGuestCode(form.get('guestCode')),
      pose,
      source,
      photo,
      thumb,
    });
    return NextResponse.json({ entry, source: storedIn }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/photo-booth]', err);
    return NextResponse.json({ error: 'Gagal memajang foto. Silakan coba lagi.' }, { status: 500 });
  }
}
