/**
 * Compact fishing state carried inside the multiplayer pose broadcast, so other guests see
 * the rod, line, float and the fish being landed. Short keys keep each pose message small.
 */

import { getSpecies } from '@/lib/fishing';
import type { FishingPhase } from './engine';
import { fishingRuntime } from './runtime';

export interface RemoteFishingSnapshot {
  ph: FishingPhase;
  /** Float landing point */
  tx: number;
  tz: number;
  /** Tension, progress, fish pull (0..1, 2 decimals) */
  te: number;
  pr: number;
  pu: number;
  /** Landed fish (only while ph === 'caught') */
  sp?: string;
  w?: number;
}

const PHASES: readonly FishingPhase[] = ['ready', 'casting', 'waiting', 'bite', 'reeling', 'caught', 'escaped', 'snapped'];

const r2 = (v: number) => Math.round(v * 100) / 100;
const unit = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/** Snapshot of the local guest's fishing, or null when not fishing */
export function encodeLocalFishing(): RemoteFishingSnapshot | null {
  if (!fishingRuntime.active) return null;
  const snap: RemoteFishingSnapshot = {
    ph: fishingRuntime.phase,
    tx: r2(fishingRuntime.targetX),
    tz: r2(fishingRuntime.targetZ),
    te: r2(fishingRuntime.tension),
    pr: r2(fishingRuntime.progress),
    pu: r2(fishingRuntime.pull),
  };
  if (fishingRuntime.phase === 'caught' && fishingRuntime.caughtSpeciesId) {
    snap.sp = fishingRuntime.caughtSpeciesId;
    snap.w = fishingRuntime.caughtGrams;
  }
  return snap;
}

/** Validates a peer's snapshot (it comes from the network) */
export function parseFishingSnapshot(raw: unknown): RemoteFishingSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (!PHASES.includes(s.ph as FishingPhase)) return null;
  const tx = Number(s.tx);
  const tz = Number(s.tz);
  if (!Number.isFinite(tx) || !Number.isFinite(tz) || Math.abs(tx) > 20 || Math.abs(tz) > 20) return null;
  const snap: RemoteFishingSnapshot = {
    ph: s.ph as FishingPhase,
    tx,
    tz,
    te: unit(s.te),
    pr: unit(s.pr),
    pu: unit(s.pu),
  };
  const species = typeof s.sp === 'string' ? getSpecies(s.sp) : null;
  const w = Number(s.w);
  if (snap.ph === 'caught' && species && Number.isInteger(w) && w > 0 && w <= 100_000) {
    snap.sp = species.id;
    snap.w = w;
  }
  return snap;
}

/** Changes whenever a fishing update is worth broadcasting (phase or a visible change in the fight) */
export function fishingSyncKey(snap: RemoteFishingSnapshot | null): string {
  if (!snap) return 'off';
  return `${snap.ph}|${snap.tx}|${snap.tz}|${Math.round(snap.te * 10)}|${Math.round(snap.pr * 10)}`;
}

/** Changes only when peers must re-render labels (started/stopped fishing, landed a fish) */
export function fishingMetaKey(snap: RemoteFishingSnapshot | null): string {
  if (!snap) return 'off';
  return snap.ph === 'caught' && snap.sp ? `caught:${snap.sp}:${snap.w}` : 'on';
}

/** Arm / body pose for a guest holding the rod (shared by the local avatar and remote guests) */
export function fishingArmPose(phase: FishingPhase, tension: number, pull: number, elapsed: number) {
  const reel = phase === 'reeling';
  const tug = reel ? Math.sin(elapsed * 14) * 0.08 * pull : 0;
  const back = reel ? 0.15 * tension : 0;
  return {
    leftX: -0.95 + back + tug,
    rightX: -0.95 + back - tug,
    leftZ: 0.25,
    rightZ: -0.25,
    bodyRotX: reel ? -0.1 * tension : 0,
  };
}

/** Yaw that faces the float from (x, z) */
export function yawTowards(x: number, z: number, tx: number, tz: number): number {
  return Math.atan2(tx - x, tz - z);
}
