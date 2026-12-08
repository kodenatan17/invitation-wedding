import type { Theme2DAssetManifest, ThemeMode, WeddingEvent } from '@repo/types';

export const JAKARTA_TIMEZONE = 'Asia/Jakarta';
export const DEFAULT_GUEST_NAME = 'Tamu Undangan';
export const MAX_GUEST_NAME_CHARS = 60;

/**
 * Sanitize ?to= guest name parameter into safe plain text.
 * Never pass the return value to dangerouslySetInnerHTML.
 */
export function parseGuestName(raw: string | string[] | null | undefined): string {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (!first || typeof first !== 'string') {
    return DEFAULT_GUEST_NAME;
  }
  let decoded = first;
  try {
    decoded = decodeURIComponent(first.replace(/\+/g, ' '));
  } catch {
    decoded = first;
  }
  const normalized = decoded
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_GUEST_NAME_CHARS);

  return normalized.length > 0 ? normalized : DEFAULT_GUEST_NAME;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

export function getCountdownParts(targetIso: string, nowMs: number = Date.now()): CountdownParts {
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPast: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toUtcCompactStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildGoogleCalendarUrl(event: WeddingEvent, coupleLabel: string, durationHours = 2): string {
  const start = new Date(event.dateIso);
  const end = new Date(start.getTime() + durationHours * 3600 * 1000);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${event.title} — ${coupleLabel}`,
    dates: `${toUtcCompactStamp(start)}/${toUtcCompactStamp(end)}`,
    ctz: JAKARTA_TIMEZONE,
    location: `${event.venue}, ${event.address}`,
    details: `Undangan ${event.title} ${coupleLabel}.\nPeta lokasi: ${event.mapsUrl}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildIcsContent(event: WeddingEvent, coupleLabel: string, durationHours = 2): string {
  const start = new Date(event.dateIso);
  const end = new Date(start.getTime() + durationHours * 3600 * 1000);
  const now = new Date();
  const uid = `${event.id}-${start.getTime()}@ferry-nurul-wedding.vercel.app`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ferry & Nurul Wedding//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-TIMEZONE:Asia/Jakarta',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toUtcCompactStamp(now)}`,
    `DTSTART:${toUtcCompactStamp(start)}`,
    `DTEND:${toUtcCompactStamp(end)}`,
    `SUMMARY:${escapeIcsText(`${event.title} — ${coupleLabel}`)}`,
    `LOCATION:${escapeIcsText(`${event.venue}, ${event.address}`)}`,
    `DESCRIPTION:${escapeIcsText(`Undangan ${event.title} ${coupleLabel}. Peta: ${event.mapsUrl}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function formatRelativeWibDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: JAKARTA_TIMEZONE,
  }).format(date);
}

/**
 * Single typed manifest mapping both Siang (kupu-kupu) and Malam (kunang-kunang)
 * processed WebP layers and sliced sprites.
 */
export function getTheme2DAssets(theme: ThemeMode): Theme2DAssetManifest {
  const base = `/images/2d/${theme}`;
  return {
    theme,
    langit: `${base}/langit.webp`,
    tanggaPendopo: `${base}/tangga-pendopo.webp`,
    altar: `${base}/altar.webp`,
    pagar: `${base}/pagar.webp`,
    calonPengantin: `${base}/calon-pengantin.webp`,
    calonPengantinDuduk: `${base}/calon-pengantin-duduk.webp`,
    calonPengantinPria: `${base}/calon-pengantin-pria.webp`,
    calonPengantinWanita: `${base}/calon-pengantin-wanita.webp`,
    bismillah: `${base}/bismillah.webp`,
    pillarLeft: `${base}/pillar-left.webp`,
    pillarRight: `${base}/pillar-right.webp`,
    creatures: {
      label: theme === 'siang' ? 'kupu-kupu' : 'kunang-kunang',
      tl: `${base}/creature-tl.webp`,
      tr: `${base}/creature-tr.webp`,
      center: `${base}/creature-center.webp`,
      bl: `${base}/creature-bl.webp`,
      br: `${base}/creature-br.webp`,
    },
    florals: {
      cornerTl: `${base}/floral-corner-tl.webp`,
      cornerTr: `${base}/floral-corner-tr.webp`,
      crestTop: `${base}/floral-crest-top.webp`,
      garlandLg: `${base}/floral-garland-lg.webp`,
      garlandSm: `${base}/floral-garland-sm.webp`,
      clusterL: `${base}/floral-cluster-l.webp`,
      clusterR: `${base}/floral-cluster-r.webp`,
      payungL: `${base}/floral-payung-l.webp`,
      payungR: `${base}/floral-payung-r.webp`,
      basket: `${base}/floral-basket.webp`,
      melatiL: `${base}/floral-melati-l.webp`,
      melatiR: `${base}/floral-melati-r.webp`,
    },
  };
}

export * from './cms';
