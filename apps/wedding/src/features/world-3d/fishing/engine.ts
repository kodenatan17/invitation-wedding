/**
 * Fishing mini-game rules (pure, frame-stepped):
 * ready → casting → waiting → bite → reeling (tug-of-war) → caught | escaped | snapped.
 *
 * Reeling: holding "Tarik" winds the fish in but raises line tension (faster when the fish surges);
 * letting go lowers tension while the fish swims back a little. Tension at 100% snaps the line,
 * the fish reaching 0% distance swims off.
 */

import type { Rng } from '@/lib/fishing';

export type FishingPhase = 'ready' | 'casting' | 'waiting' | 'bite' | 'reeling' | 'caught' | 'escaped' | 'snapped';
export type EscapeReason = 'late' | 'slack' | null;

export interface FishingState {
  phase: FishingPhase;
  /** Seconds spent in the current phase */
  t: number;
  /** Seconds to wait for a bite once the float settles */
  waitFor: number;
  /** 0..1 — 1 snaps the line */
  tension: number;
  /** 0..1 — 1 lands the fish */
  progress: number;
  /** Current fish pull 0..1 (eases toward pullTarget) */
  pull: number;
  pullTarget: number;
  surgeIn: number;
  /** 0.2..1 from fishStrength() */
  strength: number;
  escape: EscapeReason;
}

export const FISHING_TUNING = {
  castSeconds: 0.7,
  minWait: 1.6,
  maxWait: 4.6,
  /** Seconds to press "Tarik" after the float dips */
  biteWindow: 1.2,
  startProgress: 0.22,
  startTension: 0.2,
  /** Tension gained per second while holding: base + pull × gain */
  tensionBase: 0.26,
  tensionPullGain: 0.55,
  tensionRelease: 0.72,
  reelRate: 0.24,
  /** Fish swims back while the line is released */
  driftRate: 0.045,
  slackRate: 0.06,
  /** Tension below this while released counts as slack line */
  slackTension: 0.02,
} as const;

export function createFishingState(): FishingState {
  return {
    phase: 'ready',
    t: 0,
    waitFor: 0,
    tension: 0,
    progress: 0,
    pull: 0,
    pullTarget: 0,
    surgeIn: 0,
    strength: 0.5,
    escape: null,
  };
}

export function canCast(state: FishingState): boolean {
  return state.phase === 'ready' || state.phase === 'caught' || state.phase === 'escaped' || state.phase === 'snapped';
}

export function castLine(state: FishingState, rng: Rng): FishingState {
  if (!canCast(state)) return state;
  const { minWait, maxWait } = FISHING_TUNING;
  return {
    ...createFishingState(),
    phase: 'casting',
    waitFor: minWait + rng() * (maxWait - minWait),
  };
}

/** Pressing "Tarik" while the fish bites sets the hook and starts the tug-of-war */
export function setHook(state: FishingState): FishingState {
  if (state.phase !== 'bite') return state;
  return {
    ...state,
    phase: 'reeling',
    t: 0,
    progress: FISHING_TUNING.startProgress,
    tension: FISHING_TUNING.startTension,
    pull: state.strength * 0.6,
    pullTarget: state.strength * 0.6,
    surgeIn: 0.5,
  };
}

export interface StepInput {
  holding: boolean;
  /** The server has said which fish is on the other end */
  fishReady: boolean;
  strength: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function stepFishing(state: FishingState, input: StepInput, dt: number, rng: Rng): FishingState {
  const T = FISHING_TUNING;
  const s: FishingState = { ...state, t: state.t + dt };

  switch (s.phase) {
    case 'casting':
      if (s.t >= T.castSeconds) return { ...s, phase: 'waiting', t: 0 };
      return s;

    case 'waiting':
      if (s.t >= s.waitFor && input.fishReady) {
        return { ...s, phase: 'bite', t: 0, strength: Math.max(0.2, Math.min(1, input.strength)) };
      }
      return s;

    case 'bite':
      if (s.t > T.biteWindow) return { ...s, phase: 'escaped', t: 0, escape: 'late' };
      return s;

    case 'reeling': {
      s.surgeIn -= dt;
      if (s.surgeIn <= 0) {
        s.pullTarget = Math.max(0.05, Math.min(1, s.strength * (0.45 + rng() * 0.75)));
        s.surgeIn = 0.6 + rng() * 1.4 * (1.2 - s.strength * 0.5);
      }
      s.pull += (s.pullTarget - s.pull) * (1 - Math.exp(-6 * dt));

      if (input.holding) {
        s.tension += (T.tensionBase + T.tensionPullGain * s.pull) * dt;
        s.progress += T.reelRate * (1 - 0.45 * s.strength) * dt;
      } else {
        s.tension -= T.tensionRelease * dt;
        s.progress -= T.driftRate * s.strength * s.pull * dt;
        if (s.tension <= T.slackTension) s.progress -= T.slackRate * dt;
      }
      s.tension = clamp01(s.tension);
      s.progress = clamp01(s.progress);

      if (s.tension >= 1) return { ...s, phase: 'snapped', t: 0 };
      if (s.progress >= 1) return { ...s, phase: 'caught', t: 0 };
      if (s.progress <= 0) return { ...s, phase: 'escaped', t: 0, escape: 'slack' };
      return s;
    }

    default:
      return s;
  }
}

/** Short Indonesian status line for the panel (also read by screen readers) */
export function describePhase(state: FishingState): string {
  switch (state.phase) {
    case 'ready':
      return 'Lempar kail ke tengah kolam.';
    case 'casting':
      return 'Kail meluncur ke air…';
    case 'waiting':
      return 'Menunggu ikan menyambar umpan…';
    case 'bite':
      return 'Ikan menyambar! Tekan TARIK sekarang!';
    case 'reeling':
      if (state.tension > 0.82) return 'Senar hampir putus — lepaskan sebentar!';
      if (state.tension < 0.08) return 'Senar kendur — ikan menjauh, tarik lagi!';
      return 'Tarik-menarik! Tahan TARIK, lepas saat senar menegang.';
    case 'caught':
      return 'Dapat!';
    case 'snapped':
      return 'Senar putus! Ikannya lepas.';
    case 'escaped':
      return state.escape === 'late' ? 'Terlambat menarik — ikan memakan umpan lalu kabur.' : 'Ikan berhasil kabur.';
  }
}
