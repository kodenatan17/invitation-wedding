'use server';

import { revalidatePath } from 'next/cache';
import { guestCategorySchema, type GuestCategoryInput } from '@repo/validation';
import { requireApiRole } from '@/lib/auth';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';
import type { ActionResult } from './guests';

export async function saveGuestCategoryAction(
  raw: GuestCategoryInput,
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireApiRole(['SUPER_ADMIN']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = guestCategorySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Kategori tidak valid.' };
  }

  const input = parsed.data;
  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  if (input.id) {
    const { data, error } = await supabase
      .from('guest_categories')
      .update({
        code: input.code,
        name: input.name,
        description: input.description ?? null,
        color_token: input.colorToken,
        sort_order: input.sortOrder,
        is_active: input.isActive,
      })
      .eq('id', input.id)
      .eq('wedding_slug', weddingSlug)
      .select('id')
      .single();

    if (error || !data) {
      return { ok: false, error: `Gagal memperbarui kategori: ${error?.message ?? 'Error'}` };
    }

    await supabase.rpc('log_cms_activity', {
      p_wedding_slug: weddingSlug,
      p_action: 'category.updated',
      p_entity_type: 'guest_category',
      p_entity_id: data.id as string,
      p_owner_group: null,
      p_summary: `Memperbarui kategori tamu "${input.name}"`,
      p_metadata: { code: input.code, is_active: input.isActive },
    });

    revalidatePath('/categories');
    revalidatePath('/guests');
    revalidatePath('/');
    return { ok: true, data: { id: data.id as string } };
  }

  const { data, error } = await supabase
    .from('guest_categories')
    .insert({
      wedding_slug: weddingSlug,
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      color_token: input.colorToken,
      sort_order: input.sortOrder,
      is_active: input.isActive,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { ok: false, error: `Gagal menambah kategori: ${error?.message ?? 'Error'}` };
  }

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'category.created',
    p_entity_type: 'guest_category',
    p_entity_id: data.id as string,
    p_owner_group: null,
    p_summary: `Menambah kategori tamu "${input.name}"`,
    p_metadata: { code: input.code },
  });

  revalidatePath('/categories');
  revalidatePath('/guests');
  revalidatePath('/');
  return { ok: true, data: { id: data.id as string } };
}

export async function deleteGuestCategoryAction(id: string): Promise<ActionResult> {
  const auth = await requireApiRole(['SUPER_ADMIN']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  const { data, error } = await supabase
    .from('guest_categories')
    .delete()
    .eq('id', id)
    .eq('wedding_slug', weddingSlug)
    .select('id, name, code')
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: error?.message ?? 'Kategori tidak ditemukan.' };
  }

  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'category.deleted',
    p_entity_type: 'guest_category',
    p_entity_id: id,
    p_owner_group: null,
    p_summary: `Menghapus kategori tamu "${data.name as string}"`,
    p_metadata: { code: data.code },
  });

  revalidatePath('/categories');
  revalidatePath('/guests');
  revalidatePath('/');
  return { ok: true };
}
