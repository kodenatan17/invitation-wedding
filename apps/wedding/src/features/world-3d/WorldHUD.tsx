'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Compass,
  DoorOpen,
  Maximize2,
  MessageCircle,
  Minimize2,
  Moon,
  Navigation,
  RefreshCw,
  RotateCcw,
  Send,
  Shirt,
  Smartphone,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
  Camera,
  Images,
  Fish,
  BookOpen,
} from 'lucide-react';
import { useFishingStore } from './fishing/fishingStore';
import { pondIdFromInteractable } from './fishing/ponds';
import { DAY_PALETTE, NIGHT_PALETTE, WORLD_ROOMS } from './palette';
import {
  EMOTE_COOLDOWN_MS,
  getEmoteDefinition,
  GUEST_EMOTES,
  remotePlayersMap,
  type GuestEmoteId,
} from './multiplayer';
import { useWorldStore, type QualityTier } from './store';
import { VirtualJoystick } from './VirtualJoystick';
import { WardrobePanel } from './WardrobePanel';
import { LagSuggestionCard } from './LagSuggestionCard';
import { GuestConfirmModal } from './GuestConfirmModal';

interface WorldHUDProps {
  guestName: string;
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** Switch the preview to the 2D invitation */
  onSwitchTo2D?: () => void;
}

export function WorldHUD({ guestName, containerRef, onSwitchTo2D }: WorldHUDProps) {
  const theme = useWorldStore((s) => s.theme);
  const toggleTheme = useWorldStore((s) => s.toggleTheme);
  const quality = useWorldStore((s) => s.quality);
  const setQuality = useWorldStore((s) => s.setQuality);
  const currentRoom = useWorldStore((s) => s.currentRoom);
  const isTransitioning = useWorldStore((s) => s.isTransitioning);
  const pendingRoomLabel = useWorldStore((s) => s.pendingRoomLabel);
  const enterRoom = useWorldStore((s) => s.enterRoom);
  const cameraFollow = useWorldStore((s) => s.cameraFollow);
  const toggleCameraFollow = useWorldStore((s) => s.toggleCameraFollow);
  const soundEnabled = useWorldStore((s) => s.soundEnabled);
  const toggleSound = useWorldStore((s) => s.toggleSound);
  const requestCameraReset = useWorldStore((s) => s.requestCameraReset);
  const nearby = useWorldStore((s) => s.nearbyInteractable);
  const dialogue = useWorldStore((s) => s.activeDialogue);
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const advanceDialogue = useWorldStore((s) => s.advanceDialogue);
  const closeDialogue = useWorldStore((s) => s.closeDialogue);
  const setPhotoBoothOpen = useWorldStore((s) => s.setPhotoBoothOpen);
  const setPhotoAlbumOpen = useWorldStore((s) => s.setPhotoAlbumOpen);
  const boardPhotoCount = useWorldStore((s) => s.boardPhotos.length);
  const fishingPondId = useFishingStore((s) => s.pondId);
  const startFishing = useFishingStore((s) => s.startFishing);
  const openFishingBook = useFishingStore((s) => s.openBook);
  const dialoguePondId = dialogue ? pondIdFromInteractable(dialogue.interactable.id) : null;
  const isTouchDevice = useWorldStore((s) => s.isTouchDevice);
  const localWishes = useWorldStore((s) => s.localWishes);
  const addLocalWish = useWorldStore((s) => s.addLocalWish);

  const guestInvite = useWorldStore((s) => s.guestInvite);
  const guestConfirmation = useWorldStore((s) => s.guestConfirmation);
  const setConfirmModalOpen = useWorldStore((s) => s.setConfirmModalOpen);

  const mpStatus = useWorldStore((s) => s.multiplayerStatus);
  const mpTransport = useWorldStore((s) => s.multiplayerTransport);
  const onlineCount = useWorldStore((s) => s.onlineCount);
  const queuePosition = useWorldStore((s) => s.queuePosition);
  const maxOnlinePlayers = useWorldStore((s) => s.maxOnlinePlayers);
  const preferSoloMode = useWorldStore((s) => s.preferSoloMode);
  const setPreferSoloMode = useWorldStore((s) => s.setPreferSoloMode);
  const retryMultiplayer = useWorldStore((s) => s.retryMultiplayer);
  const roomPeerCount = useWorldStore((s) => s.visibleRemoteIds.length);
  const wardrobeOpenRequestSeq = useWorldStore((s) => s.wardrobeOpenRequestSeq);
  const selectedRemotePeerId = useWorldStore((s) => s.selectedRemotePeerId);
  const setSelectedRemotePeerId = useWorldStore((s) => s.setSelectedRemotePeerId);
  const triggerEmote = useWorldStore((s) => s.triggerEmote);
  const incomingGreeting = useWorldStore((s) => s.incomingGreeting);
  const dismissIncomingGreeting = useWorldStore((s) => s.dismissIncomingGreeting);
  useWorldStore((s) => s.remoteMetaVersion);

  const hasCompanion =
    guestConfirmation?.attendance === 'hadir' && guestConfirmation.guestCount >= 2;
  const selectedPeer = selectedRemotePeerId
    ? remotePlayersMap.get(selectedRemotePeerId) ?? null
    : null;

  const [navOpen, setNavOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [emoteCooling, setEmoteCooling] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPadOnDesktop, setShowPadOnDesktop] = useState(false);
  const [wishDraft, setWishDraft] = useState('');

  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWardrobeReqRef = useRef(0);

  // Open WardrobePanel automatically when GuestConfirmModal clicks "Atur busana pasangan"
  useEffect(() => {
    if (wardrobeOpenRequestSeq > lastWardrobeReqRef.current) {
      lastWardrobeReqRef.current = wardrobeOpenRequestSeq;
      setWardrobeOpen(true);
      setOnlineOpen(false);
      setQualityOpen(false);
      setNavOpen(false);
      setEmoteOpen(false);
    }
  }, [wardrobeOpenRequestSeq]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  const handleSendEmote = useCallback(
    (emoteId: GuestEmoteId, target?: { id: string; name: string } | null) => {
      const fired = triggerEmote(emoteId, target);
      if (!fired) return;
      setEmoteCooling(true);
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = setTimeout(() => setEmoteCooling(false), EMOTE_COOLDOWN_MS);
    },
    [triggerEmote],
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isNight = theme === 'night';

  const activeRoomInfo = WORLD_ROOMS.find((r) => r.id === currentRoom) ?? WORLD_ROOMS[0]!;

  // Sync optional background soundtrack (reuses existing optimized audio files; plays only when toggled on)
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const desiredSrc = isNight ? '/audio/gunslinger.mp3' : '/audio/cundamani.mp3';
    const fullDesired = new URL(desiredSrc, window.location.origin).href;
    if (el.src !== fullDesired) {
      el.src = desiredSrc;
      el.load();
    }
    if (soundEnabled) {
      el.volume = 0.38;
      void el.play().catch(() => {
        useWorldStore.getState().setSoundEnabled(false);
      });
    } else {
      el.pause();
    }
  }, [soundEnabled, isNight]);

  // Listen to fullscreen state changes
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const el = containerRef.current ?? document.documentElement;
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore on unsupported mobile Safari contexts
    }
  }, [containerRef]);

  const panelStyle = {
    background: isNight ? 'rgba(13, 21, 41, 0.72)' : 'rgba(248, 239, 226, 0.78)',
    borderColor: isNight ? 'rgba(239, 199, 121, 0.34)' : 'rgba(146, 104, 75, 0.28)',
    color: isNight ? '#F6EAD5' : '#3E281C',
    boxShadow: isNight
      ? '0 10px 30px rgba(4, 8, 20, 0.48)'
      : '0 8px 24px rgba(84, 58, 40, 0.12)',
  };

  const mutedText = isNight ? '#C8B99B' : '#7C5D49';
  const accentColor = isNight ? NIGHT_PALETTE.lanternGold : DAY_PALETTE.champagneGold;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      <audio ref={audioRef} loop preload="none" aria-hidden="true" />

      {/* Atmospheric cross-fade veil during seamless room transitions */}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center transition-opacity duration-300 ${
          isTransitioning ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: isNight ? 'rgba(10, 17, 34, 0.92)' : 'rgba(245, 234, 218, 0.92)',
          color: isNight ? '#F6EAD5' : '#3E281C',
        }}
      >
        {pendingRoomLabel ? (
          <>
            <span
              className="text-[10px] font-semibold tracking-[0.26em] uppercase"
              style={{ color: accentColor }}
            >
              {isNight ? 'Ratri Kencana' : 'Sekar Arum'}
            </span>
            <p className="mt-1 font-serif text-2xl font-semibold sm:text-3xl">
              {pendingRoomLabel}
            </p>
          </>
        ) : null}
      </div>

      {/* ================================================================
          TOP BAR: Wedding Identity (Left) + Minimal Controls (Right)
         ================================================================ */}
      <header className="flex items-start justify-between gap-2 pt-[env(safe-area-inset-top)]">
        {/* Wedding identity & current room badge */}
        <div
          className="pointer-events-auto rounded-2xl border px-3.5 py-2 backdrop-blur-md transition-colors duration-500 sm:px-4 sm:py-2.5"
          style={panelStyle}
        >
          <div className="flex items-baseline gap-2">
            <h1 className="font-serif text-lg font-semibold leading-none tracking-tight sm:text-xl">
              Ferry{' '}
              <span className="font-script text-lg font-normal sm:text-xl" style={{ color: accentColor }}>
                &amp;
              </span>{' '}
              Nurul
            </h1>
            <span
              className="hidden rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-[0.14em] uppercase sm:inline-block"
              style={{
                background: isNight ? 'rgba(239,199,121,0.16)' : 'rgba(198,161,107,0.2)',
                color: isNight ? NIGHT_PALETTE.lanternGold : '#7E573B',
              }}
            >
              {isNight ? NIGHT_PALETTE.name : DAY_PALETTE.name}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[10.5px] font-medium sm:text-[11px]" style={{ color: mutedText }}>
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: activeRoomInfo.available ? '#7EA978' : accentColor }}
            />
            <span>
              {activeRoomInfo.order} · {activeRoomInfo.name}
            </span>
            {guestName && guestName !== 'Tamu Undangan' ? (
              <span className="hidden opacity-80 md:inline">· {guestName}</span>
            ) : null}
          </p>
        </div>

        {/* Right icon utility cluster */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          {/* Online multiplayer status pill (cap 15 players) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setOnlineOpen((v) => !v);
                setQualityOpen(false);
                setWardrobeOpen(false);
                setNavOpen(false);
                setEmoteOpen(false);
              }}
              aria-expanded={onlineOpen}
              aria-label="Status tamu online multiplayer"
              title="Status tamu online (maks. 15 tamu bersamaan)"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold backdrop-blur-md transition-transform active:scale-95"
              style={panelStyle}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  background:
                    mpStatus === 'connected'
                      ? '#6CC070'
                      : mpStatus === 'full'
                        ? '#E59A4B'
                        : mpStatus === 'solo'
                          ? accentColor
                          : '#9AA5B4',
                }}
              />
              <Users className="h-3.5 w-3.5 opacity-80" />
              <span className="tabular-nums">
                {mpStatus === 'solo' ? 'Solo' : `${onlineCount}/${maxOnlinePlayers}`}
              </span>
            </button>

            {onlineOpen ? (
              <div
                className="absolute right-0 mt-2 w-56 rounded-2xl border p-3 backdrop-blur-xl"
                style={panelStyle}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[9.5px] font-semibold tracking-[0.16em] uppercase" style={{ color: mutedText }}>
                    Multiplayer · Maks {maxOnlinePlayers}
                  </p>
                  <button type="button" onClick={() => setOnlineOpen(false)} aria-label="Tutup info online" className="opacity-70 hover:opacity-100">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 text-xs font-semibold">
                  {mpStatus === 'connected'
                    ? `${onlineCount} dari ${maxOnlinePlayers} slot terisi`
                    : mpStatus === 'full'
                      ? `Ruang penuh (${maxOnlinePlayers}/${maxOnlinePlayers})`
                      : mpStatus === 'solo'
                        ? 'Menjelajah dalam Mode Solo'
                        : 'Menghubungkan...'}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug" style={{ color: mutedText }}>
                  {mpStatus === 'connected'
                    ? `${roomPeerCount} tamu lain di ${activeRoomInfo.name}. `
                    : ''}
                  {mpTransport === 'supabase'
                    ? 'Terhubung via Supabase Realtime.'
                    : mpTransport === 'simulated'
                      ? 'Simulasi tamu (?simPlayers).'
                      : 'Mode lokal: hanya tab di browser ini yang saling terlihat. Tamu di browser/perangkat lain tidak akan bertemu sampai Supabase Realtime dikonfigurasi.'}
                </p>
                {mpStatus === 'connected' ? (
                  <p className="mt-1 text-[10px] leading-snug opacity-85" style={{ color: mutedText }}>
                    Klik avatar tamu di layar untuk menyapa, atau tekan <strong>Q</strong> untuk melambai.
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setPreferSoloMode(!preferSoloMode);
                    setOnlineOpen(false);
                  }}
                  className="mt-2.5 w-full rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-90"
                  style={{ borderColor: panelStyle.borderColor }}
                >
                  {preferSoloMode ? 'Gabung Mode Multiplayer' : 'Beralih ke Mode Solo'}
                </button>
              </div>
            ) : null}
          </div>

          {/* Personalized Guest RSVP confirmation pill */}
          <button
            type="button"
            onClick={() => {
              setConfirmModalOpen(true);
              setOnlineOpen(false);
              setQualityOpen(false);
              setWardrobeOpen(false);
              setNavOpen(false);
              setEmoteOpen(false);
            }}
            title="Konfirmasi kehadiran (1 / 2 orang)"
            aria-label="Buka konfirmasi kehadiran tamu"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold backdrop-blur-md transition-transform active:scale-95"
            style={{
              ...panelStyle,
              background: guestConfirmation
                ? isNight
                  ? 'rgba(110, 178, 118, 0.24)'
                  : 'rgba(126, 169, 120, 0.26)'
                : isNight
                  ? 'rgba(239, 199, 121, 0.24)'
                  : 'rgba(198, 161, 107, 0.3)',
            }}
          >
            {guestConfirmation ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <UserCheck className="h-3.5 w-3.5" style={{ color: accentColor }} />
            )}
            <span className="hidden sm:inline">
              {guestConfirmation
                ? guestConfirmation.attendance === 'hadir'
                  ? guestConfirmation.guestCount === 2 && guestInvite?.maxGuests === 2
                    ? 'Hadir · Berdua'
                    : guestConfirmation.guestCount === 1 && (guestInvite?.maxGuests ?? 1) >= 2
                      ? 'Hadir · Sendiri'
                      : `Hadir · ${guestConfirmation.guestCount} org`
                  : guestConfirmation.attendance === 'ragu'
                    ? 'Masih Ragu'
                    : 'Berhalangan'
                : 'Konfirmasi'}
            </span>
          </button>

          {/* Switch to the 2D invitation */}
          {onSwitchTo2D ? (
            <button
              type="button"
              onClick={onSwitchTo2D}
              title="Lihat undangan versi 2D"
              aria-label="Lihat undangan versi 2D"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold backdrop-blur-md transition-transform active:scale-95"
              style={panelStyle}
            >
              <Smartphone className="h-3.5 w-3.5" style={{ color: accentColor }} />
              <span>2D</span>
            </button>
          ) : null}

          {/* Day / Night toggle pill */}
          <button
            type="button"
            onClick={toggleTheme}
            title="Ganti suasana Siang / Malam (tombol N)"
            aria-label={isNight ? 'Ganti ke mode siang Sekar Arum' : 'Ganti ke mode malam Ratri Kencana'}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold backdrop-blur-md transition-transform active:scale-95"
            style={panelStyle}
          >
            {isNight ? (
              <Moon className="h-3.5 w-3.5" style={{ color: NIGHT_PALETTE.lanternGold }} />
            ) : (
              <Sun className="h-3.5 w-3.5" style={{ color: '#B57B3E' }} />
            )}
            <span className="hidden sm:inline">{isNight ? 'Malam' : 'Siang'}</span>
          </button>

          {/* Player-follow toggle */}
          <button
            type="button"
            onClick={toggleCameraFollow}
            title={cameraFollow ? 'Kamera mengikuti tamu (aktif)' : 'Kamera bebas (orbit diorama)'}
            aria-label={cameraFollow ? 'Matikan ikuti tamu' : 'Aktifkan ikuti tamu'}
            aria-pressed={cameraFollow}
            className="flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
            style={{
              ...panelStyle,
              background: cameraFollow
                ? isNight
                  ? 'rgba(239, 199, 121, 0.24)'
                  : 'rgba(198, 161, 107, 0.34)'
                : panelStyle.background,
            }}
          >
            <Navigation className="h-3.5 w-3.5" style={{ color: cameraFollow ? accentColor : undefined }} />
          </button>

          {/* Reset camera */}
          <button
            type="button"
            onClick={requestCameraReset}
            title="Reset kamera isometrik (tombol R)"
            aria-label="Reset posisi kamera"
            className="flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
            style={panelStyle}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          {/* Sound toggle */}
          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Matikan musik latar' : 'Putar musik latar'}
            aria-label={soundEnabled ? 'Bisukan suara' : 'Nyalakan suara'}
            aria-pressed={soundEnabled}
            className="flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
            style={panelStyle}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" style={{ color: accentColor }} />
            ) : (
              <VolumeX className="h-3.5 w-3.5 opacity-75" />
            )}
          </button>

          {/* Wardrobe (Busana) dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setWardrobeOpen((v) => !v);
                setQualityOpen(false);
                setNavOpen(false);
                setOnlineOpen(false);
                setEmoteOpen(false);
              }}
              title={hasCompanion ? 'Ganti busana saya & pasangan' : 'Ganti busana tamu'}
              aria-label={hasCompanion ? 'Ganti busana saya dan pasangan' : 'Ganti busana tamu'}
              aria-expanded={wardrobeOpen}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
              style={{
                ...panelStyle,
                background: wardrobeOpen
                  ? isNight
                    ? 'rgba(239, 199, 121, 0.24)'
                    : 'rgba(198, 161, 107, 0.34)'
                  : panelStyle.background,
              }}
            >
              <Shirt className="h-3.5 w-3.5" style={{ color: wardrobeOpen ? accentColor : undefined }} />
              {hasCompanion ? (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border"
                  style={{
                    background: accentColor,
                    borderColor: isNight ? '#0D1529' : '#FAF2E6',
                  }}
                />
              ) : null}
            </button>
            {wardrobeOpen ? (
              <WardrobePanel
                isNight={isNight}
                panelStyle={panelStyle}
                mutedText={mutedText}
                accentColor={accentColor}
                onClose={() => setWardrobeOpen(false)}
              />
            ) : null}
          </div>

          {/* Quality settings dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setQualityOpen((v) => !v);
                setNavOpen(false);
                setWardrobeOpen(false);
                setOnlineOpen(false);
                setEmoteOpen(false);
              }}
              title="Pengaturan kualitas grafis"
              aria-label="Pengaturan kualitas grafis"
              aria-expanded={qualityOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95"
              style={panelStyle}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>

            {qualityOpen ? (
              <div
                className="absolute right-0 mt-2 w-44 rounded-2xl border p-2.5 backdrop-blur-lg"
                style={panelStyle}
              >
                <p
                  className="px-1.5 text-[9.5px] font-semibold tracking-[0.16em] uppercase"
                  style={{ color: mutedText }}
                >
                  Kualitas Visual
                </p>
                <div className="mt-1.5 flex flex-col gap-1">
                  {(
                    [
                      { id: 'high', label: 'Tinggi', desc: 'Bayangan tajam & bloom' },
                      { id: 'medium', label: 'Sedang', desc: 'Seimbang & hemat' },
                      { id: 'low', label: 'Ringan', desc: 'Optimal untuk ponsel' },
                    ] as Array<{ id: QualityTier; label: string; desc: string }>
                  ).map((opt) => {
                    const active = quality === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setQuality(opt.id, { manual: true });
                          setQualityOpen(false);
                        }}
                        className="rounded-xl px-2.5 py-1.5 text-left transition-colors"
                        style={{
                          background: active
                            ? isNight
                              ? 'rgba(239, 199, 121, 0.22)'
                              : 'rgba(198, 161, 107, 0.28)'
                            : 'transparent',
                        }}
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{opt.label}</span>
                          {active ? (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ background: accentColor }}
                            />
                          ) : null}
                        </div>
                        <p className="text-[10px]" style={{ color: mutedText }}>
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {!isTouchDevice ? (
                  <button
                    type="button"
                    onClick={() => setShowPadOnDesktop((v) => !v)}
                    className="mt-2 w-full rounded-xl border px-2 py-1 text-[10px] font-medium"
                    style={{ borderColor: panelStyle.borderColor, color: mutedText }}
                  >
                    {showPadOnDesktop ? 'Sembunyikan joystick' : 'Tampilkan joystick'}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Fullscreen toggle */}
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Masuk layar penuh'}
            className="hidden h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-95 sm:flex"
            style={panelStyle}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Top-center stack: lag suggestion card + incoming guest greeting toast */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-30 flex flex-col items-center gap-2 px-3 sm:top-[calc(env(safe-area-inset-top)+5rem)]">
        <LagSuggestionCard
          isNight={isNight}
          panelStyle={panelStyle}
          mutedText={mutedText}
          accentColor={accentColor}
        />

        {incomingGreeting ? (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs shadow-xl backdrop-blur-xl"
            style={{
              background: isNight ? 'rgba(13, 21, 41, 0.9)' : 'rgba(255, 250, 242, 0.94)',
              borderColor: isNight ? 'rgba(239, 199, 121, 0.55)' : 'rgba(198, 161, 107, 0.6)',
              color: panelStyle.color,
            }}
          >
            <span aria-hidden="true" className="text-sm leading-none">
              {getEmoteDefinition(incomingGreeting.emoteId).emoji}
            </span>
            <span className="font-medium">
              <strong>{incomingGreeting.fromName}</strong>{' '}
              {getEmoteDefinition(incomingGreeting.emoteId).targetedToastVerb}!
            </span>
            <button
              type="button"
              onClick={() => {
                handleSendEmote('wave', {
                  id: incomingGreeting.fromId,
                  name: incomingGreeting.fromName,
                });
                dismissIncomingGreeting();
              }}
              className="rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-transform active:scale-95"
              style={{
                background: isNight ? NIGHT_PALETTE.lanternGold : '#7E573B',
                color: isNight ? '#10182B' : '#FAF2E6',
              }}
            >
              Balas 👋
            </button>
            <button
              type="button"
              onClick={dismissIncomingGreeting}
              aria-label="Tutup notifikasi sapaan"
              className="opacity-65 hover:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}
      </div>

      {/* ================================================================
          BOTTOM AREA: Joystick (Left) + Prompt/Dialogue (Center) + World Nav (Right)
         ================================================================ */}
      <div className="relative flex items-end justify-between gap-3 pb-[env(safe-area-inset-bottom)]">
        {/* Bottom-left: Touch Virtual Joystick OR subtle desktop key hint */}
        <div className="flex flex-col items-start gap-2">
          {isTouchDevice || showPadOnDesktop ? (
            <VirtualJoystick isNight={isNight} />
          ) : (
            <div
              className="pointer-events-auto hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[10.5px] backdrop-blur-md sm:inline-flex"
              style={panelStyle}
            >
              <span style={{ color: mutedText }}>
                <strong style={{ color: panelStyle.color }}>WASD</strong> jalan ·{' '}
                <strong style={{ color: panelStyle.color }}>1–4</strong> area ·{' '}
                <strong style={{ color: panelStyle.color }}>Q</strong> sapa ·{' '}
                <strong style={{ color: panelStyle.color }}>N</strong> siang/malam ·{' '}
                <strong style={{ color: panelStyle.color }}>Seret</strong> putar
              </span>
            </div>
          )}
        </div>

        {/* Bottom-center: Contextual interaction prompt OR NPC dialogue card */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center px-3 pb-[env(safe-area-inset-bottom)]">
          {dialogue ? (
            <section
              role="dialog"
              aria-label={`Dialog ${dialogue.interactable.title}`}
              className="pointer-events-auto mb-1 w-full max-w-[460px] rounded-3xl border px-5 py-4 backdrop-blur-xl transition-all"
              style={{
                background: isNight ? 'rgba(13, 21, 41, 0.88)' : 'rgba(252, 245, 234, 0.92)',
                borderColor: isNight ? 'rgba(239, 199, 121, 0.48)' : 'rgba(146, 104, 75, 0.38)',
                color: panelStyle.color,
                boxShadow: isNight
                  ? '0 18px 46px rgba(3, 6, 16, 0.65)'
                  : '0 16px 36px rgba(74, 47, 32, 0.18)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className="text-[9.5px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: accentColor }}
                  >
                    {dialogue.interactable.role}
                  </span>
                  <h2 className="font-serif text-xl font-semibold leading-tight">
                    {dialogue.interactable.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closeDialogue}
                  aria-label="Tutup dialog"
                  className="flex h-7 w-7 items-center justify-center rounded-full border opacity-75 transition-opacity hover:opacity-100"
                  style={{ borderColor: panelStyle.borderColor }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-2.5 flex items-start gap-3">
                {dialogue.interactable.portraitKey ? (
                  <div
                    className="h-24 w-20 shrink-0 overflow-hidden rounded-2xl border p-1"
                    style={{
                      background: isNight ? '#142038' : '#F8EFE2',
                      borderColor: panelStyle.borderColor,
                    }}
                  >
                    <img
                      src={`/images/2d/${isNight ? 'malam' : 'siang'}/${dialogue.interactable.portraitKey}.webp`}
                      alt={dialogue.interactable.title}
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : null}
                <p
                  className="text-[13px] leading-relaxed"
                  style={{ color: isNight ? '#ECE1CC' : '#4E3526' }}
                >
                  {dialogue.interactable.lines[dialogue.lineIndex]}
                </p>
              </div>

              {dialogue.interactable.kind === 'wishing-tree' ? (
                <div className="mt-3 space-y-2 border-t pt-2.5" style={{ borderColor: panelStyle.borderColor }}>
                  <div className="max-h-28 space-y-1.5 overflow-y-auto pr-1">
                    {localWishes.map((w, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border px-2.5 py-1.5 text-[11px]"
                        style={{
                          background: isNight ? 'rgba(33,53,83,0.35)' : 'rgba(255,250,242,0.75)',
                          borderColor: panelStyle.borderColor,
                        }}
                      >
                        <span className="font-semibold" style={{ color: accentColor }}>
                          {w.author}:{' '}
                        </span>
                        <span style={{ color: isNight ? '#E8DEC8' : '#53392A' }}>{w.text}</span>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!wishDraft.trim()) return;
                      addLocalWish(guestName, wishDraft);
                      setWishDraft('');
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      maxLength={140}
                      value={wishDraft}
                      onChange={(e) => setWishDraft(e.target.value)}
                      placeholder="Gantung doa singkat (lokal)..."
                      className="min-w-0 flex-1 rounded-full border px-3 py-1.5 text-[11px] outline-none"
                      style={{
                        background: isNight ? 'rgba(9,15,30,0.65)' : 'rgba(255,255,255,0.8)',
                        borderColor: panelStyle.borderColor,
                        color: panelStyle.color,
                      }}
                    />
                    <button
                      type="submit"
                      aria-label="Gantung harapan"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                      style={{
                        background: isNight ? NIGHT_PALETTE.lanternGold : '#7E573B',
                        color: isNight ? '#12192E' : '#FAF2E6',
                      }}
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              ) : null}

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {dialogue.interactable.lines.map((_, idx) => (
                    <span
                      key={idx}
                      className="h-1.5 rounded-full transition-all"
                      style={{
                        width: idx === dialogue.lineIndex ? 18 : 6,
                        background:
                          idx === dialogue.lineIndex
                            ? accentColor
                            : isNight
                              ? 'rgba(239,199,121,0.28)'
                              : 'rgba(146,104,75,0.26)',
                      }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {dialogue.interactable.id === 'couple-pelaminan' ? (
                    <button
                      type="button"
                      onClick={() => setPhotoBoothOpen(true)}
                      className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-transform active:scale-95"
                      style={{ borderColor: panelStyle.borderColor }}
                    >
                      <Camera className="h-3 w-3" style={{ color: accentColor }} />
                      Foto Bersama
                    </button>
                  ) : null}
                  {dialoguePondId ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          closeDialogue();
                          startFishing(dialoguePondId);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-transform active:scale-95"
                        style={{ borderColor: panelStyle.borderColor }}
                      >
                        <Fish className="h-3 w-3" style={{ color: accentColor }} />
                        Mulai Memancing
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          closeDialogue();
                          openFishingBook('collection');
                        }}
                        className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-transform active:scale-95"
                        style={{ borderColor: panelStyle.borderColor }}
                      >
                        <BookOpen className="h-3 w-3" style={{ color: accentColor }} />
                        Koleksi &amp; Peringkat
                      </button>
                    </>
                  ) : null}
                  {dialogue.interactable.id === 'photo-board' ? (
                    <button
                      type="button"
                      onClick={() => setPhotoAlbumOpen(true)}
                      className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-transform active:scale-95"
                      style={{ borderColor: panelStyle.borderColor }}
                    >
                      <Images className="h-3 w-3" style={{ color: accentColor }} />
                      Buka Album ({boardPhotoCount})
                    </button>
                  ) : null}
                  {dialogue.interactable.id === 'npc-bagas' ||
                  dialogue.interactable.id === 'npc-sekar' ? (
                    <button
                      type="button"
                      onClick={() => {
                        closeDialogue();
                        setConfirmModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-transform active:scale-95"
                      style={{ borderColor: panelStyle.borderColor }}
                    >
                      <UserCheck className="h-3 w-3" style={{ color: accentColor }} />
                      {guestConfirmation ? 'Ubah RSVP' : 'Konfirmasi Hadir'}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={advanceDialogue}
                    className="inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold transition-transform active:scale-95"
                    style={{
                      background: isNight ? NIGHT_PALETTE.lanternGold : '#7E573B',
                      color: isNight ? '#12192E' : '#FAF2E6',
                    }}
                  >
                    {dialogue.lineIndex < dialogue.interactable.lines.length - 1 ? (
                      <>
                        Lanjut
                        <ChevronRight className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      'Tutup'
                    )}
                  </button>
                </div>
              </div>
            </section>
          ) : selectedPeer ? (
            <div
              role="region"
              aria-label={`Sapa ${selectedPeer.name}`}
              className="pointer-events-auto mb-2 flex flex-wrap items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 shadow-xl backdrop-blur-xl"
              style={{
                background: isNight ? 'rgba(13, 21, 41, 0.88)' : 'rgba(252, 245, 234, 0.94)',
                borderColor: isNight ? 'rgba(239, 199, 121, 0.48)' : 'rgba(146, 104, 75, 0.38)',
                color: panelStyle.color,
              }}
            >
              <span className="px-1 text-xs font-semibold">
                {selectedPeer.name}
                {selectedPeer.hasCompanion ? (
                  <span className="ml-1 text-[10px] font-medium opacity-75">(+1)</span>
                ) : null}
              </span>
              {GUEST_EMOTES.slice(0, 4).map((em) => (
                <button
                  key={em.id}
                  type="button"
                  disabled={emoteCooling}
                  onClick={() =>
                    handleSendEmote(em.id, { id: selectedPeer.id, name: selectedPeer.name })
                  }
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-95 disabled:opacity-50"
                  style={{
                    background:
                      em.id === 'wave'
                        ? isNight
                          ? NIGHT_PALETTE.lanternGold
                          : '#7E573B'
                        : 'transparent',
                    borderColor: panelStyle.borderColor,
                    color:
                      em.id === 'wave'
                        ? isNight
                          ? '#10182B'
                          : '#FAF2E6'
                        : panelStyle.color,
                  }}
                >
                  <span aria-hidden="true">{em.emoji}</span>
                  <span className={em.id === 'wave' ? '' : 'hidden sm:inline'}>{em.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedRemotePeerId(null)}
                aria-label="Tutup menu sapa tamu"
                className="flex h-6 w-6 items-center justify-center rounded-full opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : nearby && !fishingPondId ? (
            <button
              type="button"
              onClick={() => openDialogue(nearby)}
              className="pointer-events-auto mb-2 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-md transition-transform hover:scale-[1.02] active:scale-95"
              style={{
                background: isNight ? 'rgba(239, 199, 121, 0.94)' : 'rgba(122, 82, 54, 0.94)',
                borderColor: isNight ? '#FFF1C9' : '#D9B98A',
                color: isNight ? '#10182B' : '#FFF8EE',
              }}
            >
              {nearby.kind === 'portal' ? (
                <DoorOpen className="h-3.5 w-3.5" />
              ) : nearby.kind === 'wishing-tree' ? (
                <Sparkles className="h-3.5 w-3.5" />
              ) : pondIdFromInteractable(nearby.id) ? (
                <Fish className="h-3.5 w-3.5" />
              ) : (
                <MessageCircle className="h-3.5 w-3.5" />
              )}
              <span>{nearby.promptLabel}</span>
              {!isTouchDevice ? (
                <kbd
                  className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                  style={{
                    background: isNight ? 'rgba(16,24,43,0.16)' : 'rgba(255,248,238,0.2)',
                  }}
                >
                  E
                </kbd>
              ) : null}
            </button>
          ) : null}
        </div>

        {/* Bottom-right: Quick Emote + Compact World Navigation Panel */}
        <div className="pointer-events-auto relative flex flex-col items-end">
          {emoteOpen ? (
            <div
              role="menu"
              aria-label="Pilih sapaan cepat"
              className="mb-2 flex items-center gap-1 rounded-full border p-1.5 backdrop-blur-xl"
              style={panelStyle}
            >
              {GUEST_EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  role="menuitem"
                  disabled={emoteCooling}
                  title={`${em.emoji} ${em.bubbleText}`}
                  onClick={() => {
                    handleSendEmote(
                      em.id,
                      selectedPeer ? { id: selectedPeer.id, name: selectedPeer.name } : null,
                    );
                    setEmoteOpen(false);
                  }}
                  className="flex flex-col items-center rounded-2xl px-2.5 py-1 text-center transition-all hover:scale-105 active:scale-95 disabled:opacity-45"
                  style={{
                    background: isNight ? 'rgba(239, 199, 121, 0.1)' : 'rgba(198, 161, 107, 0.14)',
                  }}
                >
                  <span className="text-base leading-none" aria-hidden="true">
                    {em.emoji}
                  </span>
                  <span className="mt-0.5 text-[9px] font-semibold" style={{ color: mutedText }}>
                    {em.label}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {navOpen ? (
            <nav
              aria-label="Navigasi area dunia 3D"
              className="mb-2 w-60 rounded-2xl border p-2.5 backdrop-blur-xl"
              style={panelStyle}
            >
              <div className="mb-1.5 flex items-center justify-between px-1.5">
                <span
                  className="text-[9.5px] font-semibold tracking-[0.16em] uppercase"
                  style={{ color: mutedText }}
                >
                  Peta Dunia · 4 Area
                </span>
                <button
                  type="button"
                  onClick={() => setNavOpen(false)}
                  aria-label="Tutup peta"
                  className="opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul className="space-y-1">
                {WORLD_ROOMS.map((room) => {
                  const selected = currentRoom === room.id;
                  return (
                    <li key={room.id}>
                      <button
                        type="button"
                        onClick={() => {
                          enterRoom(room.id);
                          setNavOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:opacity-95"
                        style={{
                          background: selected
                            ? isNight
                              ? 'rgba(239, 199, 121, 0.22)'
                              : 'rgba(198, 161, 107, 0.28)'
                            : 'transparent',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">
                            <span className="mr-1.5 opacity-60">{room.order}</span>
                            {room.name}
                          </p>
                          <p className="truncate text-[10px]" style={{ color: mutedText }}>
                            {room.subtitle}
                          </p>
                        </div>
                        {selected ? (
                          <span
                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                            style={{
                              background: 'rgba(126, 169, 120, 0.24)',
                              color: isNight ? '#B8DFB2' : '#3E653A',
                            }}
                          >
                            Aktif
                          </span>
                        ) : (
                          <span
                            className="inline-flex shrink-0 items-center gap-0.5 text-[9.5px] font-medium"
                            style={{ color: accentColor }}
                          >
                            Masuk
                            <ArrowRight className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ) : null}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEmoteOpen((v) => !v);
                setNavOpen(false);
                setQualityOpen(false);
                setWardrobeOpen(false);
                setOnlineOpen(false);
              }}
              aria-expanded={emoteOpen}
              aria-label="Kirim sapaan cepat atau emote"
              title="Sapa tamu lain (tombol Q untuk langsung melambai)"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold backdrop-blur-md transition-transform active:scale-95"
              style={{
                ...panelStyle,
                background: emoteOpen
                  ? isNight
                    ? 'rgba(239, 199, 121, 0.24)'
                    : 'rgba(198, 161, 107, 0.34)'
                  : panelStyle.background,
              }}
            >
              <Smile className="h-4 w-4" style={{ color: accentColor }} />
              <span className="hidden sm:inline">Sapa</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNavOpen((v) => !v);
                setEmoteOpen(false);
                setQualityOpen(false);
                setWardrobeOpen(false);
                setOnlineOpen(false);
              }}
              aria-expanded={navOpen}
              aria-label="Buka navigasi ruangan dunia 3D"
              className="inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold backdrop-blur-md transition-transform active:scale-95"
              style={panelStyle}
            >
              <Compass className="h-4 w-4" style={{ color: accentColor }} />
              <span className="hidden sm:inline">Area</span>
            </button>
          </div>
        </div>
      </div>

      {/* Server Full popup when live multiplayer reaches cap (15/15 online players) */}
      {mpStatus === 'full' ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Server multiplayer penuh"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div
            className="w-full max-w-[380px] rounded-3xl border p-5 text-center shadow-2xl backdrop-blur-xl"
            style={{
              background: isNight ? 'rgba(13, 21, 41, 0.94)' : 'rgba(252, 245, 234, 0.96)',
              borderColor: panelStyle.borderColor,
              color: panelStyle.color,
            }}
          >
            <div
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-full"
              style={{
                background: isNight ? 'rgba(239, 199, 121, 0.18)' : 'rgba(198, 161, 107, 0.22)',
                color: accentColor,
              }}
            >
              <Users className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: accentColor }}>
              Kapasitas Penuh · {onlineCount}/{maxOnlinePlayers} Online
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold">
              Server Sedang Penuh
            </h2>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: mutedText }}>
              Mohon menunggu, saat ini ruang multiplayer sedang penuh ({maxOnlinePlayers}/{maxOnlinePlayers} tamu online)
              agar pengalaman tetap lancar. Anda otomatis masuk saat ada tamu yang keluar
              {queuePosition > 0 ? ` (antrean ke-#${queuePosition})` : ''}.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={retryMultiplayer}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold transition-transform active:scale-95"
                style={{ borderColor: panelStyle.borderColor }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={() => setPreferSoloMode(true)}
                className="flex-1 rounded-full px-4 py-2.5 text-xs font-semibold shadow-md transition-transform active:scale-95"
                style={{
                  background: isNight ? NIGHT_PALETTE.lanternGold : '#7E573B',
                  color: isNight ? '#10182B' : '#FAF2E6',
                }}
              >
                Jelajahi Mode Solo
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Personalized Guest Confirmation Modal (1 vs 2+ attendees) */}
      <GuestConfirmModal />
    </div>
  );
}
