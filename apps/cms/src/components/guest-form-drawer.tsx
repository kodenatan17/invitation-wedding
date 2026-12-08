'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Archive,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import type { CmsGuest, GuestCategory, GuestOwnerGroup, UserProfile } from '@repo/types';
import {
  buildPersonalizedInvitationUrl,
  GUEST_STATUS_LABELS,
  OWNER_GROUP_LABELS,
  SESSION_ACCESS_LABELS,
  TIER_LABELS,
} from '@repo/utils';
import { z } from 'zod';
import { guestCreateSchema, type GuestCreateInput } from '@repo/validation';
import {
  archiveGuestAction,
  createGuestAction,
  generateOrRotateTokensAction,
  restoreGuestAction,
  updateGuestAction,
} from '@/actions/guests';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input, Textarea } from './ui/input';
import { Label, NativeSelect, Switch } from './ui/controls';
import { Badge } from './ui/badge';

const SALUTATION_PRESETS = ['Bapak', 'Ibu', 'Bapak/Ibu', 'Mas', 'Mbak', 'dr.', 'Prof.', 'Keluarga'];

interface GuestFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  guest: CmsGuest | null;
  categories: GuestCategory[];
  profile: UserProfile;
  weddingAppUrl: string;
  onSaved: () => void;
}

export function GuestFormDrawer({
  open,
  onOpenChange,
  guest,
  categories,
  profile,
  weddingAppUrl,
  onSaved,
}: GuestFormDrawerProps) {
  const isEdit = Boolean(guest);
  const allowedGroups: GuestOwnerGroup[] =
    profile.role === 'SUPER_ADMIN'
      ? ['CPP', 'CPW', 'ORANG_TUA_CPP', 'ORANG_TUA_CPW']
      : profile.assignedOwnerGroups;

  const [tagsText, setTagsText] = React.useState('');
  const [revealPhone, setRevealPhone] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [rotating, setRotating] = React.useState(false);
  const [archiving, setArchiving] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const defaultOwner = guest?.ownerGroup ?? allowedGroups[0] ?? 'CPP';

  type GuestFormRaw = z.input<typeof guestCreateSchema>;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<GuestFormRaw, unknown, GuestCreateInput>({
    resolver: zodResolver(guestCreateSchema),
    defaultValues: {
      salutation: '',
      name: '',
      displayName: '',
      ownerGroup: defaultOwner,
      categoryId: null,
      groupLabel: '',
      tier: 'REGULAR',
      sessionAccess: 'BOTH',
      maxGuests: 2,
      phone: '',
      city: '',
      companionLabel: '',
      tags: [],
      status: 'DRAFT',
      privateNotes: '',
      seatTableLabel: '',
      souvenirQuota: 1,
      generateToken: true,
    },
  });

  React.useEffect(() => {
    if (!open) return;
    setServerError(null);
    setRevealPhone(false);
    setCopiedLink(false);

    if (guest) {
      reset({
        salutation: guest.salutation ?? '',
        name: guest.name,
        displayName: guest.displayName,
        ownerGroup: guest.ownerGroup,
        categoryId: guest.categoryId ?? null,
        groupLabel: guest.groupLabel ?? '',
        tier: guest.tier,
        sessionAccess: guest.sessionAccess,
        maxGuests: guest.maxGuests,
        phone: guest.phone ?? '',
        city: guest.city ?? '',
        companionLabel: guest.companionLabel ?? '',
        tags: guest.tags,
        status: guest.status === 'ARCHIVED' ? 'DRAFT' : guest.status,
        privateNotes: guest.privateNotes ?? '',
        seatTableLabel: guest.seatTableLabel ?? '',
        souvenirQuota: guest.souvenirQuota ?? 1,
        generateToken: false,
      });
      setTagsText(guest.tags.join(', '));
    } else {
      reset({
        salutation: 'Bapak/Ibu',
        name: '',
        displayName: '',
        ownerGroup: allowedGroups[0] ?? 'CPP',
        categoryId: categories[0]?.id ?? null,
        groupLabel: '',
        tier: 'REGULAR',
        sessionAccess: 'BOTH',
        maxGuests: 2,
        phone: '',
        city: '',
        companionLabel: '',
        tags: [],
        status: 'DRAFT',
        privateNotes: '',
        seatTableLabel: '',
        souvenirQuota: 1,
        generateToken: true,
      });
      setTagsText('');
    }
  }, [open, guest, reset, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeToken = guest?.invitation && !guest.invitation.revokedAt ? guest.invitation.token : null;
  const inviteUrl = activeToken ? buildPersonalizedInvitationUrl(weddingAppUrl, activeToken) : null;
  const generateTokenVal = watch('generateToken');

  const onSubmit = async (values: GuestCreateInput) => {
    setServerError(null);
    const parsedTags = tagsText
      .split(/[,;]/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    const payload = {
      ...values,
      categoryId: values.categoryId || null,
      displayName: values.displayName?.trim() || values.name.trim(),
      tags: parsedTags,
    };

    const res = guest
      ? await updateGuestAction({ id: guest.id, ...payload })
      : await createGuestAction(payload);

    if (!res.ok) {
      setServerError(res.error ?? 'Gagal menyimpan data tamu.');
      return;
    }

    toast.success(guest ? 'Data tamu berhasil diperbarui' : 'Tamu baru berhasil ditambahkan');
    onOpenChange(false);
    onSaved();
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    toast.success('Tautan undangan personal disalin');
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleTokenAction = async (rotate: boolean) => {
    if (!guest) return;
    if (
      rotate &&
      !window.confirm(
        'Putar ulang token undangan? Tautan lama tidak akan berlaku lagi setelah diputar.',
      )
    ) {
      return;
    }
    setRotating(true);
    const res = await generateOrRotateTokensAction([guest.id], rotate);
    setRotating(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal memproses token');
      return;
    }
    toast.success(rotate ? 'Token undangan berhasil diputar ulang' : 'Token undangan dibuat');
    onSaved();
    onOpenChange(false);
  };

  const handleArchiveToggle = async () => {
    if (!guest) return;
    const isArchived = Boolean(guest.archivedAt);
    setArchiving(true);
    const res = isArchived
      ? await restoreGuestAction(guest.id)
      : await archiveGuestAction(guest.id);
    setArchiving(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal mengubah status arsip');
      return;
    }
    toast.success(isArchived ? 'Tamu dipulihkan dari arsip' : 'Tamu dipindahkan ke arsip');
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent variant="drawer">
        <div className="border-b border-line px-6 py-4">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              {isEdit ? 'Ubah Data Tamu' : 'Tambah Undangan Baru'}
            </DialogTitle>
            <DialogDescription>
              {isEdit
                ? 'Nomor WhatsApp dan catatan privat dilindungi oleh PostgreSQL RLS dan tersembunyi dari Resepsionis.'
                : 'Satu baris mewakili 1 undangan; atur kuota pax (1–10 orang) secara terpisah.'}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form
          id="guest-drawer-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
        >
          {serverError ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/35 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
            >
              {serverError}
            </div>
          ) : null}

          {isEdit && guest ? (
            <div className="rounded-xl border border-gold/30 bg-gold-soft/45 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <KeyRound className="h-3.5 w-3.5 text-gold" />
                  Tautan Undangan Personal
                </span>
                {guest.invitation ? (
                  <Badge variant="default">v{guest.invitation.tokenVersion}</Badge>
                ) : (
                  <Badge variant="neutral">Belum ada token</Badge>
                )}
              </div>

              {inviteUrl ? (
                <>
                  <p className="break-all rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary">
                    {inviteUrl}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" onClick={handleCopyInvite}>
                      {copiedLink ? <Check className="h-3.5 w-3.5 text-sage" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedLink ? 'Tersalin' : 'Salin Link'}
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a href={inviteUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Pratinjau
                      </a>
                    </Button>
                    {!guest.archivedAt ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleTokenAction(true)}
                        disabled={rotating}
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${rotating ? 'animate-spin' : ''}`} />
                        Putar Token
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : !guest.archivedAt ? (
                <Button size="sm" onClick={() => handleTokenAction(false)} disabled={rotating}>
                  <KeyRound className="h-3.5 w-3.5" />
                  {rotating ? 'Membuat…' : 'Buat Token Aman'}
                </Button>
              ) : (
                <p className="text-[11px] text-ink-muted">
                  Tamu diarsipkan; pulihkan terlebih dahulu untuk mengaktifkan tautan.
                </p>
              )}
            </div>
          ) : null}

          {/* Identitas Tamu */}
          <div className="space-y-3">
            <p className="text-[11px] font-semibold tracking-widest text-ink-muted uppercase">
              Identitas Undangan
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="salutation">Sapaan</Label>
                <Input
                  id="salutation"
                  list="salutation-presets"
                  placeholder="Bapak/Ibu"
                  {...register('salutation')}
                />
                <datalist id="salutation-presets">
                  {SALUTATION_PRESETS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="name">
                  Nama Lengkap / Utama <span className="text-danger">*</span>
                </Label>
                <Input id="name" placeholder="Budi Santoso" {...register('name')} />
                {errors.name ? (
                  <p className="text-[11px] text-danger">{errors.name.message}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="displayName">Nama Tampil di Undangan</Label>
                <Input
                  id="displayName"
                  placeholder="Kosongkan untuk mengikuti nama utama"
                  {...register('displayName')}
                />
                {errors.displayName ? (
                  <p className="text-[11px] text-danger">{errors.displayName.message}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="companionLabel">Pendamping</Label>
                <Input
                  id="companionLabel"
                  placeholder="Istri / Pasangan"
                  {...register('companionLabel')}
                />
              </div>
            </div>
          </div>

          {/* Klasifikasi & Kuota */}
          <div className="space-y-3 border-t border-line pt-4">
            <p className="text-[11px] font-semibold tracking-widest text-ink-muted uppercase">
              Kepemilikan &amp; Kuota
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="ownerGroup">
                  Pemilik Tamu <span className="text-danger">*</span>
                </Label>
                <NativeSelect id="ownerGroup" {...register('ownerGroup')}>
                  {allowedGroups.map((og) => (
                    <option key={og} value={og}>
                      {OWNER_GROUP_LABELS[og]}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1">
                <Label htmlFor="categoryId">Kategori Hubungan</Label>
                <NativeSelect
                  id="categoryId"
                  value={watch('categoryId') ?? ''}
                  onChange={(e) => setValue('categoryId', e.target.value || null)}
                >
                  <option value="">— Tanpa Kategori —</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="maxGuests">
                  Kuota Pax <span className="text-danger">*</span>
                </Label>
                <Input
                  id="maxGuests"
                  type="number"
                  min={1}
                  max={10}
                  className="tabular-nums"
                  {...register('maxGuests')}
                />
                {errors.maxGuests ? (
                  <p className="text-[11px] text-danger">{errors.maxGuests.message}</p>
                ) : null}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tier">Tier</Label>
                <NativeSelect id="tier" {...register('tier')}>
                  {(['REGULAR', 'FAMILY', 'VIP', 'VVIP'] as const).map((t) => (
                    <option key={t} value={t}>
                      {TIER_LABELS[t]}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="sessionAccess">Sesi Acara</Label>
                <NativeSelect id="sessionAccess" {...register('sessionAccess')}>
                  {(['BOTH', 'AKAD', 'RESEPSI'] as const).map((s) => (
                    <option key={s} value={s}>
                      {SESSION_ACCESS_LABELS[s]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="status">Status Undangan</Label>
                <NativeSelect
                  id="status"
                  disabled={Boolean(guest?.archivedAt)}
                  {...register('status')}
                >
                  {(['DRAFT', 'READY', 'SENT_WA_ME', 'SENT_SIMULATED'] as const).map((st) => (
                    <option key={st} value={st}>
                      {GUEST_STATUS_LABELS[st]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="city">Kota / Domisili</Label>
                <Input id="city" placeholder="Yogyakarta" {...register('city')} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="groupLabel">Label Grup / Instansi</Label>
                <Input id="groupLabel" placeholder="Alumni UGM 2018" {...register('groupLabel')} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="seatTableLabel">No. Meja (Persiapan)</Label>
                <Input id="seatTableLabel" placeholder="Opsional, mis. VIP-01" {...register('seatTableLabel')} />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="tagsText">Tags (pisahkan dengan koma)</Label>
              <Input
                id="tagsText"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="kantor, jakarta, prioritas"
              />
            </div>
          </div>

          {/* Data Sensitif (Dilindungi RLS) */}
          <div className="space-y-3 border-t border-line pt-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold tracking-widest text-ink-muted uppercase">
                Kontak &amp; Catatan Privat
              </p>
              <Badge variant="outline">Tersembunyi dari Resepsionis</Badge>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="phone">Nomor WhatsApp (Sintetis)</Label>
                {isEdit && guest?.phone ? (
                  <button
                    type="button"
                    onClick={() => setRevealPhone((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-gold hover:underline cursor-pointer"
                  >
                    {revealPhone ? (
                      <>
                        <EyeOff className="h-3 w-3" /> Sembunyikan
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" /> Tampilkan nomor
                      </>
                    )}
                  </button>
                ) : null}
              </div>
              <Input
                id="phone"
                type={isEdit && !revealPhone && guest?.phone ? 'password' : 'text'}
                placeholder="0811000xxxxx atau +62811000xxxxx"
                {...register('phone')}
              />
              {isEdit && guest?.phoneMasked && !revealPhone ? (
                <p className="text-[11px] text-ink-muted">Tersamar: {guest.phoneMasked}</p>
              ) : null}
              {errors.phone ? (
                <p className="text-[11px] text-danger">{errors.phone.message}</p>
              ) : null}
            </div>

            <div className="space-y-1">
              <Label htmlFor="privateNotes">Catatan Privat Internal</Label>
              <Textarea
                id="privateNotes"
                rows={3}
                placeholder="Catatan khusus panitia/keluarga (tidak pernah tampil di undangan atau mode resepsionis)"
                {...register('privateNotes')}
              />
              {errors.privateNotes ? (
                <p className="text-[11px] text-danger">{errors.privateNotes.message}</p>
              ) : null}
            </div>
          </div>

          {!isEdit ? (
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-subtle/50 px-3.5 py-3">
              <div>
                <p className="text-xs font-medium text-ink">Buat token undangan otomatis</p>
                <p className="text-[11px] text-ink-muted">
                  Menghasilkan token acak 192-bit dan mengubah status Draf menjadi Siap Kirim.
                </p>
              </div>
              <Switch
                checked={Boolean(generateTokenVal)}
                onCheckedChange={(v) => setValue('generateToken', v)}
              />
            </div>
          ) : null}
        </form>

        <div className="border-t border-line bg-surface-subtle/40 px-6 py-3.5">
          <DialogFooter className="justify-between pt-0">
            <div>
              {isEdit && guest ? (
                <Button
                  variant={guest.archivedAt ? 'outline' : 'destructiveOutline'}
                  size="sm"
                  onClick={handleArchiveToggle}
                  disabled={archiving}
                >
                  {guest.archivedAt ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Pulihkan
                    </>
                  ) : (
                    <>
                      <Archive className="h-3.5 w-3.5" />
                      Arsipkan
                    </>
                  )}
                </Button>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button type="submit" form="guest-drawer-form" disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan…' : isEdit ? 'Simpan Perubahan' : 'Simpan Tamu'}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
