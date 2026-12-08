/** Query params that keep their meaning when an old `/world-preview` link lands on `/` */
const CARRIED_PARAMS = ['to', 'g', 'max', 'inv', 'view', 'mode', 'theme', 'room'] as const;

/**
 * Builds the `/` URL an old `/world-preview?...` link redirects to, carrying the guest and view
 * params (first value only). Unknown params are dropped.
 */
export function buildHomeRedirect(
  params: Record<string, string | string[] | undefined>,
): string {
  const query = new URLSearchParams();
  for (const key of CARRIED_PARAMS) {
    const raw = params[key];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value === 'string' && value.length > 0) query.set(key, value.slice(0, 200));
  }
  const qs = query.toString();
  return qs ? `/?${qs}` : '/';
}
