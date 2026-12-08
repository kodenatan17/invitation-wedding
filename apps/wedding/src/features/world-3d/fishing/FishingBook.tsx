'use client';

import { useEffect, useRef } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { FISH_RARITIES, FISH_SPECIES, FISHING_POND_RULES, formatWeight, getRarityInfo, getSpecies } from '@/lib/fishing';
import { useWorldStore } from '../store';
import { useFishingStore, type FishingBookTab } from './fishingStore';
import { FishArt } from './FishArt';

/** Koleksi Ikan (this device) + Tangkapan Terbesar leaderboard (everyone) */
export function FishingBook() {
  const tab = useFishingStore((s) => s.bookTab);
  if (!tab) return null;
  return <BookDialog tab={tab} />;
}

function BookDialog({ tab }: { tab: FishingBookTab }) {
  const isNight = useWorldStore((s) => s.theme === 'night');
  const openBook = useFishingStore((s) => s.openBook);
  const closeBook = useFishingStore((s) => s.closeBook);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [tab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      closeBook();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [closeBook]);

  const panel = isNight
    ? { bg: 'rgba(13, 21, 41, 0.97)', ink: '#F6EAD5', muted: '#D9C9A8', border: 'rgba(239,199,121,0.4)', accent: '#EFC779', soft: 'rgba(239,199,121,0.08)' }
    : { bg: 'rgba(252, 245, 234, 0.98)', ink: '#3E281C', muted: '#7E573B', border: 'rgba(146,104,75,0.35)', accent: '#92684B', soft: 'rgba(146,104,75,0.07)' };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-3 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeBook();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={tab === 'collection' ? 'Koleksi Ikan' : 'Tangkapan Terbesar'}
        className="flex max-h-[88vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: panel.bg, borderColor: panel.border, color: panel.ink }}
      >
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3" style={{ borderColor: panel.border }}>
          <div role="tablist" className="flex gap-1.5">
            {(
              [
                ['collection', 'Koleksi Ikan'],
                ['leaderboard', 'Tangkapan Terbesar'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                data-autofocus={tab === id ? '' : undefined}
                onClick={() => openBook(id)}
                className="rounded-full border px-3 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: panel.border,
                  background: tab === id ? panel.accent : 'transparent',
                  color: tab === id ? (isNight ? '#12192E' : '#FAF2E6') : panel.ink,
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={closeBook}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
            style={{ borderColor: panel.border }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4">
          {tab === 'collection' ? <CollectionTab panel={panel} /> : <LeaderboardTab panel={panel} />}
        </div>
      </div>
    </div>
  );
}

type Panel = { muted: string; border: string; accent: string; soft: string };

function CollectionTab({ panel }: { panel: Panel }) {
  const collection = useFishingStore((s) => s.collection);
  const discovered = Object.keys(collection.species).length;
  const biggest = collection.biggest;
  const biggestSpecies = biggest ? getSpecies(biggest.speciesId) : null;

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Stat label="Jenis ditemukan" value={`${discovered} / ${FISH_SPECIES.length}`} panel={panel} />
        <Stat label="Total tangkapan" value={`${collection.total} ekor`} panel={panel} />
        <Stat
          label="Tangkapan terbesar"
          value={biggest ? formatWeight(biggest.weightGrams) : '—'}
          sub={biggestSpecies ? `${biggestSpecies.name} · ${getRarityInfo(biggest!.rarity).label}` : 'Belum ada'}
          panel={panel}
        />
      </div>

      {FISH_RARITIES.map((rarity) => (
        <section key={rarity.id} className="mt-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: rarity.color }}>
            {rarity.label}
          </h3>
          <ul className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FISH_SPECIES.filter((s) => s.rarity === rarity.id).map((species) => {
              const record = collection.species[species.id];
              return (
                <li
                  key={species.id}
                  className="flex flex-col items-center rounded-xl border px-2 py-2 text-center"
                  style={{ borderColor: record ? rarity.color : panel.border, background: panel.soft }}
                >
                  <FishArt speciesId={species.id} size={64} hidden={!record} />
                  <p className="mt-1 text-xs font-semibold">{record ? species.name : '???'}</p>
                  <p className="text-[11px]" style={{ color: panel.muted }}>
                    {record ? `${record.count}× · terbesar ${formatWeight(record.bestGrams)}` : 'Belum tertangkap'}
                  </p>
                  {record ? (
                    <p className="mt-0.5 text-[10px] leading-snug" style={{ color: panel.muted }}>
                      {species.note}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="mt-4 text-[11px]" style={{ color: panel.muted }}>
        Koleksi tersimpan di perangkat ini. Ikan di Sendang Kencana lebih sering langka.
      </p>
    </div>
  );
}

function Stat({ label, value, sub, panel }: { label: string; value: string; sub?: string; panel: Panel }) {
  return (
    <div className="rounded-xl border px-3 py-2" style={{ borderColor: panel.border, background: panel.soft }}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: panel.muted }}>
        {label}
      </p>
      <p className="text-base font-semibold">{value}</p>
      {sub ? (
        <p className="text-[11px]" style={{ color: panel.muted }}>
          {sub}
        </p>
      ) : null}
    </div>
  );
}

function LeaderboardTab({ panel }: { panel: Panel }) {
  const entries = useFishingStore((s) => s.leaderboard);
  const total = useFishingStore((s) => s.totalCatches);
  const status = useFishingStore((s) => s.leaderboardStatus);
  const load = useFishingStore((s) => s.loadLeaderboard);
  const mine = useFishingStore((s) => s.collection.myEntryIds);

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs" style={{ color: panel.muted }}>
          Ikan terberat tiap tamu · {total} ikan tertangkap di Taman Rembug
        </p>
        <button
          type="button"
          onClick={() => void load(true)}
          aria-label="Muat ulang peringkat"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border"
          style={{ borderColor: panel.border }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${status === 'loading' ? 'motion-safe:animate-spin' : ''}`} />
        </button>
      </div>

      {status === 'error' ? (
        <p className="mt-4 text-sm">Papan peringkat belum bisa dimuat. Coba lagi sebentar.</p>
      ) : entries.length === 0 ? (
        <p className="mt-4 text-sm">
          {status === 'loading' ? 'Memuat…' : 'Belum ada tangkapan. Jadilah pemancing pertama!'}
        </p>
      ) : (
        <ol className="mt-3 space-y-1.5">
          {entries.map((entry, i) => {
            const species = getSpecies(entry.speciesId);
            const rarity = getRarityInfo(entry.rarity);
            const isMine = mine.includes(entry.id);
            return (
              <li
                key={entry.id}
                className="flex items-center gap-3 rounded-xl border px-3 py-2"
                style={{ borderColor: isMine ? panel.accent : panel.border, background: panel.soft }}
              >
                <span className="w-7 text-center text-sm font-bold" aria-label={`Peringkat ${i + 1}`}>
                  {i + 1}
                </span>
                <FishArt speciesId={entry.speciesId} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {entry.guestName}
                    {isMine ? (
                      <span className="ml-1 text-[10px] font-bold" style={{ color: panel.accent }}>
                        (Anda)
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-[11px]" style={{ color: panel.muted }}>
                    {species?.name ?? entry.speciesId} ·{' '}
                    <span style={{ color: rarity.color }}>{rarity.label}</span> · {FISHING_POND_RULES[entry.pondId]?.name}
                  </p>
                </div>
                <span className="text-sm font-bold">{formatWeight(entry.weightGrams)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
