/**
 * Shared (client + server) fishing rules for the Taman Rembug ponds:
 * fish catalogue, rarity odds, weight rolls, collection book and leaderboard shaping.
 * Pure functions only — every random draw takes an injectable `rng` so tests are deterministic.
 */

import { DEFAULT_GUEST_NAME } from '@repo/utils';

export type Rng = () => number;

export type FishRarity = 'biasa' | 'tidak-biasa' | 'langka' | 'epik' | 'legendaris';

export interface FishRarityInfo {
  id: FishRarity;
  label: string;
  /** Relative odds before pond modifiers */
  weight: number;
  color: string;
}

export const FISH_RARITIES: readonly FishRarityInfo[] = [
  { id: 'biasa', label: 'Biasa', weight: 52, color: '#7E8C6C' },
  { id: 'tidak-biasa', label: 'Tidak Biasa', weight: 27, color: '#3F8A5F' },
  { id: 'langka', label: 'Langka', weight: 13, color: '#3570A8' },
  { id: 'epik', label: 'Epik', weight: 6, color: '#8A4FB8' },
  { id: 'legendaris', label: 'Legendaris', weight: 2, color: '#C8921A' },
];

export function getRarityInfo(id: FishRarity): FishRarityInfo {
  return FISH_RARITIES.find((r) => r.id === id) ?? FISH_RARITIES[0]!;
}

export function rarityIndex(id: FishRarity): number {
  return Math.max(0, FISH_RARITIES.findIndex((r) => r.id === id));
}

export interface FishSpecies {
  id: string;
  name: string;
  rarity: FishRarity;
  minKg: number;
  maxKg: number;
  /** Body colour (3D fish + collection art) */
  color: string;
  /** Fin / pattern accent */
  accent: string;
  note: string;
}

export const FISH_SPECIES: readonly FishSpecies[] = [
  // Biasa
  { id: 'wader', name: 'Ikan Wader', rarity: 'biasa', minKg: 0.04, maxKg: 0.35, color: '#C9CFC4', accent: '#8E9A93', note: 'Kecil, gesit, sering bergerombol di tepian.' },
  { id: 'mujair', name: 'Ikan Mujair', rarity: 'biasa', minKg: 0.15, maxKg: 1.2, color: '#7D8B6A', accent: '#56624A', note: 'Penghuni setia kolam kampung.' },
  { id: 'nila', name: 'Ikan Nila', rarity: 'biasa', minKg: 0.25, maxKg: 2, color: '#9AA5A8', accent: '#6E7B80', note: 'Lauk favorit untuk pecel dan bakar.' },
  { id: 'lele', name: 'Ikan Lele', rarity: 'biasa', minKg: 0.3, maxKg: 3, color: '#5E5648', accent: '#3E382E', note: 'Berkumis panjang, senang di dasar kolam.' },
  // Tidak Biasa
  { id: 'tawes', name: 'Ikan Tawes', rarity: 'tidak-biasa', minKg: 0.3, maxKg: 1.8, color: '#D9D2B8', accent: '#B9A877', note: 'Sisik keperakan yang berkilau di bawah matahari.' },
  { id: 'bawal', name: 'Ikan Bawal', rarity: 'tidak-biasa', minKg: 0.5, maxKg: 3.5, color: '#9FA7AD', accent: '#C5654E', note: 'Pipih lebar dengan sirip kemerahan.' },
  { id: 'gurame', name: 'Ikan Gurame', rarity: 'tidak-biasa', minKg: 0.8, maxKg: 5, color: '#8E8A6E', accent: '#5F5B44', note: 'Hidangan istimewa di meja kenduri.' },
  // Langka
  { id: 'gabus', name: 'Ikan Gabus', rarity: 'langka', minKg: 0.8, maxKg: 6, color: '#5A5F4A', accent: '#2F3326', note: 'Pemangsa tangguh, tarikannya kuat.' },
  { id: 'patin', name: 'Ikan Patin', rarity: 'langka', minKg: 1.5, maxKg: 12, color: '#B7BCC2', accent: '#7F868E', note: 'Besar dan licin, betah di air dalam.' },
  { id: 'koi-kohaku', name: 'Koi Kohaku', rarity: 'langka', minKg: 1.2, maxKg: 9, color: '#F4F0E6', accent: '#D2452E', note: 'Putih bersih bertotol merah, lambang keberuntungan.' },
  // Epik
  { id: 'sidat', name: 'Ikan Sidat', rarity: 'epik', minKg: 1, maxKg: 8, color: '#4E5A3C', accent: '#2C3322', note: 'Seperti belut raksasa yang licin dan liat.' },
  { id: 'belida', name: 'Ikan Belida', rarity: 'epik', minKg: 2, maxKg: 10, color: '#C8C2B0', accent: '#8F8670', note: 'Ikan pusaka berpunggung bungkuk.' },
  { id: 'arwana-emas', name: 'Arwana Emas', rarity: 'epik', minKg: 1.5, maxKg: 7, color: '#E3B23C', accent: '#A8741C', note: 'Sisik emas berkilau, konon membawa rezeki.' },
  // Legendaris
  { id: 'ikan-dewa', name: 'Ikan Dewa', rarity: 'legendaris', minKg: 3, maxKg: 22, color: '#B9C7C9', accent: '#7C9095', note: 'Kancra bodas penjaga sendang yang dikeramatkan.' },
  { id: 'koi-kencana', name: 'Koi Ratri Kencana', rarity: 'legendaris', minKg: 4, maxKg: 18, color: '#F2C94C', accent: '#1D2B4F', note: 'Koi emas berpola malam — hanya muncul bagi yang sabar.' },
];

export function getSpecies(id: string): FishSpecies | null {
  return FISH_SPECIES.find((s) => s.id === id) ?? null;
}

export type FishingPondId = 'sendang-tirta' | 'sendang-kencana' | 'kolam-koi';

export interface FishingPondRules {
  id: FishingPondId;
  name: string;
  /** Multiplier applied to the odds of langka / epik / legendaris */
  rareBoost: number;
  blurb: string;
}

export const FISHING_POND_RULES: Record<FishingPondId, FishingPondRules> = {
  'sendang-tirta': {
    id: 'sendang-tirta',
    name: 'Sendang Tirta',
    rareBoost: 1,
    blurb: 'Kolam dangkal yang ramai — ikan cepat menyambar.',
  },
  'sendang-kencana': {
    id: 'sendang-kencana',
    name: 'Sendang Kencana',
    rareBoost: 1.5,
    blurb: 'Kolam dalam yang tenang — ikan langka lebih sering muncul.',
  },
  'kolam-koi': {
    id: 'kolam-koi',
    name: 'Kolam Koi',
    rareBoost: 1.2,
    blurb: 'Kolam utama berjembatan — memancing dari jembatan atau tepian.',
  },
};

export function isFishingPondId(v: unknown): v is FishingPondId {
  return v === 'sendang-tirta' || v === 'sendang-kencana' || v === 'kolam-koi';
}

export interface RolledFish {
  speciesId: string;
  rarity: FishRarity;
  /** Whole grams so totals never drift */
  weightGrams: number;
}

export function rollRarity(rng: Rng, pondId: FishingPondId = 'sendang-tirta'): FishRarity {
  const boost = FISHING_POND_RULES[pondId].rareBoost;
  const weights = FISH_RARITIES.map((r) => (rarityIndex(r.id) >= 2 ? r.weight * boost : r.weight));
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * total;
  for (let i = 0; i < FISH_RARITIES.length; i++) {
    pick -= weights[i]!;
    if (pick < 0) return FISH_RARITIES[i]!.id;
  }
  return FISH_RARITIES[FISH_RARITIES.length - 1]!.id;
}

/** Biased toward small fish; ~4% of catches are "trophy" size near the species maximum */
export function rollWeightGrams(species: FishSpecies, rng: Rng): number {
  const trophy = rng() < 0.04;
  const u = trophy ? 0.85 + rng() * 0.15 : Math.pow(rng(), 2.2);
  const kg = species.minKg + (species.maxKg - species.minKg) * u;
  return clampGrams(species, Math.round(kg * 1000));
}

function clampGrams(species: FishSpecies, grams: number): number {
  return Math.max(Math.round(species.minKg * 1000), Math.min(Math.round(species.maxKg * 1000), grams));
}

export function rollFish(rng: Rng, pondId: FishingPondId = 'sendang-tirta'): RolledFish {
  const rarity = rollRarity(rng, pondId);
  const pool = FISH_SPECIES.filter((s) => s.rarity === rarity);
  const species = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
  return { speciesId: species.id, rarity, weightGrams: rollWeightGrams(species, rng) };
}

export function isPlausibleFish(fish: RolledFish): boolean {
  const species = getSpecies(fish.speciesId);
  if (!species || species.rarity !== fish.rarity) return false;
  if (!Number.isInteger(fish.weightGrams)) return false;
  return clampGrams(species, fish.weightGrams) === fish.weightGrams;
}

/** 0.2 (tiny wader) … 1 (trophy legendary): how hard the fish fights on the line */
export function fishStrength(fish: RolledFish): number {
  const species = getSpecies(fish.speciesId);
  const span = species ? species.maxKg - species.minKg : 1;
  const frac = species && span > 0 ? (fish.weightGrams / 1000 - species.minKg) / span : 0.5;
  const s = 0.22 + rarityIndex(fish.rarity) * 0.15 + Math.max(0, Math.min(1, frac)) * 0.2;
  return Math.max(0.2, Math.min(1, s));
}

export function formatWeight(grams: number): string {
  if (grams < 1000) return `${grams} g`;
  return `${(grams / 1000).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg`;
}

/* ------------------------------------------------------------------ */
/* Collection book (kept on the guest's device)                         */
/* ------------------------------------------------------------------ */

export interface CaughtFish extends RolledFish {
  caughtAt: string;
  pondId: FishingPondId;
}

export interface FishCollection {
  version: 1;
  species: Record<string, { count: number; bestGrams: number }>;
  total: number;
  biggest: CaughtFish | null;
  recent: CaughtFish[];
  /** Leaderboard rows that belong to this device (to highlight "Anda") */
  myEntryIds: string[];
}

export const EMPTY_COLLECTION: FishCollection = {
  version: 1,
  species: {},
  total: 0,
  biggest: null,
  recent: [],
  myEntryIds: [],
};

export interface CatchOutcome {
  collection: FishCollection;
  isNewSpecies: boolean;
  isSpeciesBest: boolean;
  isBiggestEver: boolean;
}

export function addCatchToCollection(collection: FishCollection, fish: CaughtFish, entryId?: string | null): CatchOutcome {
  const prev = collection.species[fish.speciesId];
  const isNewSpecies = !prev;
  const isSpeciesBest = !prev || fish.weightGrams > prev.bestGrams;
  const isBiggestEver = !collection.biggest || fish.weightGrams > collection.biggest.weightGrams;
  return {
    isNewSpecies,
    isSpeciesBest,
    isBiggestEver,
    collection: {
      version: 1,
      species: {
        ...collection.species,
        [fish.speciesId]: {
          count: (prev?.count ?? 0) + 1,
          bestGrams: Math.max(prev?.bestGrams ?? 0, fish.weightGrams),
        },
      },
      total: collection.total + 1,
      biggest: isBiggestEver ? fish : collection.biggest,
      recent: [fish, ...collection.recent].slice(0, 12),
      myEntryIds: entryId ? [entryId, ...collection.myEntryIds].slice(0, 50) : collection.myEntryIds,
    },
  };
}

/** Accepts only a well-formed stored collection; anything else starts fresh */
export function parseCollection(raw: unknown): FishCollection {
  if (!raw || typeof raw !== 'object') return EMPTY_COLLECTION;
  const c = raw as Partial<FishCollection>;
  if (c.version !== 1 || typeof c.total !== 'number' || !c.species || typeof c.species !== 'object') {
    return EMPTY_COLLECTION;
  }
  const species: FishCollection['species'] = {};
  for (const [id, v] of Object.entries(c.species)) {
    if (!getSpecies(id) || !v || typeof v.count !== 'number' || typeof v.bestGrams !== 'number') continue;
    species[id] = { count: Math.max(0, Math.floor(v.count)), bestGrams: Math.max(0, Math.floor(v.bestGrams)) };
  }
  const validFish = (f: unknown): f is CaughtFish =>
    !!f && typeof f === 'object' && isPlausibleFish(f as RolledFish) && isFishingPondId((f as CaughtFish).pondId);
  return {
    version: 1,
    species,
    total: Math.max(0, Math.floor(c.total)),
    biggest: validFish(c.biggest) ? c.biggest : null,
    recent: Array.isArray(c.recent) ? c.recent.filter(validFish).slice(0, 12) : [],
    myEntryIds: Array.isArray(c.myEntryIds)
      ? c.myEntryIds.filter((id): id is string => typeof id === 'string').slice(0, 50)
      : [],
  };
}

/* ------------------------------------------------------------------ */
/* Leaderboard                                                          */
/* ------------------------------------------------------------------ */

export interface FishLeaderboardEntry {
  id: string;
  guestName: string;
  speciesId: string;
  rarity: FishRarity;
  weightGrams: number;
  pondId: FishingPondId;
  createdAt: string;
}

export const FISHING_LIMITS = {
  leaderboardSize: 10,
  /** Rows fetched before keeping each angler's best */
  leaderboardScan: 200,
  /** A real cast + wait + fight never takes less than this */
  minFightMs: 2500,
  ticketTtlMs: 10 * 60_000,
} as const;

/**
 * Keeps each angler's single biggest catch so one guest cannot fill the board.
 * Anglers are told apart by invite code, else by name; anonymous "Tamu Undangan" rows are kept apart.
 * Input must already be sorted heaviest first.
 */
export function pickLeaderboard(
  rows: ReadonlyArray<FishLeaderboardEntry & { guestCode?: string | null }>,
  limit: number = FISHING_LIMITS.leaderboardSize,
): FishLeaderboardEntry[] {
  const seen = new Set<string>();
  const out: FishLeaderboardEntry[] = [];
  for (const row of rows) {
    const name = row.guestName.trim().toLowerCase();
    const key = row.guestCode
      ? `c:${row.guestCode}`
      : name && name !== DEFAULT_GUEST_NAME.toLowerCase()
        ? `n:${name}`
        : `id:${row.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const { guestCode: _omit, ...entry } = row;
    void _omit;
    out.push(entry);
    if (out.length >= limit) break;
  }
  return out;
}
