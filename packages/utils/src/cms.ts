import type {
  CategoryColorToken,
  CmsRole,
  DistributionChannel,
  DistributionStatus,
  EventSessionAccess,
  GuestOwnerGroup,
  GuestStatus,
  InvitationTier,
  WhatsappTone,
} from '@repo/types';

export const DEFAULT_WEDDING_SLUG = 'ferry-nurul';

export const OWNER_GROUPS: readonly GuestOwnerGroup[] = [
  'CPP',
  'CPW',
  'ORANG_TUA_CPP',
  'ORANG_TUA_CPW',
] as const;

export const OWNER_GROUP_LABELS: Record<GuestOwnerGroup, string> = {
  CPP: 'CPP — Ferry',
  CPW: 'CPW — Nurul',
  ORANG_TUA_CPP: 'Orang Tua CPP',
  ORANG_TUA_CPW: 'Orang Tua CPW',
};

export const OWNER_GROUP_SHORT_LABELS: Record<GuestOwnerGroup, string> = {
  CPP: 'CPP (Ferry)',
  CPW: 'CPW (Nurul)',
  ORANG_TUA_CPP: 'Ortu CPP',
  ORANG_TUA_CPW: 'Ortu CPW',
};

export const ROLE_LABELS: Record<CmsRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  GUEST_MANAGER: 'Pengelola Tamu',
  RECEPTIONIST: 'Resepsionis',
};

export const ROLE_DESCRIPTIONS: Record<CmsRole, string> = {
  SUPER_ADMIN: 'Akses penuh seluruh grup tamu, kategori, template global, audit log, dan manajemen peran.',
  GUEST_MANAGER: 'Mengelola tamu, impor/ekspor, tautan undangan, dan simulasi WA untuk grup yang ditugaskan.',
  RECEPTIONIST: 'Pencarian tamu terbatas (tanpa nomor HP, catatan privat, atau token undangan).',
};

export const GUEST_STATUS_LABELS: Record<GuestStatus, string> = {
  DRAFT: 'Draf',
  READY: 'Siap Kirim',
  SENT_WA_ME: 'Terkirim (WA)',
  SENT_SIMULATED: 'Terkirim (Simulasi)',
  ARCHIVED: 'Diarsipkan',
};

export const OWNER_GROUP_SENDER_HINTS: Record<GuestOwnerGroup, string> = {
  CPP: 'WA Pribadi Ferry (CPP)',
  CPW: 'WA Pribadi Nurul (CPW)',
  ORANG_TUA_CPP: 'WA Pribadi Orang Tua CPP',
  ORANG_TUA_CPW: 'WA Pribadi Orang Tua CPW',
};

export const SESSION_ACCESS_LABELS: Record<EventSessionAccess, string> = {
  AKAD: 'Akad Nikah',
  RESEPSI: 'Resepsi',
  BOTH: 'Akad & Resepsi',
};

export const TIER_LABELS: Record<InvitationTier, string> = {
  REGULAR: 'Reguler',
  FAMILY: 'Keluarga',
  VIP: 'VIP',
  VVIP: 'VVIP',
};

export const TONE_LABELS: Record<WhatsappTone, string> = {
  formal: 'Formal',
  semi_formal: 'Semi-Formal',
  akrab: 'Akrab',
  islami: 'Islami',
};

export const DISTRIBUTION_STATUS_LABELS: Record<DistributionStatus, string> = {
  SIMULATED_QUEUED: 'Antrean Simulasi',
  SIMULATED_SENT: 'Terkirim (Simulasi)',
  SIMULATED_FAILED: 'Gagal (Simulasi)',
  COPIED: 'Disalin',
  WA_ME_OPENED: 'Chat WA Dibuka',
  WA_ME_CONFIRMED: 'Terkirim (wa.me)',
};

export const DISTRIBUTION_CHANNEL_LABELS: Record<DistributionChannel, string> = {
  whatsapp_simulation: 'Simulasi WhatsApp',
  copy_message: 'Salin Pesan',
  copy_link: 'Salin Tautan',
  wa_me_opened: 'Buka Chat wa.me',
  wa_me_manual: 'Kirim Manual wa.me',
};

export const CATEGORY_COLOR_META: Record<
  CategoryColorToken,
  { label: string; dot: string; hex: string }
> = {
  gold: { label: 'Champagne Gold', dot: 'bg-[#B8924A]', hex: '#B8924A' },
  sage: { label: 'Sage Green', dot: 'bg-[#4E6E5D]', hex: '#4E6E5D' },
  navy: { label: 'Midnight Navy', dot: 'bg-[#3B5998]', hex: '#3B5998' },
  rose: { label: 'Dusty Rose', dot: 'bg-[#B06C76]', hex: '#B06C76' },
  amber: { label: 'Warm Amber', dot: 'bg-[#C4823A]', hex: '#C4823A' },
  slate: { label: 'Slate', dot: 'bg-[#64748B]', hex: '#64748B' },
  plum: { label: 'Royal Plum', dot: 'bg-[#7A5980]', hex: '#7A5980' },
  teal: { label: 'Muted Teal', dot: 'bg-[#3D7A7E]', hex: '#3D7A7E' },
};

export function normalizeIndonesianPhone(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  }
  if (digits.length < 9 || digits.length > 16) return null;
  return digits;
}

export function maskIndonesianPhone(rawOrNormalized: string | null | undefined): string | null {
  if (!rawOrNormalized) return null;
  const digits = normalizeIndonesianPhone(rawOrNormalized);
  if (!digits) return null;
  if (digits.length <= 7) return '+•••-••••';
  if (digits.startsWith('62') && digits.length >= 10) {
    return `+62 ${digits.slice(2, 5)}-••••-${digits.slice(-4)}`;
  }
  return `+${digits.slice(0, 3)}-••••-${digits.slice(-4)}`;
}

export function slugifyGuestLabel(text: string): string {
  const cleaned = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'tamu';
}

export function buildPersonalizedInvitationUrl(
  weddingAppBaseUrl: string,
  token: string,
  subPath = '/',
): string {
  const trimmedBase = weddingAppBaseUrl.replace(/\/+$/, '');
  const normalizedPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
  const params = new URLSearchParams({ inv: token });
  return `${trimmedBase}${normalizedPath}?${params.toString()}`;
}

export const WHATSAPP_MAX_URL_MESSAGE_CHARS = 3500;

/**
 * Builds an official Click-to-Chat `https://wa.me/<digits>?text=<encoded>` URL.
 * Hardcodes origin and validates strictly digits (9..16) to prevent open redirects or URL injection.
 * Uses `encodeURIComponent` so spaces render cleanly across iOS, Android, macOS, and WhatsApp Web.
 */
export function buildWaMeUrl(
  rawOrNormalizedPhone: string | null | undefined,
  message: string,
): string | null {
  const normalized = normalizeIndonesianPhone(rawOrNormalizedPhone);
  if (!normalized || !/^[0-9]{9,16}$/.test(normalized)) return null;
  const cleaned = message
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, WHATSAPP_MAX_URL_MESSAGE_CHARS);
  if (!cleaned) return `https://wa.me/${normalized}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(cleaned)}`;
}

/**
 * Prevents CSV / Excel formula injection (DDE / CSV Injection) by prefixing cells
 * that start with =, +, -, @, tab, or carriage return with a single apostrophe.
 */
export function sanitizeSpreadsheetCell(
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const cleaned = value.replace(/\u0000/g, '');
  if (/^[\t\r\n]*[=+\-@\t\r]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

export function formatNumberId(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID').format(value);
}

export interface WhatsappPlaceholderMeta {
  key: string;
  label: string;
  example: string;
}

export const WHATSAPP_PLACEHOLDERS: readonly WhatsappPlaceholderMeta[] = [
  { key: '{{sapaan}}', label: 'Sapaan', example: 'Bapak/Ibu' },
  { key: '{{nama_tamu}}', label: 'Nama Tampil', example: 'Budi Santoso & Ibu' },
  { key: '{{nama_lengkap}}', label: 'Sapaan + Nama', example: 'Bapak/Ibu Budi Santoso & Ibu' },
  { key: '{{kuota_pax}}', label: 'Kuota Pax', example: '2' },
  { key: '{{sesi}}', label: 'Sesi Acara', example: 'Akad & Resepsi' },
  { key: '{{link_undangan}}', label: 'Tautan Undangan', example: 'http://localhost:3000/?inv=...' },
  { key: '{{tanggal_acara}}', label: 'Tanggal Acara', example: 'Minggu, 14 Februari 2027' },
  { key: '{{waktu_acara}}', label: 'Waktu Acara', example: '08.00 – 14.00 WIB' },
  { key: '{{lokasi_acara}}', label: 'Lokasi Acara', example: 'Pendopo Agung Yogyakarta' },
  { key: '{{nama_mempelai}}', label: 'Nama Mempelai', example: 'Ferry & Nurul' },
  { key: '{{grup_pemilik}}', label: 'Pemilik Tamu', example: 'CPP — Ferry' },
] as const;

export interface WhatsappRenderContext {
  salutation?: string | null;
  displayName: string;
  maxGuests: number;
  sessionAccess: EventSessionAccess;
  ownerGroup: GuestOwnerGroup;
  invitationUrl: string;
  eventDate?: string;
  eventTime?: string;
  eventVenue?: string;
  coupleNames?: string;
}

export function getSessionTimeLabel(session: EventSessionAccess): string {
  switch (session) {
    case 'AKAD':
      return '08.00 – 10.00 WIB';
    case 'RESEPSI':
      return '11.00 – 14.00 WIB';
    case 'BOTH':
    default:
      return '08.00 – 14.00 WIB (Akad & Resepsi)';
  }
}

export function renderWhatsappTemplate(body: string, ctx: WhatsappRenderContext): string {
  const salutation = (ctx.salutation ?? '').trim();
  const displayName = ctx.displayName.trim();
  const alreadyHasSalutation =
    salutation.length > 0 &&
    displayName.toLowerCase().startsWith(salutation.toLowerCase());
  const fullDisplay =
    salutation && !alreadyHasSalutation ? `${salutation} ${displayName}` : displayName;

  const map: Record<string, string> = {
    '{{sapaan}}': salutation || 'Bapak/Ibu/Saudara/i',
    '{{nama_tamu}}': displayName,
    '{{nama_lengkap}}': fullDisplay,
    '{{kuota_pax}}': String(ctx.maxGuests),
    '{{sesi}}': SESSION_ACCESS_LABELS[ctx.sessionAccess],
    '{{link_undangan}}': ctx.invitationUrl,
    '{{tanggal_acara}}': ctx.eventDate ?? 'Minggu, 14 Februari 2027',
    '{{waktu_acara}}': ctx.eventTime ?? getSessionTimeLabel(ctx.sessionAccess),
    '{{lokasi_acara}}': ctx.eventVenue ?? 'Pendopo Agung Yogyakarta',
    '{{nama_mempelai}}': ctx.coupleNames ?? 'Ferry & Nurul',
    '{{grup_pemilik}}': OWNER_GROUP_LABELS[ctx.ownerGroup],
  };

  return body.replace(/\{\{[a-z_]+\}\}/g, (match) => map[match] ?? match);
}

/**
 * Simple RFC-4180 compliant CSV parser supporting quoted commas, escaped quotes (""),
 * UTF-8 BOM, CRLF/LF newlines, and semicolon fallback when no commas exist in header.
 */
export function parseCsvText(rawText: string): { headers: string[]; rows: string[][] } {
  const text = rawText.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter =
    firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';

  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) records.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) records.push(row);

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }
  return {
    headers: records[0]!,
    rows: records.slice(1),
  };
}

export function serializeCsvRow(cells: Array<string | number | boolean | null | undefined>): string {
  return cells
    .map((cell) => {
      const safe = sanitizeSpreadsheetCell(cell);
      if (/[",\r\n]/.test(safe)) {
        return `"${safe.replace(/"/g, '""')}"`;
      }
      return safe;
    })
    .join(',');
}
