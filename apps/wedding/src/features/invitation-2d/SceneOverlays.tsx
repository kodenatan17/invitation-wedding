'use client';

import { motion, useReducedMotion } from 'motion/react';
import {
  ChevronDown,
  ExternalLink,
  Instagram,
  MailOpen,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import type { ThemeMode, WeddingContent } from '@repo/types';
import { getTheme2DAssets } from '@repo/utils';
import { CountdownTimer } from '@/features/countdown/CountdownTimer';
import { AddToCalendar } from '@/features/calendar/AddToCalendar';
import { LocationQrCode } from '@/features/calendar/LocationQrCode';
import { GalleryLightbox } from '@/features/gallery/GalleryLightbox';
import { RsvpGuestbook } from '@/features/rsvp/RsvpGuestbook';
import { GiftSection } from '@/features/gift/GiftSection';

interface SceneOverlaysProps {
  content: WeddingContent;
  guestName: string;
  theme: ThemeMode;
  isOpened: boolean;
  onOpenInvitation: () => void;
  onJumpTo: (index: number) => void;
}

function CrestDivider({ src }: { src: string }) {
  return (
    <div className="my-1.5 flex items-center justify-center">
      <img src={src} alt="" aria-hidden="true" className="h-6 w-auto object-contain opacity-90" />
    </div>
  );
}

export function SceneOverlays({
  content,
  guestName,
  theme,
  isOpened,
  onOpenInvitation,
  onJumpTo,
}: SceneOverlaysProps) {
  const reduced = useReducedMotion() ?? false;
  const assets = getTheme2DAssets(theme);
  const { bride, groom } = content.couple;
  const coupleShort = `${groom.name} & ${bride.name}`;
  const akad = content.events.find((e) => e.kind === 'akad') ?? content.events[0];
  const resepsi = content.events.find((e) => e.kind === 'resepsi') ?? content.events[1];
  const primaryEvent = akad ?? resepsi;

  const fadeUp = (delay = 0) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.45 as const },
          transition: { duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <>
      {/* 0. COVER / PEMBUKA */}
      <section
        id="scene-cover"
        data-scene-index="0"
        aria-label="Pembuka Undangan"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-between px-6 pb-10 pt-16 text-center"
      >
        <motion.header
          className="wedding-halo-soft mt-3 max-w-[300px] rounded-3xl px-5 py-3"
          {...(reduced
            ? {}
            : {
                initial: { opacity: 0, y: -12 },
                animate: { opacity: 1, y: 0 },
                transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] },
              })}
        >
          <p
            className="text-[11px] font-medium tracking-[0.22em] uppercase"
            style={{ color: 'var(--text-secondary)' }}
          >
            {content.openingSubtitle}
          </p>
          <h1
            className="mt-1 font-serif text-[38px] font-semibold leading-[0.95] tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            {groom.name}{' '}
            <span className="font-script text-[36px] font-normal" style={{ color: 'var(--accent)' }}>
              &amp;
            </span>{' '}
            {bride.name}
          </h1>
          {primaryEvent ? (
            <p
              className="mt-2 text-[11px] font-medium tracking-[0.14em] uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              {primaryEvent.dateLabel}
            </p>
          ) : null}
        </motion.header>

        {/* Bottom guest invitation card + Buka Undangan CTA */}
        <motion.div
          className={`wedding-glass w-full max-w-[320px] rounded-3xl px-5 py-4 shadow-2xl ${isOpened ? 'mb-12' : 'mb-2'}`}
          {...(reduced
            ? {}
            : {
                initial: { opacity: 0, y: 20 },
                animate: { opacity: 1, y: 0 },
                transition: { duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] },
              })}
        >
          <p
            className="text-[10px] font-medium tracking-[0.18em] uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Kepada Yth. Bapak/Ibu/Saudara/i
          </p>
          <p
            className="mt-1 break-words font-serif text-xl font-semibold leading-snug"
            style={{ color: 'var(--text-primary)' }}
            data-testid="guest-name"
          >
            {guestName}
          </p>
          {!isOpened ? (
            <button
              type="button"
              onClick={onOpenInvitation}
              className="wedding-btn-primary mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold tracking-[0.12em] uppercase shadow-lg transition-transform active:scale-95"
            >
              <MailOpen className="h-4 w-4" />
              Buka Undangan
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onJumpTo(1)}
              className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium tracking-wider uppercase opacity-85 transition-opacity hover:opacity-100"
              style={{ color: 'var(--accent)' }}
            >
              Gulir ke bawah
              <ChevronDown className="h-3.5 w-3.5 animate-bounce" />
            </button>
          )}
        </motion.div>
      </section>

      {/* 1. QUOTE / DOA PEMBUKA (Bismillah asset + salam) */}
      <section
        id="scene-quote"
        data-scene-index="1"
        aria-label="Doa Pembuka"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-end px-6 pb-24 pt-20 text-center"
      >
        <motion.div
          className="wedding-glass w-full max-w-[348px] rounded-[28px] px-5 py-5 shadow-xl"
          {...fadeUp(0.05)}
        >
          <img
            src={assets.bismillah}
            alt="Bismillahirrahmanirrahim"
            className="mx-auto h-auto w-[86%] max-w-[260px] object-contain"
          />
          <p
            className="mt-3 text-[11px] font-semibold tracking-wide"
            style={{ color: 'var(--accent)' }}
          >
            {content.openingQuote.source}
          </p>
          <p
            className="mt-2 text-xs leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            &ldquo;{content.openingQuote.text}&rdquo;
          </p>
          <CrestDivider src={assets.florals.crestTop} />
          <p
            className="font-serif text-sm italic"
            style={{ color: 'var(--text-primary)' }}
          >
            {coupleShort}
          </p>
        </motion.div>
      </section>

      {/* 2. MEMPELAI WANITA — NURUL (pan right, bride stands on left) */}
      <section
        id="scene-bride"
        data-scene-index="2"
        aria-label={`Mempelai Wanita: ${bride.fullName}`}
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col justify-center px-4 pb-24 pt-20"
      >
        <motion.div
          className="wedding-glass ml-auto w-[57%] max-w-[230px] rounded-[26px] p-4 text-left shadow-xl"
          {...fadeUp(0.08)}
        >
          <p
            className="text-[9px] font-semibold tracking-[0.2em] uppercase"
            style={{ color: 'var(--accent)' }}
          >
            Mempelai Wanita
          </p>
          <h2
            className="mt-1 font-serif text-3xl font-semibold leading-none"
            style={{ color: 'var(--text-primary)' }}
          >
            {bride.name}
          </h2>
          <p
            className="mt-1 font-serif text-sm font-medium leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            {bride.fullName}
          </p>
          <div
            className="my-2.5 h-px w-12"
            style={{ background: 'var(--border-ornament)' }}
          />
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {bride.parents}
          </p>
          {bride.instagram ? (
            <a
              href={`https://instagram.com/${encodeURIComponent(bride.instagram)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium"
              style={{
                background: 'var(--surface-chip)',
                borderColor: 'var(--border-ornament)',
                color: 'var(--text-primary)',
              }}
            >
              <Instagram className="h-3 w-3" style={{ color: 'var(--accent)' }} />@{bride.instagram}
            </a>
          ) : null}
        </motion.div>
      </section>

      {/* 3. MEMPELAI PRIA — FERRY (horizontal Match & Move pan left, groom stands on right) */}
      <section
        id="scene-groom"
        data-scene-index="3"
        aria-label={`Mempelai Pria: ${groom.fullName}`}
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col justify-center px-4 pb-24 pt-20"
      >
        <motion.div
          className="wedding-glass mr-auto w-[57%] max-w-[230px] rounded-[26px] p-4 text-left shadow-xl"
          {...fadeUp(0.08)}
        >
          <p
            className="text-[9px] font-semibold tracking-[0.2em] uppercase"
            style={{ color: 'var(--accent)' }}
          >
            Mempelai Pria
          </p>
          <h2
            className="mt-1 font-serif text-3xl font-semibold leading-none"
            style={{ color: 'var(--text-primary)' }}
          >
            {groom.name}
          </h2>
          <p
            className="mt-1 font-serif text-sm font-medium leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            {groom.fullName}
          </p>
          <div
            className="my-2.5 h-px w-12"
            style={{ background: 'var(--border-ornament)' }}
          />
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {groom.parents}
          </p>
          {groom.instagram ? (
            <a
              href={`https://instagram.com/${encodeURIComponent(groom.instagram)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium"
              style={{
                background: 'var(--surface-chip)',
                borderColor: 'var(--border-ornament)',
                color: 'var(--text-primary)',
              }}
            >
              <Instagram className="h-3 w-3" style={{ color: 'var(--accent)' }} />@{groom.instagram}
            </a>
          ) : null}
        </motion.div>
      </section>

      {/* 4. KISAH CINTA (Timeline) */}
      <section
        id="scene-story"
        data-scene-index="4"
        aria-label="Kisah Cinta"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-center px-5 pb-20 pt-16"
      >
        <motion.div
          className="wedding-glass flex max-h-[76svh] w-full max-w-[372px] flex-col rounded-[28px] p-4 shadow-xl"
          {...fadeUp(0.05)}
        >
          <div className="text-center">
            <p
              className="text-[10px] font-semibold tracking-[0.2em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              Perjalanan Kami
            </p>
            <h2
              className="font-serif text-2xl font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Kisah Cinta
            </h2>
            <CrestDivider src={assets.florals.crestTop} />
          </div>

          <ol className="mt-2 space-y-2.5 overflow-y-auto pr-1">
            {content.story.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-2xl border p-2.5"
                style={{
                  background: 'var(--surface-chip)',
                  borderColor: 'var(--border-ornament)',
                }}
              >
                <div
                  className="relative h-14 w-12 shrink-0 overflow-hidden rounded-t-full rounded-b-lg border"
                  style={{
                    background: 'var(--surface-gallery-frame)',
                    borderColor: 'var(--border-ornament)',
                  }}
                >
                  <img
                    src={`/images/2d/${theme}/${item.imageKey}.webp`}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-contain p-0.5"
                  />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-baseline gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wider"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      {item.year}
                    </span>
                    <h3
                      className="truncate font-serif text-sm font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.title}
                    </h3>
                  </div>
                  <p
                    className="mt-1 text-[11px] leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </motion.div>
      </section>

      {/* 5. ACARA — AKAD & RESEPSI (Prototype 2-column framed above standing couple!) */}
      <section
        id="scene-event"
        data-scene-index="5"
        aria-label="Waktu dan Acara"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-start px-5 pb-24 pt-16 text-center"
      >
        <motion.div
          className="wedding-glass mt-2 w-full max-w-[360px] rounded-[28px] px-4 py-4 shadow-xl"
          {...fadeUp(0.05)}
        >
          <p
            className="text-[10px] font-semibold tracking-[0.2em] uppercase"
            style={{ color: 'var(--accent)' }}
          >
            Save The Date
          </p>
          <h2
            className="mt-0.5 font-serif text-2xl font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            {primaryEvent?.dateLabel ?? 'Rangkaian Acara'}
          </h2>

          <div
            className="mt-3 grid grid-cols-2 divide-x rounded-2xl border py-2.5"
            style={{
              background: 'var(--surface-chip)',
              borderColor: 'var(--border-ornament)',
            }}
          >
            {content.events.slice(0, 2).map((ev) => (
              <div key={ev.id} className="px-2.5 text-center" style={{ borderColor: 'var(--border-ornament)' }}>
                <h3
                  className="font-serif text-base font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {ev.title}
                </h3>
                <p className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                  {ev.startTime}
                </p>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  s.d. {ev.endTime}
                </p>
              </div>
            ))}
          </div>

          {primaryEvent ? (
            <>
              <div className="mt-3 space-y-0.5">
                <p
                  className="text-[10px] font-medium tracking-[0.16em] uppercase"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Tempat
                </p>
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {primaryEvent.venue}
                </p>
                <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {primaryEvent.address}
                </p>
              </div>

              <div className="mt-3">
                <CountdownTimer targetIso={primaryEvent.dateIso} compact />
              </div>

              <div className="mt-3">
                <AddToCalendar event={primaryEvent} coupleLabel={coupleShort} />
              </div>
            </>
          ) : null}
        </motion.div>
      </section>

      {/* 6. LOKASI ACARA + QR CODE + QS. AR-RUM: 21 (Vertical glide to seated couple at altar!) */}
      <section
        id="scene-location"
        data-scene-index="6"
        aria-label="Lokasi Acara dan Ayat Suci"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-between px-5 pb-20 pt-16 text-center"
      >
        {primaryEvent ? (
          <motion.div
            className="wedding-glass mt-1 flex w-full max-w-[332px] flex-col items-center rounded-[26px] px-4 py-3.5 shadow-xl"
            {...fadeUp(0.05)}
          >
            <h2
              className="font-serif text-2xl font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Lokasi Acara
            </h2>
            <p className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              {primaryEvent.venue}
            </p>

            <div className="mt-2.5 flex items-center gap-3">
              <LocationQrCode url={primaryEvent.mapsUrl} size={92} />
              <div className="max-w-[172px] text-left">
                <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {primaryEvent.address}
                </p>
                <a
                  href={primaryEvent.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wedding-btn-primary mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[10px] font-semibold transition-transform active:scale-95"
                >
                  <MapPin className="h-3 w-3" />
                  Buka Maps
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </div>
          </motion.div>
        ) : null}

        <motion.blockquote
          className="wedding-glass w-full max-w-[352px] rounded-2xl px-4 py-3 text-center shadow-lg"
          {...fadeUp(0.12)}
        >
          <p className="text-[10.5px] italic leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            &ldquo;{content.verseQuote.text}&rdquo;
          </p>
          <footer
            className="mt-1 text-[10px] font-semibold tracking-wider"
            style={{ color: 'var(--accent)' }}
          >
            ({content.verseQuote.source})
          </footer>
        </motion.blockquote>
      </section>

      {/* 7. GALERI POTRET (using couple themed 2D illustrations, ready for CMS photos) */}
      <section
        id="scene-gallery"
        data-scene-index="7"
        aria-label="Galeri Potret"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-center px-4 pb-20 pt-16"
      >
        <motion.div
          className="wedding-glass flex max-h-[78svh] w-full max-w-[380px] flex-col rounded-[28px] p-4 shadow-xl"
          {...fadeUp(0.05)}
        >
          <div className="text-center">
            <p
              className="text-[10px] font-semibold tracking-[0.2em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              Momen Bahagia
            </p>
            <h2
              className="font-serif text-2xl font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Galeri Potret
            </h2>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Ketuk potret untuk memperbesar
            </p>
          </div>
          <div className="mt-3 overflow-y-auto pr-0.5">
            <GalleryLightbox items={content.gallery} theme={theme} compact />
          </div>
        </motion.div>
      </section>

      {/* 8. UCAPAN & RSVP */}
      <section
        id="scene-rsvp"
        data-scene-index="8"
        aria-label="Ucapan dan Konfirmasi Kehadiran"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-center px-4 pb-20 pt-16"
      >
        <motion.div
          className="wedding-glass flex max-h-[80svh] w-full max-w-[380px] flex-col rounded-[28px] p-4 shadow-xl"
          {...fadeUp(0.05)}
        >
          <div className="mb-2 text-center">
            <p
              className="text-[10px] font-semibold tracking-[0.2em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              Konfirmasi Kehadiran
            </p>
            <h2
              className="font-serif text-2xl font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Ucapan &amp; RSVP
            </h2>
          </div>
          <div className="overflow-y-auto pr-0.5">
            <RsvpGuestbook initialGuestName={guestName} />
          </div>
        </motion.div>
      </section>

      {/* 9. AMPLOP DIGITAL */}
      <section
        id="scene-gift"
        data-scene-index="9"
        aria-label="Amplop Digital"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-center px-4 pb-20 pt-16"
      >
        <motion.div
          className="wedding-glass flex max-h-[78svh] w-full max-w-[376px] flex-col rounded-[28px] p-4 shadow-xl"
          {...fadeUp(0.05)}
        >
          <div className="mb-2 text-center">
            <img
              src={assets.florals.garlandSm}
              alt=""
              aria-hidden="true"
              className="mx-auto mb-1 h-10 w-auto object-contain"
            />
            <p
              className="text-[10px] font-semibold tracking-[0.2em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              Tanda Kasih
            </p>
            <h2
              className="font-serif text-2xl font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Amplop Digital
            </h2>
          </div>
          <div className="overflow-y-auto pr-0.5">
            <GiftSection gift={content.gift} />
          </div>
        </motion.div>
      </section>

      {/* 10. PENUTUP / CLOSING (Gentle zoom on seated couple at altar!) */}
      <section
        id="scene-closing"
        data-scene-index="10"
        aria-label="Penutup dan Terima Kasih"
        className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-start px-6 pb-24 pt-20 text-center"
      >
        <motion.div
          className="wedding-glass mt-4 w-full max-w-[336px] rounded-[28px] px-5 py-5 shadow-xl"
          {...fadeUp(0.06)}
        >
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            &ldquo;{content.closingText}&rdquo;
          </p>
          <CrestDivider src={assets.florals.crestTop} />
          <p
            className="text-[10px] font-medium tracking-[0.18em] uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Kami yang berbahagia
          </p>
          <h2
            className="mt-1 font-serif text-3xl font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            {groom.name}{' '}
            <span className="font-script text-3xl font-normal" style={{ color: 'var(--accent)' }}>
              &amp;
            </span>{' '}
            {bride.name}
          </h2>
          <p
            className="mt-1 text-[11px] font-medium tracking-widest"
            style={{ color: 'var(--accent)' }}
          >
            {content.meta.hashtag}
          </p>
          <button
            type="button"
            onClick={() => onJumpTo(0)}
            className="wedding-btn-secondary mt-3.5 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-medium transition-transform active:scale-95"
          >
            <RotateCcw className="h-3 w-3" />
            Ulangi Perjalanan
          </button>
        </motion.div>
      </section>
    </>
  );
}
