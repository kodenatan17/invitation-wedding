'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MailOpen,
  MapPin,
  Moon,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import type { WeddingContent } from '@repo/types';
import { useWeddingTheme } from '@/features/theme/ThemeProvider';
import { MusicControlPill, useWeddingAudio } from '@/features/experience/MusicPlayer';
import { CountdownTimer } from '@/features/countdown/CountdownTimer';
import { AddToCalendar } from '@/features/calendar/AddToCalendar';
import { LocationQrCode } from '@/features/calendar/LocationQrCode';
import { GalleryLightbox } from '@/features/gallery/GalleryLightbox';
import { RsvpGuestbook } from '@/features/rsvp/RsvpGuestbook';
import { GiftSection } from '@/features/gift/GiftSection';
import { Scene3DCanvas } from './Scene3DCanvas';
import { ROOMS_3D, type Room3DId } from './rooms/registry';

export interface Experience3DProps {
  content: WeddingContent;
  guestName: string;
  onSwitchTo2D: () => void;
}

export default function Experience3D({
  content,
  guestName,
  onSwitchTo2D,
}: Experience3DProps) {
  const { theme, source, toggleTheme } = useWeddingTheme();
  const [activeRoomId, setActiveRoomId] = useState<Room3DId>('foyer');
  const [panelOpen, setPanelOpen] = useState(true);
  const [isOpened, setIsOpened] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const { audioRef, activeTrack, isPlaying, isMuted, startFromGesture, toggleMute, cycleTrack } =
    useWeddingAudio({
      tracks: content.music.tracks,
      defaultByTheme: content.music.defaultByTheme,
      theme,
      isOpened,
    });

  const selectRoom = useCallback((id: Room3DId) => {
    setActiveRoomId(id);
    setPanelOpen(true);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${id}`);
    }
  }, []);

  // Read initial hash & keyboard navigation (arrows, 1-8, Escape)
  useEffect(() => {
    const hash = window.location.hash.replace('#', '') as Room3DId;
    if (ROOMS_3D.some((r) => r.id === hash)) {
      setActiveRoomId(hash);
    }

    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        setPanelOpen(false);
        return;
      }
      const idx = ROOMS_3D.findIndex((r) => r.id === activeRoomId);
      if (e.key === 'ArrowRight') {
        const next = ROOMS_3D[(idx + 1) % ROOMS_3D.length];
        if (next) selectRoom(next.id);
      } else if (e.key === 'ArrowLeft') {
        const prev = ROOMS_3D[(idx - 1 + ROOMS_3D.length) % ROOMS_3D.length];
        if (prev) selectRoom(prev.id);
      } else if (/^[1-8]$/.test(e.key)) {
        const match = ROOMS_3D[Number(e.key) - 1];
        if (match) selectRoom(match.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeRoomId, selectRoom]);

  const activeIdx = ROOMS_3D.findIndex((r) => r.id === activeRoomId);
  const activeRoom = ROOMS_3D[activeIdx] ?? ROOMS_3D[0]!;
  const { bride, groom } = content.couple;
  const coupleShort = `${groom.name} & ${bride.name}`;
  const primaryEvent = content.events[0];

  const handleOpen = () => {
    setIsOpened(true);
    startFromGesture();
    selectRoom('couple');
  };

  return (
    <div className="relative h-[100svh] w-full overflow-hidden" style={{ background: 'var(--bg-canvas)' }}>
      <audio ref={audioRef} loop preload="none" aria-hidden="true" />

      {/* Three.js R3F single Canvas */}
      <Scene3DCanvas
        activeRoomId={activeRoomId}
        theme={theme}
        reducedMotion={reducedMotion}
        onSelectRoom={selectRoom}
      />

      {/* Top HUD */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-6 py-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="wedding-glass rounded-full px-4 py-1.5 shadow-md">
            <span className="font-serif text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              {coupleShort}
            </span>
            <span className="ml-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              3D Pendopo (Beta · GLB menyusul)
            </span>
          </div>
          <button
            type="button"
            onClick={onSwitchTo2D}
            className="wedding-btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-md transition-transform active:scale-95"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Pratinjau 2D Mobile
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'siang' ? 'Ganti ke mode malam' : 'Ganti ke mode siang'}
            className="wedding-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium shadow-md"
            style={{ color: 'var(--text-primary)' }}
          >
            {theme === 'siang' ? (
              <Sun className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            ) : (
              <Moon className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            )}
            <span>{theme === 'siang' ? 'Siang' : 'Malam'}</span>
            {source === 'system' ? <span className="text-[10px] opacity-65">Auto</span> : null}
          </button>

          <MusicControlPill
            trackTitle={activeTrack?.title}
            isPlaying={isPlaying}
            isMuted={isMuted}
            hasMultipleTracks={content.music.tracks.length > 1}
            onToggleMute={toggleMute}
            onCycleTrack={cycleTrack}
          />
        </div>
      </header>

      {/* Accessible DOM panel overlay for current 3D room (reuses shared features) */}
      {panelOpen ? (
        <aside
          aria-label={`Panel ruangan ${activeRoom.label}`}
          className="wedding-glass absolute right-6 top-20 z-20 flex max-h-[calc(100svh-10.5rem)] w-full max-w-[400px] flex-col rounded-3xl p-5 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p
                className="text-[10px] font-semibold tracking-[0.2em] uppercase"
                style={{ color: 'var(--accent)' }}
              >
                Ruang {activeRoom.keyNumber} · {activeRoom.label}
              </p>
              <h1 className="font-serif text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                {activeRoom.subtitle}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Tutup panel"
              className="flex h-7 w-7 items-center justify-center rounded-full border"
              style={{ borderColor: 'var(--border-ornament)', color: 'var(--text-secondary)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 overflow-y-auto pr-1 text-sm">
            {activeRoomId === 'foyer' ? (
              <div className="space-y-3 text-center">
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {content.openingSubtitle}
                </p>
                <p className="font-serif text-4xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {coupleShort}
                </p>
                {primaryEvent ? (
                  <p className="text-xs font-medium tracking-wider uppercase" style={{ color: 'var(--accent)' }}>
                    {primaryEvent.dateLabel}
                  </p>
                ) : null}
                <div
                  className="rounded-2xl border p-3"
                  style={{ background: 'var(--surface-chip)', borderColor: 'var(--border-ornament)' }}
                >
                  <p className="text-[10px] uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                    Kepada Yth.
                  </p>
                  <p className="mt-0.5 font-serif text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {guestName}
                  </p>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Fokus build saat ini adalah <strong>undangan 2D mobile berlapis</strong> (Siang &amp; Malam). Anda dapat
                  membuka <em>Pratinjau 2D Mobile</em> di kiri atas atau menjelajahi kerangka ruang 3D di sini
                  (tombol ←/→ atau 1–8).
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleOpen}
                    className="wedding-btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold"
                  >
                    <MailOpen className="h-4 w-4" />
                    {isOpened ? 'Masuk ke Mempelai' : 'Buka Undangan & Musik'}
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchTo2D}
                    className="wedding-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Lihat 2D Mobile
                  </button>
                </div>
              </div>
            ) : null}

            {activeRoomId === 'couple' ? (
              <div className="space-y-3">
                <p className="text-xs italic leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  &ldquo;{content.openingQuote.text}&rdquo;
                </p>
                {[bride, groom].map((person) => (
                  <div
                    key={person.name}
                    className="rounded-2xl border p-3.5"
                    style={{ background: 'var(--surface-chip)', borderColor: 'var(--border-ornament)' }}
                  >
                    <h2 className="font-serif text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {person.fullName}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {person.parents}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {activeRoomId === 'story' ? (
              <ol className="space-y-2.5">
                {content.story.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-2xl border p-3"
                    style={{ background: 'var(--surface-chip)', borderColor: 'var(--border-ornament)' }}
                  >
                    <span className="text-[10px] font-bold tracking-wider" style={{ color: 'var(--accent)' }}>
                      {item.year}
                    </span>
                    <h2 className="font-serif text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {item.text}
                    </p>
                  </li>
                ))}
              </ol>
            ) : null}

            {activeRoomId === 'event' && primaryEvent ? (
              <div className="space-y-3 text-center">
                <div className="grid grid-cols-2 gap-2">
                  {content.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-2xl border p-3"
                      style={{ background: 'var(--surface-chip)', borderColor: 'var(--border-ornament)' }}
                    >
                      <h2 className="font-serif text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {ev.title}
                      </h2>
                      <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                        {ev.startTime} – {ev.endTime}
                      </p>
                    </div>
                  ))}
                </div>
                <CountdownTimer targetIso={primaryEvent.dateIso} compact />
                <div className="flex items-center justify-center gap-3 pt-1 text-left">
                  <LocationQrCode url={primaryEvent.mapsUrl} size={84} />
                  <div>
                    <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {primaryEvent.venue}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {primaryEvent.address}
                    </p>
                    <a
                      href={primaryEvent.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      <MapPin className="h-3 w-3" />
                      Buka Google Maps
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </div>
                <AddToCalendar event={primaryEvent} coupleLabel={coupleShort} />
              </div>
            ) : null}

            {activeRoomId === 'gallery' ? (
              <GalleryLightbox items={content.gallery} theme={theme} compact />
            ) : null}

            {activeRoomId === 'rsvp' ? <RsvpGuestbook initialGuestName={guestName} /> : null}

            {activeRoomId === 'gift' ? <GiftSection gift={content.gift} /> : null}

            {activeRoomId === 'closing' ? (
              <div className="space-y-3 text-center">
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  &ldquo;{content.closingText}&rdquo;
                </p>
                <p className="font-serif text-3xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {coupleShort}
                </p>
                <p className="text-xs" style={{ color: 'var(--accent)' }}>
                  {content.meta.hashtag}
                </p>
              </div>
            ) : null}
          </div>
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="wedding-glass absolute right-6 top-20 z-20 rounded-full px-4 py-2 text-xs font-semibold shadow-lg"
          style={{ color: 'var(--text-primary)' }}
        >
          Buka Detail: {activeRoom.label}
        </button>
      )}

      {/* RoomNav bottom bar */}
      <nav
        aria-label="Menu ruangan 3D"
        className="pointer-events-auto absolute inset-x-0 bottom-5 z-20 flex items-center justify-center px-4"
      >
        <div className="wedding-glass inline-flex items-center gap-1 rounded-full px-2 py-1.5 shadow-xl">
          <button
            type="button"
            onClick={() => {
              const prev = ROOMS_3D[(activeIdx - 1 + ROOMS_3D.length) % ROOMS_3D.length];
              if (prev) selectRoom(prev.id);
            }}
            aria-label="Ruangan sebelumnya"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{ color: 'var(--text-primary)' }}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {ROOMS_3D.map((room) => {
            const active = room.id === activeRoomId;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => selectRoom(room.id)}
                aria-current={active ? 'page' : undefined}
                className="rounded-full px-3 py-1.5 text-xs font-medium transition-all"
                style={{
                  background: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                <span className="mr-1 opacity-60">{room.keyNumber}</span>
                {room.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              const next = ROOMS_3D[(activeIdx + 1) % ROOMS_3D.length];
              if (next) selectRoom(next.id);
            }}
            aria-label="Ruangan berikutnya"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{ color: 'var(--text-primary)' }}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </nav>
    </div>
  );
}
