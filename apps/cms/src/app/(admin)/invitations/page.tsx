import { requirePageRole } from '@/lib/auth';
import { fetchGuestsPage } from '@/lib/queries';
import { getWeddingAppUrl } from '@/lib/utils';
import { InvitationsManager } from '@/components/invitations-manager';

export const dynamic = 'force-dynamic';

export default async function InvitationsPage() {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  const initialData = await fetchGuestsPage({
    page: 1,
    pageSize: 25,
    sortBy: 'display_name',
    sortDir: 'asc',
  });

  return (
    <InvitationsManager
      profile={profile}
      initialData={initialData}
      weddingAppUrl={getWeddingAppUrl()}
    />
  );
}
