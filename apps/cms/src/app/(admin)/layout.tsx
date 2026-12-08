import { requirePageRole } from '@/lib/auth';
import { getWeddingAppUrl } from '@/lib/utils';
import { AppShell } from '@/components/app-shell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);

  return (
    <AppShell profile={profile} weddingAppUrl={getWeddingAppUrl()}>
      {children}
    </AppShell>
  );
}
