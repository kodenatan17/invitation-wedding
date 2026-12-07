'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Box, Moon, Pause, Play, Sun } from 'lucide-react';
import type { WeddingContent } from '@repo/types';
import { useWeddingTheme } from '@/features/theme/ThemeProvider';
import { MusicControlPill, useWeddingAudio } from '@/features/experience/MusicPlayer';
import { ParallaxStage } from './ParallaxStage';
import { SceneOverlays } from './SceneOverlays';
import { BottomNav } from './BottomNav';
import { SCENE_COUNT, SCENES_2D } from './scenes/registry';

export interface Experience2DProps {
  content: WeddingContent;
  guestName: string;
  /** True when shown inside a centred phone-width frame on desktop */
  framed?: boolean;
  /** Optional callback to switch to the 3D experience (WebGL2 devices, desktop or mobile) */
  onSwitchTo3D?: () => void;
  /** Label for the switch-to-3D button (defaults to a generic "Mode 3D") */
  switchTo3DLabel?: string;
}

export default function Experience2D({
  content,
  guestName,
  framed = false,
  onSwitchTo3D,
  switchTo3DLabel = 'Buka Mode 3D',
}: Experience2DProps) {
  const { theme, source, toggleTheme } = useWeddingTheme();
  const reducedMotion = useReducedMotion() ?? false;

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const targetProgressRef = useRef(0);
  const currentProgressRef = useRef(0);

  const [isOpened, setIsOpened] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoTour, setAutoTour] = useState(false);

  const { audioRef, activeTrack, isPlaying, isMuted, startFromGesture, toggleMute, cycleTrack } =
    useWeddingAudio({
      tracks: content.music.tracks,
      defaultByTheme: content.music.defaultByTheme,
      theme,
      isOpened,
    });

  // Smooth spring-like rAF loop driving ParallaxStage from native CSS scroll-snap position
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const updateTarget = () => {
      const h = scroller.clientHeight || 1;
      const raw = Math.max(0, Math.min(SCENE_COUNT - 1, scroller.scrollTop / h));
      targetProgressRef.current = raw;
      const nearest = Math.round(raw);
      setActiveIndex((prev) => (prev === nearest ? prev : nearest));
      if (reducedMotion) {
        currentProgressRef.current = raw;
        setProgress(raw);
      }
    };

    const tick = () => {
      const target = targetProgressRef.current;
      const cur = currentProgressRef.current;
      const delta = target - cur;
      if (Math.abs(delta) > 0.0008) {
        const next = cur + delta * 0.16;
        currentProgressRef.current = next;
        setProgress(next);
        rafRef.current = window.requestAnimationFrame(tick);
      } else if (cur !== target) {
        currentProgressRef.current = target;
        setProgress(target);
        rafRef.current = null;
      } else {
        rafRef.current = null;
      }
    };

    const onScroll = () => {
      updateTarget();
      if (!reducedMotion && rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    updateTarget();

    return () => {
      scroller.removeEventListener('scroll', onScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [reducedMotion]);

  const jumpToScene = useCallback(
    (index: number) => {
      const scroller = scrollerRef.current;
      if (!scroller) return;
      const clamped = Math.max(0, Math.min(SCENE_COUNT - 1, index));
      scroller.scrollTo({
        top: clamped * scroller.clientHeight,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion],
  );

  const handleOpenInvitation = useCallback(() => {
    setIsOpened(true);
    startFromGesture();
    // Smoothly glide past opening foliage toward scene 1 (Bismillah & Quote)
    window.setTimeout(() => {
      jumpToScene(1);
    }, 520);
  }, [jumpToScene, startFromGesture]);

  // Optional cinematic Auto-Tour (recreates the Canva prototype flow automatically)
  useEffect(() => {
    if (!autoTour || !isOpened) return;
    const def = SCENES_2D[activeIndex];
    const delay = def?.autoTourMs ?? 4500;
    const timer = window.setTimeout(() => {
      if (activeIndex < SCENE_COUNT - 1) {
        jumpToScene(activeIndex + 1);
      } else {
        setAutoTour(false);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [autoTour, isOpened, activeIndex, jumpToScene]);

  // Pause auto-tour immediately when guest touches/wheels
  const stopAutoTourOnInteract = useCallback(() => {
    if (autoTour) setAutoTour(false);
  }, [autoTour]);

  const stageShell = (
    <div
      className={
        framed
          ? 'relative h-[min(92svh,880px)] w-full max-w-[420px] overflow-hidden rounded-[40px] border shadow-[0_32px_90px_rgba(0,0,0,0.45)]'
          : 'relative h-[100svh] w-full overflow-hidden'
      }
      style={{
        background: 'var(--bg-canvas)',
        borderColor: framed ? 'var(--border-ornament)' : undefined,
      }}
    >
      {/* Hidden audio element started strictly on user tap ("Buka Undangan") */}
      <audio ref={audioRef} loop preload="none" aria-hidden="true" />

      {/* Continuous layered 2.5D parallax background */}
      <ParallaxStage
        theme={theme}
        progress={progress}
        isOpened={isOpened}
        reducedMotion={reducedMotion}
      />

      {/* Top floating utility HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'siang' ? 'Ganti ke mode malam' : 'Ganti ke mode siang'}
          title={source === 'system' ? 'Mengikuti tema perangkat. Ketuk untuk ganti.' : 'Ganti tema siang/malam'}
          className="wedding-glass pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium shadow-md transition-transform active:scale-95"
          style={{ color: 'var(--text-primary)' }}
        >
          {theme === 'siang' ? (
            <Sun className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          ) : (
            <Moon className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          )}
          <span>{theme === 'siang' ? 'Siang' : 'Malam'}</span>
          {source === 'system' ? (
            <span className="text-[9px] opacity-65">Auto</span>
          ) : null}
        </button>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {!framed && onSwitchTo3D ? (
            <button
              type="button"
              onClick={onSwitchTo3D}
              aria-label={switchTo3DLabel}
              title={switchTo3DLabel}
              className="wedding-glass inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-semibold shadow-md transition-transform active:scale-95"
              style={{ color: 'var(--text-primary)' }}
            >
              <Box className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>3D</span>
            </button>
          ) : null}
          {isOpened && !reducedMotion ? (
            <button
              type="button"
              onClick={() => setAutoTour((v) => !v)}
              aria-label={autoTour ? 'Hentikan tur otomatis' : 'Putar tur otomatis'}
              aria-pressed={autoTour}
              title={autoTour ? 'Jeda tur sinematik' : 'Putar tur otomatis seperti video'}
              className="wedding-glass inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-medium shadow-md transition-transform active:scale-95"
              style={{
                color: autoTour ? 'var(--accent-contrast)' : 'var(--text-primary)',
                background: autoTour ? 'var(--accent)' : undefined,
              }}
            >
              {autoTour ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span className="hidden min-[370px]:inline">Tur</span>
            </button>
          ) : null}

          <MusicControlPill
            trackTitle={activeTrack?.title}
            isPlaying={isPlaying}
            isMuted={isMuted}
            hasMultipleTracks={content.music.tracks.length > 1}
            onToggleMute={toggleMute}
            onCycleTrack={cycleTrack}
          />
        </div>
      </div>

      {/* Native CSS scroll-snap track carrying accessible DOM overlays */}
      <main
        ref={scrollerRef}
        onWheel={stopAutoTourOnInteract}
        onTouchStart={stopAutoTourOnInteract}
        className={`relative z-20 h-full w-full no-scrollbar ${
          isOpened
            ? 'snap-y snap-mandatory overflow-y-auto overscroll-y-contain'
            : 'overflow-hidden'
        }`}
      >
        <SceneOverlays
          content={content}
          guestName={guestName}
          theme={theme}
          isOpened={isOpened}
          onOpenInvitation={handleOpenInvitation}
          onJumpTo={(idx) => {
            setAutoTour(false);
            jumpToScene(idx);
          }}
        />
      </main>

      {/* Bottom dot/icon navigation */}
      {isOpened ? (
        <BottomNav
          activeIndex={activeIndex}
          onSelect={(idx) => {
            setAutoTour(false);
            jumpToScene(idx);
          }}
        />
      ) : null}
    </div>
  );

  if (!framed) {
    return stageShell;
  }

  return (
    <div
      className="relative flex min-h-[100svh] w-full flex-col items-center justify-center gap-4 px-4 py-5 transition-colors duration-700"
      style={{
        background:
          theme === 'malam'
            ? 'radial-gradient(circle at 50% 25%, #23182a 0%, #0b0f1f 65%, #060812 100%)'
            : 'radial-gradient(circle at 50% 25%, #fff5eb 0%, #efe2d5 65%, #e2cfc0 100%)',
      }}
    >
      <div className="flex w-full max-w-[420px] items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
        <span className="font-serif text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Pratinjau 2D Mobile
        </span>
        {onSwitchTo3D ? (
          <button
            type="button"
            onClick={onSwitchTo3D}
            className="wedding-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-transform active:scale-95"
            style={{ color: 'var(--text-primary)' }}
          >
            <Box className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            {switchTo3DLabel}
          </button>
        ) : (
          <span className="text-[11px] opacity-75">Fallback tanpa WebGL2</span>
        )}
      </div>
      {stageShell}
    </div>
  );
}
