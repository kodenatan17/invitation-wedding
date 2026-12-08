import { requirePageRole } from '@/lib/auth';
import { fetchGuestCategories, fetchGuestsPage } from '@/lib/queries';
import { getWeddingAppUrl } from '@/lib/utils';
import { GuestsManager } from '@/components/guests-manager';

export const dynamic = 'force-dynamic';

export default async function GuestsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; archived?: string }>;
}) {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  const params = await searchParams;
  const initialArchived = params.archived === '1' || params.archived === 'true';

  const [categories, initialData] = await Promise.all([
    fetchGuestCategories(false),
    fetchGuestsPage({ page: 1, pageSize: 25, archived: initialArchived }),
  ]);

  return (
    <GuestsManager
      profile={profile}
      categories={categories}
      initialData={initialData}
      weddingAppUrl={getWeddingAppUrl()}
      initialOpenNew={params.new === '1'}
      initialArchived={initialArchived}
    />
  );
}
