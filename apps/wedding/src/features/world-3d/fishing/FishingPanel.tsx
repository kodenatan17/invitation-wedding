'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Fish, Trophy, X } from 'lucide-react';
import { sanitizePeerName } from '../multiplayer';
import { useWorldStore, worldRuntime } from '../store';
import {
  FISHING_POND_RULES,
  fishStrength,
  formatWeight,
  getRarityInfo,
  getSpecies,
  rollFish,
  type CatchOutcome,
  type CaughtFish,
  type FishingPondId,
  type RolledFish,
} from '@/lib/fishing';
import { canCast, castLine, createFishingState, describePhase, setHook, stepFishing, type FishingState } from './engine';
import { castTarget, getPondPlacement } from './ponds';
import { fishingRuntime, resetFishingRuntime } from './runtime';
import { requestCast, submitCatch } from './fishingClient';
import { useFishingStore } from './fishingStore';
import { FishArt } from './FishArt';

/** Extra seconds to wait for the server's roll before falling back to an unranked local fish */
const SERVER_GRACE_SECONDS = 6;

interface HookedFish {
  fish: RolledFish;
  ticket: string | null;
}

interface CatchResult {
  fish: CaughtFish;
  outcome: CatchOutcome;
  ranked: 'pending' | 'offline' | 'error' | { rank: number | null };
}

/** Bottom panel shown while the guest fishes at a Taman Rembug pond */
export function FishingPanel({ guestName }: { guestName: string }) {
  const pondId = useFishingStore((s) => s.pondId);
  if (!pondId) return null;
  return <FishingSession key={pondId} pondId={pondId} guestName={guestName} />;
}

function strengthLabel(strength: number): string {
  if (strength >= 0.85) return 'Tarikan sangat kuat!';
  if (strength >= 0.6) return 'Tarikan kuat';
  if (strength >= 0.4) return 'Tarikan sedang';
  return 'Tarikan ringan';
}

function FishingSession({ pondId, guestName }: { pondId: FishingPondId; guestName: string }) {
  const isNight = useWorldStore((s) => s.theme === 'night');
  const currentRoom = useWorldStore((s) => s.currentRoom);
  const invite = useWorldStore((s) => s.guestInvite);
  const stopFishing = useFishingStore((s) => s.stopFishing);
  const openBook = useFishingStore((s) => s.openBook);
  const recordCatch = useFishingStore((s) => s.recordCatch);
  const rememberEntry = useFishingStore((s) => s.rememberEntry);
  const loadLeaderboard = useFishingStore((s) => s.loadLeaderboard);

  const [game, setGame] = useState<FishingState>(createFishingState);
  const [result, setResult] = useState<CatchResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const gameRef = useRef(game);
  const holdingRef = useRef(false);
  const hookedRef = useRef<HookedFish | null>(null);
  const castAbortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<CatchResult | null>(null);

  const pond = getPondPlacement(pondId);
  const rules = FISHING_POND_RULES[pondId];
  const anglerName = sanitizePeerName(invite?.displayName ?? guestName);
  const guestCode = invite?.isVerifiedInvite ? invite.code : null;

  // Aim the float and hand the scene the pond geometry
  useEffect(() => {
    const target = castTarget(pond, worldRuntime.playerX, worldRuntime.playerZ, worldRuntime.playerYaw);
    fishingRuntime.active = true;
    fishingRuntime.targetX = target.x;
    fishingRuntime.targetZ = target.z;
    fishingRuntime.pondX = pond.x;
    fishingRuntime.pondZ = pond.z;
    return () => {
      castAbortRef.current?.abort();
      resetFishingRuntime();
    };
  }, [pond]);

  // Leaving the garden ends the session
  useEffect(() => {
    if (currentRoom !== 'taman-rembug') stopFishing();
  }, [currentRoom, stopFishing]);

  const landFish = useCallback(
    (hooked: HookedFish) => {
      const fish: CaughtFish = { ...hooked.fish, pondId, caughtAt: new Date().toISOString() };
      // Shown to other guests as "🎣 Dapat …!"
      fishingRuntime.caughtSpeciesId = fish.speciesId;
      fishingRuntime.caughtGrams = fish.weightGrams;
      const outcome = recordCatch(fish, null);
      const next: CatchResult = { fish, outcome, ranked: hooked.ticket ? 'pending' : 'offline' };
      resultRef.current = next;
      setResult(next);
      if (!hooked.ticket) return;
      submitCatch({ ticket: hooked.ticket, guestName: anglerName, guestCode })
        .then(({ entry, rank }) => {
          rememberEntry(entry.id);
          void loadLeaderboard(true);
          if (resultRef.current === next) setResult({ ...next, ranked: { rank } });
        })
        .catch(() => {
          if (resultRef.current === next) setResult({ ...next, ranked: 'error' });
        });
    },
    [anglerName, guestCode, loadLeaderboard, pondId, recordCatch, rememberEntry],
  );

  // Frame loop: step the rules, mirror them to the 3D scene, react to phase changes
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const prev = gameRef.current;
      let hooked = hookedRef.current;

      // Server too slow or unreachable: fish locally, outside the leaderboard
      if (prev.phase === 'waiting' && !hooked && prev.t > prev.waitFor + SERVER_GRACE_SECONDS) {
        castAbortRef.current?.abort();
        hooked = { fish: rollFish(Math.random, pondId), ticket: null };
        hookedRef.current = hooked;
        setNotice('Koneksi lambat — tangkapan ini tidak masuk papan peringkat.');
      }

      const next = stepFishing(
        prev,
        { holding: holdingRef.current, fishReady: !!hooked, strength: hooked ? fishStrength(hooked.fish) : 0.5 },
        dt,
        Math.random,
      );
      if (next.phase !== prev.phase && next.phase === 'caught' && hooked) landFish(hooked);

      gameRef.current = next;
      fishingRuntime.phase = next.phase;
      fishingRuntime.tension = next.tension;
      fishingRuntime.progress = next.progress;
      fishingRuntime.pull = next.pull;
      if (hooked) fishingRuntime.fishColor = getSpecies(hooked.fish.speciesId)?.color ?? '#C9CFC4';
      if (next.phase !== prev.phase || next.phase === 'reeling' || next.phase === 'bite') setGame(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [landFish, pondId]);

  const cast = useCallback(() => {
    const prev = gameRef.current;
    if (!canCast(prev)) return;
    castAbortRef.current?.abort();
    const ctrl = new AbortController();
    castAbortRef.current = ctrl;
    hookedRef.current = null;
    resultRef.current = null;
    fishingRuntime.caughtSpeciesId = null;
    fishingRuntime.caughtGrams = 0;
    setResult(null);
    setNotice(null);
    // Re-aim in case the guest walked around the pond between casts
    const target = castTarget(pond, worldRuntime.playerX, worldRuntime.playerZ, worldRuntime.playerYaw);
    fishingRuntime.targetX = target.x;
    fishingRuntime.targetZ = target.z;
    const next = castLine(prev, Math.random);
    gameRef.current = next;
    setGame(next);
    requestCast(pondId, ctrl.signal)
      .then(({ ticket, fish }) => {
        if (!ctrl.signal.aborted) hookedRef.current = { fish, ticket };
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        hookedRef.current = { fish: rollFish(Math.random, pondId), ticket: null };
        setNotice(
          err instanceof Error && err.message.includes('sering')
            ? err.message
            : 'Server tidak terjangkau — tangkapan ini tidak masuk papan peringkat.',
        );
      });
  }, [pond, pondId]);

  const pressPull = useCallback(() => {
    holdingRef.current = true;
    const prev = gameRef.current;
    if (prev.phase === 'bite') {
      const next = setHook(prev);
      gameRef.current = next;
      setGame(next);
    }
  }, []);

  const releasePull = useCallback(() => {
    holdingRef.current = false;
  }, []);

  const primary = useCallback(() => {
    if (canCast(gameRef.current)) cast();
  }, [cast]);

  // Keyboard: Space / E = cast or hold to pull, Escape = stop fishing
  useEffect(() => {
    const isTyping = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
    const onDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || useFishingStore.getState().bookTab) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        stopFishing();
        return;
      }
      if (e.code !== 'Space' && e.code !== 'KeyE' && e.code !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      if (canCast(gameRef.current)) cast();
      else pressPull();
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'KeyE' && e.code !== 'Enter') return;
      e.preventDefault();
      releasePull();
    };
    const onBlur = () => releasePull();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [cast, pressPull, releasePull, stopFishing]);

  const palette = isNight
    ? { bg: 'rgba(13, 21, 41, 0.95)', ink: '#F6EAD5', muted: '#D9C9A8', border: 'rgba(239,199,121,0.45)', accent: '#EFC779', track: 'rgba(239,199,121,0.16)' }
    : { bg: 'rgba(252, 245, 234, 0.97)', ink: '#3E281C', muted: '#7E573B', border: 'rgba(146,104,75,0.35)', accent: '#92684B', track: 'rgba(146,104,75,0.14)' };

  const phase = game.phase;
  const showPull = phase === 'casting' || phase === 'waiting' || phase === 'bite' || phase === 'reeling';
  const hooked = hookedRef.current;
  const dangerTension = game.tension > 0.8;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-3 sm:bottom-24">
      <section
        aria-label={`Memancing di ${rules.name}`}
        className="pointer-events-auto w-full max-w-[420px] rounded-2xl border p-4 shadow-2xl backdrop-blur-md"
        style={{ background: palette.bg, borderColor: palette.border, color: palette.ink }}
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: palette.muted }}>
              <Fish className="h-3.5 w-3.5" style={{ color: palette.accent }} />
              Memancing · {rules.name}
            </p>
            <p className="mt-0.5 text-[11px]" style={{ color: palette.muted }}>
              {rules.blurb}
            </p>
          </div>
          <button
            type="button"
            onClick={stopFishing}
            aria-label="Selesai memancing"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
            style={{ borderColor: palette.border }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </header>

        {result && phase === 'caught' ? (
          <CatchCard result={result} palette={palette} />
        ) : (
          <p aria-live="polite" className="mt-3 min-h-[1.25rem] text-sm font-semibold">
            {describePhase(game)}
          </p>
        )}

        {phase === 'reeling' ? (
          <div className="mt-3 space-y-2.5">
            <p className="text-[11px]" style={{ color: palette.muted }}>
              Ikan misterius · {hooked ? strengthLabel(fishStrength(hooked.fish)) : 'Tarikan sedang'}
              {game.pull > 0.72 ? ' · meronta!' : ''}
            </p>
            <Meter label="Jarak ikan" value={game.progress} color="#4F9D69" track={palette.track} hint="100% = tertangkap" />
            <Meter
              label="Tegangan senar"
              value={game.tension}
              color={dangerTension ? '#C2412D' : '#D9A441'}
              track={palette.track}
              hint="100% = putus"
              dangerFrom={0.8}
            />
          </div>
        ) : null}

        {notice ? (
          <p className="mt-2 text-[11px]" style={{ color: palette.muted }}>
            {notice}
          </p>
        ) : null}

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {showPull ? (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLButtonElement).setPointerCapture?.(e.pointerId);
                pressPull();
              }}
              onPointerUp={releasePull}
              onPointerCancel={releasePull}
              onLostPointerCapture={releasePull}
              onContextMenu={(e) => e.preventDefault()}
              className="flex-1 touch-none select-none rounded-full px-5 py-3 text-sm font-bold tracking-wide transition-transform active:scale-95"
              style={{
                background: phase === 'bite' ? '#C2412D' : palette.accent,
                color: isNight ? '#12192E' : '#FAF2E6',
                opacity: phase === 'casting' || phase === 'waiting' ? 0.6 : 1,
              }}
            >
              {phase === 'bite' ? 'TARIK SEKARANG!' : 'TARIK (tahan)'}
            </button>
          ) : (
            <button
              type="button"
              onClick={primary}
              className="flex-1 rounded-full px-5 py-3 text-sm font-bold transition-transform active:scale-95"
              style={{ background: palette.accent, color: isNight ? '#12192E' : '#FAF2E6' }}
            >
              {phase === 'ready' ? 'Lempar Kail' : 'Lempar Lagi'}
            </button>
          )}
          <button
            type="button"
            onClick={() => openBook('collection')}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-2 text-[11px] font-semibold"
            style={{ borderColor: palette.border }}
          >
            <BookOpen className="h-3.5 w-3.5" style={{ color: palette.accent }} />
            Koleksi
          </button>
          <button
            type="button"
            onClick={() => openBook('leaderboard')}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-2 text-[11px] font-semibold"
            style={{ borderColor: palette.border }}
          >
            <Trophy className="h-3.5 w-3.5" style={{ color: palette.accent }} />
            Peringkat
          </button>
        </div>
        <p className="mt-2 text-[10px]" style={{ color: palette.muted }}>
          Spasi / E: lempar &amp; tahan untuk menarik · Esc: selesai
        </p>
      </section>
    </div>
  );
}

function Meter({
  label,
  value,
  color,
  track,
  hint,
  dangerFrom,
}: {
  label: string;
  value: number;
  color: string;
  track: string;
  hint: string;
  dangerFrom?: number;
}) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="flex justify-between text-[11px] font-semibold">
        <span>{label}</span>
        <span>
          {pct}% <span className="font-normal opacity-70">({hint})</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="relative mt-1 h-2.5 overflow-hidden rounded-full"
        style={{ background: track }}
      >
        {dangerFrom ? (
          <span
            className="absolute inset-y-0 right-0"
            style={{ left: `${dangerFrom * 100}%`, background: 'rgba(194,65,45,0.22)' }}
          />
        ) : null}
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function CatchCard({
  result,
  palette,
}: {
  result: CatchResult;
  palette: { muted: string; border: string; accent: string };
}) {
  const species = getSpecies(result.fish.speciesId);
  const rarity = getRarityInfo(result.fish.rarity);
  const { outcome, ranked } = result;
  const badges: string[] = [];
  if (outcome.isNewSpecies) badges.push('Jenis baru!');
  if (outcome.isBiggestEver && result.outcome.collection.total > 1) badges.push('Tangkapan terbesar Anda!');
  else if (outcome.isSpeciesBest && !outcome.isNewSpecies) badges.push('Rekor pribadi jenis ini');

  let rankText: string;
  if (ranked === 'pending') rankText = 'Mencatat ke papan peringkat…';
  else if (ranked === 'offline') rankText = 'Tidak masuk papan peringkat (offline).';
  else if (ranked === 'error') rankText = 'Gagal dicatat ke papan peringkat.';
  else if (ranked.rank) rankText = `Masuk Peringkat #${ranked.rank} Tangkapan Terbesar!`;
  else rankText = 'Tercatat — belum masuk 10 besar.';

  return (
    <div aria-live="polite" className="mt-3 flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: palette.border }}>
      <FishArt speciesId={result.fish.speciesId} size={84} />
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: rarity.color }}>
          {rarity.label}
        </p>
        <p className="text-base font-semibold leading-tight">{species?.name ?? result.fish.speciesId}</p>
        <p className="text-sm font-semibold">{formatWeight(result.fish.weightGrams)}</p>
        {badges.length ? (
          <p className="mt-0.5 text-[11px] font-semibold" style={{ color: palette.accent }}>
            {badges.join(' · ')}
          </p>
        ) : null}
        <p className="mt-0.5 text-[11px]" style={{ color: palette.muted }}>
          {rankText}
        </p>
      </div>
    </div>
  );
}
