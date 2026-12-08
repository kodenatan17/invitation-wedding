import { NextResponse } from 'next/server';
import { listLeaderboard } from '@/lib/fishing-store';

export const dynamic = 'force-dynamic';

/** Biggest catches at the Taman Rembug ponds (each angler's best fish) */
export async function GET() {
  try {
    const { entries, totalCatches, source } = await listLeaderboard();
    return NextResponse.json({ entries, totalCatches, source });
  } catch (err) {
    console.error('[GET /api/fishing]', err);
    return NextResponse.json({ error: 'Gagal memuat papan peringkat.' }, { status: 500 });
  }
}
