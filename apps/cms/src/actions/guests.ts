'use server';

import { revalidatePath } from 'next/cache';
import {
  guestBulkActionSchema,
  guestCreateSchema,
  guestUpdateSchema,
  type GuestBulkActionInput,
  type GuestCreateInput,
  type GuestUpdateInput,
} from '@repo/validation';
import { slugifyGuestLabel } from '@repo/utils';
import { canAccessOwnerGroup, requireApiRole } from '@/lib/auth';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function revalidateGuestViews() {
  revalidatePath('/');
  revalidatePath('/guests');
  revalidatePath('/invitations');
  revalidatePath('/whatsapp');
  revalidatePath('/activity');
}

export async function createGuestAction(
  raw: GuestCreateInput,
): Promise<ActionResult<{ id: string; token: string | null }>> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = guestCreateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data tamu tidak valid.' };
  }

  const input = parsed.data;
  if (!canAccessOwnerGroup(auth.profile, input.ownerGroup)) {
    return {
      ok: false,
      error: 'Anda tidak memiliki izin menambahkan tamu pada grup kepemilikan tersebut.',
    };
  }

  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();
  const displayName = input.displayName || input.name;
  const randomSuffix = crypto.randomUUID().replace(/-/g, '').slice(0, 6);
  const slug = `${slugifyGuestLabel(displayName)}-${randomSuffix}`;

  const { data: inserted, error } = await supabase
    .from('guests')
    .insert({
      wedding_slug: weddingSlug,
      salutation: input.salutation ?? null,
      name: input.name,
      display_name: displayName,
      slug,
      owner_group: input.ownerGroup,
      category_id: input.categoryId ?? null,
      group_label: input.groupLabel ?? null,
      tier: input.tier,
      session_access: input.sessionAccess,
      max_guests: input.maxGuests,
      phone: input.phone ?? null,
      city: input.city ?? null,
      companion_label: input.companionLabel ?? null,
      tags: input.tags,
      status: input.generateToken && input.status === 'DRAFT' ? 'READY' : input.status,
      private_notes: input.privateNotes ?? null,
      seat_table_label: input.seatTableLabel ?? null,
      souvenir_quota: input.souvenirQuota ?? 1,
    })
    .select('id, owner_group, display_name, max_guests')
    .single();

  if (error || !inserted) {
    return { ok: false, error: `Gagal menyimpan tamu: ${error?.message ?? 'Kesalahan database'}` };
  }

  let token: string | null = null;
  if (input.generateToken) {
    const { data: tokRows } = await supabase.rpc('generate_or_rotate_invitation_tokens', {
      p_wedding_slug: weddingSlug,
      p_guest_ids: [inserted.id],
      p_rotate: false,
    });
    if (Array.isArray(tokRows) && tokRows[0]) {
      token = (tokRows[0] as { token?: string }).token ?? null;
    }
  }

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'guest.created',
    p_entity_type: 'guest',
    p_entity_id: inserted.id as string,
    p_owner_group: input.ownerGroup,
    p_summary: `Menambahkan tamu "${displayName}" (${input.maxGuests} pax)`,
    p_metadata: {
      owner_group: input.ownerGroup,
      max_guests: input.maxGuests,
      tier: input.tier,
      session_access: input.sessionAccess,
      token_generated: Boolean(token),
    },
  });

  revalidateGuestViews();
  return { ok: true, data: { id: inserted.id as string, token } };
}

export async function updateGuestAction(raw: GuestUpdateInput): Promise<ActionResult> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = guestUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data pembaruan tidak valid.' };
  }

  const input = parsed.data;
  if (input.ownerGroup && !canAccessOwnerGroup(auth.profile, input.ownerGroup)) {
    return {
      ok: false,
      error: 'Anda tidak dapat memindahkan tamu ke grup kepemilikan di luar akses Anda.',
    };
  }

  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  const payload: Record<string, unknown> = {};
  if (input.salutation !== undefined) payload.salutation = input.salutation;
  if (input.name !== undefined) payload.name = input.name;
  if (input.displayName !== undefined) {
    payload.display_name = input.displayName || input.name;
  }
  if (input.ownerGroup !== undefined) payload.owner_group = input.ownerGroup;
  if (input.categoryId !== undefined) payload.category_id = input.categoryId;
  if (input.groupLabel !== undefined) payload.group_label = input.groupLabel;
  if (input.tier !== undefined) payload.tier = input.tier;
  if (input.sessionAccess !== undefined) payload.session_access = input.sessionAccess;
  if (input.maxGuests !== undefined) payload.max_guests = input.maxGuests;
  if (input.phone !== undefined) payload.phone = input.phone;
  if (input.city !== undefined) payload.city = input.city;
  if (input.companionLabel !== undefined) payload.companion_label = input.companionLabel;
  if (input.tags !== undefined) payload.tags = input.tags;
  if (input.status !== undefined) payload.status = input.status;
  if (input.privateNotes !== undefined) payload.private_notes = input.privateNotes;
  if (input.seatTableLabel !== undefined) payload.seat_table_label = input.seatTableLabel;
  if (input.souvenirQuota !== undefined) payload.souvenir_quota = input.souvenirQuota;

  const { data: updated, error } = await supabase
    .from('guests')
    .update(payload)
    .eq('id', input.id)
    .eq('wedding_slug', weddingSlug)
    .select('id, display_name, owner_group, max_guests')
    .maybeSingle();

  if (error) {
    return { ok: false, error: `Gagal memperbarui tamu: ${error.message}` };
  }
  if (!updated) {
    return { ok: false, error: 'Tamu tidak ditemukan atau berada di luar cakupan akses Anda.' };
  }

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'guest.updated',
    p_entity_type: 'guest',
    p_entity_id: updated.id as string,
    p_owner_group: updated.owner_group,
    p_summary: `Memperbarui data tamu "${updated.display_name as string}"`,
    p_metadata: {
      updated_fields: Object.keys(payload).filter((k) => k !== 'phone' && k !== 'private_notes'),
      max_guests: updated.max_guests,
    },
  });

  revalidateGuestViews();
  return { ok: true };
}

export async function archiveGuestAction(
  guestId: string,
): Promise<ActionResult<{ affected: number }>> {
  return bulkGuestAction({ guestIds: [guestId], action: 'archive' });
}

export async function restoreGuestAction(
  guestId: string,
): Promise<ActionResult<{ affected: number }>> {
  return bulkGuestAction({ guestIds: [guestId], action: 'restore' });
}

export async function generateOrRotateTokensAction(
  guestIds: string[],
  rotate = false,
): Promise<ActionResult<{ processed: number }>> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  if (!Array.isArray(guestIds) || guestIds.length === 0) {
    return { ok: false, error: 'Pilih minimal satu tamu.' };
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc('generate_or_rotate_invitation_tokens', {
    p_wedding_slug: getWeddingSlug(),
    p_guest_ids: guestIds,
    p_rotate: rotate,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateGuestViews();
  return { ok: true, data: { processed: Array.isArray(data) ? data.length : 0 } };
}

export async function generateAllMissingTokensAction(
  ownerGroup?: 'CPP' | 'CPW' | 'ORANG_TUA_CPP' | 'ORANG_TUA_CPW' | null,
): Promise<ActionResult<{ created: number }>> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  if (ownerGroup && !canAccessOwnerGroup(auth.profile, ownerGroup)) {
    return { ok: false, error: 'Tidak memiliki izin untuk grup tersebut.' };
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc('generate_all_missing_tokens', {
    p_wedding_slug: getWeddingSlug(),
    p_owner_group: ownerGroup ?? null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateGuestViews();
  return { ok: true, data: { created: Number(data ?? 0) } };
}

export async function bulkGuestAction(
  raw: GuestBulkActionInput,
): Promise<ActionResult<{ affected: number }>> {
  const auth = await requireApiRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = guestBulkActionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Permintaan aksi massal tidak valid.' };
  }

  const { guestIds, action, status, categoryId, tier, sessionAccess } = parsed.data;
  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  if (action === 'generate_tokens' || action === 'rotate_tokens') {
    const res = await generateOrRotateTokensAction(guestIds, action === 'rotate_tokens');
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, data: { affected: res.data?.processed ?? 0 } };
  }

  if (action === 'delete_permanent') {
    if (auth.profile.role !== 'SUPER_ADMIN') {
      return { ok: false, error: 'Hanya Super Admin yang dapat menghapus tamu secara permanen.' };
    }
    const { data, error } = await supabase
      .from('guests')
      .delete()
      .in('id', guestIds)
      .eq('wedding_slug', weddingSlug)
      .not('archived_at', 'is', null)
      .select('id');

    if (error) return { ok: false, error: `Gagal menghapus permanen: ${error.message}` };
    const count = data?.length ?? 0;
    if (count > 0) {
      await supabase.rpc('log_cms_activity', {
        p_wedding_slug: weddingSlug,
        p_action: 'guest.deleted_permanent',
        p_entity_type: 'guest',
        p_entity_id: count === 1 ? (guestIds[0] ?? 'batch') : 'batch',
        p_owner_group: null,
        p_summary: `Menghapus permanen ${count} tamu terarsip`,
        p_metadata: { count },
      });
    }
    revalidateGuestViews();
    return { ok: true, data: { affected: count } };
  }

  let updatePayload: Record<string, unknown> = {};
  let logAction = 'guest.bulk_updated';
  let logSummary = '';

  switch (action) {
    case 'archive':
      updatePayload = { archived_at: new Date().toISOString(), status: 'ARCHIVED' };
      logAction = 'guest.archived';
      logSummary = `Mengarsipkan ${guestIds.length} tamu`;
      break;
    case 'restore':
      updatePayload = { archived_at: null, status: 'READY' };
      logAction = 'guest.restored';
      logSummary = `Memulihkan ${guestIds.length} tamu dari arsip`;
      break;
    case 'set_status':
      if (!status) return { ok: false, error: 'Status baru wajib dipilih.' };
      updatePayload = { status };
      logSummary = `Mengubah status massal menjadi ${status}`;
      break;
    case 'set_category':
      updatePayload = { category_id: categoryId ?? null };
      logSummary = `Mengubah kategori massal`;
      break;
    case 'set_tier':
      if (!tier) return { ok: false, error: 'Tier baru wajib dipilih.' };
      updatePayload = { tier };
      logSummary = `Mengubah tier massal menjadi ${tier}`;
      break;
    case 'set_session':
      if (!sessionAccess) return { ok: false, error: 'Sesi baru wajib dipilih.' };
      updatePayload = { session_access: sessionAccess };
      logSummary = `Mengubah sesi acara massal menjadi ${sessionAccess}`;
      break;
  }

  const { data: updated, error } = await supabase
    .from('guests')
    .update(updatePayload)
    .in('id', guestIds)
    .eq('wedding_slug', weddingSlug)
    .select('id');

  if (error) {
    return { ok: false, error: `Aksi massal gagal: ${error.message}` };
  }

  const affected = updated?.length ?? 0;
  if (affected === 0) {
    return {
      ok: false,
      error: 'Tidak ada tamu yang diperbarui. Pastikan semua tamu berada dalam cakupan akses Anda.',
    };
  }

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: logAction,
    p_entity_type: 'guest',
    p_entity_id: affected === 1 ? (updated?.[0]?.id as string) : 'batch',
    p_owner_group: null,
    p_summary: `${logSummary} (${affected} undangan)`,
    p_metadata: { action, affected },
  });

  revalidateGuestViews();
  return { ok: true, data: { affected } };
}
