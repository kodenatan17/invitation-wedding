import { describe, expect, it } from 'vitest';
import { computeStudioLineup, shouldShowCompanion } from './photo-booth/studioLineup';
import { INTERACTABLES_BY_ROOM } from './palette';
import { resolvePlayerCollision } from './collision';
import { looksLikeJpeg, sanitizeGuestCode } from '@/lib/photo-board';
import { checkPhotoRateLimit } from '@/lib/photo-booth-store';

describe('photo studio lineup', () => {
  const centre = (slots: ReturnType<typeof computeStudioLineup>) => {
    const bride = slots.find((s) => s.role === 'bride')!;
    const groom = slots.find((s) => s.role === 'groom')!;
    return (bride.x + groom.x) / 2;
  };

  it('keeps the couple in the centre, guest left, companion right', () => {
    const solo = computeStudioLineup({ withCouple: true, hasCompanion: false, guestLabel: 'Andi' });
    expect(centre(solo)).toBe(0);
    expect(solo.find((s) => s.role === 'guest')!.x).toBeLessThan(0);
    expect(solo.some((s) => s.role === 'companion')).toBe(false);

    const pair = computeStudioLineup({
      withCouple: true,
      hasCompanion: true,
      guestLabel: 'Dina',
      companionLabel: 'Suami',
    });
    expect(centre(pair)).toBe(0);
    const companion = pair.find((s) => s.role === 'companion')!;
    expect(companion.x).toBeGreaterThan(0);
    expect(companion.label).toBe('Suami');
    expect(pair.find((s) => s.role === 'guest')!.label).toBe('Dina');
  });

  it('names only the guests, never the couple', () => {
    const pair = computeStudioLineup({ withCouple: true, hasCompanion: true, guestLabel: 'Dina' });
    expect(pair.filter((s) => s.label).map((s) => s.role).sort()).toEqual(['companion', 'guest']);
    expect(pair.find((s) => s.role === 'companion')!.label).toBe('Pasangan');
  });

  it('centres the guest party without the couple', () => {
    expect(computeStudioLineup({ withCouple: false, hasCompanion: false, guestLabel: 'A' })).toEqual([
      { role: 'guest', x: 0, rotationY: 0, label: 'A' },
    ]);
    const pair = computeStudioLineup({ withCouple: false, hasCompanion: true, guestLabel: 'A' });
    expect(pair[0]!.x + pair[1]!.x).toBe(0);
  });

  it('shows the companion when confirmed for 2+, or invited for 2+ and not answered yet', () => {
    expect(shouldShowCompanion({ maxGuests: 2, confirmation: null })).toBe(true);
    expect(shouldShowCompanion({ maxGuests: 1, confirmation: null })).toBe(false);
    expect(shouldShowCompanion({ maxGuests: 2, confirmation: { attendance: 'hadir', guestCount: 1 } })).toBe(false);
    expect(shouldShowCompanion({ maxGuests: 2, confirmation: { attendance: 'hadir', guestCount: 2 } })).toBe(true);
    expect(shouldShowCompanion({ maxGuests: 2, confirmation: { attendance: 'tidak_hadir', guestCount: 0 } })).toBe(false);
  });
});

describe('Papan Kenangan board', () => {
  it('can be reached: its interaction point is walkable', () => {
    const board = INTERACTABLES_BY_ROOM['pendopo-agung'].find((i) => i.id === 'photo-board')!;
    const [x, , z] = board.position;
    const resolved = resolvePlayerCollision(x, z, 'pendopo-agung');
    expect(Math.hypot(resolved.x - x, resolved.z - z)).toBeLessThan(0.05);
  });

  it('accepts only real JPEG bytes and clean guest codes', () => {
    expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(looksLikeJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(sanitizeGuestCode('Dina-Pasangan<script>')).toBe('dina-pasanganscript');
    expect(sanitizeGuestCode('')).toBeNull();
    expect(sanitizeGuestCode(42)).toBeNull();
  });

  it('rate-limits pinning to 4 photos per IP per 10 minutes', () => {
    const ip = `test-${Math.random()}`;
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i++) expect(checkPhotoRateLimit(ip, t0 + i).allowed).toBe(true);
    expect(checkPhotoRateLimit(ip, t0 + 10).allowed).toBe(false);
    expect(checkPhotoRateLimit(ip, t0 + 10 * 60_000 + 5).allowed).toBe(true);
  });
});
