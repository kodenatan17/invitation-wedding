import { parseGuestName } from '@repo/utils';
import { getWeddingContent } from '@/lib/wedding-store';
import { DeviceGate } from '@/features/experience/DeviceGate';

interface HomePageProps {
  searchParams: Promise<{ to?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const guestName = parseGuestName(params.to);
  const content = await getWeddingContent();

  return <DeviceGate content={content} guestName={guestName} />;
}
