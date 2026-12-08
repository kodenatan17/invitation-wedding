import Link from 'next/link';
import { Activity, ShieldCheck } from 'lucide-react';
import type { GuestOwnerGroup } from '@repo/types';
import { formatNumberId, formatRelativeWibDate, OWNER_GROUP_SHORT_LABELS } from '@repo/utils';
import { requirePageRole } from '@/lib/auth';
import { fetchActivityLogs } from '@/lib/queries';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { OwnerGroupBadge, RoleBadge } from '@/components/cms-badges';

export const dynamic = 'force-dynamic';

const ACTION_PREFIXES = [
  { value: '', label: 'Semua Aksi' },
  { value: 'guest.', label: 'Manajemen Tamu' },
  { value: 'invitation.', label: 'Token Undangan' },
  { value: 'whatsapp.', label: 'Simulasi WhatsApp' },
  { value: 'category.', label: 'Kategori' },
  { value: 'user.', label: 'Pengguna & Peran' },
  { value: 'auth.', label: 'Autentikasi' },
];

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; ownerGroup?: string; page?: string }>;
}) {
  const profile = await requirePageRole(['SUPER_ADMIN', 'GUEST_MANAGER']);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const action = sp.action ?? '';
  const ownerGroup = (sp.ownerGroup ?? '') as GuestOwnerGroup | '';

  const { items, total } = await fetchActivityLogs({
    action: action || undefined,
    ownerGroup,
    page,
    pageSize: 30,
  });
  const totalPages = Math.max(1, Math.ceil(total / 30));

  const buildPageHref = (nextPage: number) => {
    const qs = new URLSearchParams();
    if (action) qs.set('action', action);
    if (ownerGroup) qs.set('ownerGroup', ownerGroup);
    qs.set('page', String(nextPage));
    return `/activity?${qs.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
            Audit Trail Immutable
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Log Aktivitas
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Catatan perubahan sistem bersifat append-only (dilindungi trigger database). Token
            undangan, kata sandi, dan nomor WA mentah tidak pernah dicatat.
          </p>
        </div>
        <Badge variant="sage">
          <ShieldCheck className="h-3 w-3" />
          {formatNumberId(total)} catatan tercatat
        </Badge>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {ACTION_PREFIXES.map((item) => {
          const active = action === item.value;
          const qs = new URLSearchParams();
          if (item.value) qs.set('action', item.value);
          if (ownerGroup) qs.set('ownerGroup', ownerGroup);
          return (
            <Link
              key={item.value || 'all'}
              href={`/activity${qs.toString() ? `?${qs.toString()}` : ''}`}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'border-gold/40 bg-gold-soft text-gold'
                  : 'border-line bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
        {profile.role === 'SUPER_ADMIN' ? (
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {(['', 'CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW'] as const).map((og) => {
              const qs = new URLSearchParams();
              if (action) qs.set('action', action);
              if (og) qs.set('ownerGroup', og);
              return (
                <Link
                  key={og || 'all-og'}
                  href={`/activity${qs.toString() ? `?${qs.toString()}` : ''}`}
                  className={`rounded-md border px-2 py-1 text-[11px] ${
                    ownerGroup === og
                      ? 'border-sage-border bg-sage-soft font-medium text-sage'
                      : 'border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {og ? OWNER_GROUP_SHORT_LABELS[og] : 'Semua Grup'}
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>

      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Activity className="mb-2 h-6 w-6 text-ink-muted" />
            <p className="text-sm font-medium text-ink">Belum ada log aktivitas</p>
            <p className="text-xs text-ink-muted">Tidak ada catatan yang cocok dengan filter ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-subtle/70 text-[11px] text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Aktor</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Ringkasan</th>
                  <th className="px-4 py-3">Grup</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-subtle/30">
                    <td className="px-4 py-2.5 text-ink-muted whitespace-nowrap tabular-nums">
                      {formatRelativeWibDate(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col gap-1">
                        <span className="font-medium text-ink">{log.actorEmail ?? 'sistem'}</span>
                        {log.actorRole ? <RoleBadge role={log.actorRole} /> : null}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <code className="rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                        {log.action}
                      </code>
                    </td>
                    <td className="px-4 py-2.5 text-ink max-w-md">{log.summary}</td>
                    <td className="px-4 py-2.5">
                      {log.ownerGroup ? (
                        <OwnerGroupBadge group={log.ownerGroup} short />
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line bg-surface-subtle/35 px-4 py-3 text-xs text-ink-muted tabular-nums">
          <span>
            Halaman <strong className="text-ink">{page}</strong> dari{' '}
            <strong className="text-ink">{totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={buildPageHref(page - 1)}>Sebelumnya</Link>
              </Button>
            ) : null}
            {page < totalPages ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={buildPageHref(page + 1)}>Berikutnya</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </Card>
    </div>
  );
}
