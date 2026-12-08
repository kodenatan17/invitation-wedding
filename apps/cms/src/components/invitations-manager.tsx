'use client';

import * as React from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import type { CmsGuest, GuestOwnerGroup, UserProfile } from '@repo/types';
import {
  buildPersonalizedInvitationUrl,
  formatNumberId,
  formatRelativeWibDate,
  OWNER_GROUP_SHORT_LABELS,
} from '@repo/utils';
import type { GuestListResponse } from '@/lib/queries';
import { CMS_BASE_PATH } from '@/lib/utils';
import {
  generateAllMissingTokensAction,
  generateOrRotateTokensAction,
} from '@/actions/guests';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { EmptyState, NativeSelect, Skeleton } from './ui/controls';
import { OwnerGroupBadge, StatusBadge } from './cms-badges';

export function InvitationsManager({
  profile,
  initialData,
  weddingAppUrl,
}: {
  profile: UserProfile;
  initialData: GuestListResponse;
  weddingAppUrl: string;
}) {
  const [data, setData] = React.useState(initialData);
  const [loading, setLoading] = React.useState(false);
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [ownerGroup, setOwnerGroup] = React.useState<GuestOwnerGroup | ''>('');
  const [hasToken, setHasToken] = React.useState<'yes' | 'no' | ''>('');
  const [page, setPage] = React.useState(1);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const firstRender = React.useRef(true);

  React.useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;
    const t = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, 260);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const reload = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: '25',
        sortBy: 'display_name',
        sortDir: 'asc',
      });
      if (search) qs.set('search', search);
      if (ownerGroup) qs.set('ownerGroup', ownerGroup);
      if (hasToken) qs.set('hasToken', hasToken);
      const res = await fetch(`${CMS_BASE_PATH}/api/guests?${qs.toString()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        setData((await res.json()) as GuestListResponse);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, ownerGroup, hasToken]);

  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    void reload();
  }, [reload]);

  const allowedOwners: GuestOwnerGroup[] =
    profile.role === 'SUPER_ADMIN'
      ? ['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW']
      : profile.assignedOwnerGroups;

  const handleBulkGenerateMissing = async () => {
    setBulkBusy(true);
    const res = await generateAllMissingTokensAction(ownerGroup || null);
    setBulkBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal membuat token massal');
      return;
    }
    const created = res.data?.created ?? 0;
    toast.success(
      created > 0
        ? `${formatNumberId(created)} token undangan baru berhasil dibuat`
        : 'Semua tamu aktif pada filter ini sudah memiliki token',
    );
    await reload();
  };

  const handleSingleToken = async (guest: CmsGuest, rotate: boolean) => {
    if (
      rotate &&
      !window.confirm(
        `Putar token untuk "${guest.displayName}"? Tautan lama tidak akan bisa digunakan lagi.`,
      )
    ) {
      return;
    }
    setBusyId(guest.id);
    const res = await generateOrRotateTokensAction([guest.id], rotate);
    setBusyId(null);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal memproses token');
      return;
    }
    toast.success(rotate ? 'Token berhasil diputar ulang' : 'Token aman berhasil dibuat');
    await reload();
  };

  const copyUrl = async (key: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedKey(key);
    toast.success('Tautan undangan disalin');
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
            Token Acak 192-Bit (CSPRNG)
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Tautan Undangan Personal
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Setiap tautan memakai token acak unik (<code>?inv=&lt;token&gt;</code>) yang hanya
            menampilkan nama tampil &amp; kuota di aplikasi undangan (tanpa membocorkan nomor HP
            atau catatan privat).
          </p>
        </div>
        <Button onClick={handleBulkGenerateMissing} disabled={bulkBusy} data-testid="generate-all-tokens-btn">
          <Sparkles className="h-4 w-4" />
          {bulkBusy ? 'Membuat Token…' : 'Buat Semua Token Kosong'}
        </Button>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama tamu atau kota…"
              className="pl-9"
            />
          </div>
          <NativeSelect
            value={ownerGroup}
            onChange={(e) => {
              setOwnerGroup(e.target.value as GuestOwnerGroup | '');
              setPage(1);
            }}
          >
            <option value="">Semua Pemilik</option>
            {allowedOwners.map((og) => (
              <option key={og} value={og}>
                {OWNER_GROUP_SHORT_LABELS[og]}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            value={hasToken}
            onChange={(e) => {
              setHasToken(e.target.value as 'yes' | 'no' | '');
              setPage(1);
            }}
          >
            <option value="">Semua Status Token</option>
            <option value="yes">Sudah Bertoken</option>
            <option value="no">Belum Bertoken</option>
          </NativeSelect>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="space-y-2.5 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Link2 className="h-5 w-5" />}
              title="Tidak ada undangan ditemukan"
              description="Ubah filter pencarian atau tambahkan tamu terlebih dahulu."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-subtle/70 text-[11px] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Tamu</th>
                  <th className="px-4 py-3 font-medium">Pemilik</th>
                  <th className="px-4 py-3 font-medium">Pax</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Tautan Undangan</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((g) => {
                  const inv = g.invitation && !g.invitation.revokedAt ? g.invitation : null;
                  const mainUrl = inv
                    ? buildPersonalizedInvitationUrl(weddingAppUrl, inv.token, '/')
                    : null;
                  const worldUrl = inv
                    ? buildPersonalizedInvitationUrl(weddingAppUrl, inv.token, '/world-preview')
                    : null;

                  return (
                    <tr key={g.id} className="hover:bg-surface-subtle/35">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">
                          {g.salutation ? `${g.salutation} ` : ''}
                          {g.displayName}
                        </p>
                        {inv ? (
                          <p className="text-[10px] text-ink-muted">
                            v{inv.tokenVersion} ·{' '}
                            {inv.rotatedAt
                              ? `diputar ${formatRelativeWibDate(inv.rotatedAt)}`
                              : `dibuat ${formatRelativeWibDate(inv.generatedAt)}`}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <OwnerGroupBadge group={g.ownerGroup} short />
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium">{g.maxGuests} pax</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={g.status} />
                      </td>
                      <td className="px-4 py-3">
                        {mainUrl && inv ? (
                          <div className="flex items-center gap-2">
                            <code className="rounded-md border border-line bg-surface-subtle px-2 py-1 font-mono text-[11px] text-ink-secondary">
                              ?inv={inv.token.slice(0, 10)}…{inv.token.slice(-4)}
                            </code>
                            <Badge variant="outline">v{inv.tokenVersion}</Badge>
                          </div>
                        ) : (
                          <Badge variant="neutral">Belum dibuat</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {mainUrl && worldUrl ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => copyUrl(`main-${g.id}`, mainUrl)}
                              >
                                {copiedKey === `main-${g.id}` ? (
                                  <Check className="h-3.5 w-3.5 text-sage" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                Salin
                              </Button>
                              <Button size="sm" variant="ghost" asChild title="Buka Undangan (2D/3D)">
                                <a href={mainUrl} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  2D/3D
                                </a>
                              </Button>
                              <Button size="sm" variant="ghost" asChild title="Buka Diorama 3D">
                                <a href={worldUrl} target="_blank" rel="noopener noreferrer">
                                  3D World
                                </a>
                              </Button>
                              <Button
                                size="iconSm"
                                variant="ghost"
                                disabled={busyId === g.id}
                                onClick={() => handleSingleToken(g, true)}
                                title="Putar ulang token (cabut link lama)"
                              >
                                <RefreshCw
                                  className={`h-3.5 w-3.5 ${busyId === g.id ? 'animate-spin' : ''}`}
                                />
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              disabled={busyId === g.id}
                              onClick={() => handleSingleToken(g, false)}
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Buat Token
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line bg-surface-subtle/35 px-4 py-3 text-xs text-ink-muted tabular-nums">
          <span>
            Halaman <strong className="text-ink">{data.page}</strong> dari{' '}
            <strong className="text-ink">{data.totalPages}</strong> (
            {formatNumberId(data.totalInvitations)} undangan · {formatNumberId(data.totalPax)} pax)
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="iconSm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="iconSm"
              variant="outline"
              disabled={page >= data.totalPages || loading}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
