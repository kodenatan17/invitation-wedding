import { redirect } from 'next/navigation';
import { buildHomeRedirect } from '@/lib/world-redirect';

interface WorldPreviewPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * The 3D world now opens directly at `/` (desktop/tablet). Old `/world-preview` links keep working:
 * they redirect to `/` with the guest params (`to`, `g`, `max`, `inv`, `view`, …) carried over.
 */
export default async function WorldPreviewPage({ searchParams }: WorldPreviewPageProps) {
  redirect(buildHomeRedirect(await searchParams));
}
