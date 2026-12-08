import { create } from 'zustand';
import {
  addCatchToCollection,
  EMPTY_COLLECTION,
  parseCollection,
  type CatchOutcome,
  type CaughtFish,
  type FishCollection,
  type FishingPondId,
  type FishLeaderboardEntry,
} from '@/lib/fishing';
import { fetchLeaderboard } from './fishingClient';

const STORAGE_KEY = 'wedding-fishing-collection-v1';

export type FishingBookTab = 'collection' | 'leaderboard';

interface FishingStoreState {
  /** Pond the guest is fishing at (the fishing panel is open) */
  pondId: FishingPondId | null;
  bookTab: FishingBookTab | null;
  collection: FishCollection;
  hydrated: boolean;
  leaderboard: FishLeaderboardEntry[];
  totalCatches: number;
  leaderboardStatus: 'idle' | 'loading' | 'ready' | 'error';

  startFishing: (pondId: FishingPondId) => void;
  stopFishing: () => void;
  openBook: (tab: FishingBookTab) => void;
  closeBook: () => void;
  hydrateCollection: () => void;
  recordCatch: (fish: CaughtFish, entryId: string | null) => CatchOutcome;
  /** Marks a leaderboard row as this device's (after the server confirmed the catch) */
  rememberEntry: (entryId: string) => void;
  loadLeaderboard: (force?: boolean) => Promise<void>;
}

function readStored(): FishCollection {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? parseCollection(JSON.parse(raw)) : EMPTY_COLLECTION;
  } catch {
    return EMPTY_COLLECTION;
  }
}

function writeStored(collection: FishCollection): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
  } catch {
    // Private mode / quota: the collection simply lives for this visit
  }
}

export const useFishingStore = create<FishingStoreState>((set, get) => ({
  pondId: null,
  bookTab: null,
  collection: EMPTY_COLLECTION,
  hydrated: false,
  leaderboard: [],
  totalCatches: 0,
  leaderboardStatus: 'idle',

  startFishing: (pondId) => {
    get().hydrateCollection();
    set({ pondId, bookTab: null });
  },
  stopFishing: () => set({ pondId: null }),
  openBook: (bookTab) => {
    get().hydrateCollection();
    set({ bookTab });
    if (bookTab === 'leaderboard') void get().loadLeaderboard(true);
  },
  closeBook: () => set({ bookTab: null }),
  hydrateCollection: () => {
    if (get().hydrated || typeof window === 'undefined') return;
    set({ collection: readStored(), hydrated: true });
  },
  recordCatch: (fish, entryId) => {
    get().hydrateCollection();
    const outcome = addCatchToCollection(get().collection, fish, entryId);
    writeStored(outcome.collection);
    set({ collection: outcome.collection });
    return outcome;
  },
  rememberEntry: (entryId) => {
    const c = get().collection;
    if (c.myEntryIds.includes(entryId)) return;
    const collection = { ...c, myEntryIds: [entryId, ...c.myEntryIds].slice(0, 50) };
    writeStored(collection);
    set({ collection });
  },
  loadLeaderboard: async (force = false) => {
    const status = get().leaderboardStatus;
    if (status === 'loading' || (status === 'ready' && !force)) return;
    set({ leaderboardStatus: 'loading' });
    try {
      const { entries, totalCatches } = await fetchLeaderboard();
      set({ leaderboard: entries, totalCatches, leaderboardStatus: 'ready' });
    } catch {
      set({ leaderboardStatus: 'error' });
    }
  },
}));
