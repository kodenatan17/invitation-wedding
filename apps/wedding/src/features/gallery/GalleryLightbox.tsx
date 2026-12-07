'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';
import type { GalleryItem, ThemeMode } from '@repo/types';

interface GalleryLightboxProps {
  items: GalleryItem[];
  theme: ThemeMode;
  compact?: boolean;
}

export function resolveGallerySrc(item: GalleryItem, theme: ThemeMode): string {
  if (item.customSrc) return item.customSrc;
  const key = item.assetKey ?? 'calon-pengantin';
  return `/images/2d/${theme}/${key}.webp`;
}

export function GalleryLightbox({ items, theme, compact = false }: GalleryLightboxProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') setActiveIndex((i) => (i === null ? null : (i + 1) % items.length));
      if (e.key === 'ArrowLeft')
        setActiveIndex((i) => (i === null ? null : (i - 1 + items.length) % items.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, items.length]);

  const activeItem = activeIndex !== null ? items[activeIndex] : null;

  return (
    <>
      <div className={`grid ${compact ? 'grid-cols-2 gap-2.5' : 'grid-cols-2 gap-3 sm:grid-cols-3'}`}>
        {items.map((item, idx) => {
          const src = resolveGallerySrc(item, theme);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="group relative overflow-hidden rounded-t-[44px] rounded-b-2xl border p-2 text-left transition-transform active:scale-[0.98]"
              style={{
                background: 'var(--surface-gallery-frame)',
                borderColor: 'var(--border-ornament)',
              }}
              aria-label={`Lihat potret: ${item.caption}`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-t-[36px] rounded-b-xl">
                <img
                  src={`/images/2d/${theme}/langit.webp`}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover opacity-55"
                />
                <img
                  src={src}
                  alt={item.alt}
                  loading="lazy"
                  className="relative z-10 h-full w-full object-contain p-1 transition-transform duration-500 group-hover:scale-105"
                />
                <span
                  className="absolute right-1.5 top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100"
                  style={{ background: 'var(--surface-glass)', color: 'var(--text-primary)' }}
                >
                  <ZoomIn className="h-3 w-3" />
                </span>
              </div>
              <p
                className="mt-1.5 truncate text-center font-serif text-xs font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {item.caption}
              </p>
              {item.subtitle ? (
                <p className="truncate text-center text-[9px]" style={{ color: 'var(--text-muted)' }}>
                  {item.subtitle}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeItem && activeIndex !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.caption}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="relative flex w-full max-w-sm flex-col items-center rounded-3xl border p-4 shadow-2xl"
            style={{
              background: 'var(--surface-solid)',
              borderColor: 'var(--border-ornament)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              aria-label="Tutup lightbox"
              className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border"
              style={{ background: 'var(--surface-glass)', borderColor: 'var(--border-ornament)', color: 'var(--text-primary)' }}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-t-[80px] rounded-b-2xl border" style={{ borderColor: 'var(--border-ornament)' }}>
              <img
                src={`/images/2d/${theme}/langit.webp`}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-70"
              />
              <img
                src={resolveGallerySrc(activeItem, theme)}
                alt={activeItem.alt}
                className="relative z-10 h-full w-full object-contain p-3"
              />
            </div>

            <div className="mt-3 text-center">
              <p className="font-serif text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                {activeItem.caption}
              </p>
              {activeItem.subtitle ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {activeItem.subtitle}
                </p>
              ) : null}
            </div>

            <div className="mt-3 flex w-full items-center justify-between">
              <button
                type="button"
                onClick={() => setActiveIndex((activeIndex - 1 + items.length) % items.length)}
                className="wedding-btn-secondary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs"
                aria-label="Potret sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {activeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex((activeIndex + 1) % items.length)}
                className="wedding-btn-secondary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs"
                aria-label="Potret berikutnya"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
