import { NextResponse, type NextRequest } from 'next/server';
import type { ReceptionistGuestItem } from '@repo/types';
import { requireApiRole } from '@/lib/auth';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/**
 * Restricted lookup endpoint for mobile-first RECEPTIONIST interface.
 * Calls SECURITY DEFINER RPC `receptionist_lookup_guests` which strictly strips
 * phone numbers, private notes, invitation tokens, and archived guests.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER', 'RECEPTIONIST']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = request.nextUrl.searchParams;
  const query = sp.get('q')?.trim() || null;
  const ownerGroup = sp.get('ownerGroup') || null;
  const session = sp.get('session') || null;
  const tier = sp.get('tier') || null;
  const limit = Math.max(1, Math.min(50, Number(sp.get('limit') ?? 24)));
  const page = Math.max(1, Number(sp.get('page') ?? 1));
  const offset = (page - 1) * limit;

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc('receptionist_lookup_guests', {
    p_wedding_slug: getWeddingSlug(),
    p_query: query,
    p_owner_group: ownerGroup,
    p_session: session,
    p_tier: tier,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const rows = (data ?? []) as Array<{
    id: string;
    salutation: string | null;
    display_name: string;
    companion_label: string | null;
    owner_group: ReceptionistGuestItem['ownerGroup'];
    category_name: string | null;
    category_color: ReceptionistGuestItem['categoryColor'];
    tier: ReceptionistGuestItem['tier'];
    session_access: ReceptionistGuestItem['sessionAccess'];
    max_guests: number;
    city: string | null;
    status: ReceptionistGuestItem['status'];
    seat_table_label: string | null;
    total_count: number;
    total_pax: number;
  }>;

  const items: ReceptionistGuestItem[] = rows.map((r) => ({
    id: r.id,
    salutation: r.salutation,
    displayName: r.display_name,
    companionLabel: r.companion_label,
    ownerGroup: r.owner_group,
    categoryName: r.category_name,
    categoryColor: r.category_color,
    tier: r.tier,
    sessionAccess: r.session_access,
    maxGuests: Number(r.max_guests),
    city: r.city,
    status: r.status,
    seatTableLabel: r.seat_table_label,
  }));

  const totalInvitations = rows[0] ? Number(rows[0].total_count) : 0;
  const totalPax = rows[0] ? Number(rows[0].total_pax) : 0;

  return NextResponse.json({
    items,
    totalInvitations,
    totalPax,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalInvitations / limit)),
  });
}
