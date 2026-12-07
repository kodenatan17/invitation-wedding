import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  findNearestInteractable,
  getGroundHeight,
  PLAYER_RADIUS,
  resolvePlayerCollision,
  WORLD_BOUNDS,
} from './collision';
import {
  DAY_PALETTE,
  INTERACTABLES_BY_ROOM,
  NIGHT_PALETTE,
  WORLD_ROOMS,
  type WorldRoomId,
} from './palette';
import { AVATAR_OUTFITS, DEFAULT_OUTFIT_ID, getOutfit } from './outfits';
import {
  canSuggest,
  EMPTY_SUGGESTION_RECORD,
  evaluateLagWindow,
  LAG_THRESHOLDS,
  lowerTier,
  recordSuggestionShown,
} from './perfAdvisor';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

describe('world-3d collision & elevation across all 4 rooms', () => {
  it('allows walking straight through the open Gapura central doorway (Room 01)', () => {
    for (const z of [7.9, 6.2, 4.8, 3.85, 2.8, 1.5]) {
      const res = resolvePlayerCollision(0, z, 'pelataran-pambagya');
      expect(Math.abs(res.x)).toBeLessThan(0.001);
      expect(res.z).toBeCloseTo(z, 3);
    }
  });

  it('prevents walking through flanking Gapura pillar wings and north Pendopo facade (Room 01)', () => {
    const pushedWing = resolvePlayerCollision(-2.2, 3.85);
    const insideLeftWing =
      pushedWing.x > -3.55 && pushedWing.x < -1.28 && pushedWing.z > 3.15 && pushedWing.z < 4.55;
    expect(insideLeftWing).toBe(false);

    const pushedPendopo = resolvePlayerCollision(0, -7.2);
    expect(pushedPendopo.z).toBeGreaterThanOrEqual(-6.25 + PLAYER_RADIUS - 0.01);
  });

  it('pushes avatar smoothly out of the central lotus basin and diorama outer corners', () => {
    const outBasin = resolvePlayerCollision(0.2, -0.7);
    expect(Math.hypot(outBasin.x, outBasin.z + 0.8)).toBeGreaterThanOrEqual(
      0.96 + PLAYER_RADIUS - 0.02,
    );

    const clampedCorner = resolvePlayerCollision(15, 15);
    expect(clampedCorner.x).toBeLessThanOrEqual(WORLD_BOUNDS.maxX - PLAYER_RADIUS + 0.01);
    expect(clampedCorner.z).toBeLessThanOrEqual(WORLD_BOUNDS.maxZ - PLAYER_RADIUS + 0.01);
  });

  it('interpolates ground height smoothly up the Gapura stairs into the raised courtyard', () => {
    expect(getGroundHeight(0, 7.9)).toBe(0);
    expect(getGroundHeight(0, 5.4)).toBeCloseTo(0.04, 3);
    const midStair = getGroundHeight(0, 4.1);
    expect(midStair).toBeGreaterThan(0.05);
    expect(midStair).toBeLessThan(0.15);
    expect(getGroundHeight(0, 2.5)).toBeCloseTo(0.18, 3);
  });

  it('allows walking straight up the central aisle of Pendopo Agung & blocks Pelaminan wall (Room 03)', () => {
    for (const z of [6.2, 4.0, 1.5, -1.0, -3.2]) {
      const res = resolvePlayerCollision(0, z, 'pendopo-agung');
      expect(Math.abs(res.x)).toBeLessThan(0.001);
      expect(res.z).toBeCloseTo(z, 3);
    }
    const blocked = resolvePlayerCollision(0, -5.0, 'pendopo-agung');
    expect(blocked.z).toBeGreaterThanOrEqual(-3.95 + PLAYER_RADIUS - 0.01);
  });

  it('allows crossing the arched wooden koi-pond footbridge smoothly while blocking open pond water (Room 04)', () => {
    for (const z of [1.2, 0.2, -0.85, -1.8, -2.9]) {
      const res = resolvePlayerCollision(0, z, 'taman-rembug');
      expect(Math.abs(res.x)).toBeLessThan(0.001);
      expect(res.z).toBeCloseTo(z, 3);
    }
    const crestY = getGroundHeight(0, -0.85, 'taman-rembug');
    const edgeY = getGroundHeight(0, 1.25, 'taman-rembug');
    expect(crestY).toBeGreaterThan(edgeY + 0.4);

    // Stepping into deep left pond side pushes out
    const pushedWater = resolvePlayerCollision(-2.0, -0.85, 'taman-rembug');
    const insidePond =
      pushedWater.x > -2.9 && pushedWater.x < -0.98 && pushedWater.z > -2.6 && pushedWater.z < 0.8;
    expect(insidePond).toBe(false);
  });

  it('keeps default spawn points & portal target spawns unblocked across all 4 rooms', () => {
    for (const room of WORLD_ROOMS) {
      const res = resolvePlayerCollision(room.defaultSpawn.x, room.defaultSpawn.z, room.id);
      expect(Math.hypot(res.x - room.defaultSpawn.x, res.z - room.defaultSpawn.z), room.id).toBeLessThan(
        0.02,
      );
    }

    for (const roomId of Object.keys(INTERACTABLES_BY_ROOM) as WorldRoomId[]) {
      for (const item of INTERACTABLES_BY_ROOM[roomId]) {
        if (item.targetRoom && item.targetSpawn) {
          const res = resolvePlayerCollision(
            item.targetSpawn.x,
            item.targetSpawn.z,
            item.targetRoom,
          );
          expect(
            Math.hypot(res.x - item.targetSpawn.x, res.z - item.targetSpawn.z),
            `Portal ${item.id} -> ${item.targetRoom}`,
          ).toBeLessThan(0.02);
        }
      }
    }
  });
});

describe('world-3d unlocked worlds, interactables & palette constraints', () => {
  it('unlocks all 4 worlds with bidirectional portal links back to Pelataran Pambagya', () => {
    expect(WORLD_ROOMS).toHaveLength(4);
    expect(WORLD_ROOMS.every((r) => r.available)).toBe(true);

    for (const roomId of ['galeri-tresna', 'pendopo-agung', 'taman-rembug'] as const) {
      const outbound = INTERACTABLES_BY_ROOM['pelataran-pambagya'].find(
        (i) => i.targetRoom === roomId,
      );
      const inbound = INTERACTABLES_BY_ROOM[roomId].find(
        (i) => i.targetRoom === 'pelataran-pambagya',
      );
      expect(outbound, `Missing entry portal to ${roomId}`).toBeDefined();
      expect(inbound, `Missing return portal from ${roomId}`).toBeDefined();
    }
  });

  it('detects NPCs, exhibits, wishing tree, and portals across all 4 rooms', () => {
    expect(findNearestInteractable(-1.5, 5.6, 'pelataran-pambagya')?.id).toBe('npc-bagas');
    expect(findNearestInteractable(1.5, 5.6, 'pelataran-pambagya')?.id).toBe('npc-sekar');
    expect(findNearestInteractable(-5.8, -0.8, 'pelataran-pambagya')?.id).toBe('portal-galeri');
    expect(findNearestInteractable(0, -5.2, 'pelataran-pambagya')?.id).toBe('portal-pendopo');
    expect(findNearestInteractable(5.8, -0.8, 'pelataran-pambagya')?.id).toBe('portal-taman');

    expect(findNearestInteractable(3.0, 2.5, 'galeri-tresna')?.id).toBe('npc-laras');
    expect(findNearestInteractable(-4.4, -4.6, 'galeri-tresna')?.id).toBe('gal-frame-1');
    expect(findNearestInteractable(0, -3.1, 'pendopo-agung')?.id).toBe('couple-pelaminan');
    expect(findNearestInteractable(4.6, -0.4, 'pendopo-agung')?.id).toBe('gamelan-set');
    expect(findNearestInteractable(4.2, -3.5, 'taman-rembug')?.id).toBe('wishing-tree');
    expect(findNearestInteractable(2.2, 4.1, 'taman-rembug')?.id).toBe('npc-wiryo');
  });

  it('enforces exact Day (Sekar Arum) & Night (Ratri Kencana) palettes with strictly blue night sky/fog', () => {
    expect(DAY_PALETTE.ivory).toBe('#F5E7D3');
    expect(DAY_PALETTE.blushPink).toBe('#E7B6AE');
    expect(DAY_PALETTE.sageGreen).toBe('#A5B393');
    expect(DAY_PALETTE.champagneGold).toBe('#C6A16B');
    expect(DAY_PALETTE.naturalTeak).toBe('#92684B');
    expect(DAY_PALETTE.softSkyBlue).toBe('#B9D6E5');

    expect(NIGHT_PALETTE.midnightBlue).toBe('#0D1529');
    expect(NIGHT_PALETTE.indigo).toBe('#213553');
    expect(NIGHT_PALETTE.lanternGold).toBe('#EFC779');
    expect(NIGHT_PALETTE.antiqueBronze).toBe('#8D683E');
    expect(NIGHT_PALETTE.deepForestGreen).toBe('#344B3C');
    expect(NIGHT_PALETTE.restrainedMaroon).toBe('#653039');

    for (const hex of [
      NIGHT_PALETTE.midnightBlue,
      NIGHT_PALETTE.fog,
      NIGHT_PALETTE.hemiSky,
      NIGHT_PALETTE.hemiGround,
      NIGHT_PALETTE.moonColor,
    ]) {
      const [r, , b] = hexToRgb(hex);
      expect(b, `Expected blue > red for ${hex}`).toBeGreaterThan(r);
    }
  });

  it('provides all 16 reusable procedural components plus all 3 new room modules', () => {
    const compDir = path.resolve(process.cwd(), 'src/features/world-3d/components');
    const requiredComps = [
      'JavaneseGate.tsx',
      'JogloRoof.tsx',
      'CarvedWoodPillar.tsx',
      'JanurDecoration.tsx',
      'JasmineGarland.tsx',
      'FloralArrangement.tsx',
      'TraditionalUmbrella.tsx',
      'GardenPath.tsx',
      'Lantern.tsx',
      'MiniatureTree.tsx',
      'ReceptionistNPC.tsx',
      'GuestAvatar.tsx',
      'ButterflySystem.tsx',
      'FireflySystem.tsx',
      'DayNightLighting.tsx',
      'DioramaFoundation.tsx',
    ];
    for (const file of requiredComps) {
      expect(fs.existsSync(path.join(compDir, file)), `Missing ${file}`).toBe(true);
    }

    const roomDir = path.resolve(process.cwd(), 'src/features/world-3d/rooms');
    for (const file of ['GaleriTresnaRoom.tsx', 'PendopoAgungRoom.tsx', 'TamanRembugRoom.tsx']) {
      expect(fs.existsSync(path.join(roomDir, file)), `Missing ${file}`).toBe(true);
    }
  });
});

describe('world-3d quality advisor (suggest, never force)', () => {
  const frames = (fps: number, seconds: number) =>
    Array.from({ length: Math.round(fps * seconds) }, () => 1 / fps);

  it('flags only severe sustained lag, not hitches or a smooth but slightly slow scene', () => {
    expect(evaluateLagWindow(frames(18, 7)).severe).toBe(true);
    expect(evaluateLagWindow(frames(30, 7)).severe).toBe(false);
    // Mostly 60 FPS with a few long hitches: average stays fine -> no suggestion
    const hitchy = [...frames(60, 6.5), 0.2, 0.2, 0.2];
    expect(evaluateLagWindow(hitchy).severe).toBe(false);
    // Tab-switch gaps are ignored, so a short window is incomplete
    expect(evaluateLagWindow([2, 3, ...frames(18, 2)]).complete).toBe(false);
  });

  it('shows at most 2 suggestions with a cool-down and respects "jangan tampilkan lagi"', () => {
    const t0 = 1_000_000_000;
    let rec = { ...EMPTY_SUGGESTION_RECORD };
    expect(canSuggest(rec, t0)).toBe(true);
    rec = recordSuggestionShown(rec, t0);
    expect(canSuggest(rec, t0 + 60_000)).toBe(false); // still cooling down
    expect(canSuggest(rec, t0 + LAG_THRESHOLDS.cooldownMs + 1)).toBe(true);
    rec = recordSuggestionShown(rec, t0 + LAG_THRESHOLDS.cooldownMs + 1);
    expect(canSuggest(rec, t0 + 60 * 60_000)).toBe(false); // max reached
    expect(canSuggest({ ...EMPTY_SUGGESTION_RECORD, optedOut: true }, t0)).toBe(false);
  });

  it('never changes quality by itself; accepting the suggestion lowers exactly one tier', async () => {
    const { useWorldStore } = await import('./store');
    useWorldStore.setState({ quality: 'high', lagSuggestion: null });
    useWorldStore.getState().reportSevereLag(17.6);
    const s = useWorldStore.getState();
    expect(s.quality).toBe('high');
    expect(s.lagSuggestion).toEqual({ fps: 18, target: 'medium' });
    s.acceptLagSuggestion();
    expect(useWorldStore.getState().quality).toBe('medium');
    expect(useWorldStore.getState().lagSuggestion).toBeNull();
    expect(lowerTier('low')).toBeNull();
  });
});

describe('world-3d guest wardrobe', () => {
  it('offers 6 Javanese outfits for men, 3 adat + 3 hijab Javanese outfits for women', () => {
    const pria = AVATAR_OUTFITS.filter((o) => o.gender === 'pria');
    const wanitaAdat = AVATAR_OUTFITS.filter((o) => o.gender === 'wanita' && o.style === 'adat');
    const wanitaHijab = AVATAR_OUTFITS.filter((o) => o.gender === 'wanita' && o.style === 'hijab');
    expect(pria).toHaveLength(6);
    expect(wanitaAdat).toHaveLength(3);
    expect(wanitaHijab).toHaveLength(3);
    expect(pria.every((o) => o.headwear.startsWith('blangkon'))).toBe(true);
    expect(wanitaHijab.every((o) => o.headwear.startsWith('hijab'))).toBe(true);
    expect(wanitaAdat.every((o) => o.headwear.startsWith('sanggul'))).toBe(true);
    expect(new Set(AVATAR_OUTFITS.map((o) => o.id)).size).toBe(AVATAR_OUTFITS.length);
  });

  it('falls back to the default outfit for unknown ids', () => {
    expect(getOutfit('tidak-ada').id).toBe(DEFAULT_OUTFIT_ID);
  });
});

describe('world-3d guest invite confirmation & cap-15 multiplayer', () => {
  it('resolves verified mock invites, auto-detects pairs from ?to=, and clamps quota', async () => {
    const { resolveGuestInvite, buildPartyLabel } = await import('./guest-invite');

    const raka = resolveGuestInvite({ guestCode: 'raka-pasangan' });
    expect(raka.isVerifiedInvite).toBe(true);
    expect(raka.maxGuests).toBe(2);
    expect(raka.primaryName).toBe('Raka');
    expect(buildPartyLabel(raka, 'hadir', 1)).toContain('Sendiri');
    expect(buildPartyLabel(raka, 'hadir', 2)).toContain('Berdua');
    expect(buildPartyLabel(raka, 'tidak_hadir', 2)).toBe('Berhalangan hadir');

    const andi = resolveGuestInvite({ guestCode: 'andi-solo' });
    expect(andi.maxGuests).toBe(1);

    const parsedPair = resolveGuestInvite({ toName: 'Dimas & Pasangan' });
    expect(parsedPair.maxGuests).toBe(2);
    expect(parsedPair.primaryName).toBe('Dimas');
    expect(parsedPair.companionLabel).toBe('Pasangan');

    const clamped = resolveGuestInvite({ toName: '<script>Ayu</script>', maxParam: '99' });
    expect(clamped.displayName).not.toContain('<');
    expect(clamped.maxGuests).toBe(5);
  });

  it('enforces MAX_ONLINE_PLAYERS (15) deterministically and reports queue position when full', async () => {
    const {
      evaluateLobbySlot,
      getAdaptiveBroadcastIntervalMs,
      MAX_ONLINE_PLAYERS,
    } = await import('./multiplayer');

    expect(MAX_ONLINE_PLAYERS).toBe(15);

    const entries = Array.from({ length: 16 }, (_, i) => ({
      id: `peer-${i + 1}`,
      name: `Tamu ${i + 1}`,
      room: 'pelataran-pambagya' as const,
      joinedAt: 10_000 + i * 100,
      hasCompanion: false,
      colorIndex: i % 5,
    }));

    const first = evaluateLobbySlot(entries, 'peer-1', MAX_ONLINE_PLAYERS);
    expect(first.status).toBe('connected');
    expect(first.activeCount).toBe(15);
    expect(first.queuePosition).toBe(0);

    const sixteenth = evaluateLobbySlot(entries, 'peer-16', MAX_ONLINE_PLAYERS);
    expect(sixteenth.status).toBe('full');
    expect(sixteenth.activeCount).toBe(15);
    expect(sixteenth.queuePosition).toBe(1);
    expect(sixteenth.admittedIds.has('peer-16')).toBe(false);

    const simFull = evaluateLobbySlot(
      [entries[0]!],
      'peer-1',
      MAX_ONLINE_PLAYERS,
      15,
    );
    expect(simFull.status).toBe('full');
    expect(simFull.queuePosition).toBe(1);

    expect(getAdaptiveBroadcastIntervalMs(3)).toBe(180);
    expect(getAdaptiveBroadcastIntervalMs(8)).toBe(360);
    expect(getAdaptiveBroadcastIntervalMs(15)).toBe(540);
  });

  it('supports optional companion wardrobe outfit selection and fallback', async () => {
    const { DEFAULT_COMPANION_OUTFIT_ID, getCompanionOutfit } = await import('./outfits');
    const { useWorldStore } = await import('./store');

    expect(getCompanionOutfit('unknown-id').id).toBe(DEFAULT_COMPANION_OUTFIT_ID);
    expect(getCompanionOutfit('hijab-solo-putri').id).toBe('hijab-solo-putri');

    const prevSeq = useWorldStore.getState().wardrobeOpenRequestSeq;
    useWorldStore.getState().setCompanionOutfit('hijab-kutubaru-sage');
    expect(useWorldStore.getState().companionOutfitId).toBe('hijab-kutubaru-sage');

    useWorldStore.getState().setCompanionOutfit('invalid-outfit');
    expect(useWorldStore.getState().companionOutfitId).toBe(DEFAULT_COMPANION_OUTFIT_ID);

    useWorldStore.getState().openWardrobeFor('companion');
    expect(useWorldStore.getState().wardrobeTarget).toBe('companion');
    expect(useWorldStore.getState().wardrobeOpenRequestSeq).toBe(prevSeq + 1);
  });

  it('validates guest emotes, enforces anti-spam cooldown, formats safe bubbles, and clears stale selection', async () => {
    const {
      computeEmotePose,
      EMOTE_COOLDOWN_MS,
      EMOTE_DURATION_MS,
      formatEmoteBubble,
      GUEST_EMOTES,
      isValidEmoteId,
    } = await import('./multiplayer');
    const { useWorldStore } = await import('./store');

    expect(GUEST_EMOTES.length).toBeGreaterThanOrEqual(4);
    expect(isValidEmoteId('wave')).toBe(true);
    expect(isValidEmoteId('salam')).toBe(true);
    expect(isValidEmoteId('hack')).toBe(false);

    const t0 = 5_000_000;
    const bubble = formatEmoteBubble({
      emoteId: 'wave',
      targetName: '<Dina>',
      sentAt: t0,
      expiresAt: t0 + EMOTE_DURATION_MS,
    });
    expect(bubble).toContain('Dina');
    expect(bubble).not.toContain('<');

    const wavePose = computeEmotePose(
      { emoteId: 'wave', sentAt: t0, expiresAt: t0 + EMOTE_DURATION_MS },
      t0 + 400,
    );
    expect(wavePose).not.toBeNull();
    expect(wavePose!.rightArmZ).toBeGreaterThan(1.5);
    expect(
      computeEmotePose(
        { emoteId: 'wave', sentAt: t0, expiresAt: t0 + EMOTE_DURATION_MS },
        t0 + EMOTE_DURATION_MS + 1,
      ),
    ).toBeNull();

    useWorldStore.setState({ lastEmoteSentAt: 0, selfEmote: null, selectedRemotePeerId: 'peer-2' });
    expect(useWorldStore.getState().triggerEmote('wave', { id: 'peer-2', name: 'Dina' }, t0)).toBe(true);
    expect(useWorldStore.getState().triggerEmote('cheer', null, t0 + 200)).toBe(false);
    expect(useWorldStore.getState().triggerEmote('cheer', null, t0 + EMOTE_COOLDOWN_MS)).toBe(true);
    useWorldStore.getState().clearSelfEmote();

    // Auto-deselects remote peer when they leave the active room
    useWorldStore.getState().setVisibleRemoteIds(['peer-1']);
    expect(useWorldStore.getState().selectedRemotePeerId).toBeNull();
  });
});
