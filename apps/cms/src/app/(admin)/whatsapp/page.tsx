import { requirePageRole } from '@/lib/auth';
import {
  fetchDistributionLogs,
  fetchGuestsPage,
  fetchWaMeDailyProgress,
  fetchWhatsappTemplates,
} from '@/lib/queries';
import { getWeddingAppUrl, isWhatsappSimulationOnly } from '@/lib/utils';
import { WhatsappManager } from '@/components/whatsapp-manager';

export const dynamic = 'force-dynamic';

export default async function WhatsappPage() {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  const [templates, unsentPage, guestsPage, logsRes, progress] = await Promise.all([
    fetchWhatsappTemplates(),
    fetchGuestsPage({
      page: 1,
      pageSize: 60,
      unsentOnly: true,
      sortBy: 'display_name',
      sortDir: 'asc',
    }),
    fetchGuestsPage({ page: 1, pageSize: 40, sortBy: 'display_name', sortDir: 'asc' }),
    fetchDistributionLogs(80, 1),
    fetchWaMeDailyProgress(),
  ]);

  return (
    <WhatsappManager
      profile={profile}
      initialTemplates={templates}
      initialQueueGuests={unsentPage.items}
      initialTotalUnsent={unsentPage.totalInvitations}
      initialProgress={progress}
      initialGuests={guestsPage.items}
      initialLogs={logsRes.items}
      weddingAppUrl={getWeddingAppUrl()}
      isSimulationOnly={isWhatsappSimulationOnly()}
    />
  );
}
