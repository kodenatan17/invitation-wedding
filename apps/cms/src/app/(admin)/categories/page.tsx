import { requirePageRole } from '@/lib/auth';
import { fetchDashboardSummary, fetchGuestCategories } from '@/lib/queries';
import { CategoriesManager } from '@/components/categories-manager';

export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  const [categories, summary] = await Promise.all([
    fetchGuestCategories(true),
    fetchDashboardSummary(),
  ]);

  const countsByCategory: Record<string, { invitations: number; pax: number }> = {};
  for (const row of summary.by_category) {
    if (row.category_id) {
      countsByCategory[row.category_id] = {
        invitations: Number(row.invitations),
        pax: Number(row.pax),
      };
    }
  }

  return (
    <CategoriesManager
      profile={profile}
      initialCategories={categories}
      countsByCategory={countsByCategory}
    />
  );
}
