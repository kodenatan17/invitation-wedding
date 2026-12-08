'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, RefreshCw, X } from 'lucide-react';
import type { PhotoBoardEntry } from '@/lib/photo-board';
import { useWorldStore } from '../store';

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : dateFormat.format(d);
}

/** Papan Kenangan album: every photo guests pinned, newest first; tap one to see it large */
export function PhotoAlbumModal() {
  const open = useWorldStore((s) => s.photoAlbumOpen);
  if (!open) return null;
  return <AlbumDialog />;
}

function AlbumDialog() {
  const isNight = useWorldStore((s) => s.theme === 'night');
  const photos = useWorldStore((s) => s.boardPhotos);
  const status = useWorldStore((s) => s.boardStatus);
  const loadBoardPhotos = useWorldStore((s) => s.loadBoardPhotos);
  const setOpen = useWorldStore((s) => s.setPhotoAlbumOpen);
  const [selected, setSelected] = useState<PhotoBoardEntry | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, [selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (selected) setSelected(null);
      else setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, setOpen]);

  const panel = isNight
    ? { bg: 'rgba(13, 21, 41, 0.97)', ink: '#F6EAD5', muted: '#D9C9A8', border: 'rgba(239,199,121,0.4)' }
    : { bg: 'rgba(252, 245, 234, 0.98)', ink: '#3E281C', muted: '#7E573B', border: 'rgba(146,104,75,0.35)' };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-3 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-album-title"
        className="max-h-[94svh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-4 shadow-2xl"
        style={{ background: panel.bg, color: panel.ink, borderColor: panel.border }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: panel.muted }}>
              Pendopo Agung
            </p>
            <h2 id="photo-album-title" className="font-serif text-2xl font-semibold">
              Papan Kenangan
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {selected ? (
              <button type="button" onClick={() => setSelected(null)} aria-label="Kembali ke album" className="rounded-full p-1 opacity-75 hover:opacity-100">
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void loadBoardPhotos(true)}
                aria-label="Muat ulang album"
                className="rounded-full p-1 opacity-75 hover:opacity-100"
              >
                <RefreshCw className={`h-4 w-4 ${status === 'loading' ? 'motion-safe:animate-spin' : ''}`} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup album" className="rounded-full p-1 opacity-75 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {selected ? (
          <figure className="mt-3">
            <img
              src={selected.imageUrl}
              alt={`Foto bersama mempelai — ${selected.guestName}`}
              className="mx-auto max-h-[70svh] w-auto rounded-xl shadow-lg"
            />
            <figcaption className="mt-2 text-center text-xs">
              <strong>{selected.guestName}</strong>
              <span style={{ color: panel.muted }}> · {formatDate(selected.createdAt)}</span>
            </figcaption>
          </figure>
        ) : status === 'error' && photos.length === 0 ? (
          <p role="alert" className="mt-6 mb-4 text-center text-xs" style={{ color: panel.muted }}>
            Album belum bisa dimuat. Coba muat ulang.
          </p>
        ) : photos.length === 0 ? (
          <p className="mt-6 mb-4 text-center text-xs leading-relaxed" style={{ color: panel.muted }}>
            {status === 'loading'
              ? 'Memuat foto...'
              : 'Belum ada foto. Jadilah yang pertama: sapa Ferry & Nurul di Pelaminan dan pilih “Foto Bersama”.'}
          </p>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="block w-full overflow-hidden rounded-lg border text-left transition-transform active:scale-[0.98]"
                  style={{ borderColor: panel.border }}
                  aria-label={`Lihat foto ${p.guestName}`}
                >
                  <img src={p.thumbUrl} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" />
                  <span className="block truncate px-2 pt-1.5 text-[11px] font-semibold">{p.guestName}</span>
                  <span className="block px-2 pb-1.5 text-[10px]" style={{ color: panel.muted }}>
                    {formatDate(p.createdAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
