'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Disc3, Music2, Volume2, VolumeX } from 'lucide-react';
import type { MusicTrack, ThemeMode } from '@repo/types';

interface UseWeddingAudioOptions {
  tracks: MusicTrack[];
  defaultByTheme: Record<ThemeMode, string>;
  theme: ThemeMode;
  isOpened: boolean;
}

export function useWeddingAudio({
  tracks,
  defaultByTheme,
  theme,
  isOpened,
}: UseWeddingAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [manualTrackId, setManualTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const activeTrackId = manualTrackId ?? defaultByTheme[theme] ?? tracks[0]?.id ?? '';
  const activeTrack = tracks.find((t) => t.id === activeTrackId) ?? tracks[0];

  const playSafe = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;
    try {
      el.volume = 0.45;
      await el.play();
      setIsPlaying(true);
      setIsMuted(false);
    } catch {
      setIsPlaying(false);
    }
  }, []);

  // Switch track smoothly when theme changes (if user didn't pick manually) or manual pick changes
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !activeTrack) return;
    const targetSrc = new URL(activeTrack.src, window.location.origin).href;
    if (el.src !== targetSrc) {
      el.src = activeTrack.src;
      el.load();
      if (isOpened && !isMuted) {
        void playSafe();
      }
    }
  }, [activeTrack, isOpened, isMuted, playSafe]);

  // Pause automatically when browser tab is hidden to save battery
  useEffect(() => {
    const onVisibility = () => {
      const el = audioRef.current;
      if (!el) return;
      if (document.hidden && !el.paused) {
        el.pause();
      } else if (!document.hidden && isOpened && !isMuted && isPlaying) {
        void el.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isOpened, isMuted, isPlaying]);

  const startFromGesture = useCallback(() => {
    const el = audioRef.current;
    if (!el || !activeTrack) return;
    if (!el.src) {
      el.src = activeTrack.src;
    }
    el.muted = false;
    void playSafe();
  }, [activeTrack, playSafe]);

  const toggleMute = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (isMuted || !isPlaying) {
      el.muted = false;
      void playSafe();
    } else {
      el.pause();
      el.muted = true;
      setIsMuted(true);
      setIsPlaying(false);
    }
  }, [isMuted, isPlaying, playSafe]);

  const cycleTrack = useCallback(() => {
    if (tracks.length <= 1) return;
    const idx = tracks.findIndex((t) => t.id === activeTrack?.id);
    const next = tracks[(idx + 1) % tracks.length];
    if (next) {
      setManualTrackId(next.id);
    }
  }, [tracks, activeTrack]);

  return {
    audioRef,
    activeTrack,
    isPlaying,
    isMuted,
    startFromGesture,
    toggleMute,
    cycleTrack,
  };
}

interface MusicControlPillProps {
  trackTitle?: string;
  isPlaying: boolean;
  isMuted: boolean;
  hasMultipleTracks: boolean;
  onToggleMute: () => void;
  onCycleTrack: () => void;
}

export function MusicControlPill({
  trackTitle,
  isPlaying,
  isMuted,
  hasMultipleTracks,
  onToggleMute,
  onCycleTrack,
}: MusicControlPillProps) {
  return (
    <div className="wedding-glass inline-flex items-center gap-1 rounded-full px-1.5 py-1 shadow-md">
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isPlaying && !isMuted ? 'Bisukan musik latar' : 'Putar musik latar'}
        className="flex h-7 w-7 items-center justify-center rounded-full transition-transform active:scale-95"
        style={{ background: 'var(--accent-soft)', color: 'var(--text-primary)' }}
      >
        {isPlaying && !isMuted ? (
          <Volume2 className="h-3.5 w-3.5" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 opacity-75" />
        )}
      </button>
      {hasMultipleTracks ? (
        <button
          type="button"
          onClick={onCycleTrack}
          title="Ganti lagu latar"
          aria-label={`Lagu aktif ${trackTitle ?? ''}. Ketuk untuk ganti lagu`}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium tracking-wide transition-opacity hover:opacity-100"
          style={{ color: 'var(--text-secondary)' }}
        >
          {isPlaying && !isMuted ? (
            <Disc3 className="h-3 w-3 animate-spin" style={{ animationDuration: '5s' }} />
          ) : (
            <Music2 className="h-3 w-3" />
          )}
          <span className="max-w-[78px] truncate">{trackTitle}</span>
        </button>
      ) : null}
    </div>
  );
}
