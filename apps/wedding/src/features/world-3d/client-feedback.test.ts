import { describe, expect, it } from 'vitest';
import { getRenderProfile, isSafariWebKit } from './browser';
import { resolveTransport } from './multiplayer';
import { resolveGuestInvite } from './guest-invite';
import { computePhotoLayout, coverCrop, PHOTO_HEIGHT, PHOTO_WIDTH } from './photo-booth/composePhoto';
import { buildShareLinks } from './photo-booth/share';
import { buildHomeRedirect } from '@/lib/world-redirect';

const UA = {
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  chromeMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
  firefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0',
};

describe('Safari render profile', () => {
  it('detects Safari/WebKit but not Chromium or Firefox', () => {
    expect(isSafariWebKit(UA.safariMac)).toBe(true);
    expect(isSafariWebKit(UA.iphoneChrome)).toBe(true); // every iOS browser is WebKit
    expect(isSafariWebKit(UA.safariMac, 5)).toBe(true); // iPadOS desktop UA
    expect(isSafariWebKit(UA.chromeMac)).toBe(false);
    expect(isSafariWebKit(UA.edge)).toBe(false);
    expect(isSafariWebKit(UA.chromeAndroid)).toBe(false);
    expect(isSafariWebKit(UA.firefox)).toBe(false);
    expect(isSafariWebKit('')).toBe(false);
  });

  it('drops the heaviest passes and caps DPR on Safari', () => {
    for (const q of ['high', 'medium', 'low'] as const) {
      const p = getRenderProfile(q, true);
      expect(p.ambientOcclusion).toBe(false);
      expect(p.smaa).toBe(false);
      expect(p.dpr[1]).toBeLessThanOrEqual(1.25);
      expect(p.shadowMapSize).toBeLessThanOrEqual(1024);
    }
    expect(getRenderProfile('high', false)).toMatchObject({ ambientOcclusion: true, dpr: [1, 2] });
  });
});

describe('multiplayer transport', () => {
  it('only Supabase links different browsers; missing env falls back to same-browser tabs', () => {
    expect(resolveTransport({ supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'k' }, 0)).toBe('supabase');
    expect(resolveTransport({ supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: ' ' }, 0)).toBe('local-tabs');
    expect(resolveTransport({}, 0)).toBe('local-tabs');
    expect(resolveTransport({ supabaseUrl: 'u', supabaseAnonKey: 'k' }, 3)).toBe('simulated');
  });
});

describe('home page guest defaults', () => {
  it('an anonymous visit is "Tamu Undangan"', () => {
    const invite = resolveGuestInvite({});
    expect(invite.displayName).toBe('Tamu Undangan');
    expect(invite.primaryName).toBe('Tamu Undangan');
    expect(invite.code).toBe('tamu-undangan');
    expect(invite.maxGuests).toBe(1);
  });

  it('old /world-preview links redirect to / carrying guest params only', () => {
    expect(buildHomeRedirect({})).toBe('/');
    expect(buildHomeRedirect({ to: 'Raka & Pasangan', g: 'raka-solo', foo: 'x' })).toBe(
      '/?to=Raka+%26+Pasangan&g=raka-solo',
    );
    expect(buildHomeRedirect({ inv: ['tok1', 'tok2'], view: '2d' })).toBe('/?inv=tok1&view=2d');
  });
});

describe('photo booth layout', () => {
  it('with camera, a small couple stands on the right side only and the guest is centred in the rest', () => {
    const l = computePhotoLayout('couple', 'camera');
    expect(l.couple).not.toBeNull();
    const c = l.couple!;
    expect(c.x).toBeGreaterThanOrEqual(PHOTO_WIDTH * 0.65);
    expect(c.x + c.w).toBeLessThanOrEqual(PHOTO_WIDTH);
    expect(c.w).toBeLessThanOrEqual(PHOTO_WIDTH * 0.28);
    expect(c.y).toBeGreaterThan(0);
    expect(c.y + c.h).toBeLessThanOrEqual(PHOTO_HEIGHT);
    expect(l.photoFocusX).toBeLessThan(0.45);
  });

  it('in the studio the 2D couple is a tiny bottom-right ornament and the text avoids it', () => {
    const l = computePhotoLayout('couple', 'studio');
    const c = l.couple!;
    expect(c.w).toBeLessThanOrEqual(PHOTO_WIDTH * 0.11);
    expect(c.x).toBeGreaterThan(PHOTO_WIDTH * 0.8);
    expect(c.y).toBeGreaterThan(PHOTO_HEIGHT * 0.75);
    expect((PHOTO_WIDTH + l.textMaxWidth) / 2).toBeLessThanOrEqual(c.x);
    expect(computePhotoLayout('frame', 'studio').couple).toBeNull();
  });

  it('frame only has no couple and a centred photo', () => {
    const l = computePhotoLayout('frame', 'camera');
    expect(l.couple).toBeNull();
    expect(l.photoFocusX).toBe(0.5);
  });

  it('cover crop fills the output and shifts toward the focus point within bounds', () => {
    const centre = coverCrop(1920, 1080, PHOTO_WIDTH, PHOTO_HEIGHT, 0.5);
    expect(centre.h).toBe(1080);
    expect(centre.w / centre.h).toBeCloseTo(PHOTO_WIDTH / PHOTO_HEIGHT);
    expect(centre.x).toBeCloseTo((1920 - centre.w) / 2);
    const left = coverCrop(1920, 1080, PHOTO_WIDTH, PHOTO_HEIGHT, 0.3);
    expect(left.x).toBeGreaterThan(centre.x); // source centre appears further left
    const extreme = coverCrop(1920, 1080, PHOTO_WIDTH, PHOTO_HEIGHT, -5);
    expect(extreme.x + extreme.w).toBeLessThanOrEqual(1920);
  });

  it('share links encode text and url', () => {
    const links = buildShareLinks('Foto & doa #FerryNurul2027', 'https://ferry-nurul-wedding.vercel.app');
    expect(links.map((l) => l.id)).toEqual(['whatsapp', 'x', 'facebook']);
    expect(links[0]!.href).toContain(encodeURIComponent('Foto & doa'));
    expect(links[2]!.href).toContain(encodeURIComponent('https://ferry-nurul-wedding.vercel.app'));
  });
});
