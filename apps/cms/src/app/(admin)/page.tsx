import { requirePageRole } from '@/lib/auth';
import { fetchActivityLogs, fetchDashboardSummary } from '@/lib/queries';
import { DashboardView } from '@/components/dashboard-view';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  const [summary, activity] = await Promise.all([
    fetchDashboardSummary(),
    fetchActivityLogs({ page: 1, pageSize: 8 }),
  ]);

  return (
    <DashboardView
      profile={profile}
      summary={summary}
      recentActivity={activity.items}
    />
  );
}
