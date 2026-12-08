'use client';

import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import {
  Archive,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  CmsGuest,
  EventSessionAccess,
  GuestCategory,
  GuestOwnerGroup,
  GuestStatus,
  InvitationTier,
  UserProfile,
} from '@repo/types';
import {
  buildPersonalizedInvitationUrl,
  formatNumberId,
  GUEST_STATUS_LABELS,
  OWNER_GROUP_LABELS,
  OWNER_GROUP_SHORT_LABELS,
  SESSION_ACCESS_LABELS,
  TIER_LABELS,
} from '@repo/utils';
import type { GuestListResponse } from '@/lib/queries';
import { CMS_BASE_PATH } from '@/lib/utils';
import { bulkGuestAction } from '@/actions/guests';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card } from './ui/card';
import { Checkbox, EmptyState, NativeSelect, Skeleton } from './ui/controls';
import {
  CategoryPill,
  OwnerGroupBadge,
  SessionBadge,
  StatusBadge,
  TierBadge,
} from './cms-badges';
import { GuestFormDrawer } from './guest-form-drawer';

interface GuestsManagerProps {
  profile: UserProfile;
  categories: GuestCategory[];
  initialData: GuestListResponse;
  weddingAppUrl: string;
  initialOpenNew?: boolean;
  initialArchived?: boolean;
}

type SortKey = 'created_at' | 'display_name' | 'max_guests' | 'owner_group' | 'status' | 'tier';

export function GuestsManager({
  profile,
  categories,
  initialData,
  weddingAppUrl,
  initialOpenNew = false,
  initialArchived = false,
}: GuestsManagerProps) {
  const [data, setData] = React.useState<GuestListResponse>(initialData);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [ownerGroup, setOwnerGroup] = React.useState<GuestOwnerGroup | ''>('');
  const [categoryId, setCategoryId] = React.useState('');
  const [status, setStatus] = React.useState<GuestStatus | ''>('');
  const [tier, setTier] = React.useState<InvitationTier | ''>('');
  const [session, setSession] = React.useState<EventSessionAccess | ''>('');
  const [hasToken, setHasToken] = React.useState<'yes' | 'no' | ''>('');
  const [archived, setArchived] = React.useState(initialArchived);
  const [sortBy, setSortBy] = React.useState<SortKey>('created_at');
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('desc');
  const [page, setPage] = React.useState(initialData.page);
  const [pageSize, setPageSize] = React.useState(initialData.pageSize);

  const [selectedIds, setSelectedIds] = React.useState<Record<string, boolean>>({});
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = React.useState(initialOpenNew);
  const [editingGuest, setEditingGuest] = React.useState<CmsGuest | null>(null);

  const firstRender = React.useRef(true);
  const fetchSeqRef = React.useRef(0);

  React.useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;
    const timer = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const buildQueryString = React.useCallback(
    (overrides?: Partial<{ page: number; pageSize: number }>) => {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (ownerGroup) qs.set('ownerGroup', ownerGroup);
      if (categoryId) qs.set('categoryId', categoryId);
      if (status && !archived) qs.set('status', status);
      if (tier) qs.set('tier', tier);
      if (session) qs.set('session', session);
      if (hasToken) qs.set('hasToken', hasToken);
      if (archived) qs.set('archived', '1');
      qs.set('sortBy', sortBy);
      qs.set('sortDir', sortDir);
      qs.set('page', String(overrides?.page ?? page));
      qs.set('pageSize', String(overrides?.pageSize ?? pageSize));
      return qs.toString();
    },
    [search, ownerGroup, categoryId, status, tier, session, hasToken, archived, sortBy, sortDir, page, pageSize],
  );

  const fetchList = React.useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${CMS_BASE_PATH}/api/guests?${buildQueryString()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (seq !== fetchSeqRef.current) return;
      if (!res.ok) {
        setError(json.error ?? 'Gagal memuat daftar tamu.');
        return;
      }
      setData(json as GuestListResponse);
      setSelectedIds({});
    } catch {
      if (seq === fetchSeqRef.current) {
        setError('Gagal terhubung ke server lokal.');
      }
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [buildQueryString]);

  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    void fetchList();
  }, [fetchList]);

  const allowedOwnerOptions: GuestOwnerGroup[] =
    profile.role === 'SUPER_ADMIN'
      ? ['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW']
      : profile.assignedOwnerGroups;

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir(key === 'display_name' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setOwnerGroup('');
    setCategoryId('');
    setStatus('');
    setTier('');
    setSession('');
    setHasToken('');
    setPage(1);
  };

  const hasActiveFilter = Boolean(
    search || ownerGroup || categoryId || status || tier || session || hasToken,
  );

  const selectedList = React.useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds],
  );

  const allOnPageSelected =
    data.items.length > 0 && data.items.every((item) => Boolean(selectedIds[item.id]));

  const toggleAllOnPage = (checked: boolean) => {
    if (!checked) {
      setSelectedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const item of data.items) next[item.id] = true;
    setSelectedIds(next);
  };

  const runBulk = async (
    payload: Parameters<typeof bulkGuestAction>[0],
    successMsg: string,
    confirmText?: string,
  ) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBulkBusy(true);
    const res = await bulkGuestAction(payload);
    setBulkBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Aksi massal gagal.');
      return;
    }
    toast.success(`${successMsg} (${res.data?.affected ?? 0} undangan)`);
    await fetchList();
  };

  const handleCopyTokenLink = async (guest: CmsGuest) => {
    const token = guest.invitation && !guest.invitation.revokedAt ? guest.invitation.token : null;
    if (!token) return;
    const url = buildPersonalizedInvitationUrl(weddingAppUrl, token);
    await navigator.clipboard.writeText(url);
    setCopiedId(guest.id);
    toast.success(`Tautan "${guest.displayName}" disalin`);
    setTimeout(() => setCopiedId((prev) => (prev === guest.id ? null : prev)), 1600);
  };

  const columns = React.useMemo<ColumnDef<CmsGuest>[]>(
    () => [
      {
        id: 'select',
        header: () => (
          <Checkbox
            checked={allOnPageSelected}
            onCheckedChange={(v) => toggleAllOnPage(v === true)}
            aria-label="Pilih semua baris di halaman ini"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={Boolean(selectedIds[row.original.id])}
            onCheckedChange={(v) =>
              setSelectedIds((prev) => ({ ...prev, [row.original.id]: v === true }))
            }
            aria-label={`Pilih ${row.original.displayName}`}
          />
        ),
        size: 36,
      },
      {
        accessorKey: 'displayName',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('display_name')}
            className="inline-flex items-center gap-1 font-medium hover:text-ink cursor-pointer"
          >
            Nama Undangan
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const g = row.original;
          return (
            <div className="min-w-[180px] max-w-[260px]">
              <button
                type="button"
                onClick={() => {
                  setEditingGuest(g);
                  setDrawerOpen(true);
                }}
                className="text-left text-xs font-semibold text-ink hover:text-gold transition-colors cursor-pointer truncate block w-full"
              >
                {g.salutation ? `${g.salutation} ` : ''}
                {g.displayName}
              </button>
              <p className="truncate text-[11px] text-ink-muted">
                {g.city ? `${g.city}` : 'Kota —'}
                {g.groupLabel ? ` · ${g.groupLabel}` : ''}
                {g.phoneMasked ? ` · ${g.phoneMasked}` : ''}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: 'ownerGroup',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('owner_group')}
            className="inline-flex items-center gap-1 font-medium hover:text-ink cursor-pointer"
          >
            Pemilik
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => <OwnerGroupBadge group={row.original.ownerGroup} short />,
      },
      {
        accessorKey: 'categoryName',
        header: 'Kategori',
        cell: ({ row }) => (
          <CategoryPill
            name={row.original.categoryName}
            color={row.original.categoryColor}
          />
        ),
      },
      {
        accessorKey: 'maxGuests',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('max_guests')}
            className="inline-flex items-center gap-1 font-medium hover:text-ink cursor-pointer"
          >
            Pax
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="inline-flex items-center rounded-md bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-ink tabular-nums">
            {row.original.maxGuests} pax
          </span>
        ),
      },
      {
        accessorKey: 'sessionAccess',
        header: 'Sesi & Tier',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1">
            <SessionBadge session={row.original.sessionAccess} />
            <TierBadge tier={row.original.tier} />
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('status')}
            className="inline-flex items-center gap-1 font-medium hover:text-ink cursor-pointer"
          >
            Status
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'token',
        header: 'Tautan',
        cell: ({ row }) => {
          const g = row.original;
          const token = g.invitation && !g.invitation.revokedAt ? g.invitation.token : null;
          if (!token) {
            return <span className="text-[11px] text-ink-muted">Belum ada</span>;
          }
          const url = buildPersonalizedInvitationUrl(weddingAppUrl, token);
          return (
            <div className="inline-flex items-center gap-1">
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => handleCopyTokenLink(g)}
                title="Salin tautan personal"
              >
                {copiedId === g.id ? (
                  <Check className="h-3.5 w-3.5 text-sage" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
              <Button variant="ghost" size="iconSm" asChild title="Buka pratinjau undangan">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        cell: ({ row }) => {
          const g = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => {
                  setEditingGuest(g);
                  setDrawerOpen(true);
                }}
                title="Ubah tamu"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              {g.archivedAt ? (
                <Button
                  variant="ghost"
                  size="iconSm"
                  onClick={() =>
                    runBulk({ guestIds: [g.id], action: 'restore' }, 'Tamu dipulihkan')
                  }
                  title="Pulihkan dari arsip"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-sage" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="iconSm"
                  onClick={() =>
                    runBulk({ guestIds: [g.id], action: 'archive' }, 'Tamu diarsipkan')
                  }
                  title="Arsipkan tamu"
                >
                  <Archive className="h-3.5 w-3.5 text-ink-muted hover:text-danger" />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [allOnPageSelected, selectedIds, copiedId, weddingAppUrl], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const table = useReactTable({
    data: data.items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: data.totalPages,
  });

  const exportUrl = `${CMS_BASE_PATH}/api/export?format=xlsx&${buildQueryString()}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
            Manajemen Undangan
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Daftar Tamu
          </h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            Kelola undangan, kuota pax, kepemilikan grup, pengarsipan, dan aksi massal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-surface-subtle p-0.5">
            <button
              type="button"
              onClick={() => {
                setArchived(false);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                !archived ? 'bg-surface text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Aktif
            </button>
            <button
              type="button"
              onClick={() => {
                setArchived(true);
                setStatus('');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                archived ? 'bg-surface text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Arsip
            </button>
          </div>

          <Button variant="outline" size="sm" asChild>
            <a href={exportUrl}>
              <Download className="h-4 w-4" />
              Ekspor XLSX
            </a>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingGuest(null);
              setDrawerOpen(true);
            }}
            data-testid="add-guest-btn"
          >
            <UserPlus className="h-4 w-4" />
            Tambah Tamu
          </Button>
        </div>
      </div>

      {/* Distinct Invitations vs Pax Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-6 text-xs tabular-nums">
          <div>
            <span className="text-ink-muted">Hasil Undangan: </span>
            <strong className="text-base font-semibold text-ink" data-testid="total-invitations">
              {formatNumberId(data.totalInvitations)}
            </strong>{' '}
            <span className="text-ink-muted">undangan</span>
          </div>
          <div className="h-4 w-px bg-line hidden sm:block" />
          <div>
            <span className="text-ink-muted">Total Pax Diundang: </span>
            <strong className="text-base font-semibold text-sage" data-testid="total-pax">
              {formatNumberId(data.totalPax)}
            </strong>{' '}
            <span className="text-ink-muted">orang</span>
          </div>
          {data.totalInvitations > 0 ? (
            <>
              <div className="h-4 w-px bg-line hidden md:block" />
              <div className="hidden md:block text-ink-muted">
                Rata-rata{' '}
                <strong className="text-ink">
                  {(data.totalPax / data.totalInvitations).toFixed(2)}
                </strong>{' '}
                pax/undangan
              </div>
            </>
          ) : null}
        </div>
        {archived ? (
          <span className="text-[11px] font-medium text-danger">
            Menampilkan undangan terarsip (tautan nonaktif)
          </span>
        ) : (
          <span className="text-[11px] text-ink-muted">
            Nomor HP ditampilkan tersamar pada tabel
          </span>
        )}
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-12">
          <div className="relative sm:col-span-2 xl:col-span-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama, kota, grup, WA…"
              className="pl-9 text-xs"
              data-testid="guest-search-input"
            />
          </div>

          <div className="xl:col-span-2">
            <NativeSelect
              value={ownerGroup}
              onChange={(e) => {
                setOwnerGroup(e.target.value as GuestOwnerGroup | '');
                setPage(1);
              }}
              className="text-xs"
              aria-label="Filter pemilik tamu"
            >
              <option value="">Semua Pemilik</option>
              {allowedOwnerOptions.map((og) => (
                <option key={og} value={og}>
                  {OWNER_GROUP_SHORT_LABELS[og]}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="xl:col-span-2">
            <NativeSelect
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="text-xs"
              aria-label="Filter kategori"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="xl:col-span-2">
            <NativeSelect
              value={status}
              disabled={archived}
              onChange={(e) => {
                setStatus(e.target.value as GuestStatus | '');
                setPage(1);
              }}
              className="text-xs"
              aria-label="Filter status"
            >
              <option value="">Semua Status</option>
              {(['DRAFT', 'READY', 'SENT_WA_ME', 'SENT_SIMULATED'] as const).map((st) => (
                <option key={st} value={st}>
                  {GUEST_STATUS_LABELS[st]}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="xl:col-span-1">
            <NativeSelect
              value={tier}
              onChange={(e) => {
                setTier(e.target.value as InvitationTier | '');
                setPage(1);
              }}
              className="pr-6 pl-2.5 text-xs"
              aria-label="Filter tier"
            >
              <option value="">Tier</option>
              {(['VVIP', 'VIP', 'FAMILY', 'REGULAR'] as const).map((t) => (
                <option key={t} value={t}>
                  {TIER_LABELS[t]}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex gap-1.5 xl:col-span-2">
            <div className="flex-1 min-w-0">
              <NativeSelect
                value={session}
                onChange={(e) => {
                  setSession(e.target.value as EventSessionAccess | '');
                  setPage(1);
                }}
                aria-label="Filter sesi"
                className="text-xs"
              >
                <option value="">Semua Sesi</option>
                {(['BOTH', 'AKAD', 'RESEPSI'] as const).map((s) => (
                  <option key={s} value={s}>
                    {SESSION_ACCESS_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {hasActiveFilter ? (
              <Button variant="ghost" size="icon" onClick={resetFilters} title="Reset filter">
                <X className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
          <span>Token tautan:</span>
          {([
            ['', 'Semua'],
            ['yes', 'Sudah bertoken'],
            ['no', 'Belum bertoken'],
          ] as const).map(([val, label]) => (
            <button
              key={val || 'all'}
              type="button"
              onClick={() => {
                setHasToken(val);
                setPage(1);
              }}
              className={`rounded-full border px-2.5 py-0.5 transition-colors cursor-pointer ${
                hasToken === val
                  ? 'border-gold/40 bg-gold-soft font-medium text-gold'
                  : 'border-line bg-surface-subtle/50 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Bulk Action Toolbar */}
      {selectedList.length > 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-gold-soft/75 px-4 py-2.5"
          data-testid="bulk-toolbar"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <span>{selectedList.length} undangan dipilih</span>
            <button
              type="button"
              onClick={() => setSelectedIds({})}
              className="text-[11px] font-normal text-ink-secondary underline cursor-pointer"
            >
              Batal pilih
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!archived ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={bulkBusy}
                  onClick={() =>
                    runBulk(
                      { guestIds: selectedList, action: 'generate_tokens' },
                      'Token undangan dibuat',
                    )
                  }
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Buat Token
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={bulkBusy}
                  onClick={() =>
                    runBulk(
                      { guestIds: selectedList, action: 'set_status', status: 'READY' },
                      'Status diubah ke Siap Kirim',
                    )
                  }
                >
                  Tandai Siap
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={bulkBusy}
                  onClick={() =>
                    runBulk(
                      { guestIds: selectedList, action: 'set_tier', tier: 'VIP' },
                      'Tier diubah ke VIP',
                    )
                  }
                >
                  Set VIP
                </Button>
                <Button
                  size="sm"
                  variant="destructiveOutline"
                  disabled={bulkBusy}
                  onClick={() =>
                    runBulk(
                      { guestIds: selectedList, action: 'archive' },
                      'Tamu diarsipkan',
                      `Arsipkan ${selectedList.length} undangan terpilih? Tautan undangan mereka akan dinonaktifkan.`,
                    )
                  }
                >
                  <Archive className="h-3.5 w-3.5" />
                  Arsipkan
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="sage"
                  disabled={bulkBusy}
                  onClick={() =>
                    runBulk(
                      { guestIds: selectedList, action: 'restore' },
                      'Tamu dipulihkan',
                    )
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Pulihkan
                </Button>
                {profile.role === 'SUPER_ADMIN' ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={bulkBusy}
                    onClick={() =>
                      runBulk(
                        { guestIds: selectedList, action: 'delete_permanent' },
                        'Tamu dihapus permanen',
                        `Hapus permanen ${selectedList.length} undangan terarsip? Aksi ini tidak dapat dibatalkan.`,
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Permanen
                  </Button>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* Error State */}
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-danger/35 bg-danger-soft px-4 py-3 text-xs text-danger"
        >
          {error}
        </div>
      ) : null}

      {/* Data Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="space-y-2.5 p-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={archived ? 'Arsip tamu kosong' : 'Belum ada tamu yang cocok'}
              description={
                hasActiveFilter
                  ? 'Coba ubah kata kunci pencarian atau hapus sebagian filter.'
                  : archived
                    ? 'Tamu yang diarsipkan akan muncul di sini dan dapat dipulihkan kapan saja.'
                    : `Tambahkan tamu baru atau impor berkas Excel/CSV untuk ${
                        profile.role === 'SUPER_ADMIN'
                          ? 'semua pihak keluarga'
                          : profile.assignedOwnerGroups
                              .map((g) => OWNER_GROUP_LABELS[g])
                              .join(', ')
                      }.`
              }
              action={
                hasActiveFilter ? (
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset Filter
                  </Button>
                ) : !archived ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingGuest(null);
                      setDrawerOpen(true);
                    }}
                  >
                    <UserPlus className="h-4 w-4" />
                    Tambah Tamu Pertama
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-line bg-surface-subtle/70 text-[11px] font-medium text-ink-muted">
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => (
                      <th key={header.id} className="px-2.5 py-2.5 whitespace-nowrap">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-line">
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={`transition-colors hover:bg-surface-subtle/40 ${
                      selectedIds[row.original.id] ? 'bg-gold-soft/35' : ''
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-2.5 py-2.5 align-middle whitespace-nowrap">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-subtle/35 px-4 py-3 text-xs text-ink-muted">
          <div className="flex items-center gap-2 tabular-nums">
            <span>
              Halaman <strong className="text-ink">{data.page}</strong> dari{' '}
              <strong className="text-ink">{data.totalPages}</strong> (
              {formatNumberId(data.totalInvitations)} undangan)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <NativeSelect
              value={String(pageSize)}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 w-24 text-xs"
              aria-label="Baris per halaman"
            >
              <option value="15">15 / hal</option>
              <option value="25">25 / hal</option>
              <option value="50">50 / hal</option>
              <option value="100">100 / hal</option>
            </NativeSelect>

            <Button
              variant="outline"
              size="iconSm"
              disabled={data.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="iconSm"
              disabled={data.page >= data.totalPages || loading}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <GuestFormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        guest={editingGuest}
        categories={categories}
        profile={profile}
        weddingAppUrl={weddingAppUrl}
        onSaved={() => void fetchList()}
      />
    </div>
  );
}
