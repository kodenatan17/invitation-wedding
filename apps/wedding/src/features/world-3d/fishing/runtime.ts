import type { FishingPhase } from './engine';

/**
 * Per-frame fishing values shared with the 3D scene (rod, line, float, ripples) without
 * pushing 60 updates a second through React state.
 */
export const fishingRuntime = {
  active: false,
  phase: 'ready' as FishingPhase,
  tension: 0,
  progress: 0,
  pull: 0,
  /** Float landing point in world space */
  targetX: 0,
  targetZ: 0,
  /** Pond centre (the fish swims away from the guest along this axis) */
  pondX: 0,
  pondZ: 0,
  /** Colour of the hooked fish, revealed when it is landed */
  fishColor: '#C9CFC4',
  /** Landed fish, shown to other guests in the "Dapat …!" bubble */
  caughtSpeciesId: null as string | null,
  caughtGrams: 0,
};

export function resetFishingRuntime(): void {
  fishingRuntime.active = false;
  fishingRuntime.phase = 'ready';
  fishingRuntime.tension = 0;
  fishingRuntime.progress = 0;
  fishingRuntime.pull = 0;
  fishingRuntime.caughtSpeciesId = null;
  fishingRuntime.caughtGrams = 0;
}
