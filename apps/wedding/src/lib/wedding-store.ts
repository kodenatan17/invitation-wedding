import { fetchRsvpsFromSupabase, fetchWeddingContentFromSupabase, insertRsvpToSupabase } from '@repo/database';
import type { AttendanceStatus, RsvpEntry, WeddingContent } from '@repo/types';
import { defaultWeddingContent } from '@/content/wedding';

export async function getWeddingContent(): Promise<WeddingContent> {
  return fetchWeddingContentFromSupabase(defaultWeddingContent.slug, defaultWeddingContent);
}

/**
 * In-memory RSVP store used only when Supabase env vars are not yet connected.
 * Keeps local dev and preview reviews interactive without failing on missing DB creds.
 */
const seedWishes: RsvpEntry[] = [
  {
    id: 'seed-1',
    weddingSlug: defaultWeddingContent.slug,
    name: 'Ayu & Dimas',
    attendance: 'hadir',
    guestCount: 2,
    message:
      'Barakallahu lakuma wa baraka ‘alaikuma! Semoga Ferry & Nurul menjadi keluarga sakinah, mawaddah, warahmah sampai akhir hayat.',
    createdAt: '2026-12-06T10:30:00+07:00',
  },
  {
    id: 'seed-2',
    weddingSlug: defaultWeddingContent.slug,
    name: 'Rizky Ramadhan',
    attendance: 'hadir',
    guestCount: 1,
    message:
      'Selamat menempuh hidup baru Mas Ferry & Mbak Nurul! Lancar semuanya sampai hari H, insyaAllah siap hadir.',
    createdAt: '2026-12-06T14:15:00+07:00',
  },
  {
    id: 'seed-3',
    weddingSlug: defaultWeddingContent.slug,
    name: 'Tante Sari Sekeluarga',
    attendance: 'ragu',
    guestCount: 3,
    message:
      'MasyaAllah indahnya adat Jawanya. Semoga selalu dilimpahkan berkah, kebahagiaan, dan keturunan yang sholeh-sholehah.',
    createdAt: '2026-12-07T08:05:00+07:00',
  },
];

const globalForRsvp = globalThis as unknown as {
  __weddingFallbackRsvps?: RsvpEntry[];
  __weddingRateLimit?: Map<string, number[]>;
};

function getMemoryStore(): RsvpEntry[] {
  if (!globalForRsvp.__weddingFallbackRsvps) {
    globalForRsvp.__weddingFallbackRsvps = [...seedWishes];
  }
  return globalForRsvp.__weddingFallbackRsvps;
}

export async function listRsvps(slug = defaultWeddingContent.slug): Promise<{
  entries: RsvpEntry[];
  source: 'supabase' | 'memory';
}> {
  const fromDb = await fetchRsvpsFromSupabase(slug, 60);
  if (fromDb !== null) {
    return { entries: fromDb, source: 'supabase' };
  }
  return { entries: getMemoryStore(), source: 'memory' };
}

export async function createRsvp(input: {
  weddingSlug?: string;
  name: string;
  attendance: AttendanceStatus;
  guestCount: number;
  message: string;
}): Promise<{ entry: RsvpEntry; source: 'supabase' | 'memory' }> {
  const slug = input.weddingSlug ?? defaultWeddingContent.slug;
  const fromDb = await insertRsvpToSupabase({
    weddingSlug: slug,
    name: input.name,
    attendance: input.attendance,
    guestCount: input.guestCount,
    message: input.message,
  });
  if (fromDb !== null) {
    return { entry: fromDb, source: 'supabase' };
  }
  const created: RsvpEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    weddingSlug: slug,
    name: input.name,
    attendance: input.attendance,
    guestCount: input.guestCount,
    message: input.message,
    createdAt: new Date().toISOString(),
  };
  const store = getMemoryStore();
  store.unshift(created);
  if (store.length > 100) {
    store.length = 100;
  }
  return { entry: created, source: 'memory' };
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 5;

export function checkRateLimit(ipKey: string): { allowed: boolean; retryAfterSec: number } {
  if (!globalForRsvp.__weddingRateLimit) {
    globalForRsvp.__weddingRateLimit = new Map<string, number[]>();
  }
  const map = globalForRsvp.__weddingRateLimit;
  const now = Date.now();
  const timestamps = (map.get(ipKey) ?? []).filter((ts) => now - ts < WINDOW_MS);

  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    map.set(ipKey, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  map.set(ipKey, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}
