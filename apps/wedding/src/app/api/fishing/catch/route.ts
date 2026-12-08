import { NextRequest, NextResponse } from 'next/server';
import { parseGuestName } from '@repo/utils';
import { sanitizeGuestCode } from '@/lib/photo-board';
import { saveCatch, verifyTicket } from '@/lib/fishing-store';

export const dynamic = 'force-dynamic';

/**
 * Lands a fish: redeems the signed ticket from /api/fishing/cast (once) and records the catch.
 * Body: { ticket, guestName, guestCode?, website (honeypot) }
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Data tangkapan tidak valid.' }, { status: 400 });

  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return NextResponse.json({ ok: true }, { status: 202 });
  }

  const check = verifyTicket(body.ticket);
  if (!check.ok) {
    const message =
      check.reason === 'expired'
        ? 'Tiket tangkapan sudah kedaluwarsa. Lempar kail lagi, ya.'
        : 'Tangkapan tidak dapat diverifikasi.';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const result = await saveCatch({
      ticket: check.payload,
      guestName: parseGuestName(typeof body.guestName === 'string' ? body.guestName : undefined),
      guestCode: sanitizeGuestCode(body.guestCode),
    });
    if (!result.ok) {
      return NextResponse.json({ error: 'Ikan ini sudah tercatat.' }, { status: 409 });
    }
    return NextResponse.json({ entry: result.entry, rank: result.rank, source: result.source }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/fishing/catch]', err);
    return NextResponse.json({ error: 'Gagal mencatat tangkapan. Silakan coba lagi.' }, { status: 500 });
  }
}
