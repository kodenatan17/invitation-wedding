'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity,
  Archive,
  ArrowRight,
  FileSpreadsheet,
  Link2,
  MailCheck,
  MessageSquareText,
  Send,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ActivityLog, DashboardSummary, UserProfile } from '@repo/types';
import {
  CATEGORY_COLOR_META,
  formatNumberId,
  formatRelativeWibDate,
  GUEST_STATUS_LABELS,
  OWNER_GROUP_LABELS,
  OWNER_GROUP_SHORT_LABELS,
  SESSION_ACCESS_LABELS,
  TIER_LABELS,
} from '@repo/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { OwnerGroupBadge, RoleBadge } from './cms-badges';

const STATUS_COLORS: Record<string, string> = {
  DRAFT: '#8B8074',
  READY: '#B48D44',
  SENT_WA_ME: '#2F6F56',
  SENT_SIMULATED: '#3B5998',
};

function KpiCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'gold',
}: {
  label: string;
  value: string;
  sublabel: string;
  icon: React.ReactNode;
  tone?: 'gold' | 'sage' | 'neutral';
}) {
  const iconClass =
    tone === 'sage'
      ? 'bg-sage-soft text-sage border-sage-border'
      : tone === 'neutral'
        ? 'bg-surface-subtle text-ink-secondary border-line'
        : 'bg-gold-soft text-gold border-gold/30';

  return (
    <Card className="transition-colors hover:border-line-strong">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
              {label}
            </p>
            <p className="font-serif text-3xl leading-none font-semibold tracking-tight text-ink tabular-nums">
              {value}
            </p>
            <p className="pt-1 text-xs text-ink-muted truncate">{sublabel}</p>
          </div>
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconClass}`}
          >
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardView({
  profile,
  summary,
  recentActivity,
}: {
  profile: UserProfile;
  summary: DashboardSummary;
  recentActivity: ActivityLog[];
}) {
  const { totals } = summary;
  const tokenCoverage =
    totals.active_invitations > 0 && totals.with_token_count !== null
      ? Math.round((totals.with_token_count / totals.active_invitations) * 100)
      : 0;
  const sentWaMe = totals.sent_wa_me_invitations ?? 0;
  const sentWaMePax = totals.sent_wa_me_pax ?? 0;
  const totalSentAll = sentWaMe + totals.sent_simulated_invitations;
  const sentCoverage =
    totals.active_invitations > 0
      ? Math.round((totalSentAll / totals.active_invitations) * 100)
      : 0;

  const ownerChartData = summary.by_owner_group.map((row) => ({
    key: row.owner_group,
    name: OWNER_GROUP_SHORT_LABELS[row.owner_group],
    fullLabel: OWNER_GROUP_LABELS[row.owner_group],
    Undangan: Number(row.invitations),
    Pax: Number(row.pax),
  }));

  const statusChartData = summary.by_status.map((row) => ({
    key: row.status,
    name: GUEST_STATUS_LABELS[row.status],
    value: Number(row.invitations),
    pax: Number(row.pax),
    color: STATUS_COLORS[row.status] ?? '#B48D44',
  }));

  const topCategories = summary.by_category.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
              Milestone A · Ringkasan Undangan
            </p>
            <RoleBadge role={profile.role} />
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Halo, {profile.fullName}
          </h1>
          <p className="text-sm text-ink-muted">
            Ringkasan real-time berbasis database memisahkan jumlah <strong>undangan</strong> dan
            total <strong>pax diundang</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/import-export">
              <FileSpreadsheet className="h-4 w-4" />
              Impor Excel / CSV
            </Link>
          </Button>
          <Button variant="sage" size="sm" asChild>
            <Link href="/whatsapp">
              <MessageSquareText className="h-4 w-4" />
              Antrean wa.me
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/guests?new=1">
              <UserPlus className="h-4 w-4" />
              Tambah Tamu
            </Link>
          </Button>
        </div>
      </div>

      {/* Distinct KPI Row — Invitations vs Invited Pax */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Undangan Aktif"
          value={formatNumberId(totals.active_invitations)}
          sublabel={`${formatNumberId(totals.with_phone_count ?? 0)} memiliki nomor WhatsApp`}
          icon={<MailCheck className="h-5 w-5" />}
          tone="gold"
        />
        <KpiCard
          label="Total Pax Diundang"
          value={formatNumberId(totals.active_pax)}
          sublabel={`Rata-rata ${Number(totals.avg_pax).toFixed(2)} pax / undangan`}
          icon={<Users className="h-5 w-5" />}
          tone="sage"
        />
        <KpiCard
          label="Tautan Bertoken Siap"
          value={formatNumberId(totals.with_token_count ?? 0)}
          sublabel={`${tokenCoverage}% aktif · ${formatNumberId(totals.without_token_count ?? 0)} belum ada token`}
          icon={<Link2 className="h-5 w-5" />}
          tone="gold"
        />
        <KpiCard
          label="Terkirim (WA & Simulasi)"
          value={formatNumberId(totalSentAll)}
          sublabel={`${sentCoverage}% · ${formatNumberId(sentWaMe)} wa.me (${formatNumberId(sentWaMePax)} pax) · ${formatNumberId(totals.sent_simulated_invitations)} simulasi`}
          icon={<Send className="h-5 w-5" />}
          tone="sage"
        />
      </div>

      {/* Compact Secondary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="cms-card flex items-center justify-between rounded-xl px-4 py-3">
          <div>
            <p className="text-[11px] text-ink-muted">Status Draf</p>
            <p className="text-sm font-semibold text-ink tabular-nums">
              {formatNumberId(totals.draft_invitations)} undangan ·{' '}
              <span className="font-normal text-ink-muted">
                {formatNumberId(totals.draft_pax)} pax
              </span>
            </p>
          </div>
          <Badge variant="neutral">Draf</Badge>
        </div>
        <div className="cms-card flex items-center justify-between rounded-xl px-4 py-3">
          <div>
            <p className="text-[11px] text-ink-muted">Status Siap Kirim</p>
            <p className="text-sm font-semibold text-ink tabular-nums">
              {formatNumberId(totals.ready_invitations)} undangan ·{' '}
              <span className="font-normal text-ink-muted">
                {formatNumberId(totals.ready_pax)} pax
              </span>
            </p>
          </div>
          <Badge variant="default">Siap</Badge>
        </div>
        <div className="cms-card flex items-center justify-between rounded-xl px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Archive className="h-4 w-4 text-ink-muted" />
            <div>
              <p className="text-[11px] text-ink-muted">Diarsipkan</p>
              <p className="text-sm font-semibold text-ink tabular-nums">
                {formatNumberId(totals.archived_invitations ?? 0)} undangan ·{' '}
                <span className="font-normal text-ink-muted">
                  {formatNumberId(totals.archived_pax ?? 0)} pax
                </span>
              </p>
            </div>
          </div>
          <Link
            href="/guests?archived=1"
            className="text-xs font-medium text-gold hover:underline"
          >
            Lihat
          </Link>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Distribusi per Kepemilikan Tamu</CardTitle>
              <CardDescription>
                Perbandingan jumlah undangan dan total kuota pax pada tiap pihak keluarga
              </CardDescription>
            </div>
            <Link
              href="/guests"
              className="inline-flex items-center gap-1 text-xs font-medium text-gold hover:underline"
            >
              Buka Tabel
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ownerChartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--ink-muted)', fontSize: 12 }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      fontSize: 12,
                      color: 'var(--ink)',
                    }}
                    formatter={(val: number, name: string) => [formatNumberId(val), name]}
                  />
                  <Bar
                    dataKey="Undangan"
                    fill="var(--gold)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="Pax"
                    fill="var(--sage)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle/70 text-[11px] text-ink-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Pihak Pemilik</th>
                    <th className="px-3 py-2 text-right font-medium">Undangan</th>
                    <th className="px-3 py-2 text-right font-medium">Total Pax</th>
                    <th className="px-3 py-2 text-right font-medium">Draf</th>
                    <th className="px-3 py-2 text-right font-medium">Siap</th>
                    <th className="px-3 py-2 text-right font-medium">WA (wa.me)</th>
                    <th className="px-3 py-2 text-right font-medium">Simulasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line tabular-nums">
                  {summary.by_owner_group.map((row) => (
                    <tr key={row.owner_group} className="hover:bg-surface-subtle/35">
                      <td className="px-3 py-2">
                        <OwnerGroupBadge group={row.owner_group} />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-ink">
                        {formatNumberId(row.invitations)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-sage">
                        {formatNumberId(row.pax)}
                      </td>
                      <td className="px-3 py-2 text-right text-ink-muted">
                        {formatNumberId(row.draft)}
                      </td>
                      <td className="px-3 py-2 text-right text-ink-secondary">
                        {formatNumberId(row.ready)}
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-sage">
                        {formatNumberId(row.sent_wa_me ?? 0)}
                      </td>
                      <td className="px-3 py-2 text-right text-ink-muted">
                        {formatNumberId(row.sent_simulated)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-4 flex flex-col">
          <CardHeader>
            <CardTitle>Status Distribusi</CardTitle>
            <CardDescription>Komposisi undangan aktif saat ini</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                    isAnimationActive={false}
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      fontSize: 12,
                      color: 'var(--ink)',
                    }}
                    formatter={(val: number, name: string) => [
                      `${formatNumberId(val)} undangan`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5">
              {statusChartData.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between rounded-lg bg-surface-subtle/50 px-3 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-ink">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                    {row.name}
                  </span>
                  <span className="tabular-nums text-ink-secondary">
                    <strong className="text-ink">{formatNumberId(row.value)}</strong> und ·{' '}
                    {formatNumberId(row.pax)} pax
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
              <div>
                <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                  Per Sesi
                </p>
                <div className="mt-1.5 space-y-1 text-[11px] tabular-nums">
                  {summary.by_session.map((s) => (
                    <div key={s.session_access} className="flex justify-between text-ink-secondary">
                      <span>{SESSION_ACCESS_LABELS[s.session_access]}</span>
                      <span className="font-medium text-ink">{formatNumberId(s.pax)} pax</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                  Per Tier
                </p>
                <div className="mt-1.5 space-y-1 text-[11px] tabular-nums">
                  {summary.by_tier.map((t) => (
                    <div key={t.tier} className="flex justify-between text-ink-secondary">
                      <span>{TIER_LABELS[t.tier]}</span>
                      <span className="font-medium text-ink">{formatNumberId(t.invitations)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Categories + Recent Activity */}
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-6">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Kategori Hubungan Tamu</CardTitle>
              <CardDescription>Rincian undangan dan pax berdasarkan relasi</CardDescription>
            </div>
            <Link href="/categories" className="text-xs font-medium text-gold hover:underline">
              Kelola
            </Link>
          </CardHeader>
          <CardContent>
            {topCategories.length === 0 ? (
              <p className="py-8 text-center text-xs text-ink-muted">Belum ada data tamu.</p>
            ) : (
              <div className="space-y-3">
                {topCategories.map((cat) => {
                  const pct =
                    totals.active_invitations > 0
                      ? Math.max(2, Math.round((cat.invitations / totals.active_invitations) * 100))
                      : 0;
                  const meta = CATEGORY_COLOR_META[cat.color_token] ?? CATEGORY_COLOR_META.slate;
                  return (
                    <div key={cat.code} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-medium text-ink">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: meta.hex }}
                          />
                          {cat.name}
                        </span>
                        <span className="tabular-nums text-ink-muted">
                          <strong className="text-ink">{formatNumberId(cat.invitations)}</strong>{' '}
                          undangan · {formatNumberId(cat.pax)} pax ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: meta.hex }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Aktivitas Terbaru</CardTitle>
              <CardDescription>Jejak audit immutable tanpa data sensitif mentah</CardDescription>
            </div>
            <Link href="/activity" className="text-xs font-medium text-gold hover:underline">
              Semua Log
            </Link>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="py-8 text-center text-xs text-ink-muted">
                Belum ada catatan aktivitas.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {recentActivity.map((log) => (
                  <li key={log.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-gold">
                      <Activity className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-ink leading-snug">{log.summary}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                        <span className="font-mono text-[10px]">{log.action}</span>
                        <span>·</span>
                        <span>{log.actorEmail ?? 'sistem'}</span>
                        <span>·</span>
                        <span>{formatRelativeWibDate(log.createdAt)}</span>
                      </div>
                    </div>
                    {log.ownerGroup ? <OwnerGroupBadge group={log.ownerGroup} short /> : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
