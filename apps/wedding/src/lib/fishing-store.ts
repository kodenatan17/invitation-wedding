import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { createSupabaseServerClient } from '@repo/database';
import { defaultWeddingContent } from '@/content/wedding';
import {
  FISHING_LIMITS,
  isFishingPondId,
  isPlausibleFish,
  pickLeaderboard,
  rollFish,
  type FishingPondId,
  type FishLeaderboardEntry,
  type FishRarity,
  type RolledFish,
} from './fishing';

/**
 * Fish are rolled on the server at cast time and handed out as a signed ticket.
 * Only a valid, unused, not-too-fast ticket can be turned into a leaderboard row,
 * so a guest cannot invent a 50 kg legendary from the browser console.
 */

const globalForFishing = globalThis as unknown as {
  __fishingSecret?: string;
  __fishingCatches?: Array<FishLeaderboardEntry & { guestCode: string | null }>;
  __fishingUsed?: Set<string>;
  __fishingRate?: Map<string, number[]>;
};

function ticketSecret(): string {
  const configured = process.env.FISHING_TICKET_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (configured) return configured;
  // Local dev without Supabase: one secret per server process is enough (memory board too)
  if (!globalForFishing.__fishingSecret) globalForFishing.__fishingSecret = randomBytes(32).toString('hex');
  return globalForFishing.__fishingSecret;
}

export interface TicketPayload extends RolledFish {
  id: string;
  pondId: FishingPondId;
  issuedAt: number;
}

function sign(body: string): string {
  return createHmac('sha256', ticketSecret()).update(body).digest('base64url');
}

export function issueTicket(fish: RolledFish, pondId: FishingPondId, now = Date.now()): string {
  const payload: TicketPayload = { id: randomUUID(), pondId, issuedAt: now, ...fish };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

export type TicketCheck =
  | { ok: true; payload: TicketPayload }
  | { ok: false; reason: 'invalid' | 'too-fast' | 'expired' };

export function verifyTicket(ticket: unknown, now = Date.now()): TicketCheck {
  if (typeof ticket !== 'string' || ticket.length > 600) return { ok: false, reason: 'invalid' };
  const [body, sig] = ticket.split('.');
  if (!body || !sig) return { ok: false, reason: 'invalid' };
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, reason: 'invalid' };

  let payload: TicketPayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TicketPayload;
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (
    typeof payload.id !== 'string' ||
    typeof payload.issuedAt !== 'number' ||
    !isFishingPondId(payload.pondId) ||
    !isPlausibleFish(payload)
  ) {
    return { ok: false, reason: 'invalid' };
  }
  const age = now - payload.issuedAt;
  if (age < FISHING_LIMITS.minFightMs) return { ok: false, reason: 'too-fast' };
  if (age > FISHING_LIMITS.ticketTtlMs) return { ok: false, reason: 'expired' };
  return { ok: true, payload };
}

/** Server-side roll using the platform CSPRNG */
export function serverRollFish(pondId: FishingPondId): RolledFish {
  return rollFish(() => randomInt(0, 1_000_000_000) / 1_000_000_000, pondId);
}

/* ------------------------------------------------------------------ */

interface CatchRow {
  id: string;
  guest_name: string;
  guest_code: string | null;
  species_id: string;
  rarity: FishRarity;
  weight_grams: number;
  pond_id: FishingPondId;
  created_at: string;
}

function rowToEntry(row: CatchRow): FishLeaderboardEntry & { guestCode: string | null } {
  return {
    id: row.id,
    guestName: row.guest_name,
    guestCode: row.guest_code,
    speciesId: row.species_id,
    rarity: row.rarity,
    weightGrams: row.weight_grams,
    pondId: row.pond_id,
    createdAt: row.created_at,
  };
}

function memoryCatches() {
  if (!globalForFishing.__fishingCatches) globalForFishing.__fishingCatches = [];
  if (!globalForFishing.__fishingUsed) globalForFishing.__fishingUsed = new Set();
  return { catches: globalForFishing.__fishingCatches, used: globalForFishing.__fishingUsed };
}

export async function listLeaderboard(
  slug = defaultWeddingContent.slug,
): Promise<{ entries: FishLeaderboardEntry[]; totalCatches: number; source: 'supabase' | 'memory' }> {
  const client = createSupabaseServerClient();
  if (!client) {
    const { catches } = memoryCatches();
    const sorted = [...catches].sort((a, b) => b.weightGrams - a.weightGrams);
    return { entries: pickLeaderboard(sorted), totalCatches: catches.length, source: 'memory' };
  }

  const [{ data, error }, countRes] = await Promise.all([
    client
      .from('fishing_catches')
      .select('id, guest_name, guest_code, species_id, rarity, weight_grams, pond_id, created_at')
      .eq('wedding_slug', slug)
      .eq('is_hidden', false)
      .order('weight_grams', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(FISHING_LIMITS.leaderboardScan),
    client
      .from('fishing_catches')
      .select('id', { count: 'exact', head: true })
      .eq('wedding_slug', slug)
      .eq('is_hidden', false),
  ]);
  if (error) throw new Error(`Supabase listLeaderboard error: ${error.message}`);
  return {
    entries: pickLeaderboard(((data ?? []) as CatchRow[]).map(rowToEntry)),
    totalCatches: countRes.count ?? 0,
    source: 'supabase',
  };
}

export type SaveCatchResult =
  | { ok: true; entry: FishLeaderboardEntry; rank: number | null; source: 'supabase' | 'memory' }
  | { ok: false; reason: 'duplicate' };

export async function saveCatch(input: {
  slug?: string;
  ticket: TicketPayload;
  guestName: string;
  guestCode: string | null;
}): Promise<SaveCatchResult> {
  const slug = input.slug ?? defaultWeddingContent.slug;
  const client = createSupabaseServerClient();
  const t = input.ticket;

  let entry: FishLeaderboardEntry;
  let source: 'supabase' | 'memory';

  if (!client) {
    const { catches, used } = memoryCatches();
    if (used.has(t.id)) return { ok: false, reason: 'duplicate' };
    used.add(t.id);
    const row = {
      id: t.id,
      guestName: input.guestName,
      guestCode: input.guestCode,
      speciesId: t.speciesId,
      rarity: t.rarity,
      weightGrams: t.weightGrams,
      pondId: t.pondId,
      createdAt: new Date().toISOString(),
    };
    catches.push(row);
    if (catches.length > 2000) catches.splice(0, catches.length - 2000);
    const { guestCode: _omit, ...rest } = row;
    void _omit;
    entry = rest;
    source = 'memory';
  } else {
    const { data, error } = await client
      .from('fishing_catches')
      .insert({
        id: t.id,
        wedding_slug: slug,
        guest_name: input.guestName,
        guest_code: input.guestCode,
        species_id: t.speciesId,
        rarity: t.rarity,
        weight_grams: t.weightGrams,
        pond_id: t.pondId,
      })
      .select('id, guest_name, guest_code, species_id, rarity, weight_grams, pond_id, created_at')
      .single();
    if (error) {
      // 23505 = unique_violation: this ticket was already redeemed
      if (error.code === '23505') return { ok: false, reason: 'duplicate' };
      throw new Error(`Supabase insert catch error: ${error.message}`);
    }
    const { guestCode: _omit, ...rest } = rowToEntry(data as CatchRow);
    void _omit;
    entry = rest;
    source = 'supabase';
  }

  const { entries } = await listLeaderboard(slug);
  const idx = entries.findIndex((e) => e.id === entry.id);
  return { ok: true, entry, rank: idx >= 0 ? idx + 1 : null, source };
}

/* ------------------------------------------------------------------ */

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_CASTS = 20;

/** At most 20 casts per IP per minute (a real cast cycle takes ≥ 4 s) */
export function checkCastRateLimit(ipKey: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
  if (!globalForFishing.__fishingRate) globalForFishing.__fishingRate = new Map();
  const map = globalForFishing.__fishingRate;
  const recent = (map.get(ipKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_CASTS) {
    map.set(ipKey, recent);
    const oldest = recent[0] ?? now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)) };
  }
  recent.push(now);
  map.set(ipKey, recent);
  return { allowed: true, retryAfterSec: 0 };
}

/** Test helper: forget the in-memory board, used tickets and rate windows */
export function __resetFishingMemory(): void {
  globalForFishing.__fishingCatches = [];
  globalForFishing.__fishingUsed = new Set();
  globalForFishing.__fishingRate = new Map();
}
