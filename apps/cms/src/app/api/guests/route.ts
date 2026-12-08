import { NextResponse, type NextRequest } from 'next/server';
import type {
  EventSessionAccess,
  GuestOwnerGroup,
  GuestStatus,
  InvitationTier,
} from '@repo/types';
import { requireApiRole } from '@/lib/auth';
import { fetchGuestsPage, type GuestListParams } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = request.nextUrl.searchParams;
  const sortByRaw = sp.get('sortBy') ?? 'created_at';
  const allowedSorts = ['created_at', 'display_name', 'max_guests', 'owner_group', 'status', 'tier'];
  const sortBy = (allowedSorts.includes(sortByRaw)
    ? sortByRaw
    : 'created_at') as GuestListParams['sortBy'];

  try {
    const data = await fetchGuestsPage({
      search: sp.get('search') ?? undefined,
      ownerGroup: (sp.get('ownerGroup') ?? '') as GuestOwnerGroup | '',
      categoryId: sp.get('categoryId') ?? undefined,
      status: (sp.get('status') ?? '') as GuestStatus | '',
      tier: (sp.get('tier') ?? '') as InvitationTier | '',
      session: (sp.get('session') ?? '') as EventSessionAccess | '',
      archived: sp.get('archived') === '1' || sp.get('archived') === 'true',
      hasToken: (sp.get('hasToken') ?? '') as 'yes' | 'no' | '',
      unsentOnly: sp.get('unsentOnly') === '1' || sp.get('unsentOnly') === 'true',
      hasPhoneOnly: sp.get('hasPhoneOnly') === '1' || sp.get('hasPhoneOnly') === 'true',
      sortBy,
      sortDir: sp.get('sortDir') === 'asc' ? 'asc' : 'desc',
      page: Number(sp.get('page') ?? 1),
      pageSize: Number(sp.get('pageSize') ?? 25),
    });

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat daftar tamu.' },
      { status: 500 },
    );
  }
}
