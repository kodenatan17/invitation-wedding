'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { loginSchema } from '@repo/validation';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';

export interface AuthActionResult {
  error?: string;
  redirectTo?: string;
}

export async function signInAction(input: {
  email: string;
  password: string;
  next?: string;
}): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Email atau kata sandi tidak valid.' };
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: 'Email atau kata sandi salah. Periksa kembali kredensial Anda.' };
  }

  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('id, role, is_active')
    .eq('id', data.user.id)
    .maybeSingle<{ id: string; role: string; is_active: boolean }>();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return { error: 'Profil staf tidak ditemukan. Hubungi Super Admin.' };
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    return { error: 'Akun Anda sedang dinonaktifkan. Hubungi Super Admin.' };
  }

  try {
    await supabase.rpc('log_cms_activity', {
      p_wedding_slug: getWeddingSlug(),
      p_action: 'auth.login',
      p_entity_type: 'session',
      p_entity_id: data.user.id,
      p_owner_group: null,
      p_summary: `Masuk ke Wedding CMS sebagai ${profile.role}`,
      p_metadata: { role: profile.role },
    });
  } catch {
    // Do not block sign-in if audit write fails
  }

  revalidatePath('/', 'layout');

  const safeNext =
    typeof input.next === 'string' &&
    input.next.startsWith('/') &&
    !input.next.startsWith('//') &&
    input.next !== '/login'
      ? input.next
      : null;

  if (profile.role === 'RECEPTIONIST') {
    return { redirectTo: '/receptionist' };
  }
  return { redirectTo: safeNext ?? '/' };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    try {
      await supabase.rpc('log_cms_activity', {
        p_wedding_slug: getWeddingSlug(),
        p_action: 'auth.logout',
        p_entity_type: 'session',
        p_entity_id: user.id,
        p_owner_group: null,
        p_summary: 'Keluar dari Wedding CMS',
        p_metadata: {},
      });
    } catch {
      // Ignore audit failure during sign-out
    }
  }

  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}
