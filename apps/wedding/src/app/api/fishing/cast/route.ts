import { NextRequest, NextResponse } from 'next/server';
import { getClientIp } from '@/lib/client-ip';
import { isFishingPondId } from '@/lib/fishing';
import { checkCastRateLimit, issueTicket, serverRollFish } from '@/lib/fishing-store';

export const dynamic = 'force-dynamic';

/**
 * Casts a line: the server decides which fish bites (species, rarity, weight) and returns it
 * with a signed ticket. The ticket is redeemed at /api/fishing/catch once the fish is landed.
 * Body: { pondId }
 */
export async function POST(req: NextRequest) {
  const limit = checkCastRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Kail terlalu sering dilempar. Istirahat sejenak, ya.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  const body = (await req.json().catch(() => null)) as { pondId?: unknown } | null;
  if (!body || !isFishingPondId(body.pondId)) {
    return NextResponse.json({ error: 'Kolam tidak dikenal.' }, { status: 400 });
  }

  const fish = serverRollFish(body.pondId);
  return NextResponse.json({ ticket: issueTicket(fish, body.pondId), fish });
}
