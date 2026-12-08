import { resolveInvitationTokenFromSupabase } from '@repo/database';
import { parseGuestName } from '@repo/utils';
import { getWeddingContent } from '@/lib/wedding-store';
import { DeviceGate } from '@/features/experience/DeviceGate';

interface HomePageProps {
  searchParams: Promise<{
    to?: string | string[];
    g?: string | string[];
    max?: string | string[];
    inv?: string | string[];
  }>;
}

function firstParam(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

/**
 * Desktop/tablet open the 3D world directly; mobile opens 2D (3D on request).
 * Without `?to=` / `?g=` / `?inv=` the guest is "Tamu Undangan" (DEFAULT_GUEST_NAME).
 */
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
  const guestCode = firstParam(params.g) ?? resolved?.slug;
  const maxParam =
    firstParam(params.max) ??
    (resolved ? String(Math.max(1, Math.min(5, resolved.maxGuests))) : undefined);

  return (
    <DeviceGate
      content={content}
      guestName={guestName}
      guestCode={guestCode}
      maxParam={maxParam}
    />
  );
}
