import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AttendanceStatus,
  EventSessionAccess,
  InvitationTier,
  ResolvedInvitation,
  RsvpEntry,
  WeddingContent,
} from '@repo/types';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
}

function readEnv(name: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[name];
}

export function isSupabaseConfigured(): boolean {
  return Boolean(readEnv('NEXT_PUBLIC_SUPABASE_URL') && readEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'));
}

export function createSupabaseServerClient(): SupabaseClient | null {
  const url = readEnv('NEXT_PUBLIC_SUPABASE_URL');
  const key = readEnv('SUPABASE_SERVICE_ROLE_KEY') ?? readEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

interface RsvpRow {
  id: string;
  wedding_slug: string;
  name: string;
  attendance: AttendanceStatus;
  guest_count: number;
  message: string;
  created_at: string;
}

function mapRsvpRow(row: RsvpRow): RsvpEntry {
  return {
    id: row.id,
    weddingSlug: row.wedding_slug,
    name: row.name,
    attendance: row.attendance,
    guestCount: row.guest_count,
    message: row.message,
    createdAt: row.created_at,
  };
}

/**
 * Fetches RSVP guestbook entries from Supabase when configured.
 * Returns null when Supabase env vars are not yet connected so the caller
 * can use its local fallback gracefully during development.
 */
export async function fetchRsvpsFromSupabase(
  weddingSlug: string,
  limit = 60,
): Promise<RsvpEntry[] | null> {
  const client = createSupabaseServerClient();
  if (!client) return null;

  const { data, error } = await client
    .from('rsvps')
    .select('id, wedding_slug, name, attendance, guest_count, message, created_at')
    .eq('wedding_slug', weddingSlug)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Supabase fetchRsvps error: ${error.message}`);
  }
  return ((data ?? []) as RsvpRow[]).map(mapRsvpRow);
}

export async function insertRsvpToSupabase(input: {
  weddingSlug: string;
  name: string;
  attendance: AttendanceStatus;
  guestCount: number;
  message: string;
}): Promise<RsvpEntry | null> {
  const client = createSupabaseServerClient();
  if (!client) return null;

  const { data, error } = await client
    .from('rsvps')
    .insert({
      wedding_slug: input.weddingSlug,
      name: input.name,
      attendance: input.attendance,
      guest_count: input.guestCount,
      message: input.message,
    })
    .select('id, wedding_slug, name, attendance, guest_count, message, created_at')
    .single();

  if (error) {
    throw new Error(`Supabase insertRsvp error: ${error.message}`);
  }
  return mapRsvpRow(data as RsvpRow);
}

/**
 * Loads wedding JSON payload from `weddings.content` table (managed by CMS)
 * and merges over `fallback` when available.
 */
export async function fetchWeddingContentFromSupabase(
  slug: string,
  fallback: WeddingContent,
): Promise<WeddingContent> {
  const client = createSupabaseServerClient();
  if (!client) return fallback;

  try {
    const { data, error } = await client
      .from('weddings')
      .select('content')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();

    if (error || !data?.content) {
      return fallback;
    }
    return {
      ...fallback,
      ...(data.content as Partial<WeddingContent>),
      slug,
    };
  } catch {
    return fallback;
  }
}

interface ResolvedInvitationRow {
  wedding_slug: string;
  slug: string;
  salutation: string | null;
  display_name: string;
  companion_label: string | null;
  max_guests: number;
  session_access: EventSessionAccess;
  tier: InvitationTier;
}

/**
 * Safely resolves a personalized invitation token via SECURITY DEFINER RPC.
 * Uses anon key so only explicitly whitelisted non-sensitive display fields are accessible.
 * Read-only in Milestone A (open tracking deferred to future milestone).
 */
export async function resolveInvitationTokenFromSupabase(
  rawToken: string | null | undefined,
): Promise<ResolvedInvitation | null> {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const token = rawToken.trim();
  if (!/^[A-Za-z0-9_-]{22,96}$/.test(token)) return null;

  const url = readEnv('NEXT_PUBLIC_SUPABASE_URL');
  const anonKey = readEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  if (!url || !anonKey) return null;

  try {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.rpc('resolve_invitation_by_token', {
      p_token: token,
    });
    if (error || !Array.isArray(data) || data.length === 0) return null;
    const row = data[0] as ResolvedInvitationRow;
    return {
      weddingSlug: row.wedding_slug,
      slug: row.slug,
      salutation: row.salutation,
      displayName: row.display_name,
      companionLabel: row.companion_label,
      maxGuests: row.max_guests,
      sessionAccess: row.session_access,
      tier: row.tier,
    };
  } catch {
    return null;
  }
}
