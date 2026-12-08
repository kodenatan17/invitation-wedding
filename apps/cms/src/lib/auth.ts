import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { CmsRole, GuestOwnerGroup, UserProfile } from '@repo/types';
import { OWNER_GROUPS } from '@repo/utils';
import { createSupabaseServer } from './supabase/server';
import { getWeddingSlug } from './utils';

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: CmsRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface AssignmentRow {
  owner_group: GuestOwnerGroup;
}

/**
 * Loads the authenticated user via `supabase.auth.getUser()` (server-verified against Auth)
 * together with their `user_profiles` record and assigned `owner_group`s.
 */
export const getCurrentUserProfile = cache(async (): Promise<UserProfile | null> => {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('id, email, full_name, role, is_active, created_at, updated_at')
    .eq('id', user.id)
    .maybeSingle<ProfileRow>();

  if (profileError || !profile || !profile.is_active) return null;

  let assignedOwnerGroups: GuestOwnerGroup[] = [];
  if (profile.role === 'SUPER_ADMIN') {
    assignedOwnerGroups = [...OWNER_GROUPS];
  } else if (profile.role === 'GUEST_MANAGER') {
    const { data: assignments } = await supabase
      .from('user_owner_group_assignments')
      .select('owner_group')
      .eq('user_id', user.id)
      .eq('wedding_slug', getWeddingSlug())
      .returns<AssignmentRow[]>();
    assignedOwnerGroups = (assignments ?? []).map((a) => a.owner_group);
  }

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
    isActive: profile.is_active,
    assignedOwnerGroups,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
});

export async function requireAuthenticatedProfile(): Promise<UserProfile> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    redirect('/login');
  }
  return profile;
}

export async function requirePageRole(allowed: CmsRole[]): Promise<UserProfile> {
  const profile = await requireAuthenticatedProfile();
  if (!allowed.includes(profile.role)) {
    if (profile.role === 'RECEPTIONIST') {
      redirect('/receptionist');
    }
    redirect('/');
  }
  return profile;
}

export async function requireApiRole(
  allowed: CmsRole[],
): Promise<{ profile: UserProfile } | { error: string; status: 401 | 403 }> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return { error: 'Sesi tidak valid atau belum masuk.', status: 401 };
  }
  if (!allowed.includes(profile.role)) {
    return { error: 'Anda tidak memiliki izin untuk mengakses fitur ini.', status: 403 };
  }
  return { profile };
}

export function canAccessOwnerGroup(profile: UserProfile, group: GuestOwnerGroup): boolean {
  if (profile.role === 'SUPER_ADMIN') return true;
  if (profile.role === 'GUEST_MANAGER') {
    return profile.assignedOwnerGroups.includes(group);
  }
  return false;
}
