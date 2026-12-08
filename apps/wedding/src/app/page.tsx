import { resolveInvitationTokenFromSupabase } from '@repo/database';
import { parseGuestName } from '@repo/utils';
import { getWeddingContent } from '@/lib/wedding-store';
import { DeviceGate } from '@/features/experience/DeviceGate';

interface HomePageProps {
  searchParams: Promise<{
    to?: string | string[];
    inv?: string | string[];
  }>;
}

function firstParam(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

/** `?inv=<token>` resolves a CMS invitation (salutation + display name); `?to=` stays a plain name */
export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const invToken = firstParam(params.inv);
  const [resolved, content] = await Promise.all([
    invToken ? resolveInvitationTokenFromSupabase(invToken) : Promise.resolve(null),
    getWeddingContent(),
  ]);

  let guestName = parseGuestName(params.to);
  if (resolved) {
    const salutation = (resolved.salutation ?? '').trim();
    const full =
      salutation && !resolved.displayName.toLowerCase().startsWith(salutation.toLowerCase())
        ? `${salutation} ${resolved.displayName}`
        : resolved.displayName;
    guestName = parseGuestName(full);
  }

  return <DeviceGate content={content} guestName={guestName} />;
}
