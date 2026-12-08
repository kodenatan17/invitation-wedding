import type { FishLeaderboardEntry, FishingPondId, RolledFish } from '@/lib/fishing';

export interface CastResponse {
  ticket: string;
  fish: RolledFish;
}

export async function requestCast(pondId: FishingPondId, signal?: AbortSignal): Promise<CastResponse> {
  const res = await fetch('/api/fishing/cast', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pondId }),
    signal,
  });
  const json = (await res.json().catch(() => ({}))) as Partial<CastResponse> & { error?: string };
  if (!res.ok || !json.ticket || !json.fish) throw new Error(json.error ?? 'Gagal melempar kail.');
  return { ticket: json.ticket, fish: json.fish };
}

export async function submitCatch(input: {
  ticket: string;
  guestName: string;
  guestCode: string | null;
}): Promise<{ entry: FishLeaderboardEntry; rank: number | null }> {
  const res = await fetch('/api/fishing/catch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, website: '' }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    entry?: FishLeaderboardEntry;
    rank?: number | null;
    error?: string;
  };
  if (!res.ok || !json.entry) throw new Error(json.error ?? 'Gagal mencatat tangkapan.');
  return { entry: json.entry, rank: json.rank ?? null };
}

export async function fetchLeaderboard(): Promise<{ entries: FishLeaderboardEntry[]; totalCatches: number }> {
  const res = await fetch('/api/fishing', { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat papan peringkat.');
  const json = (await res.json()) as { entries?: FishLeaderboardEntry[]; totalCatches?: number };
  return {
    entries: Array.isArray(json.entries) ? json.entries : [],
    totalCatches: typeof json.totalCatches === 'number' ? json.totalCatches : 0,
  };
}
