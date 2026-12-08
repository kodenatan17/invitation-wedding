'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LogOut,
  MapPin,
  QrCode,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type {
  EventSessionAccess,
  GuestOwnerGroup,
  ReceptionistGuestItem,
  UserProfile,
} from '@repo/types';
import {
  formatNumberId,
  OWNER_GROUP_SHORT_LABELS,
  SESSION_ACCESS_LABELS,
} from '@repo/utils';
import { signOutAction } from '@/actions/auth';
import { CMS_BASE_PATH } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { EmptyState, Skeleton } from './ui/controls';
import { CategoryPill, OwnerGroupBadge, RoleBadge, SessionBadge, TierBadge } from './cms-badges';

interface ReceptionistResultPayload {
  items: ReceptionistGuestItem[];
  totalInvitations: number;
  totalPax: number;
  page: number;
  totalPages: number;
}

export function ReceptionistLookup({
  profile,
  initialData,
}: {
  profile: UserProfile;
  initialData: ReceptionistResultPayload;
}) {
  const [data, setData] = React.useState(initialData);
  const [queryInput, setQueryInput] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [ownerGroup, setOwnerGroup] = React.useState<GuestOwnerGroup | ''>('');
  const [session, setSession] = React.useState<EventSessionAccess | ''>('');
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [signingOut, startSignOut] = React.useTransition();
  const firstRender = React.useRef(true);

  React.useEffect(() => {
    const next = queryInput.trim();
    if (next === query) return;
    const t = setTimeout(() => {
      setQuery(next);
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [queryInput, query]);

  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({ page: String(page), limit: '24' });
        if (query) qs.set('q', query);
        if (ownerGroup) qs.set('ownerGroup', ownerGroup);
        if (session) qs.set('session', session);

        const res = await fetch(`${CMS_BASE_PATH}/api/receptionist/lookup?${qs.toString()}`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error ?? 'Gagal mencari tamu.');
          return;
        }
        setData(json as ReceptionistResultPayload);
      } catch {
        if (!cancelled) setError('Gangguan koneksi ke server lokal.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [query, ownerGroup, session, page]);

  const ownerPills: Array<{ value: GuestOwnerGroup | ''; label: string }> = [
    { value: '', label: 'Semua' },
    ...(profile.role === 'GUEST_MANAGER'
      ? profile.assignedOwnerGroups
      : (['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW'] as const)
    ).map((g) => ({ value: g, label: OWNER_GROUP_SHORT_LABELS[g] })),
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink pb-10">
      {/* Compact Sticky Mobile Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {profile.role !== 'RECEPTIONIST' ? (
              <Button variant="ghost" size="iconSm" asChild title="Kembali ke Dashboard Admin">
                <Link href="/">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gold/40 bg-gold-soft font-serif text-sm font-bold text-gold">
                FN
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-serif text-base leading-tight font-semibold text-ink">
                Meja Resepsionis
              </p>
              <p className="truncate text-[10px] text-ink-muted">{profile.fullName}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <RoleBadge role={profile.role} />
            <ThemeToggle />
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => startSignOut(() => void signOutAction())}
              disabled={signingOut}
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        {/* Privacy Guarantee Pill */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-sage-border bg-sage-soft px-3.5 py-2.5 text-[11px] text-sage">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Shield className="h-3.5 w-3.5 shrink-0" />
            Akses Terbatas: Nomor HP, catatan privat &amp; token disembunyikan oleh RLS.
          </span>
        </div>

        {/* Future Check-In Placeholder Banner (Explicitly Deferred) */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong bg-surface-subtle/50 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-muted border border-line">
              <QrCode className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">Scanner QR &amp; Check-In Manual</p>
              <p className="text-[10px] text-ink-muted truncate">
                Disiapkan untuk tahap berikutnya — saat ini mode pencarian tamu.
              </p>
            </div>
          </div>
          <Badge variant="outline">Segera Hadir</Badge>
        </div>

        {/* Large Touch-Friendly Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Ketik nama tamu atau kota…"
            className="h-12 rounded-2xl pr-10 pl-11 text-base shadow-xs"
            autoComplete="off"
            data-testid="receptionist-search-input"
          />
          {queryInput ? (
            <button
              type="button"
              onClick={() => setQueryInput('')}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:bg-surface-subtle cursor-pointer"
              aria-label="Hapus pencarian"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Quick Filter Chips */}
        <div className="space-y-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {ownerPills.map((p) => (
              <button
                key={p.value || 'all'}
                type="button"
                onClick={() => {
                  setOwnerGroup(p.value);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  ownerGroup === p.value
                    ? 'border-gold bg-gold text-gold-ink'
                    : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5 overflow-x-auto">
            {([
              ['', 'Semua Sesi'],
              ['AKAD', SESSION_ACCESS_LABELS.AKAD],
              ['RESEPSI', SESSION_ACCESS_LABELS.RESEPSI],
            ] as const).map(([val, label]) => (
              <button
                key={val || 'all-s'}
                type="button"
                onClick={() => {
                  setSession(val);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  session === val
                    ? 'border-sage-border bg-sage-soft text-sage'
                    : 'border-line bg-surface-subtle/60 text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Counters */}
        <div className="flex items-center justify-between px-1 text-xs text-ink-muted tabular-nums">
          <span>
            <strong className="text-ink">{formatNumberId(data.totalInvitations)}</strong> undangan
            ditemukan
          </span>
          <span>
            Total <strong className="text-sage">{formatNumberId(data.totalPax)}</strong> pax
          </span>
        </div>

        {error ? (
          <div className="rounded-xl border border-danger/35 bg-danger-soft px-4 py-3 text-xs text-danger">
            {error}
          </div>
        ) : null}

        {/* Touch-Friendly Guest Cards */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="Tamu tidak ditemukan"
            description="Periksa ejaan nama atau ubah filter pihak keluarga dan sesi acara."
          />
        ) : (
          <div className="space-y-2.5" data-testid="receptionist-guest-list">
            {data.items.map((g) => (
              <article
                key={g.id}
                className="cms-card rounded-2xl p-4 transition-colors active:bg-surface-subtle/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-base leading-snug font-semibold text-ink">
                      {g.salutation ? `${g.salutation} ` : ''}
                      {g.displayName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                      <CategoryPill name={g.categoryName} color={g.categoryColor} />
                      {g.city ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {g.city}
                        </span>
                      ) : null}
                      {g.seatTableLabel ? (
                        <span className="font-medium text-gold">Meja {g.seatTableLabel}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="shrink-0 rounded-xl border border-gold/30 bg-gold-soft px-3 py-1.5 text-center tabular-nums">
                    <p className="text-lg leading-none font-bold text-gold">{g.maxGuests}</p>
                    <p className="text-[9px] font-semibold tracking-wider text-gold/80 uppercase">
                      Pax
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <OwnerGroupBadge group={g.ownerGroup} short />
                    <SessionBadge session={g.sessionAccess} />
                    <TierBadge tier={g.tier} />
                  </div>
                  {g.companionLabel ? (
                    <span className="text-[11px] text-ink-muted">+{g.companionLabel}</span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Mobile Pagination */}
        {data.totalPages > 1 ? (
          <div className="flex items-center justify-between pt-2 text-xs text-ink-muted tabular-nums">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Sebelumnya
            </Button>
            <span>
              {data.page} / {data.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.totalPages || loading}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
            >
              Berikutnya
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </main>
    </div>
  );
}
