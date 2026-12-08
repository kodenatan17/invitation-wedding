import type { CmsRole, GuestOwnerGroup, UserProfile } from '@repo/types';
import { OWNER_GROUPS } from '@repo/utils';
import { requirePageRole } from '@/lib/auth';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getWeddingSlug } from '@/lib/utils';
import { UsersManager } from '@/components/users-manager';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const current = await requirePageRole(['SUPER_ADMIN']);
  const supabase = await createSupabaseServer();
  const weddingSlug = getWeddingSlug();

  const [profilesRes, assignmentsRes] = await Promise.all([
    supabase
      .from('user_profiles')
      .select('id, email, full_name, role, is_active, created_at, updated_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('user_owner_group_assignments')
      .select('user_id, owner_group')
      .eq('wedding_slug', weddingSlug),
  ]);

  const byUser = new Map<string, GuestOwnerGroup[]>();
  for (const row of assignmentsRes.data ?? []) {
    const uid = row.user_id as string;
    const og = row.owner_group as GuestOwnerGroup;
    const list = byUser.get(uid) ?? [];
    list.push(og);
    byUser.set(uid, list);
  }

  const users: UserProfile[] = (profilesRes.data ?? []).map((p) => {
    const role = p.role as CmsRole;
    return {
      id: p.id as string,
      email: p.email as string,
      fullName: p.full_name as string,
      role,
      isActive: Boolean(p.is_active),
      assignedOwnerGroups:
        role === 'SUPER_ADMIN' ? [...OWNER_GROUPS] : (byUser.get(p.id as string) ?? []),
      createdAt: p.created_at as string,
      updatedAt: p.updated_at as string,
    };
  });

  return <UsersManager currentUserId={current.id} users={users} />;
}
