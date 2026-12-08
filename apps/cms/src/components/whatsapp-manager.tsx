'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  ExternalLink,
  FlaskConical,
  MessageSquarePlus,
  Pencil,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  CmsGuest,
  DistributionChannel,
  DistributionLog,
  GuestOwnerGroup,
  UserProfile,
  WaMeDailyProgress,
  WhatsappTemplate,
  WhatsappTone,
} from '@repo/types';
import {
  buildPersonalizedInvitationUrl,
  buildWaMeUrl,
  DISTRIBUTION_CHANNEL_LABELS,
  DISTRIBUTION_STATUS_LABELS,
  formatRelativeWibDate,
  OWNER_GROUP_LABELS,
  OWNER_GROUP_SENDER_HINTS,
  OWNER_GROUP_SHORT_LABELS,
  renderWhatsappTemplate,
  TONE_LABELS,
  WHATSAPP_PLACEHOLDERS,
} from '@repo/utils';
import {
  deleteWhatsappTemplateAction,
  recordWaMeDistributionAction,
  saveWhatsappTemplateAction,
  simulateWhatsappDistributionAction,
} from '@/actions/whatsapp';
import { WaMeQueue } from './wa-me-queue';
import { CMS_BASE_PATH } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input, Textarea } from './ui/input';
import { Badge } from './ui/badge';
import {
  Checkbox,
  Label,
  NativeSelect,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from './ui/controls';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { OwnerGroupBadge, StatusBadge } from './cms-badges';

export function WhatsappManager({
  profile,
  initialTemplates,
  initialQueueGuests,
  initialTotalUnsent,
  initialProgress,
  initialGuests,
  initialLogs,
  weddingAppUrl,
  isSimulationOnly,
}: {
  profile: UserProfile;
  initialTemplates: WhatsappTemplate[];
  initialQueueGuests: CmsGuest[];
  initialTotalUnsent: number;
  initialProgress: WaMeDailyProgress;
  initialGuests: CmsGuest[];
  initialLogs: DistributionLog[];
  weddingAppUrl: string;
  isSimulationOnly: boolean;
}) {
  const router = useRouter();
  const [templates, setTemplates] = React.useState(initialTemplates);
  const [guests, setGuests] = React.useState(initialGuests);
  const [logs, setLogs] = React.useState(initialLogs);
  const [historyFilter, setHistoryFilter] = React.useState<DistributionChannel | ''>('');

  React.useEffect(() => {
    setTemplates(initialTemplates);
  }, [initialTemplates]);
  React.useEffect(() => {
    setGuests(initialGuests);
  }, [initialGuests]);
  React.useEffect(() => {
    setLogs(initialLogs);
  }, [initialLogs]);

  const [selectedTemplateId, setSelectedTemplateId] = React.useState<string>(
    initialTemplates[0]?.id ?? '',
  );
  const [customBody, setCustomBody] = React.useState<string>(initialTemplates[0]?.body ?? '');
  const [previewGuestId, setPreviewGuestId] = React.useState<string>(initialGuests[0]?.id ?? '');
  const [selectedGuestIds, setSelectedGuestIds] = React.useState<Record<string, boolean>>({});
  const [searchInput, setSearchInput] = React.useState('');
  const [searching, setSearching] = React.useState(false);
  const [simulating, setSimulating] = React.useState(false);
  const [copiedPreview, setCopiedPreview] = React.useState(false);

  // Template modal editor
  const [tplDialogOpen, setTplDialogOpen] = React.useState(false);
  const [editingTpl, setEditingTpl] = React.useState<WhatsappTemplate | null>(null);
  const [tplName, setTplName] = React.useState('');
  const [tplOwner, setTplOwner] = React.useState<GuestOwnerGroup | ''>('');
  const [tplTone, setTplTone] = React.useState<WhatsappTone>('formal');
  const [tplBody, setTplBody] = React.useState('');
  const [tplDefault, setTplDefault] = React.useState(false);
  const [savingTpl, setSavingTpl] = React.useState(false);

  const allowedOwners: GuestOwnerGroup[] =
    profile.role === 'SUPER_ADMIN'
      ? ['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW']
      : profile.assignedOwnerGroups;

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null;
  const previewGuest = guests.find((g) => g.id === previewGuestId) ?? guests[0] ?? null;

  React.useEffect(() => {
    if (selectedTemplate) {
      setCustomBody(selectedTemplate.body);
    }
  }, [selectedTemplateId]); // eslint-disable-line react-hooks/exhaustive-deps

  const searchGuests = React.useCallback(async (q: string) => {
    setSearching(true);
    try {
      const qs = new URLSearchParams({ page: '1', pageSize: '40', sortBy: 'display_name', sortDir: 'asc' });
      if (q.trim()) qs.set('search', q.trim());
      const res = await fetch(`${CMS_BASE_PATH}/api/guests?${qs.toString()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        setGuests(json.items as CmsGuest[]);
        if (json.items.length > 0 && !previewGuestId) {
          setPreviewGuestId(json.items[0].id);
        }
      }
    } finally {
      setSearching(false);
    }
  }, [previewGuestId]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput.trim().length > 0) {
        void searchGuests(searchInput);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, searchGuests]);

  const renderedPreview = React.useMemo(() => {
    if (!previewGuest) return customBody;
    const token =
      previewGuest.invitation && !previewGuest.invitation.revokedAt
        ? previewGuest.invitation.token
        : 'TOKEN-OTOMATIS-SAAT-SIMULASI';
    const link = buildPersonalizedInvitationUrl(weddingAppUrl, token);
    return renderWhatsappTemplate(customBody, {
      salutation: previewGuest.salutation,
      displayName: previewGuest.displayName,
      maxGuests: previewGuest.maxGuests,
      sessionAccess: previewGuest.sessionAccess,
      ownerGroup: previewGuest.ownerGroup,
      invitationUrl: link,
    });
  }, [previewGuest, customBody, weddingAppUrl]);

  const previewWaMeUrl = React.useMemo(() => {
    if (!previewGuest) return null;
    const token =
      previewGuest.invitation && !previewGuest.invitation.revokedAt
        ? previewGuest.invitation.token
        : null;
    if (!token) return null;
    return buildWaMeUrl(previewGuest.phoneNormalized ?? previewGuest.phone, renderedPreview);
  }, [previewGuest, renderedPreview]);

  const filteredLogs = React.useMemo(() => {
    if (!historyFilter) return logs;
    return logs.filter((l) => l.channel === historyFilter);
  }, [logs, historyFilter]);

  const selectedIds = Object.keys(selectedGuestIds).filter((id) => selectedGuestIds[id]);

  const handleCopyPreview = async () => {
    if (!renderedPreview || !previewGuest) return;
    await navigator.clipboard.writeText(renderedPreview);
    setCopiedPreview(true);
    setTimeout(() => setCopiedPreview(false), 1600);
    await simulateWhatsappDistributionAction({
      guestIds: [previewGuest.id],
      templateId: selectedTemplate?.id ?? null,
      customBody,
      channel: 'copy_message',
    });
    toast.success(`Pesan untuk "${previewGuest.displayName}" disalin & dicatat ke riwayat`);
  };

  const handleSimulateSend = async (targetIds: string[]) => {
    if (targetIds.length === 0) {
      toast.error('Pilih minimal 1 tamu untuk simulasi.');
      return;
    }
    setSimulating(true);
    const res = await simulateWhatsappDistributionAction({
      guestIds: targetIds,
      templateId: selectedTemplate?.id ?? null,
      customBody,
      channel: 'whatsapp_simulation',
    });
    setSimulating(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Simulasi distribusi gagal');
      return;
    }
    toast.success(
      `Simulasi selesai: ${res.data?.processedCount ?? 0} pesan dicatat (TIDAK ada WA nyata yang dikirim)`,
    );
    setSelectedGuestIds({});
    router.refresh();
  };

  const openTemplateDialog = (tpl: WhatsappTemplate | null) => {
    setEditingTpl(tpl);
    if (tpl) {
      setTplName(tpl.name);
      setTplOwner(tpl.ownerGroup ?? '');
      setTplTone(tpl.tone);
      setTplBody(tpl.body);
      setTplDefault(tpl.isDefault);
    } else {
      setTplName('');
      setTplOwner(profile.role === 'SUPER_ADMIN' ? '' : (allowedOwners[0] ?? 'CPP'));
      setTplTone('formal');
      setTplBody(
        `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYth. {{nama_lengkap}},\n\nDengan penuh syukur, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara pernikahan kami, *{{nama_mempelai}}*.\n\nTanggal: {{tanggal_acara}}\nSesi: {{sesi}} ({{waktu_acara}})\nLokasi: {{lokasi_acara}}\nKuota Undangan: {{kuota_pax}} orang\n\nTautan undangan personal:\n{{link_undangan}}\n\nMerupakan kehormatan dan kebahagiaan bagi kami apabila berkenan hadir dan memberikan doa restu.\n\nWassalamu'alaikum Warahmatullahi Wabarakatuh.`,
      );
      setTplDefault(false);
    }
    setTplDialogOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTpl(true);
    const res = await saveWhatsappTemplateAction({
      id: editingTpl?.id,
      name: tplName,
      ownerGroup: tplOwner === '' ? null : tplOwner,
      tone: tplTone,
      body: tplBody,
      isDefault: tplDefault,
      isActive: true,
    });
    setSavingTpl(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal menyimpan template');
      return;
    }
    toast.success(editingTpl ? 'Template diperbarui' : 'Template baru dibuat');
    setTplDialogOpen(false);
    router.refresh();
  };

  const handleDeleteTemplate = async (tpl: WhatsappTemplate) => {
    if (!window.confirm(`Hapus template "${tpl.name}"?`)) return;
    const res = await deleteWhatsappTemplateAction(tpl.id);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal menghapus template');
      return;
    }
    setTemplates((prev) => prev.filter((item) => item.id !== tpl.id));
    toast.success('Template dihapus');
  };

  const canEditTemplate = (tpl: WhatsappTemplate) => {
    if (profile.role === 'SUPER_ADMIN') return true;
    return tpl.ownerGroup !== null && allowedOwners.includes(tpl.ownerGroup);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">
            Click-to-Chat (wa.me) &amp; Template
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
            Distribusi WhatsApp
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Siapkan pesan personal &amp; link bertoken untuk dikirim satu per satu via{' '}
            <code>wa.me</code> dari nomor WA asli masing-masing pihak (Rp0), plus mode simulasi
            batch lokal.
          </p>
        </div>
        <Button onClick={() => openTemplateDialog(null)} data-testid="new-template-btn">
          <MessageSquarePlus className="h-4 w-4" />
          Template Baru
        </Button>
      </div>

      {/* Mode Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-sage-border bg-sage-soft px-4 py-3 text-xs text-sage">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">
            {isSimulationOnly
              ? 'Mode Pengembangan Lokal — Tanpa Pengiriman WhatsApp Otomatis'
              : 'Mode Manual wa.me — CMS Menyiapkan Chat, Pengelola Menekan Send di WhatsApp'}
          </p>
          <p className="mt-0.5 opacity-90">
            Tab <strong>Antrean wa.me</strong> membuka WhatsApp Web/HP memakai nomor yang login di
            perangkat pengelola. Tab <strong>Simulasi Batch</strong> tetap mengunci{' '}
            <code>is_simulated = true</code> di database tanpa mengirim pesan nyata.
          </p>
        </div>
      </div>

      <Tabs defaultValue="queue">
        <TabsList className="flex-wrap">
          <TabsTrigger value="queue" data-testid="tab-wa-me-queue">
            Antrean wa.me ({initialTotalUnsent})
          </TabsTrigger>
          <TabsTrigger value="composer" data-testid="tab-wa-composer">
            Generator &amp; Simulasi
          </TabsTrigger>
          <TabsTrigger value="templates">Daftar Template ({templates.length})</TabsTrigger>
          <TabsTrigger value="history">Riwayat Distribusi ({logs.length})</TabsTrigger>
        </TabsList>

        {/* DAILY WA.ME CLICK-TO-CHAT QUEUE */}
        <TabsContent value="queue">
          <WaMeQueue
            profile={profile}
            templates={templates}
            initialQueue={initialQueueGuests}
            initialTotalUnsent={initialTotalUnsent}
            initialProgress={initialProgress}
            weddingAppUrl={weddingAppUrl}
            isSimulationOnly={isSimulationOnly}
          />
        </TabsContent>

        {/* COMPOSER & LIVE PREVIEW */}
        <TabsContent value="composer">
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Left: Guest Picker + Template */}
            <div className="space-y-5 xl:col-span-7">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>1. Pilih Template &amp; Sesuaikan Pesan</CardTitle>
                  <CardDescription>
                    Klik placeholder di bawah untuk menyisipkan variabel otomatis
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <NativeSelect
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    aria-label="Pilih template WhatsApp"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({TONE_LABELS[t.tone]} ·{' '}
                        {t.ownerGroup ? OWNER_GROUP_SHORT_LABELS[t.ownerGroup] : 'Global'})
                      </option>
                    ))}
                  </NativeSelect>

                  <div className="flex flex-wrap gap-1.5">
                    {WHATSAPP_PLACEHOLDERS.map((ph) => (
                      <button
                        key={ph.key}
                        type="button"
                        onClick={() => setCustomBody((prev) => `${prev}${prev.endsWith(' ') ? '' : ' '}${ph.key}`)}
                        title={`Contoh: ${ph.example}`}
                        className="rounded-md border border-line bg-surface-subtle px-2 py-0.5 font-mono text-[10px] text-ink-secondary hover:border-gold hover:text-gold cursor-pointer"
                      >
                        {ph.key}
                      </button>
                    ))}
                  </div>

                  <Textarea
                    rows={9}
                    value={customBody}
                    onChange={(e) => setCustomBody(e.target.value)}
                    className="font-sans text-xs leading-relaxed"
                    aria-label="Isi pesan WhatsApp"
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                  <div>
                    <CardTitle>2. Pilih Tamu Target Simulasi</CardTitle>
                    <CardDescription>
                      Token undangan otomatis dibuat bagi tamu yang belum bertoken
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-gold tabular-nums">
                      {selectedIds.length} dipilih
                    </span>
                    <Button
                      size="sm"
                      variant="sage"
                      disabled={simulating || selectedIds.length === 0}
                      onClick={() => void handleSimulateSend(selectedIds)}
                      data-testid="simulate-send-batch-btn"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {simulating ? 'Menyimulasikan…' : `Simulasikan Kirim (${selectedIds.length})`}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                    <Input
                      value={searchInput}
                      onChange={(e) => {
                        setSearchInput(e.target.value);
                        if (!e.target.value.trim()) void searchGuests('');
                      }}
                      placeholder="Cari nama tamu untuk ditambahkan ke batch simulasi…"
                      className="pl-9"
                    />
                  </div>

                  <div className="max-h-72 overflow-y-auto rounded-lg border border-line divide-y divide-line">
                    {searching ? (
                      <p className="p-4 text-center text-xs text-ink-muted">Mencari tamu…</p>
                    ) : guests.length === 0 ? (
                      <p className="p-4 text-center text-xs text-ink-muted">
                        Tamu tidak ditemukan.
                      </p>
                    ) : (
                      guests.map((g) => {
                        const checked = Boolean(selectedGuestIds[g.id]);
                        const isPreview = previewGuest?.id === g.id;
                        return (
                          <div
                            key={g.id}
                            className={`flex items-center justify-between gap-3 px-3 py-2 text-xs transition-colors ${
                              isPreview ? 'bg-gold-soft/40' : 'hover:bg-surface-subtle/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(v) =>
                                  setSelectedGuestIds((prev) => ({ ...prev, [g.id]: v === true }))
                                }
                                aria-label={`Pilih ${g.displayName}`}
                              />
                              <button
                                type="button"
                                onClick={() => setPreviewGuestId(g.id)}
                                className="min-w-0 text-left cursor-pointer"
                              >
                                <p className="truncate font-semibold text-ink">
                                  {g.salutation ? `${g.salutation} ` : ''}
                                  {g.displayName}
                                </p>
                                <p className="truncate text-[10px] text-ink-muted">
                                  {g.maxGuests} pax · {g.phoneMasked ?? 'Tanpa no. WA'}
                                </p>
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <OwnerGroupBadge group={g.ownerGroup} short />
                              <StatusBadge status={g.status} />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right: Live WhatsApp Bubble Preview */}
            <div className="xl:col-span-5">
              <Card className="sticky top-20 overflow-hidden">
                <div className="flex items-center justify-between border-b border-line bg-[#1D3B32] px-4 py-3 text-white">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {previewGuest
                        ? `${previewGuest.salutation ? `${previewGuest.salutation} ` : ''}${previewGuest.displayName}`
                        : 'Pratinjau Pesan'}
                    </p>
                    <p className="text-[10px] text-white/75">
                      {previewGuest?.phoneMasked ?? 'Pilih tamu di sebelah kiri'} · Simulasi
                    </p>
                  </div>
                  <Badge className="border-white/25 bg-white/15 text-white">PRATINJAU</Badge>
                </div>

                <div className="bg-[#EFEAE2] p-5 dark:bg-[#0B141A]">
                  <div className="ml-auto max-w-[95%] rounded-2xl rounded-tr-sm bg-[#D9FDD3] p-4 text-[12.5px] leading-relaxed text-[#111B21] shadow-xs whitespace-pre-wrap break-words dark:bg-[#005C4B] dark:text-[#E9EDEF]">
                    {renderedPreview || 'Tulis template pesan untuk melihat pratinjau…'}
                    <div className="mt-2 flex items-center justify-end gap-1 text-[10px] opacity-65">
                      <span>Simulasi WIB</span>
                      <span>✓✓</span>
                    </div>
                  </div>
                </div>

                <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyPreview}
                      disabled={!previewGuest}
                    >
                      {copiedPreview ? (
                        <Check className="h-3.5 w-3.5 text-sage" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedPreview ? 'Disalin' : 'Salin Pesan'}
                    </Button>
                    {previewWaMeUrl && previewGuest ? (
                      <Button variant="outline" size="sm" asChild>
                        <a
                          href={previewWaMeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            void recordWaMeDistributionAction({
                              guestId: previewGuest.id,
                              channel: 'wa_me_opened',
                              templateId: selectedTemplate?.id ?? null,
                              customBody,
                              senderLabel: OWNER_GROUP_SENDER_HINTS[previewGuest.ownerGroup],
                            })
                          }
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          wa.me
                        </a>
                      </Button>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="sage"
                    disabled={simulating || !previewGuest}
                    onClick={() => previewGuest && void handleSimulateSend([previewGuest.id])}
                    data-testid="simulate-send-single-btn"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Simulasikan ke Tamu Ini
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* TEMPLATES CRUD */}
        <TabsContent value="templates">
          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((tpl) => {
              const editable = canEditTemplate(tpl);
              return (
                <Card key={tpl.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          {tpl.name}
                          {tpl.isDefault ? <Badge variant="default">Default</Badge> : null}
                        </CardTitle>
                        <CardDescription className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">{TONE_LABELS[tpl.tone]}</Badge>
                          {tpl.ownerGroup ? (
                            <OwnerGroupBadge group={tpl.ownerGroup} short />
                          ) : (
                            <Badge variant="sage">Global (Semua Grup)</Badge>
                          )}
                        </CardDescription>
                      </div>
                      {editable ? (
                        <div className="flex items-center gap-1">
                          <Button
                            size="iconSm"
                            variant="ghost"
                            onClick={() => openTemplateDialog(tpl)}
                            title="Ubah template"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="iconSm"
                            variant="ghost"
                            onClick={() => void handleDeleteTemplate(tpl)}
                            title="Hapus template"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
                        </div>
                      ) : (
                        <Badge variant="neutral">Read-only</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="line-clamp-5 whitespace-pre-wrap rounded-lg border border-line bg-surface-subtle/50 p-3 text-xs text-ink-secondary">
                      {tpl.body}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* DISTRIBUTION HISTORY */}
        <TabsContent value="history">
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {([
              ['', 'Semua Channel'],
              ['wa_me_manual', 'Terkirim (wa.me)'],
              ['wa_me_opened', 'Chat Dibuka'],
              ['whatsapp_simulation', 'Simulasi Batch'],
              ['copy_message', 'Salin Pesan'],
            ] as const).map(([val, label]) => (
              <button
                key={val || 'all'}
                type="button"
                onClick={() => setHistoryFilter(val)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  historyFilter === val
                    ? 'border-gold/40 bg-gold-soft text-gold'
                    : 'border-line bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <Card className="overflow-hidden">
            {filteredLogs.length === 0 ? (
              <p className="p-10 text-center text-xs text-ink-muted">
                Belum ada riwayat distribusi WhatsApp untuk filter ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-surface-subtle/70 text-[11px] text-ink-muted">
                    <tr>
                      <th className="px-4 py-3">Waktu</th>
                      <th className="px-4 py-3">Tamu</th>
                      <th className="px-4 py-3">Pemilik &amp; Pengirim</th>
                      <th className="px-4 py-3">WA Tersamar</th>
                      <th className="px-4 py-3">Template</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-surface-subtle/30">
                        <td className="px-4 py-2.5 text-ink-muted whitespace-nowrap">
                          {formatRelativeWibDate(log.createdAt)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-ink">
                          {log.guestDisplayName ?? log.guestId.slice(0, 8)}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-col gap-0.5">
                            <OwnerGroupBadge group={log.ownerGroup} short />
                            {log.senderLabel ? (
                              <span className="text-[10px] text-ink-muted">{log.senderLabel}</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-ink-muted">
                          {log.recipientPhoneMasked ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-ink-secondary">
                          {log.templateName ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-ink-secondary">
                          {DISTRIBUTION_CHANNEL_LABELS[log.channel]}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge
                              variant={
                                log.status === 'WA_ME_CONFIRMED'
                                  ? 'sage'
                                  : log.status === 'SIMULATED_SENT'
                                    ? 'navy'
                                    : 'default'
                              }
                            >
                              {DISTRIBUTION_STATUS_LABELS[log.status]}
                            </Badge>
                            {log.isSimulated && log.channel.startsWith('wa_me') ? (
                              <Badge variant="outline">Lokal</Badge>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Template Editor Modal */}
      <Dialog open={tplDialogOpen} onOpenChange={setTplDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              {editingTpl ? 'Ubah Template WhatsApp' : 'Buat Template WhatsApp'}
            </DialogTitle>
            <DialogDescription>
              {profile.role === 'SUPER_ADMIN'
                ? 'Biarkan pemilik kosong untuk menjadikan template bersifat global.'
                : 'Pengelola Tamu hanya dapat membuat/mengubah template untuk grup kepemilikan yang ditugaskan.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTemplate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="tpl-name">Nama Template</Label>
                <Input
                  id="tpl-name"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="mis. Undangan Formal Rekan Kerja"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tpl-tone">Gaya Bahasa</Label>
                <NativeSelect
                  id="tpl-tone"
                  value={tplTone}
                  onChange={(e) => setTplTone(e.target.value as WhatsappTone)}
                >
                  {(['formal', 'semi_formal', 'akrab', 'islami'] as const).map((t) => (
                    <option key={t} value={t}>
                      {TONE_LABELS[t]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="tpl-owner">Cakupan Grup</Label>
                <NativeSelect
                  id="tpl-owner"
                  value={tplOwner}
                  onChange={(e) => setTplOwner(e.target.value as GuestOwnerGroup | '')}
                >
                  {profile.role === 'SUPER_ADMIN' ? (
                    <option value="">Global (Semua Grup)</option>
                  ) : null}
                  {allowedOwners.map((og) => (
                    <option key={og} value={og}>
                      {OWNER_GROUP_LABELS[og]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-line bg-surface-subtle/50 px-3 py-2 self-end">
                <span className="text-xs font-medium text-ink">Tandai sebagai default</span>
                <Switch checked={tplDefault} onCheckedChange={setTplDefault} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-body">Isi Pesan</Label>
              <Textarea
                id="tpl-body"
                rows={10}
                required
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={() => setTplDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={savingTpl}>
                {savingTpl ? 'Menyimpan…' : 'Simpan Template'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
