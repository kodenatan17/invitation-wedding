import type { AttendanceStatus } from '@repo/types';
import { parseGuestName } from '@repo/utils';

export interface GuestInviteProfile {
  /** Unique invite code from ?g= (or synthesized key from ?to=) */
  code: string;
  /** Full invitation display label, e.g. "Raka & Pasangan" */
  displayName: string;
  /** Primary guest first/short name, e.g. "Raka" */
  primaryName: string;
  /** Companion label when maxGuests >= 2, e.g. "Pasangan" / "Suami" / "Keluarga" */
  companionLabel: string | null;
  /** Server/invite quota of allowed guests (1..5) */
  maxGuests: number;
  groupLabel?: string;
  /** True if matched from a known mock/CMS invite record */
  isVerifiedInvite: boolean;
}

export interface GuestConfirmationRecord {
  code: string;
  displayName: string;
  attendance: AttendanceStatus;
  /** Clamped between 0 (tidak_hadir) or 1..maxGuests */
  guestCount: number;
  /** Human-readable choice, e.g. "Sendiri (Raka saja)" or "Berdua (Raka & Pasangan)" */
  partyLabel: string;
  note: string;
  confirmedAt: string;
  /** First time this invite link was opened — recorded once (mirrors WHERE opened_at IS NULL) */
  firstOpenedAt: string;
  storageMode: 'local-preview' | 'supabase';
}

/**
 * Local mock guest directory for Phase 1 testing before CMS/Supabase env is wired.
 * Test URLs:
 * - /world-preview?g=raka-pasangan
 * - /world-preview?g=dina-pasangan
 * - /world-preview?g=andi-solo
 * - /world-preview?g=keluarga-budi
 */
export const MOCK_GUEST_INVITES: Record<string, GuestInviteProfile> = {
  'raka-pasangan': {
    code: 'raka-pasangan',
    displayName: 'Raka & Pasangan',
    primaryName: 'Raka',
    companionLabel: 'Pasangan',
    maxGuests: 2,
    groupLabel: 'Sahabat Mempelai Pria',
    isVerifiedInvite: true,
  },
  'dina-pasangan': {
    code: 'dina-pasangan',
    displayName: 'Dina & Suami',
    primaryName: 'Dina',
    companionLabel: 'Suami',
    maxGuests: 2,
    groupLabel: 'Sahabat Mempelai Wanita',
    isVerifiedInvite: true,
  },
  'andi-solo': {
    code: 'andi-solo',
    displayName: 'Andi Pratama',
    primaryName: 'Andi',
    companionLabel: null,
    maxGuests: 1,
    groupLabel: 'Rekan Kantor',
    isVerifiedInvite: true,
  },
  'keluarga-budi': {
    code: 'keluarga-budi',
    displayName: 'Bapak Budi Sekeluarga',
    primaryName: 'Bapak Budi',
    companionLabel: 'Keluarga',
    maxGuests: 4,
    groupLabel: 'Keluarga Besar',
    isVerifiedInvite: true,
  },
};

function sanitizeCode(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 48);
}

function clampQuota(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(5, Math.round(n)));
}

/**
 * Resolves a guest invitation profile from URL query params (`?g=`, `?to=`, `?max=`).
 * - `?g=<code>` checks verified invite records (local mock in Phase 1).
 * - `?to=<name>` safely sanitizes text, detects "& Pasangan" / "dan Pasangan" / "Partner" / "Sekeluarga"
 *   when `&max=` is omitted so links like `?to=Raka%20%26%20Pasangan` work naturally out of the box.
 */
export function resolveGuestInvite(params: {
  guestCode?: string | null;
  toName?: string | null;
  maxParam?: string | null;
}): GuestInviteProfile {
  const cleanCode = params.guestCode ? sanitizeCode(params.guestCode) : '';
  if (cleanCode && MOCK_GUEST_INVITES[cleanCode]) {
    return MOCK_GUEST_INVITES[cleanCode]!;
  }

  const displayName = parseGuestName(params.toName);
  const pairMatch = displayName.match(/^(.+?)\s*(?:&|\bdan\b|\+)\s*(.+)$/i);
  const familyMatch = /\b(?:sekeluarga|keluarga|family)\b/i.test(displayName);

  const parsedMax = params.maxParam ? Number(params.maxParam) : NaN;
  let maxGuests = 1;
  let primaryName = displayName;
  let companionLabel: string | null = null;

  if (pairMatch) {
    primaryName = pairMatch[1]!.trim() || displayName;
    companionLabel = pairMatch[2]!.trim() || 'Pasangan';
    maxGuests = Number.isFinite(parsedMax) ? clampQuota(parsedMax) : 2;
  } else if (familyMatch) {
    primaryName = displayName.replace(/\bsekeluarga\b/i, '').trim() || displayName;
    companionLabel = 'Keluarga';
    maxGuests = Number.isFinite(parsedMax) ? clampQuota(parsedMax) : 3;
  } else if (Number.isFinite(parsedMax) && parsedMax >= 2) {
    maxGuests = clampQuota(parsedMax);
    companionLabel = maxGuests === 2 ? 'Pasangan' : 'Pendamping';
  }

  const fallbackSlug =
    cleanCode ||
    displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) ||
    'tamu-undangan';

  return {
    code: fallbackSlug,
    displayName,
    primaryName: primaryName.slice(0, 32),
    companionLabel,
    maxGuests,
    isVerifiedInvite: false,
  };
}

export function buildPartyLabel(
  invite: GuestInviteProfile,
  attendance: AttendanceStatus,
  guestCount: number,
): string {
  if (attendance === 'tidak_hadir') return 'Berhalangan hadir';
  if (attendance === 'ragu') return 'Masih ragu';
  const count = Math.max(1, Math.min(invite.maxGuests, guestCount));
  if (count === 1) {
    return invite.maxGuests >= 2
      ? `Sendiri (1 orang · ${invite.primaryName} saja)`
      : `Hadir (1 orang · ${invite.primaryName})`;
  }
  if (count === 2 && invite.companionLabel) {
    return `Berdua (2 orang · ${invite.primaryName} & ${invite.companionLabel})`;
  }
  return `Hadir (${count} orang · ${invite.displayName})`;
}

const CONFIRM_PREFIX = 'fn-wedding-3d-confirm:';
const OPENED_PREFIX = 'fn-wedding-3d-opened:';

/** Records first opened timestamp ONLY once (idempotent — avoids repeated writes on refresh) */
export function recordFirstOpenedLocal(code: string): string {
  const key = `${OPENED_PREFIX}${sanitizeCode(code) || 'guest'}`;
  const now = new Date().toISOString();
  if (typeof window === 'undefined') return now;
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    window.localStorage.setItem(key, now);
    return now;
  } catch {
    return now;
  }
}

export function loadGuestConfirmationLocal(code: string): GuestConfirmationRecord | null {
  if (typeof window === 'undefined') return null;
  const key = `${CONFIRM_PREFIX}${sanitizeCode(code) || 'guest'}`;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestConfirmationRecord>;
    if (
      !parsed ||
      typeof parsed.code !== 'string' ||
      (parsed.attendance !== 'hadir' &&
        parsed.attendance !== 'ragu' &&
        parsed.attendance !== 'tidak_hadir')
    ) {
      return null;
    }
    return parsed as GuestConfirmationRecord;
  } catch {
    return null;
  }
}

export function saveGuestConfirmationLocal(
  invite: GuestInviteProfile,
  input: {
    attendance: AttendanceStatus;
    guestCount: number;
    note?: string;
  },
): GuestConfirmationRecord {
  const clampedCount =
    input.attendance === 'tidak_hadir'
      ? 0
      : Math.max(1, Math.min(invite.maxGuests, Math.round(input.guestCount || 1)));

  const cleanNote = (input.note ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, 200);

  const firstOpenedAt = recordFirstOpenedLocal(invite.code);
  const record: GuestConfirmationRecord = {
    code: invite.code,
    displayName: invite.displayName,
    attendance: input.attendance,
    guestCount: clampedCount,
    partyLabel: buildPartyLabel(invite, input.attendance, clampedCount),
    note: cleanNote,
    confirmedAt: new Date().toISOString(),
    firstOpenedAt,
    storageMode: 'local-preview',
  };

  if (typeof window !== 'undefined') {
    const key = `${CONFIRM_PREFIX}${sanitizeCode(invite.code) || 'guest'}`;
    try {
      window.localStorage.setItem(key, JSON.stringify(record));
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }
  return record;
}
