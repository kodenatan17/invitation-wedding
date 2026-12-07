import { NextRequest, NextResponse } from 'next/server';
import { rsvpCreateSchema } from '@repo/validation';
import { checkRateLimit, createRsvp, listRsvps } from '@/lib/wedding-store';

export const dynamic = 'force-dynamic';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip') ?? 'local';
}

export async function GET() {
  try {
    const { entries, source } = await listRsvps();
    return NextResponse.json({ entries, source });
  } catch (err) {
    console.error('[GET /api/rsvp]', err);
    return NextResponse.json(
      { error: 'Gagal memuat daftar ucapan. Silakan coba beberapa saat lagi.' },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak pengiriman. Mohon tunggu ${limit.retryAfterSec} detik.` },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSec) },
      },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format payload tidak valid.' }, { status: 400 });
  }

  const parsed = rsvpCreateSchema.safeParse(body);
  if (!parsed.success) {
    const honeypotErr = parsed.error.issues.find((i) => i.path[0] === 'website');
    if (honeypotErr) {
      // Silently reject bot submissions
      return NextResponse.json({ ok: true }, { status: 202 });
    }
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? 'Data RSVP belum valid.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const { entry, source } = await createRsvp({
      name: parsed.data.name,
      attendance: parsed.data.attendance,
      guestCount: parsed.data.attendance === 'tidak_hadir' ? 1 : parsed.data.guestCount,
      message: parsed.data.message,
    });
    return NextResponse.json({ entry, source }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/rsvp]', err);
    return NextResponse.json(
      { error: 'Gagal menyimpan RSVP. Silakan coba lagi.' },
      { status: 500 },
    );
  }
}
