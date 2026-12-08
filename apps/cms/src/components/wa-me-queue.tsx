'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Pencil,
  PhoneOff,
  RefreshCw,
  Search,
  SkipForward,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  CmsGuest,
  EventSessionAccess,
  GuestOwnerGroup,
  InvitationTier,
  UserProfile,
  WaMeDailyProgress,
  WhatsappTemplate,
} from '@repo/types';
import {
  buildPersonalizedInvitationUrl,
  buildWaMeUrl,
  formatNumberId,
  OWNER_GROUP_LABELS,
  OWNER_GROUP_SENDER_HINTS,
  OWNER_GROUP_SHORT_LABELS,
  renderWhatsappTemplate,
  SESSION_ACCESS_LABELS,
  TIER_LABELS,
  TONE_LABELS,
} from '@repo/utils';
import {
  recordWaMeDistributionAction,
  simulateWhatsappDistributionAction,
} from '@/actions/whatsapp';
import { CMS_BASE_PATH } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input, Textarea } from './ui/input';
import { Badge } from './ui/badge';
import { EmptyState, Label, NativeSelect, Skeleton, Switch } from './ui/controls';
import { CategoryPill, OwnerGroupBadge, SessionBadge, TierBadge } from './cms-badges';

const TIER_PRIORITY: Record<InvitationTier, number> = {
  VVIP: 0,
  VIP: 1,
  FAMILY: 2,
  REGULAR: 3,
};

function pickBestTemplate(
  templates: WhatsappTemplate[],
  ownerGroup: GuestOwnerGroup,
): WhatsappTemplate | null {
  const active = templates.filter((t) => t.isActive);
  const pool = active.length > 0 ? active : templates;
  return (
    pool.find((t) => t.ownerGroup === ownerGroup && t.isDefault) ??
    pool.find((t) => t.ownerGroup === ownerGroup) ??
    pool.find((t) => t.ownerGroup === null && t.isDefault) ??
    pool[0] ??
    null
  );
}

export function WaMeQueue({
  profile,
  templates,
  initialQueue,
  initialTotalUnsent,
  initialProgress,
  weddingAppUrl,
  isSimulationOnly,
}: {
  profile: UserProfile;
  templates: WhatsappTemplate[];
  initialQueue: CmsGuest[];
  initialTotalUnsent: number;
  initialProgress: WaMeDailyProgress;
  weddingAppUrl: string;
  isSimulationOnly: boolean;
}) {
  const router = useRouter();
  const allowedOwners: GuestOwnerGroup[] =
    profile.role === 'SUPER_ADMIN'
      ? ['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW']
      : profile.assignedOwnerGroups;

  const [queue, setQueue] = React.useState<CmsGuest[]>(initialQueue);
  const [totalUnsent, setTotalUnsent] = React.useState<number>(initialTotalUnsent);
  const [progress, setProgress] = React.useState<WaMeDailyProgress>(initialProgress);
  const [loading, setLoading] = React.useState(false);

  // Filters & daily target
  const [ownerGroup, setOwnerGroup] = React.useState<GuestOwnerGroup | ''>('');
  const [tier, setTier] = React.useState<InvitationTier | ''>('');
  const [session, setSession] = React.useState<EventSessionAccess | ''>('');
  const [hasPhoneOnly, setHasPhoneOnly] = React.useState(false);
  const [dailyTarget, setDailyTarget] = React.useState<number>(40);
  const [sortMode, setSortMode] = React.useState<'priority' | 'name'>('priority');
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');

  // Active item & overrides (defaults to '' so orderedQueue[0] — #1 VVIP first — is focused on open)
  const [activeId, setActiveId] = React.useState<string>('');
  const [skippedIds, setSkippedIds] = React.useState<Record<string, boolean>>({});
  const [openedIds, setOpenedIds] = React.useState<Record<string, boolean>>({});
  const [manualTemplateId, setManualTemplateId] = React.useState<string>('auto');
  const [editingCustom, setEditingCustom] = React.useState(false);
  const [customNoteBody, setCustomNoteBody] = React.useState<string>('');
  const [senderOverride, setSenderOverride] = React.useState<string>('');

  // Busy states
  const [preparingToken, setPreparingToken] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [copiedState, setCopiedState] = React.useState<'msg' | 'link' | null>(null);

  const firstRender = React.useRef(true);
  const fetchSeqRef = React.useRef(0);

  React.useEffect(() => {
    setProgress(initialProgress);
  }, [initialProgress]);

  React.useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;
    const t = setTimeout(() => setSearch(next), 250);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const reloadQueue = React.useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        unsentOnly: '1',
        page: '1',
        pageSize: String(Math.min(100, Math.max(25, dailyTarget))),
        sortBy: 'display_name',
        sortDir: 'asc',
      });
      if (ownerGroup) qs.set('ownerGroup', ownerGroup);
      if (tier) qs.set('tier', tier);
      if (session) qs.set('session', session);
      if (hasPhoneOnly) qs.set('hasPhoneOnly', '1');
      if (search) qs.set('search', search);

      const res = await fetch(`${CMS_BASE_PATH}/api/guests?${qs.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = (await res.json()) as { items: CmsGuest[]; totalInvitations: number };
      if (seq !== fetchSeqRef.current) return;
      setQueue(json.items);
      setTotalUnsent(json.totalInvitations);
      setSkippedIds({});
    } finally {
      if (seq === fetchSeqRef.current) setLoading(false);
    }
  }, [ownerGroup, tier, session, hasPhoneOnly, search, dailyTarget]);

  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    void reloadQueue();
  }, [reloadQueue]);

  const orderedQueue = React.useMemo(() => {
    const visible = queue.filter((g) => !skippedIds[g.id]);
    const sorted = [...visible];
    if (sortMode === 'priority') {
      sorted.sort((a, b) => {
        const diff = TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier];
        if (diff !== 0) return diff;
        return a.displayName.localeCompare(b.displayName, 'id');
      });
    } else {
      sorted.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
    }
    return sorted.slice(0, dailyTarget);
  }, [queue, skippedIds, sortMode, dailyTarget]);

  const activeGuest = React.useMemo(() => {
    if (orderedQueue.length === 0) return null;
    return orderedQueue.find((g) => g.id === activeId) ?? orderedQueue[0] ?? null;
  }, [orderedQueue, activeId]);

  const matchedTemplate = React.useMemo(() => {
    if (!activeGuest) return templates[0] ?? null;
    if (manualTemplateId !== 'auto') {
      return templates.find((t) => t.id === manualTemplateId) ?? templates[0] ?? null;
    }
    return pickBestTemplate(templates, activeGuest.ownerGroup);
  }, [activeGuest, manualTemplateId, templates]);

  // Reset per-guest quick edit when moving to another guest or template
  React.useEffect(() => {
    setEditingCustom(false);
    setCustomNoteBody(matchedTemplate?.body ?? '');
    setCopiedState(null);
  }, [activeGuest?.id, matchedTemplate?.id, matchedTemplate?.body]);

  const activeToken =
    activeGuest?.invitation && !activeGuest.invitation.revokedAt
      ? activeGuest.invitation.token
      : null;

  const invitationUrl = activeToken
    ? buildPersonalizedInvitationUrl(weddingAppUrl, activeToken)
    : `${weddingAppUrl}/?inv=TOKEN-OTOMATIS`;

  const bodySource = editingCustom ? customNoteBody : (matchedTemplate?.body ?? '');

  const renderedMessage = React.useMemo(() => {
    if (!activeGuest || !bodySource) return '';
    return renderWhatsappTemplate(bodySource, {
      salutation: activeGuest.salutation,
      displayName: activeGuest.displayName,
      maxGuests: activeGuest.maxGuests,
      sessionAccess: activeGuest.sessionAccess,
      ownerGroup: activeGuest.ownerGroup,
      invitationUrl,
    });
  }, [activeGuest, bodySource, invitationUrl]);

  const waMeUrl = React.useMemo(() => {
    if (!activeGuest || !activeToken) return null;
    return buildWaMeUrl(activeGuest.phoneNormalized ?? activeGuest.phone, renderedMessage);
  }, [activeGuest, activeToken, renderedMessage]);

  const defaultSenderHint = activeGuest
    ? OWNER_GROUP_SENDER_HINTS[activeGuest.ownerGroup]
    : 'WA Pribadi Pengelola';
  const activeSenderLabel = senderOverride.trim() || defaultSenderHint;

  const isLocalWeddingUrl =
    weddingAppUrl.includes('localhost') || weddingAppUrl.includes('127.0.0.1');

  const progressPct = Math.min(
    100,
    dailyTarget > 0 ? Math.round((progress.sent_today_mine / dailyTarget) * 100) : 0,
  );

  const advanceToNext = (currentId: string, list: CmsGuest[]) => {
    const idx = list.findIndex((g) => g.id === currentId);
    const next = list[idx + 1] ?? list[0] ?? null;
    setActiveId(next && next.id !== currentId ? next.id : '');
  };

  // Called when clicking direct <a href={waMeUrl}> (never blocks popup on Safari/iOS!)
  const handleDirectWaMeClick = (guest: CmsGuest) => {
    setOpenedIds((prev) => ({ ...prev, [guest.id]: true }));
    void recordWaMeDistributionAction({
      guestId: guest.id,
      channel: 'wa_me_opened',
      templateId: matchedTemplate?.id ?? null,
      customBody: bodySource,
      senderLabel: activeSenderLabel,
    });
  };

  // Generates a missing 192-bit token on server first so user gets a real direct wa.me <a> button
  const handlePrepareToken = async () => {
    if (!activeGuest) return;
    setPreparingToken(true);
    const res = await recordWaMeDistributionAction({
      guestId: activeGuest.id,
      channel: 'wa_me_opened',
      templateId: matchedTemplate?.id ?? null,
      customBody: bodySource,
      senderLabel: activeSenderLabel,
    });
    setPreparingToken(false);
    if (!res.ok || !res.data) {
      toast.error(res.error ?? 'Gagal menyiapkan token undangan');
      return;
    }

    const mintedToken = res.data.token;
    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeGuest.id
          ? {
              ...item,
              status: item.status === 'DRAFT' ? 'READY' : item.status,
              invitation: {
                id: item.invitation?.id ?? `new-${activeGuest.id}`,
                guestId: activeGuest.id,
                token: mintedToken,
                tokenVersion: item.invitation?.tokenVersion ?? 1,
                generatedAt: new Date().toISOString(),
                rotatedAt: null,
                revokedAt: null,
              },
            }
          : item,
      ),
    );
    toast.success('Token aman dibuat — link wa.me siap dibuka!');
  };

  const handleConfirmSentAndNext = async () => {
    if (!activeGuest) return;
    const guest = activeGuest;
    setConfirming(true);
    const res = await recordWaMeDistributionAction({
      guestId: guest.id,
      channel: 'wa_me_manual',
      templateId: matchedTemplate?.id ?? null,
      customBody: bodySource,
      senderLabel: activeSenderLabel,
    });
    setConfirming(false);

    if (!res.ok) {
      toast.error(res.error ?? 'Gagal menandai tamu terkirim');
      return;
    }

    toast.success(`"${guest.displayName}" ditandai terkirim via wa.me`);

    // Move focus and update local counters smoothly
    const remaining = orderedQueue.filter((g) => g.id !== guest.id);
    setQueue((prev) => prev.filter((g) => g.id !== guest.id));
    setTotalUnsent((n) => Math.max(0, n - 1));
    setProgress((prev) => ({
      ...prev,
      sent_today_mine: prev.sent_today_mine + 1,
      sent_today_total: prev.sent_today_total + 1,
      remaining_with_phone: guest.phoneNormalized
        ? Math.max(0, prev.remaining_with_phone - 1)
        : prev.remaining_with_phone,
      remaining_pax: Math.max(0, prev.remaining_pax - guest.maxGuests),
      by_owner_group: prev.by_owner_group.map((row) =>
        row.owner_group === guest.ownerGroup
          ? {
              ...row,
              sent_today: row.sent_today + 1,
              remaining: Math.max(0, row.remaining - 1),
            }
          : row,
      ),
    }));
    setActiveId(remaining[0]?.id ?? '');
    router.refresh();
  };

  const handleCopyMessage = async () => {
    if (!activeGuest || !renderedMessage) return;
    await navigator.clipboard.writeText(renderedMessage);
    setCopiedState('msg');
    setTimeout(() => setCopiedState((p) => (p === 'msg' ? null : p)), 1600);
    await simulateWhatsappDistributionAction({
      guestIds: [activeGuest.id],
      templateId: matchedTemplate?.id ?? null,
      customBody: bodySource,
      channel: 'copy_message',
    });
    toast.success(`Pesan untuk "${activeGuest.displayName}" disalin`);
  };

  const handleCopyWaMeLink = async () => {
    if (!waMeUrl || !activeGuest) return;
    await navigator.clipboard.writeText(waMeUrl);
    setCopiedState('link');
    setTimeout(() => setCopiedState((p) => (p === 'link' ? null : p)), 1600);
    toast.success('Tautan wa.me disalin ke clipboard');
  };

  const handleSkip = () => {
    if (!activeGuest) return;
    setSkippedIds((prev) => ({ ...prev, [activeGuest.id]: true }));
    advanceToNext(activeGuest.id, orderedQueue);
  };

  const hasPhone = Boolean(activeGuest?.phoneNormalized || activeGuest?.phone);
  const wasOpened = activeGuest ? Boolean(openedIds[activeGuest.id]) : false;
  const skippedCount = Object.values(skippedIds).filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Daily Progress Overview Card */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold tracking-wider text-gold uppercase">
                  Progres Batch Harian (WIB)
                </p>
                <Badge variant="sage">Rp0 · Pakai Nomor WA Asli</Badge>
              </div>
              <p className="text-sm text-ink-secondary tabular-nums">
                Anda telah mengirim{' '}
                <strong className="text-lg text-ink" data-testid="wa-me-sent-today">
                  {formatNumberId(progress.sent_today_mine)}
                </strong>{' '}
                / {dailyTarget} target hari ini · Total tim hari ini:{' '}
                <strong className="text-sage">{formatNumberId(progress.sent_today_total)}</strong>{' '}
                · Sisa belum terkirim:{' '}
                <strong className="text-ink">{formatNumberId(progress.remaining_with_phone)}</strong>{' '}
                ber-WA ({formatNumberId(progress.remaining_pax)} pax)
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Label htmlFor="daily-target" className="whitespace-nowrap">
                Target / hari
              </Label>
              <NativeSelect
                id="daily-target"
                value={String(dailyTarget)}
                onChange={(e) => setDailyTarget(Number(e.target.value))}
                className="h-8 w-28 text-xs"
              >
                <option value="20">20 tamu</option>
                <option value="40">40 tamu</option>
                <option value="60">60 tamu</option>
                <option value="100">100 tamu</option>
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className="h-full rounded-full bg-sage transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>{progressPct}% dari target harian Anda</span>
              {progress.by_owner_group.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                  {progress.by_owner_group.map((row) => {
                    const active = ownerGroup === row.owner_group;
                    return (
                      <button
                        key={row.owner_group}
                        type="button"
                        onClick={() =>
                          setOwnerGroup((prev) =>
                            prev === row.owner_group ? '' : row.owner_group,
                          )
                        }
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          active
                            ? 'border-gold bg-gold text-gold-ink font-medium'
                            : 'border-line bg-surface-subtle/60 text-ink-secondary hover:border-line-strong'
                        }`}
                      >
                        {OWNER_GROUP_SHORT_LABELS[row.owner_group]}: {row.sent_today} terkirim ·{' '}
                        {row.remaining} sisa
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Local-dev safety notice when URL is localhost or simulation flag is on */}
      {isSimulationOnly || isLocalWeddingUrl ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/35 bg-warning-soft px-4 py-2.5 text-xs text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>Catatan Mode Lokal:</strong> Nomor tamu saat ini sintetis (
            <code>+62811000xxxxx</code>) dan tautan undangan memakai <code>{weddingAppUrl}</code>.
            Jangan klik <em>Send</em> ke nomor nyata selama pengembangan; saat siap produksi, ubah{' '}
            <code>NEXT_PUBLIC_WEDDING_APP_URL</code> ke domain publik dan{' '}
            <code>NEXT_PUBLIC_WHATSAPP_SIMULATION_ONLY=false</code>.
          </p>
        </div>
      ) : null}

      {/* Filter Bar */}
      <Card className="p-3.5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama atau kota di antrean…"
              className="pl-9 text-xs"
              data-testid="wa-me-search-input"
            />
          </div>

          <NativeSelect
            value={ownerGroup}
            onChange={(e) => setOwnerGroup(e.target.value as GuestOwnerGroup | '')}
            className="text-xs"
            aria-label="Filter pemilik antrean"
          >
            <option value="">Semua Pemilik</option>
            {allowedOwners.map((og) => (
              <option key={og} value={og}>
                {OWNER_GROUP_SHORT_LABELS[og]}
              </option>
            ))}
          </NativeSelect>

          <NativeSelect
            value={tier}
            onChange={(e) => setTier(e.target.value as InvitationTier | '')}
            className="text-xs"
            aria-label="Filter tier antrean"
          >
            <option value="">Semua Tier</option>
            {(['VVIP', 'VIP', 'FAMILY', 'REGULAR'] as const).map((t) => (
              <option key={t} value={t}>
                {TIER_LABELS[t]}
              </option>
            ))}
          </NativeSelect>

          <NativeSelect
            value={session}
            onChange={(e) => setSession(e.target.value as EventSessionAccess | '')}
            className="text-xs"
            aria-label="Filter sesi antrean"
          >
            <option value="">Semua Sesi</option>
            {(['BOTH', 'AKAD', 'RESEPSI'] as const).map((s) => (
              <option key={s} value={s}>
                {SESSION_ACCESS_LABELS[s]}
              </option>
            ))}
          </NativeSelect>

          <NativeSelect
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as 'priority' | 'name')}
            className="text-xs"
            aria-label="Urutan antrean"
          >
            <option value="priority">Urut: VVIP dulu</option>
            <option value="name">Urut: Nama A–Z</option>
          </NativeSelect>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-ink-muted">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <Switch checked={hasPhoneOnly} onCheckedChange={setHasPhoneOnly} />
            <span>Hanya tampilkan tamu yang sudah punya nomor WA</span>
          </label>
          <div className="flex items-center gap-3">
            {skippedCount > 0 ? (
              <button
                type="button"
                onClick={() => setSkippedIds({})}
                className="text-gold hover:underline cursor-pointer"
              >
                Tampilkan lagi {skippedCount} dilewati
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void reloadQueue()}
              className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              Muat ulang
            </button>
          </div>
        </div>
      </Card>

      {/* Main Split Workspace */}
      {loading ? (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="space-y-2 xl:col-span-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-[480px] rounded-xl xl:col-span-7" />
        </div>
      ) : orderedQueue.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-sage" />}
          title="Antrean belum terkirim kosong!"
          description={
            skippedCount > 0
              ? `Semua tamu aktif di batch ini sudah selesai atau dilewati (${skippedCount} dilewati).`
              : 'Tidak ada tamu berstatus Draf / Siap Kirim yang cocok dengan filter ini.'
          }
          action={
            skippedCount > 0 ? (
              <Button variant="outline" size="sm" onClick={() => setSkippedIds({})}>
                Tampilkan {skippedCount} Tamu Dilewati
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Left: Compact Daily Queue List */}
          <Card className="overflow-hidden xl:col-span-5 flex flex-col max-h-[680px]">
            <CardHeader className="border-b border-line pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Antrean Siap Kirim ({orderedQueue.length})</CardTitle>
                <span className="text-[11px] text-ink-muted tabular-nums">
                  dari {formatNumberId(totalUnsent)} belum terkirim
                </span>
              </div>
              <CardDescription>
                Klik nama tamu untuk fokus, lalu kirim 2 langkah di panel kanan.
              </CardDescription>
            </CardHeader>
            <div
              className="flex-1 overflow-y-auto divide-y divide-line"
              data-testid="wa-me-queue-list"
            >
              {orderedQueue.map((g, index) => {
                const isActive = activeGuest?.id === g.id;
                const gHasPhone = Boolean(g.phoneNormalized || g.phone);
                const gHasToken = Boolean(g.invitation && !g.invitation.revokedAt);
                const gOpened = Boolean(openedIds[g.id]);

                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setActiveId(g.id)}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-gold-soft/65 ring-1 ring-inset ring-gold/30'
                        : 'hover:bg-surface-subtle/45'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-[10px] font-semibold text-ink-muted tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          {g.salutation ? `${g.salutation} ` : ''}
                          {g.displayName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                          {g.maxGuests} pax ·{' '}
                          {gHasPhone ? (
                            g.phoneMasked
                          ) : (
                            <span className="text-warning">Tanpa no. WA</span>
                          )}
                          {!gHasToken ? ' · belum bertoken' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className="flex items-center gap-1">
                        <OwnerGroupBadge group={g.ownerGroup} short />
                        {g.tier !== 'REGULAR' ? <TierBadge tier={g.tier} /> : null}
                      </div>
                      {gOpened ? (
                        <span className="text-[10px] font-medium text-sage">✓ WA dibuka</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right: Active Guest Focus Card */}
          {activeGuest ? (
            <div className="space-y-4 xl:col-span-7">
              {/* Sender Account Reminder */}
              <div className="flex flex-col gap-2 rounded-xl border border-gold/35 bg-gold-soft/45 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 text-xs">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <div>
                    <p className="font-semibold text-ink">
                      Gunakan akun: <span className="text-gold">{defaultSenderHint}</span>
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      <code>wa.me</code> mengirim memakai nomor WhatsApp yang sedang login di HP /
                      WhatsApp Web Anda.
                    </p>
                  </div>
                </div>
                <Input
                  value={senderOverride}
                  onChange={(e) => setSenderOverride(e.target.value)}
                  placeholder="Label pengirim (opsional)"
                  className="h-8 w-full text-xs sm:w-48"
                  aria-label="Label pengirim WhatsApp"
                />
              </div>

              <Card className="overflow-hidden">
                {/* Active Guest Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-subtle/40 px-5 py-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OwnerGroupBadge group={activeGuest.ownerGroup} />
                      <TierBadge tier={activeGuest.tier} />
                      <SessionBadge session={activeGuest.sessionAccess} />
                    </div>
                    <h2
                      className="font-serif text-2xl font-semibold text-ink"
                      data-testid="wa-me-active-guest"
                    >
                      {activeGuest.salutation ? `${activeGuest.salutation} ` : ''}
                      {activeGuest.displayName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span className="font-semibold text-ink tabular-nums">
                        {activeGuest.maxGuests} pax
                      </span>
                      <span>·</span>
                      <CategoryPill
                        name={activeGuest.categoryName}
                        color={activeGuest.categoryColor}
                      />
                      {activeGuest.city ? (
                        <>
                          <span>·</span>
                          <span>{activeGuest.city}</span>
                        </>
                      ) : null}
                      <span>·</span>
                      <span>{activeGuest.phoneMasked ?? 'Nomor WA belum diisi'}</span>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={handleSkip}>
                    <SkipForward className="h-3.5 w-3.5" />
                    Lewati
                  </Button>
                </div>

                <CardContent className="space-y-4 p-5">
                  {/* Template selector & optional per-guest tweak */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex-1 space-y-1">
                      <Label htmlFor="wa-me-tpl">Template Pesan</Label>
                      <NativeSelect
                        id="wa-me-tpl"
                        value={manualTemplateId}
                        onChange={(e) => setManualTemplateId(e.target.value)}
                        className="text-xs"
                      >
                        <option value="auto">
                          Otomatis sesuai pihak ({matchedTemplate?.name ?? 'Default'})
                        </option>
                        {templates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({TONE_LABELS[t.tone]} ·{' '}
                            {t.ownerGroup ? OWNER_GROUP_SHORT_LABELS[t.ownerGroup] : 'Global'})
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingCustom((v) => !v)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {editingCustom ? 'Tutup Editor' : 'Ubah Teks Tamu Ini'}
                    </Button>
                  </div>

                  {editingCustom ? (
                    <div className="space-y-1">
                      <Label htmlFor="wa-me-custom-body">
                        Edit cepat (hanya berlaku untuk {activeGuest.displayName})
                      </Label>
                      <Textarea
                        id="wa-me-custom-body"
                        rows={6}
                        value={customNoteBody}
                        onChange={(e) => setCustomNoteBody(e.target.value)}
                        className="text-xs leading-relaxed"
                      />
                    </div>
                  ) : null}

                  {/* Live WhatsApp Bubble Preview */}
                  <div className="overflow-hidden rounded-xl border border-line">
                    <div className="flex items-center justify-between bg-[#1D3B32] px-4 py-2.5 text-white">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">
                          {activeGuest.salutation ? `${activeGuest.salutation} ` : ''}
                          {activeGuest.displayName}
                        </p>
                        <p className="text-[10px] text-white/75">
                          {activeGuest.phoneMasked ?? 'Tanpa nomor WA'} ·{' '}
                          {OWNER_GROUP_LABELS[activeGuest.ownerGroup]}
                        </p>
                      </div>
                      {activeToken ? (
                        <Badge className="border-white/25 bg-white/15 text-white">
                          Token v{activeGuest.invitation?.tokenVersion ?? 1} siap
                        </Badge>
                      ) : (
                        <Badge className="border-amber-300/40 bg-amber-400/20 text-amber-100">
                          Token dibuat otomatis
                        </Badge>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto bg-[#EFEAE2] p-4 dark:bg-[#0B141A]">
                      <div className="ml-auto max-w-[95%] rounded-2xl rounded-tr-sm bg-[#D9FDD3] p-3.5 text-[12.5px] leading-relaxed text-[#111B21] shadow-xs whitespace-pre-wrap break-words dark:bg-[#005C4B] dark:text-[#E9EDEF]">
                        {renderedMessage}
                      </div>
                    </div>
                  </div>

                  {/* Missing Phone Warning */}
                  {!hasPhone ? (
                    <div className="flex items-center gap-2 rounded-xl border border-warning/35 bg-warning-soft px-3.5 py-2.5 text-xs text-warning">
                      <PhoneOff className="h-4 w-4 shrink-0" />
                      <span>
                        Tamu ini belum memiliki nomor WA. Gunakan <strong>Salin Pesan</strong> untuk
                        kirim manual, atau tambahkan nomor di menu <em>Daftar Tamu</em>.
                      </span>
                    </div>
                  ) : null}

                  {/* 2-Step Primary Click-to-Chat Controls */}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {!hasPhone ? (
                      <Button
                        size="lg"
                        variant="outline"
                        onClick={() => void handleCopyMessage()}
                        className="w-full"
                      >
                        <Copy className="h-4 w-4" />
                        1. Salin Pesan Manual
                      </Button>
                    ) : !activeToken ? (
                      <Button
                        size="lg"
                        variant="sage"
                        disabled={preparingToken}
                        onClick={() => void handlePrepareToken()}
                        className="w-full"
                        data-testid="wa-me-prepare-token-btn"
                      >
                        {preparingToken ? (
                          <Sparkles className="h-4 w-4 animate-spin" />
                        ) : (
                          <KeyRound className="h-4 w-4" />
                        )}
                        {preparingToken
                          ? 'Menyiapkan Token…'
                          : '1. Siapkan Token & Link wa.me'}
                      </Button>
                    ) : waMeUrl ? (
                      <Button
                        size="lg"
                        variant={wasOpened ? 'outline' : 'sage'}
                        asChild
                        className="w-full"
                      >
                        <a
                          href={waMeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleDirectWaMeClick(activeGuest)}
                          data-testid="wa-me-open-link"
                        >
                          <ExternalLink className="h-4 w-4" />
                          {wasOpened ? '1. Buka Lagi di WhatsApp' : '1. Buka di WhatsApp (wa.me)'}
                        </a>
                      </Button>
                    ) : null}

                    <Button
                      size="lg"
                      variant={wasOpened ? 'default' : 'outline'}
                      disabled={confirming}
                      onClick={() => void handleConfirmSentAndNext()}
                      className="w-full"
                      data-testid="wa-me-confirm-next-btn"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {confirming ? 'Menyimpan…' : '2. Tandai Terkirim & Lanjut'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Secondary Utility Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleCopyMessage()}
                      >
                        {copiedState === 'msg' ? (
                          <Check className="h-3.5 w-3.5 text-sage" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedState === 'msg' ? 'Pesan disalin' : 'Salin Pesan'}
                      </Button>
                      {waMeUrl ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleCopyWaMeLink()}
                        >
                          {copiedState === 'link' ? (
                            <Check className="h-3.5 w-3.5 text-sage" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" />
                          )}
                          {copiedState === 'link' ? 'Link disalin' : 'Salin Link wa.me'}
                        </Button>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-ink-muted">
                      Setelah menekan <strong>Send</strong> di WA, klik langkah 2.
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
