'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cmsRoleSchema,
  guestOwnerGroupSchema,
  userRoleUpdateSchema,
  type UserRoleUpdateInput,
} from '@repo/validation';
import { requireApiRole } from '@/lib/auth';
import { createSupabaseAdmin, createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';
import type { ActionResult } from './guests';

export async function updateUserRoleAction(raw: UserRoleUpdateInput): Promise<ActionResult> {
  const auth = await requireApiRole(['SUPER_ADMIN']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = userRoleUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data peran tidak valid.' };
  }

  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc('update_user_role_and_groups', {
    p_target_user_id: parsed.data.userId,
    p_wedding_slug: getWeddingSlug(),
    p_role: parsed.data.role,
    p_is_active: parsed.data.isActive,
    p_owner_groups: parsed.data.role === 'GUEST_MANAGER' ? parsed.data.ownerGroups : [],
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/users');
  revalidatePath('/activity');
  return { ok: true };
}

const createLocalStaffSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Format email tidak valid').max(160),
    fullName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter')
      .max(128, 'Kata sandi maksimal 128 karakter'),
    role: cmsRoleSchema,
    ownerGroups: z.array(guestOwnerGroupSchema).default([]),
  })
  .refine((d) => d.role !== 'GUEST_MANAGER' || d.ownerGroups.length > 0, {
    message: 'Pengelola Tamu harus memiliki minimal 1 grup kepemilikan.',
    path: ['ownerGroups'],
  });

export type CreateLocalStaffInput = z.infer<typeof createLocalStaffSchema>;

export async function createLocalStaffAction(
  raw: CreateLocalStaffInput,
): Promise<ActionResult<{ id: string }>> {
  const auth = await requireApiRole(['SUPER_ADMIN']);
  if ('error' in auth) return { ok: false, error: auth.error };

  const parsed = createLocalStaffSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data staf tidak valid.' };
  }

  const { email, fullName, password, role, ownerGroups } = parsed.data;
  const admin = createSupabaseAdmin();
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (createErr || !created.user) {
    return { ok: false, error: `Gagal membuat akun lokal: ${createErr?.message ?? 'Error'}` };
  }

  const weddingSlug = getWeddingSlug();
  const { error: profileErr } = await admin
    .from('user_profiles')
    .upsert({
      id: created.user.id,
      email,
      full_name: fullName,
      role,
      is_active: true,
    });

  if (profileErr) {
    return { ok: false, error: `Akun dibuat tetapi profil gagal disimpan: ${profileErr.message}` };
  }

  if (role === 'GUEST_MANAGER' && ownerGroups.length > 0) {
    await admin.from('user_owner_group_assignments').insert(
      ownerGroups.map((og) => ({
        user_id: created.user!.id,
        wedding_slug: weddingSlug,
        owner_group: og,
      })),
    );
  }

  const supabase = await createSupabaseServer();
  await supabase.rpc('log_cms_activity', {
    p_wedding_slug: weddingSlug,
    p_action: 'user.created',
    p_entity_type: 'user_profile',
    p_entity_id: created.user.id,
    p_owner_group: null,
    p_summary: `Membuat akun staf lokal ${email} (${role})`,
    p_metadata: { role, owner_groups: role === 'GUEST_MANAGER' ? ownerGroups : [] },
  });

  revalidatePath('/users');
  revalidatePath('/activity');
  return { ok: true, data: { id: created.user.id } };
}
