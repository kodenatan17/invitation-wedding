import { requirePageRole } from '@/lib/auth';
import { fetchImportBatches } from '@/lib/queries';
import { ImportExportManager } from '@/components/import-export-manager';

export const dynamic = 'force-dynamic';

export default async function ImportExportPage() {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  const batches = await fetchImportBatches(20);

  return <ImportExportManager profile={profile} initialBatches={batches} />;
}
