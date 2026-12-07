import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  DEFAULT_GUEST_NAME,
  getCountdownParts,
  getTheme2DAssets,
  MAX_GUEST_NAME_CHARS,
  parseGuestName,
} from '@repo/utils';
import { rsvpCreateSchema } from '@repo/validation';
import { defaultWeddingContent } from '@/content/wedding';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const INVITATION_2D_DIR = path.resolve(process.cwd(), 'src/features/invitation-2d');

function collectManifestPaths(obj: unknown): string[] {
  if (typeof obj === 'string' && obj.startsWith('/')) return [obj];
  if (obj && typeof obj === 'object') {
    return Object.values(obj).flatMap(collectManifestPaths);
  }
  return [];
}

describe('parseGuestName', () => {
  it('returns fallback for empty or missing input', () => {
    expect(parseGuestName(undefined)).toBe(DEFAULT_GUEST_NAME);
    expect(parseGuestName(null)).toBe(DEFAULT_GUEST_NAME);
    expect(parseGuestName('   ')).toBe(DEFAULT_GUEST_NAME);
  });

  it('decodes URL encoding, collapses whitespace, and strips angle brackets', () => {
    expect(parseGuestName('Budi%20%26%20Partner')).toBe('Budi & Partner');
    expect(parseGuestName('  Siti+  <script>Rahma</script>  ')).toBe('Siti scriptRahma/script');
  });

  it('caps length at 60 characters and handles malformed URI sequences', () => {
    const long = 'A'.repeat(120);
    expect(parseGuestName(long)).toHaveLength(MAX_GUEST_NAME_CHARS);
    expect(parseGuestName('%E0%A4%A')).toBe('%E0%A4%A');
  });
});

describe('countdown and calendar utilities', () => {
  it('computes future and past countdown parts accurately', () => {
    const target = '2027-02-14T08:00:00+07:00';
    const oneDayTwoHoursBefore = Date.parse(target) - (86400 + 7200 + 180 + 5) * 1000;
    expect(getCountdownParts(target, oneDayTwoHoursBefore)).toEqual({
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 5,
      isPast: false,
    });
    expect(getCountdownParts(target, Date.parse(target) + 1000).isPast).toBe(true);
  });

  it('generates Asia/Jakarta Google Calendar link and valid ICS output', () => {
    const ev = defaultWeddingContent.events[0]!;
    const gcal = buildGoogleCalendarUrl(ev, 'Ferry & Nurul');
    expect(gcal).toContain('ctz=Asia%2FJakarta');
    expect(gcal).toContain('Ferry');

    const ics = buildIcsContent(ev, 'Ferry & Nurul');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('X-WR-TIMEZONE:Asia/Jakarta');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics.split('\r\n').length).toBeGreaterThan(10);
  });
});

describe('rsvpCreateSchema', () => {
  it('accepts valid RSVP payload and trims whitespace', () => {
    const parsed = rsvpCreateSchema.safeParse({
      name: '  Budi   Santoso ',
      attendance: 'hadir',
      guestCount: '2',
      message: 'Selamat menempuh hidup baru!',
      website: '',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe('Budi Santoso');
      expect(parsed.data.guestCount).toBe(2);
    }
  });

  it('rejects honeypot bot fill, guest count > 5, and message > 500 chars', () => {
    expect(
      rsvpCreateSchema.safeParse({
        name: 'Bot',
        attendance: 'hadir',
        guestCount: 1,
        message: 'Spam link',
        website: 'https://spam.example',
      }).success,
    ).toBe(false);

    expect(
      rsvpCreateSchema.safeParse({
        name: 'Tamu',
        attendance: 'hadir',
        guestCount: 6,
        message: 'Selamat!',
      }).success,
    ).toBe(false);

    expect(
      rsvpCreateSchema.safeParse({
        name: 'Tamu',
        attendance: 'ragu',
        guestCount: 1,
        message: 'x'.repeat(501),
      }).success,
    ).toBe(false);
  });
});

describe('2D themed asset manifests & bundle isolation', () => {
  it('resolves every siang and malam WebP asset to an existing file on disk', () => {
    for (const theme of ['siang', 'malam'] as const) {
      const manifest = getTheme2DAssets(theme);
      const paths = collectManifestPaths(manifest);
      expect(paths.length).toBe(28);
      for (const rel of paths) {
        const abs = path.join(PUBLIC_DIR, rel.replace(/^\//, ''));
        expect(fs.existsSync(abs), `Missing ${abs}`).toBe(true);
        expect(fs.statSync(abs).size, `Empty ${abs}`).toBeGreaterThan(1000);
      }
    }
    expect(getTheme2DAssets('siang').creatures.label).toBe('kupu-kupu');
    expect(getTheme2DAssets('malam').creatures.label).toBe('kunang-kunang');
  });

  it('ensures every configured background audio track exists on disk', () => {
    for (const track of defaultWeddingContent.music.tracks) {
      const abs = path.join(PUBLIC_DIR, track.src.replace(/^\//, ''));
      expect(fs.existsSync(abs), `Missing audio ${abs}`).toBe(true);
    }
  });

  it('never imports three or @react-three inside invitation-2d', () => {
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
      });

    for (const file of walk(INVITATION_2D_DIR)) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/from\s+['"](three|@react-three\/)/);
    }
  });
});
