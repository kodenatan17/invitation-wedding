'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Download, ImageIcon, Pin, RotateCcw, Share2, Sparkles, X } from 'lucide-react';
import type { WeddingContent } from '@repo/types';
import { useWorldStore } from '../store';
import { getCompanionOutfit, getOutfit } from '../outfits';
import { sanitizePeerName } from '../multiplayer';
import {
  composePhoto,
  computePhotoLayout,
  PHOTO_HEIGHT,
  PHOTO_WIDTH,
  type PhotoPose,
  type PhotoSource,
} from './composePhoto';
import { PhotoStudio, type StudioShot } from './PhotoStudio';
import { computeStudioLineup, shouldShowCompanion } from './studioLineup';
import { pinPhotoToBoard } from './boardClient';
import { buildShareLinks, canShareFile, PHOTO_FILE_NAME } from './share';

type Step = 'choose' | 'camera' | 'working' | 'result';

const COUNTDOWN_SECONDS = 3;

interface PhotoBoothModalProps {
  content: WeddingContent;
  guestName: string;
}

/**
 * Photo Booth with Ferry & Nurul, opened from the couple's dialogue at the Pelaminan.
 * Choices: with the couple or frame only; camera selfie (2D couple small on the right) or the
 * studio (guest's 3D avatar + companion standing with the 3D couple in the centre, name tags).
 * The camera is only requested after the guest picks it, and released on close. Pinning the
 * photo on the Papan Kenangan board is a separate, explicit choice.
 */
export function PhotoBoothModal({ content, guestName }: PhotoBoothModalProps) {
  const open = useWorldStore((s) => s.photoBoothOpen);
  if (!open) return null;
  return <PhotoBoothDialog content={content} guestName={guestName} />;
}

function PhotoBoothDialog({ content, guestName }: PhotoBoothModalProps) {
  const isNight = useWorldStore((s) => s.theme === 'night');
  const theme = isNight ? 'malam' : 'siang';
  const [pose, setPose] = useState<PhotoPose>('couple');
  const [source, setSource] = useState<PhotoSource>('camera');
  const [step, setStep] = useState<Step>('choose');
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [studioOn, setStudioOn] = useState(false);
  const [pinState, setPinState] = useState<'idle' | 'pinning' | 'pinned' | 'error'>('idle');
  const [pinError, setPinError] = useState<string | null>(null);

  const invite = useWorldStore((s) => s.guestInvite);
  const confirmation = useWorldStore((s) => s.guestConfirmation);
  const outfitId = useWorldStore((s) => s.outfitId);
  const companionOutfitId = useWorldStore((s) => s.companionOutfitId);
  const lineup = useMemo(
    () =>
      computeStudioLineup({
        withCouple: pose === 'couple',
        hasCompanion: shouldShowCompanion({
          maxGuests: invite?.maxGuests ?? 1,
          confirmation,
        }),
        guestLabel: sanitizePeerName(invite?.primaryName ?? guestName),
        companionLabel: invite?.companionLabel ? sanitizePeerName(invite.companionLabel) : null,
      }),
    [confirmation, guestName, invite, pose],
  );

  const dialogRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const text = useMemo(
    () => ({
      coupleNames: `${content.couple.groom.name} & ${content.couple.bride.name}`,
      dateLabel: content.events[0]?.dateLabel ?? '',
      guestName: sanitizePeerName(guestName),
      hashtag: content.meta.hashtag ?? '',
    }),
    [content, guestName],
  );

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const close = useCallback(() => {
    stopCamera();
    useWorldStore.getState().setPhotoBoothOpen(false);
  }, [stopCamera]);

  // Release the camera and the object URL when the dialog goes away
  useEffect(() => () => stopCamera(), [stopCamera]);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  // Keyboard: Escape closes, Tab stays inside the dialog
  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'),
      );
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, step]);

  const finish = useCallback((blob: Blob) => {
    setResult({ blob, url: URL.createObjectURL(blob) });
    setStep('result');
  }, []);

  // Studio: mount the off-screen 3D studio; it calls back once with its rendered frame
  const startStudio = useCallback(() => {
    setError(null);
    setStep('working');
    setStudioOn(true);
  }, []);

  const onStudioShot = useCallback(
    async (shot: StudioShot) => {
      setStudioOn(false);
      try {
        const blob = await composePhoto({
          pose,
          source: 'studio',
          theme,
          photo: shot.canvas,
          photoSize: { width: shot.canvas.width, height: shot.canvas.height },
          mirror: false,
          text,
          nameTags: shot.nameTags,
        });
        finish(blob);
      } catch {
        setError('Gagal menyusun foto. Coba lagi.');
        setStep('choose');
      }
    },
    [finish, pose, text, theme],
  );

  const startCamera = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Browser ini tidak mendukung kamera. Gunakan karakter 3D Anda.');
      setSource('studio');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1600 } },
        audio: false,
      });
      streamRef.current = stream;
      setStep('camera');
    } catch (err) {
      const denied = err instanceof DOMException && err.name === 'NotAllowedError';
      setError(
        denied
          ? 'Izin kamera ditolak. Anda tetap bisa berfoto dengan karakter 3D.'
          : 'Kamera tidak dapat dibuka. Anda tetap bisa berfoto dengan karakter 3D.',
      );
      setSource('studio');
    }
  }, []);

  // Attach the stream once the <video> exists
  useEffect(() => {
    if (step !== 'camera' || !videoRef.current || !streamRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);
  }, [step]);

  const captureCamera = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    for (let n = COUNTDOWN_SECONDS; n > 0; n--) {
      setCountdown(n);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdown(null);
    // Freeze the current camera frame before composing
    const frame = document.createElement('canvas');
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    frame.getContext('2d')?.drawImage(video, 0, 0);
    stopCamera();
    setStep('working');
    try {
      const blob = await composePhoto({
        pose,
        source: 'camera',
        theme,
        photo: frame,
        photoSize: { width: frame.width, height: frame.height },
        mirror: true,
        text,
      });
      finish(blob);
    } catch {
      setError('Gagal menyusun foto. Coba lagi.');
      setStep('choose');
    }
  }, [finish, pose, stopCamera, text, theme]);

  const retake = useCallback(() => {
    setResult(null);
    setShareNote(null);
    setPinState('idle');
    setPinError(null);
    setStep('choose');
  }, []);

  const onPin = useCallback(async () => {
    if (!result) return;
    setPinState('pinning');
    setPinError(null);
    try {
      const entry = await pinPhotoToBoard({
        photo: result.blob,
        guestName: invite?.displayName ?? guestName,
        guestCode: invite?.isVerifiedInvite ? invite.code : null,
        pose,
        source,
      });
      useWorldStore.getState().addBoardPhoto(entry);
      setPinState('pinned');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal memajang foto.');
      setPinState('error');
    }
  }, [guestName, invite, pose, result, source]);

  const shareText = `Foto bersama ${text.coupleNames} di undangan pernikahan kami ${text.hashtag}`.trim();
  const shareUrl = content.meta.invitationUrl;
  const shareLinks = useMemo(() => buildShareLinks(shareText, shareUrl), [shareText, shareUrl]);
  const shareFile = useMemo(
    () => (result ? new File([result.blob], PHOTO_FILE_NAME, { type: 'image/jpeg' }) : null),
    [result],
  );
  const nativeShare = shareFile ? canShareFile(shareFile) : false;

  const onNativeShare = useCallback(async () => {
    if (!shareFile) return;
    try {
      await navigator.share({ files: [shareFile], title: content.meta.title, text: `${shareText} ${shareUrl}` });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setShareNote('Gagal membagikan. Unduh foto lalu unggah manual ke media sosial Anda.');
      }
    }
  }, [content.meta.title, shareFile, shareText, shareUrl]);

  const cameraLayout = computePhotoLayout(pose, 'camera');
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  const panel = isNight
    ? { bg: 'rgba(13, 21, 41, 0.97)', ink: '#F6EAD5', muted: '#D9C9A8', accent: '#EFC779', accentInk: '#12192E', border: 'rgba(239,199,121,0.4)' }
    : { bg: 'rgba(252, 245, 234, 0.98)', ink: '#3E281C', muted: '#7E573B', accent: '#7E573B', accentInk: '#FAF2E6', border: 'rgba(146,104,75,0.35)' };

  const optionClass =
    'flex flex-1 flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left text-xs transition-colors';
  const optionStyle = (active: boolean) => ({
    borderColor: active ? panel.accent : panel.border,
    background: active ? (isNight ? 'rgba(239,199,121,0.14)' : 'rgba(126,87,59,0.1)') : 'transparent',
    boxShadow: active ? `inset 0 0 0 1px ${panel.accent}` : undefined,
  });
  const primaryBtn = 'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-transform active:scale-95 disabled:opacity-50';
  const secondaryBtn = 'inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-transform active:scale-95';

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-3 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-booth-title"
        className="max-h-[94svh] w-full max-w-md overflow-y-auto rounded-2xl border p-4 shadow-2xl"
        style={{ background: panel.bg, color: panel.ink, borderColor: panel.border }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: panel.muted }}>
              Photo Booth · Pelaminan
            </p>
            <h2 id="photo-booth-title" className="font-serif text-2xl font-semibold">
              Foto Bersama {text.coupleNames}
            </h2>
          </div>
          <button type="button" onClick={close} aria-label="Tutup Photo Booth" className="rounded-full p-1 opacity-75 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-lg border px-3 py-2 text-xs" style={{ borderColor: panel.border }}>
            {error}
          </p>
        ) : null}

        {step === 'choose' ? (
          <div className="mt-3 space-y-3">
            <fieldset>
              <legend className="mb-1.5 text-[11px] font-semibold">Gaya foto</legend>
              <div className="flex gap-2">
                <button type="button" aria-pressed={pose === 'couple'} onClick={() => setPose('couple')} className={optionClass} style={optionStyle(pose === 'couple')}>
                  <span className="font-semibold">Dengan Pengantin</span>
                  <span className="opacity-75">Ferry & Nurul (ilustrasi) ikut berfoto</span>
                </button>
                <button type="button" aria-pressed={pose === 'frame'} onClick={() => setPose('frame')} className={optionClass} style={optionStyle(pose === 'frame')}>
                  <span className="font-semibold">Frame Saja</span>
                  <span className="opacity-75">Hanya bingkai undangan</span>
                </button>
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-1.5 text-[11px] font-semibold">Foto dari</legend>
              <div className="flex gap-2">
                <button type="button" aria-pressed={source === 'camera'} onClick={() => setSource('camera')} className={optionClass} style={optionStyle(source === 'camera')}>
                  <span className="inline-flex items-center gap-1 font-semibold"><Camera className="h-3.5 w-3.5" /> Kamera</span>
                  <span className="opacity-75">
                    {pose === 'couple' ? 'Selfie, pengantin di sisi kanan' : 'Selfie penuh dengan frame'}
                  </span>
                </button>
                <button type="button" aria-pressed={source === 'studio'} onClick={() => setSource('studio')} className={optionClass} style={optionStyle(source === 'studio')}>
                  <span className="inline-flex items-center gap-1 font-semibold"><ImageIcon className="h-3.5 w-3.5" /> Tanpa Kamera</span>
                  <span className="opacity-75">
                    {pose === 'couple' ? 'Karakter 3D Anda bersama pengantin' : 'Karakter 3D Anda dengan frame'}
                  </span>
                </button>
              </div>
            </fieldset>
            <button
              type="button"
              onClick={() => (source === 'camera' ? void startCamera() : startStudio())}
              className={`${primaryBtn} w-full`}
              style={{ background: panel.accent, color: panel.accentInk }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {source === 'camera' ? 'Buka Kamera' : 'Ambil Foto'}
            </button>
            <p className="text-[10.5px] leading-snug" style={{ color: panel.muted }}>
              Foto dibuat di perangkat Anda dan tidak diunggah ke server kami.
            </p>
          </div>
        ) : null}

        {step === 'camera' ? (
          <div className="mt-3 space-y-3">
            <div
              className="relative mx-auto w-full overflow-hidden rounded-xl"
              style={{ aspectRatio: `${PHOTO_WIDTH} / ${PHOTO_HEIGHT}`, background: '#000' }}
            >
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                aria-label="Pratinjau kamera"
                className="absolute inset-0 h-full w-full object-cover"
                style={{ transform: 'scaleX(-1)' }}
              />
              {cameraLayout.couple ? (
                <img
                  src={`/images/2d/${theme}/calon-pengantin.webp`}
                  alt="Ilustrasi Ferry & Nurul"
                  className="pointer-events-none absolute"
                  style={{
                    left: pct(cameraLayout.couple.x, PHOTO_WIDTH),
                    top: pct(cameraLayout.couple.y, PHOTO_HEIGHT),
                    width: pct(cameraLayout.couple.w, PHOTO_WIDTH),
                  }}
                />
              ) : null}
              <img src={`/images/2d/${theme}/floral-corner-tl.webp`} alt="" className="pointer-events-none absolute top-0 left-0 w-[30%]" />
              <img src={`/images/2d/${theme}/floral-corner-tr.webp`} alt="" className="pointer-events-none absolute top-0 right-0 w-[30%]" />
              {countdown !== null ? (
                <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center font-serif text-7xl font-semibold text-white drop-shadow-lg">
                  {countdown}
                </div>
              ) : null}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setStep('choose');
                }}
                className={`${secondaryBtn} flex-1`}
                style={{ borderColor: panel.border }}
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={countdown !== null}
                onClick={() => void captureCamera()}
                className={`${primaryBtn} flex-1`}
                style={{ background: panel.accent, color: panel.accentInk }}
              >
                <Camera className="h-3.5 w-3.5" /> Ambil Foto
              </button>
            </div>
          </div>
        ) : null}

        {studioOn ? (
          <PhotoStudio
            lineup={lineup}
            guestOutfit={getOutfit(outfitId)}
            companionOutfit={getCompanionOutfit(companionOutfitId)}
            night={isNight}
            onShot={(shot) => void onStudioShot(shot)}
          />
        ) : null}

        {step === 'working' ? (
          <p aria-live="polite" className="mt-6 mb-4 text-center text-xs" style={{ color: panel.muted }}>
            Menyiapkan foto bersama...
          </p>
        ) : null}

        {step === 'result' && result ? (
          <div className="mt-3 space-y-3">
            <img
              src={result.url}
              alt={`Foto bersama ${text.coupleNames} — ${text.guestName}`}
              className="mx-auto w-full rounded-xl shadow-lg"
            />
            <div className="flex flex-wrap gap-2">
              {nativeShare ? (
                <button
                  type="button"
                  onClick={() => void onNativeShare()}
                  className={`${primaryBtn} flex-1`}
                  style={{ background: panel.accent, color: panel.accentInk }}
                >
                  <Share2 className="h-3.5 w-3.5" /> Bagikan
                </button>
              ) : null}
              <a
                href={result.url}
                download={PHOTO_FILE_NAME}
                className={`${nativeShare ? secondaryBtn : primaryBtn} flex-1`}
                style={nativeShare ? { borderColor: panel.border } : { background: panel.accent, color: panel.accentInk }}
              >
                <Download className="h-3.5 w-3.5" /> Unduh
              </a>
              <button type="button" onClick={retake} className={`${secondaryBtn} flex-1`} style={{ borderColor: panel.border }}>
                <RotateCcw className="h-3.5 w-3.5" /> Ulangi
              </button>
            </div>
            {!nativeShare ? (
              <div>
                <p className="mb-1.5 text-[10.5px] leading-snug" style={{ color: panel.muted }}>
                  Unduh fotonya, lalu unggah ke Instagram/Facebook Anda. Atau bagikan tautan undangan:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {shareLinks.map((l) => (
                    <a
                      key={l.id}
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border px-3 py-1 text-[11px] font-semibold"
                      style={{ borderColor: panel.border }}
                    >
                      {l.label}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="rounded-xl border px-3 py-2.5" style={{ borderColor: panel.border }}>
              <p className="text-[11px] font-semibold">Papan Kenangan · Pendopo Agung</p>
              <p className="mt-0.5 text-[10.5px] leading-snug" style={{ color: panel.muted }}>
                Pajang foto ini di papan agar tamu lain dan mempelai bisa melihatnya. Foto disimpan dalam
                ukuran sedang dan tampil untuk semua pengunjung undangan.
              </p>
              <button
                type="button"
                disabled={pinState === 'pinning' || pinState === 'pinned'}
                onClick={() => void onPin()}
                className={`${secondaryBtn} mt-2 w-full disabled:opacity-70`}
                style={{ borderColor: panel.accent }}
              >
                {pinState === 'pinned' ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Sudah dipajang di Papan Kenangan
                  </>
                ) : (
                  <>
                    <Pin className="h-3.5 w-3.5" />
                    {pinState === 'pinning' ? 'Memajang...' : 'Pajang di Papan Kenangan'}
                  </>
                )}
              </button>
              {pinError ? (
                <p role="alert" className="mt-1 text-[10.5px]">
                  {pinError}
                </p>
              ) : null}
            </div>
            {shareNote ? (
              <p role="status" className="text-[10.5px]" style={{ color: panel.muted }}>
                {shareNote}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
