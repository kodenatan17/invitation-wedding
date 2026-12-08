import type { ReceptionistGuestItem } from '@repo/types';
import { requirePageRole } from '@/lib/auth';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';
import { ReceptionistLookup } from '@/components/receptionist-lookup';

export const dynamic = 'force-dynamic';

export default async function ReceptionistPage() {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER', 'RECEPTIONIST']);
  const supabase = await createSupabaseServer();

  const { data } = await supabase.rpc('receptionist_lookup_guests', {
    p_wedding_slug: getWeddingSlug(),
    p_query: null,
    p_owner_group: null,
    p_session: null,
    p_tier: null,
    p_limit: 24,
    p_offset: 0,
  });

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

  return (
    <ReceptionistLookup
      profile={profile}
      initialData={{
        items,
        totalInvitations,
        totalPax,
        page: 1,
        totalPages: Math.max(1, Math.ceil(totalInvitations / 24)),
      }}
    />
  );
}
