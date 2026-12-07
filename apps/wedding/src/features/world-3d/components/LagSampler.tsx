'use client';

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useWorldStore } from '../store';
import { evaluateLagWindow, LAG_THRESHOLDS } from '../perfAdvisor';

/**
 * Measures real frame times and reports *severe, sustained* lag to the store, which may show a
 * one-off "turunkan kualitas?" suggestion. It never changes the quality itself.
 *
 * Warm-up restarts on mount, room change, quality change, room transitions and tab visibility,
 * so shader compilation and texture uploads never count as lag.
 */
export function LagSampler() {
  const framesRef = useRef<number[]>([]);
  const windowTimeRef = useRef(0);
  const warmupRef = useRef<number>(LAG_THRESHOLDS.warmupSeconds);

  const currentRoom = useWorldStore((s) => s.currentRoom);
  const qualitySeq = useWorldStore((s) => s.qualitySeq);

  useEffect(() => {
    const restart = () => {
      framesRef.current = [];
      windowTimeRef.current = 0;
      warmupRef.current = LAG_THRESHOLDS.warmupSeconds;
    };
    restart();
    document.addEventListener('visibilitychange', restart);
    return () => document.removeEventListener('visibilitychange', restart);
  }, [currentRoom, qualitySeq]);

  useFrame((_, delta) => {
    const store = useWorldStore.getState();
    if (store.isTransitioning || store.lagSuggestion || document.hidden) {
      warmupRef.current = Math.max(warmupRef.current, 2);
      return;
    }
    if (delta > LAG_THRESHOLDS.ignoreFrameAboveSeconds) return;
    if (warmupRef.current > 0) {
      warmupRef.current -= delta;
      return;
    }

    framesRef.current.push(delta);
    windowTimeRef.current += delta;
    if (windowTimeRef.current < LAG_THRESHOLDS.windowSeconds) return;

    const result = evaluateLagWindow(framesRef.current);
    framesRef.current = [];
    windowTimeRef.current = 0;
    if (result.severe) store.reportSevereLag(result.avgFps);
  });

  return null;
}
