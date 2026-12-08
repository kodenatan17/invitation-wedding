import { describe, expect, it } from 'vitest';
import {
  addCatchToCollection,
  EMPTY_COLLECTION,
  FISH_RARITIES,
  FISH_SPECIES,
  fishStrength,
  formatWeight,
  getSpecies,
  isPlausibleFish,
  parseCollection,
  pickLeaderboard,
  rollFish,
  rollRarity,
  type CaughtFish,
  type FishLeaderboardEntry,
  type Rng,
} from '@/lib/fishing';
import { findNearestInteractable, resolvePlayerCollision } from '../collision';
import { INTERACTABLES_BY_ROOM } from '../palette';
import { castLine, createFishingState, setHook, stepFishing, type FishingState } from './engine';
import {
  castTarget,
  FISHING_PONDS,
  getPondPlacement,
  isOpenWater,
  pondIdFromInteractable,
  pondInteractableId,
  ROUND_FISHING_PONDS,
} from './ponds';
import {
  encodeLocalFishing,
  fishingMetaKey,
  fishingSyncKey,
  parseFishingSnapshot,
  yawTowards,
} from './remote';
import { fishingRuntime, resetFishingRuntime } from './runtime';
import { getGroundHeight } from '../collision';

/** Small deterministic PRNG (mulberry32) */
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('fish catalogue & rolls', () => {
  it('has species for every rarity with sane weight ranges', () => {
    for (const r of FISH_RARITIES) expect(FISH_SPECIES.some((s) => s.rarity === r.id)).toBe(true);
    for (const s of FISH_SPECIES) expect(s.maxKg).toBeGreaterThan(s.minKg);
    expect(new Set(FISH_SPECIES.map((s) => s.id)).size).toBe(FISH_SPECIES.length);
  });

  it('rolls plausible fish within each species range', () => {
    const rng = seeded(7);
    for (let i = 0; i < 2000; i++) {
      const fish = rollFish(rng, i % 2 ? 'sendang-kencana' : 'sendang-tirta');
      expect(isPlausibleFish(fish)).toBe(true);
      const sp = getSpecies(fish.speciesId)!;
      expect(fish.weightGrams).toBeGreaterThanOrEqual(Math.round(sp.minKg * 1000));
      expect(fish.weightGrams).toBeLessThanOrEqual(Math.round(sp.maxKg * 1000));
    }
  });

  it('keeps legendaries rare and makes Sendang Kencana richer in rare fish', () => {
    const count = (pond: 'sendang-tirta' | 'sendang-kencana') => {
      const rng = seeded(42);
      let rare = 0;
      let legend = 0;
      for (let i = 0; i < 20000; i++) {
        const r = rollRarity(rng, pond);
        if (r === 'langka' || r === 'epik' || r === 'legendaris') rare++;
        if (r === 'legendaris') legend++;
      }
      return { rare, legend };
    };
    const tirta = count('sendang-tirta');
    const kencana = count('sendang-kencana');
    expect(tirta.legend / 20000).toBeGreaterThan(0.01);
    expect(tirta.legend / 20000).toBeLessThan(0.035);
    expect(kencana.rare).toBeGreaterThan(tirta.rare * 1.25);
  });

  it('rejects forged fish', () => {
    expect(isPlausibleFish({ speciesId: 'wader', rarity: 'biasa', weightGrams: 50_000 })).toBe(false);
    expect(isPlausibleFish({ speciesId: 'wader', rarity: 'legendaris', weightGrams: 100 })).toBe(false);
    expect(isPlausibleFish({ speciesId: 'paus', rarity: 'biasa', weightGrams: 100 })).toBe(false);
  });

  it('scales strength with rarity and size', () => {
    expect(fishStrength({ speciesId: 'wader', rarity: 'biasa', weightGrams: 40 })).toBeLessThan(0.3);
    expect(fishStrength({ speciesId: 'ikan-dewa', rarity: 'legendaris', weightGrams: 22000 })).toBe(1);
  });

  it('formats weights for people', () => {
    expect(formatWeight(350)).toBe('350 g');
    expect(formatWeight(12340)).toBe('12,34 kg');
  });
});

describe('collection book', () => {
  const fish = (speciesId: string, weightGrams: number): CaughtFish => ({
    speciesId,
    rarity: getSpecies(speciesId)!.rarity,
    weightGrams,
    pondId: 'sendang-tirta',
    caughtAt: '2026-12-08T10:00:00.000Z',
  });

  it('tracks counts, personal bests and the biggest catch', () => {
    const a = addCatchToCollection(EMPTY_COLLECTION, fish('nila', 900), 'e1');
    expect(a.isNewSpecies && a.isBiggestEver).toBe(true);
    const b = addCatchToCollection(a.collection, fish('nila', 600), null);
    expect(b.isNewSpecies || b.isSpeciesBest || b.isBiggestEver).toBe(false);
    const c = addCatchToCollection(b.collection, fish('patin', 8000), 'e2');
    expect(c.isBiggestEver).toBe(true);
    expect(c.collection.species.nila).toEqual({ count: 2, bestGrams: 900 });
    expect(c.collection.total).toBe(3);
    expect(c.collection.biggest?.speciesId).toBe('patin');
    expect(c.collection.myEntryIds).toEqual(['e2', 'e1']);
  });

  it('survives a round trip through storage and drops garbage', () => {
    const { collection } = addCatchToCollection(EMPTY_COLLECTION, fish('gurame', 2000), 'x');
    expect(parseCollection(JSON.parse(JSON.stringify(collection)))).toEqual(collection);
    expect(parseCollection({ version: 2 })).toEqual(EMPTY_COLLECTION);
    expect(parseCollection('nope')).toEqual(EMPTY_COLLECTION);
    const tampered = parseCollection({ ...collection, species: { ...collection.species, paus: { count: 1, bestGrams: 1 } } });
    expect(Object.keys(tampered.species)).toEqual(['gurame']);
  });
});

describe('leaderboard', () => {
  const row = (id: string, guestName: string, weightGrams: number, guestCode: string | null = null) => ({
    id,
    guestName,
    guestCode,
    speciesId: 'patin',
    rarity: 'langka' as const,
    weightGrams,
    pondId: 'sendang-kencana' as const,
    createdAt: '2026-12-08T10:00:00.000Z',
  });

  it("keeps each angler's best fish and keeps anonymous guests apart", () => {
    const rows = [
      row('1', 'Raka', 9000, 'raka-solo'),
      row('2', 'Raka & Pasangan', 8000, 'raka-solo'),
      row('3', 'Tamu Undangan', 7000),
      row('4', 'Tamu Undangan', 6000),
      row('5', 'Dina', 5000),
      row('6', 'dina', 4000),
    ];
    const board: FishLeaderboardEntry[] = pickLeaderboard(rows);
    expect(board.map((e) => e.id)).toEqual(['1', '3', '4', '5']);
    expect(board[0]).not.toHaveProperty('guestCode');
  });

  it('caps the board size', () => {
    const rows = Array.from({ length: 30 }, (_, i) => row(String(i), `Tamu ${i}`, 30000 - i));
    expect(pickLeaderboard(rows)).toHaveLength(10);
  });
});

describe('tug-of-war engine', () => {
  function play(strength: number, policy: (s: FishingState) => boolean, seed = 3) {
    const rng = seeded(seed);
    let s = castLine(createFishingState(), rng);
    let elapsed = 0;
    while (elapsed < 120) {
      const holding = s.phase === 'reeling' ? policy(s) : false;
      s = stepFishing(s, { holding, fishReady: true, strength }, 1 / 60, rng);
      if (s.phase === 'bite') s = setHook(s);
      if (s.phase === 'caught' || s.phase === 'escaped' || s.phase === 'snapped') break;
      elapsed += 1 / 60;
    }
    return { state: s, elapsed };
  }

  const sensible = (s: FishingState) => s.tension < 0.6;

  it('lands every rarity with a sensible hold-and-release rhythm', () => {
    for (const strength of [0.25, 0.5, 0.75, 1]) {
      for (const seed of [1, 2, 3]) {
        const { state, elapsed } = play(strength, sensible, seed);
        expect(state.phase).toBe('caught');
        expect(elapsed).toBeLessThan(45);
      }
    }
  });

  it('snaps the line when the guest never lets go', () => {
    expect(play(0.6, () => true).state.phase).toBe('snapped');
  });

  it('lets the fish swim off when the guest never pulls', () => {
    const { state } = play(0.6, () => false);
    expect(state.phase).toBe('escaped');
    expect(state.escape).toBe('slack');
  });

  it('loses the fish when the bite is missed', () => {
    const rng = seeded(9);
    let s = castLine(createFishingState(), rng);
    for (let i = 0; i < 60 * 12 && s.phase !== 'escaped'; i++) {
      s = stepFishing(s, { holding: false, fishReady: true, strength: 0.5 }, 1 / 60, rng);
    }
    expect(s.phase).toBe('escaped');
    expect(s.escape).toBe('late');
  });

  it('keeps waiting while the server has not answered yet', () => {
    const rng = seeded(4);
    let s = castLine(createFishingState(), rng);
    for (let i = 0; i < 60 * 10; i++) s = stepFishing(s, { holding: false, fishReady: false, strength: 0.5 }, 1 / 60, rng);
    expect(s.phase).toBe('waiting');
  });
});

describe('Taman Rembug fishing ponds', () => {
  it('registers an interactable for each pond', () => {
    for (const pond of FISHING_PONDS) {
      const id = pondInteractableId(pond.id);
      expect(INTERACTABLES_BY_ROOM['taman-rembug'].some((i) => i.id === id)).toBe(true);
      expect(pondIdFromInteractable(id)).toBe(pond.id);
    }
    expect(pondIdFromInteractable('npc-wiryo')).toBeNull();
  });

  it('keeps guests out of the water but lets them fish from the bank', () => {
    for (const pond of ROUND_FISHING_PONDS) {
      const inWater = resolvePlayerCollision(pond.x, pond.z + 0.1, 'taman-rembug');
      expect(Math.hypot(inWater.x - pond.x, inWater.z - pond.z)).toBeGreaterThan(pond.radius);

      // At least one bank spot (8 directions) is reachable and offers the pond as the nearest interaction
      const fishable = Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        const want = { x: pond.x + Math.cos(a) * (pond.radius + 0.45), z: pond.z + Math.sin(a) * (pond.radius + 0.45) };
        const got = resolvePlayerCollision(want.x, want.z, 'taman-rembug');
        const settled = Math.hypot(got.x - want.x, got.z - want.z) < 0.05;
        const nearest = findNearestInteractable(got.x, got.z, 'taman-rembug');
        return settled && nearest?.id === pondInteractableId(pond.id);
      }).filter(Boolean).length;
      expect(fishable).toBeGreaterThanOrEqual(3);
    }
  });

  it('lands the float inside the water', () => {
    for (const pond of ROUND_FISHING_PONDS) {
      const t = castTarget(pond, pond.x + pond.radius + 0.5, pond.z);
      expect(Math.hypot(t.x - pond.x, t.z - pond.z)).toBeLessThan(pond.radius * 0.6);
    }
  });

  it('does not overlap the koi pond, gazebo or the west gate path', () => {
    const koi = { x: 0.15, z: -0.85, rx: 3.45 + 0.3, rz: 1.95 + 0.3 };
    for (const pond of ROUND_FISHING_PONDS) {
      // nearest point of the fishing pond to the koi ellipse centre must stay outside the koi ellipse
      const dx = koi.x - pond.x;
      const dz = koi.z - pond.z;
      const len = Math.hypot(dx, dz);
      const px = pond.x + (dx / len) * pond.radius;
      const pz = pond.z + (dz / len) * pond.radius;
      expect(((px - koi.x) / koi.rx) ** 2 + ((pz - koi.z) / koi.rz) ** 2).toBeGreaterThan(1);
    }
    // The walk in from the west gate (z ≈ -0.4) stays clear
    const spawn = resolvePlayerCollision(-5.8, -0.4, 'taman-rembug');
    expect(spawn).toEqual({ x: -5.8, z: -0.4 });
  });
});

describe('fishing in the koi pond (bridge & bank)', () => {
  const koi = getPondPlacement('kolam-koi');

  it('is offered on the arched bridge', () => {
    for (const z of [-2.2, -0.85, 0.6]) {
      const at = resolvePlayerCollision(0, z, 'taman-rembug');
      expect(getGroundHeight(at.x, at.z, 'taman-rembug')).toBeGreaterThan(0.06);
      expect(findNearestInteractable(at.x, at.z, 'taman-rembug')?.id).toBe(pondInteractableId('kolam-koi'));
    }
  });

  it('casts over the rail into open water on the side the guest faces', () => {
    const east = castTarget(koi, 0, -0.85, Math.PI / 2);
    const west = castTarget(koi, 0, -0.85, -Math.PI / 2);
    expect(east.x).toBeGreaterThan(koi.bridgeHalfWidth);
    expect(west.x).toBeLessThan(-koi.bridgeHalfWidth);
    expect(isOpenWater(koi, east.x, east.z)).toBe(true);
    expect(isOpenWater(koi, west.x, west.z)).toBe(true);
    // Looking along the bridge: still lands in water, never on the planks
    for (const yaw of [0, Math.PI]) {
      for (const z of [-2.9, -0.85, 1.2]) {
        const t = castTarget(koi, 0.3, z, yaw);
        expect(isOpenWater(koi, t.x, t.z)).toBe(true);
      }
    }
  });

  it('casts into open water from any reachable bank spot', () => {
    let tried = 0;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const want = { x: koi.x + Math.cos(a) * (koi.radius + 0.5), z: koi.z + Math.sin(a) * (koi.radiusZ + 0.5) };
      const at = resolvePlayerCollision(want.x, want.z, 'taman-rembug');
      if (findNearestInteractable(at.x, at.z, 'taman-rembug')?.id !== pondInteractableId('kolam-koi')) continue;
      tried++;
      const t = castTarget(koi, at.x, at.z, yawTowards(at.x, at.z, koi.x, koi.z));
      expect(isOpenWater(koi, t.x, t.z)).toBe(true);
    }
    expect(tried).toBeGreaterThanOrEqual(4);
  });

  it('accepts koi-pond catches on the server rules', () => {
    expect(isPlausibleFish(rollFish(seeded(5), 'kolam-koi'))).toBe(true);
  });
});

describe('fishing seen by other guests', () => {
  it('sends nothing while not fishing and a compact snapshot while fishing', () => {
    resetFishingRuntime();
    expect(encodeLocalFishing()).toBeNull();
    expect(fishingSyncKey(null)).toBe('off');

    fishingRuntime.active = true;
    fishingRuntime.phase = 'reeling';
    fishingRuntime.targetX = 1.234;
    fishingRuntime.targetZ = -0.876;
    fishingRuntime.tension = 0.4567;
    fishingRuntime.progress = 0.5;
    fishingRuntime.pull = 0.3;
    const snap = encodeLocalFishing()!;
    expect(snap).toEqual({ ph: 'reeling', tx: 1.23, tz: -0.88, te: 0.46, pr: 0.5, pu: 0.3 });
    expect(JSON.stringify(snap).length).toBeLessThan(80);
    expect(fishingMetaKey(snap)).toBe('on');

    // A visible change in the fight triggers a new broadcast; jitter below 0.1 does not
    const moved = { ...snap, te: 0.62 };
    expect(fishingSyncKey(moved)).not.toBe(fishingSyncKey(snap));
    expect(fishingSyncKey({ ...snap, te: 0.47 })).toBe(fishingSyncKey(snap));

    fishingRuntime.phase = 'caught';
    fishingRuntime.caughtSpeciesId = 'koi-kohaku';
    fishingRuntime.caughtGrams = 3200;
    const caught = encodeLocalFishing()!;
    expect(caught.sp).toBe('koi-kohaku');
    expect(fishingMetaKey(caught)).toBe('caught:koi-kohaku:3200');
    resetFishingRuntime();
  });

  it("validates a peer's snapshot from the network", () => {
    expect(parseFishingSnapshot(null)).toBeNull();
    expect(parseFishingSnapshot({ ph: 'dancing', tx: 0, tz: 0 })).toBeNull();
    expect(parseFishingSnapshot({ ph: 'waiting', tx: 999, tz: 0 })).toBeNull();
    expect(parseFishingSnapshot({ ph: 'reeling', tx: 1, tz: 2, te: 7, pr: -1, pu: 'x' })).toEqual({
      ph: 'reeling',
      tx: 1,
      tz: 2,
      te: 1,
      pr: 0,
      pu: 0,
    });
    // Unknown species or a fish shown outside the "caught" phase is dropped
    expect(parseFishingSnapshot({ ph: 'caught', tx: 1, tz: 2, sp: '<img>', w: 10 })?.sp).toBeUndefined();
    expect(parseFishingSnapshot({ ph: 'waiting', tx: 1, tz: 2, sp: 'nila', w: 500 })?.sp).toBeUndefined();
    expect(parseFishingSnapshot({ ph: 'caught', tx: 1, tz: 2, sp: 'nila', w: 500 })).toMatchObject({ sp: 'nila', w: 500 });
  });
});
