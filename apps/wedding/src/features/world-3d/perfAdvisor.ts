import type { QualityTier } from './store';

/**
 * Lag advisor thresholds. The 3D world never lowers quality on its own; it only *suggests* it,
 * and only when lag is clearly severe and sustained, at most twice, never back-to-back.
 */
export const LAG_THRESHOLDS = {
  /** Average FPS below this over the whole window counts as severe lag */
  severeFps: 24,
  /** Length of the measuring window (seconds of real rendering) */
  windowSeconds: 6,
  /** Fraction of frames in the window that must be slower than 1/severeFps (filters single hitches) */
  slowFrameRatio: 0.6,
  /** Ignore the first seconds after load / room change / quality change (shader compile, texture upload) */
  warmupSeconds: 8,
  /** Frames longer than this are tab switches or GC pauses, not lag: they are skipped */
  ignoreFrameAboveSeconds: 0.5,
  /** At most this many suggestions per device (in the reset period below) */
  maxSuggestions: 2,
  /** Minimum gap between the first and the second suggestion */
  cooldownMs: 4 * 60 * 1000,
  /** Suggestion counter resets after this long, so a returning guest on a new day can be helped again */
  resetAfterMs: 7 * 24 * 60 * 60 * 1000,
  /** The card hides itself after this long (counts as "Nanti saja") */
  autoHideMs: 15 * 1000,
} as const;

export interface LagWindowResult {
  /** True once a full window has been measured */
  complete: boolean;
  /** Average FPS across the window */
  avgFps: number;
  severe: boolean;
}

/** Evaluates one window of frame durations (seconds). Pure, for tests and the in-canvas sampler. */
export function evaluateLagWindow(frameSeconds: number[]): LagWindowResult {
  const usable = frameSeconds.filter((d) => d > 0 && d <= LAG_THRESHOLDS.ignoreFrameAboveSeconds);
  const total = usable.reduce((a, b) => a + b, 0);
  if (total < LAG_THRESHOLDS.windowSeconds || usable.length === 0) {
    return { complete: false, avgFps: 0, severe: false };
  }
  const avgFps = usable.length / total;
  const slowLimit = 1 / LAG_THRESHOLDS.severeFps;
  const slowRatio = usable.filter((d) => d > slowLimit).length / usable.length;
  return {
    complete: true,
    avgFps,
    severe: avgFps < LAG_THRESHOLDS.severeFps && slowRatio >= LAG_THRESHOLDS.slowFrameRatio,
  };
}

export interface SuggestionRecord {
  count: number;
  lastShownAt: number;
  /** Guest ticked "Jangan tampilkan lagi" */
  optedOut: boolean;
}

export const EMPTY_SUGGESTION_RECORD: SuggestionRecord = { count: 0, lastShownAt: 0, optedOut: false };

/** Whether another suggestion may be shown now (anti-spam rules). */
export function canSuggest(record: SuggestionRecord, now: number): boolean {
  if (record.optedOut) return false;
  const fresh = now - record.lastShownAt > LAG_THRESHOLDS.resetAfterMs;
  const count = fresh ? 0 : record.count;
  if (count >= LAG_THRESHOLDS.maxSuggestions) return false;
  if (count > 0 && now - record.lastShownAt < LAG_THRESHOLDS.cooldownMs) return false;
  return true;
}

export function recordSuggestionShown(record: SuggestionRecord, now: number): SuggestionRecord {
  const fresh = now - record.lastShownAt > LAG_THRESHOLDS.resetAfterMs;
  return { count: (fresh ? 0 : record.count) + 1, lastShownAt: now, optedOut: record.optedOut };
}

/** The next lighter tier, or null when already on the lightest one. */
export function lowerTier(quality: QualityTier): QualityTier | null {
  if (quality === 'high') return 'medium';
  if (quality === 'medium') return 'low';
  return null;
}

const RECORD_KEY = 'pelataran-world-lag-suggestion';

export function loadSuggestionRecord(): SuggestionRecord {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY);
    if (!raw) return { ...EMPTY_SUGGESTION_RECORD };
    const parsed = JSON.parse(raw) as Partial<SuggestionRecord>;
    return {
      count: typeof parsed.count === 'number' ? parsed.count : 0,
      lastShownAt: typeof parsed.lastShownAt === 'number' ? parsed.lastShownAt : 0,
      optedOut: parsed.optedOut === true,
    };
  } catch {
    return { ...EMPTY_SUGGESTION_RECORD };
  }
}

export function saveSuggestionRecord(record: SuggestionRecord): void {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage unavailable: limits still apply for this visit via in-memory state
  }
}
