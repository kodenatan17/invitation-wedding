'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Minus,
  Plus,
  Shirt,
  Sparkles,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type { AttendanceStatus } from '@repo/types';
import { DAY_PALETTE, NIGHT_PALETTE } from './palette';
import { saveGuestConfirmationLocal } from './guest-invite';
import { useWorldStore } from './store';

export function GuestConfirmModal() {
  const isNight = useWorldStore((s) => s.theme === 'night');
  const open = useWorldStore((s) => s.confirmModalOpen);
  const setOpen = useWorldStore((s) => s.setConfirmModalOpen);
  const invite = useWorldStore((s) => s.guestInvite);
  const existing = useWorldStore((s) => s.guestConfirmation);
  const setConfirmation = useWorldStore((s) => s.setGuestConfirmation);
  const addLocalWish = useWorldStore((s) => s.addLocalWish);
  const openWardrobeFor = useWorldStore((s) => s.openWardrobeFor);

  const [attendance, setAttendance] = useState<AttendanceStatus>('hadir');
  const [guestCount, setGuestCount] = useState<number>(1);
  const [note, setNote] = useState<string>('');
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!open || !invite) return;
    if (existing) {
      setAttendance(existing.attendance);
      setGuestCount(existing.guestCount > 0 ? existing.guestCount : 1);
      setNote(existing.note);
    } else {
      setAttendance('hadir');
      setGuestCount(invite.maxGuests >= 2 ? 2 : 1);
      setNote('');
    }
    setSavedToast(false);
  }, [open, invite, existing]);

  if (!open || !invite) return null;

  const isPairInvite = invite.maxGuests === 2;
  const isGroupInvite = invite.maxGuests >= 3;
  const accent = isNight ? NIGHT_PALETTE.lanternGold : DAY_PALETTE.champagneGold;
  const muted = isNight ? '#C8B99B' : '#7C5D49';
  const borderCol = isNight ? 'rgba(239, 199, 121, 0.36)' : 'rgba(146, 104, 75, 0.3)';
  const chipBg = isNight ? 'rgba(33, 53, 83, 0.38)' : 'rgba(255, 250, 242, 0.85)';

  const persistConfirmation = () => {
    const record = saveGuestConfirmationLocal(invite, {
      attendance,
      guestCount: attendance === 'tidak_hadir' ? 0 : guestCount,
      note,
    });
    setConfirmation(record);
    if (record.note && record.note !== existing?.note) {
      addLocalWish(invite.displayName, record.note);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    persistConfirmation();
    setSavedToast(true);
    window.setTimeout(() => {
      setOpen(false);
    }, 520);
  };

  const handleSaveAndPickPartnerOutfit = () => {
    persistConfirmation();
    setOpen(false);
    openWardrobeFor('companion');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi kehadiran tamu"
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="relative w-full max-w-[400px] rounded-3xl border p-5 shadow-2xl backdrop-blur-xl"
        style={{
          background: isNight ? 'rgba(13, 21, 41, 0.94)' : 'rgba(252, 245, 234, 0.96)',
          borderColor: borderCol,
          color: isNight ? '#F6EAD5' : '#3E281C',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Tutup konfirmasi kehadiran"
          className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full border opacity-75 transition-opacity hover:opacity-100"
          style={{ borderColor: borderCol }}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pr-8">
          <p
            className="text-[10px] font-semibold tracking-[0.2em] uppercase"
            style={{ color: accent }}
          >
            Sugeng Rawuh · Konfirmasi Tamu
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold leading-tight">
            {invite.displayName}
          </h2>
          <p className="mt-0.5 text-[11px]" style={{ color: muted }}>
            {invite.groupLabel ? `${invite.groupLabel} · ` : ''}
            Kuota undangan: maks. <strong>{invite.maxGuests} orang</strong>
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          {/* Choice buttons tailored for 1-person vs 2-person (Raka & Pasangan) vs family invites */}
          {isPairInvite ? (
            <div className="space-y-2" role="radiogroup" aria-label="Pilihan kehadiran">
              <p className="text-[11px] font-medium" style={{ color: muted }}>
                Apakah akan hadir sendiri atau bersama {invite.companionLabel?.toLowerCase() ?? 'pasangan'}?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    key: 'solo',
                    title: 'Sendiri (1 org)',
                    sub: `${invite.primaryName} saja`,
                    Icon: User,
                    selected: attendance === 'hadir' && guestCount === 1,
                    onPick: () => {
                      setAttendance('hadir');
                      setGuestCount(1);
                    },
                  },
                  {
                    key: 'pair',
                    title: 'Berdua (2 org)',
                    sub: `${invite.primaryName} & ${invite.companionLabel ?? 'Pasangan'}`,
                    Icon: Users,
                    selected: attendance === 'hadir' && guestCount === 2,
                    onPick: () => {
                      setAttendance('hadir');
                      setGuestCount(2);
                    },
                  },
                ].map(({ key, title, sub, Icon, selected, onPick }) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={onPick}
                    className="flex flex-col items-start rounded-2xl border p-3 text-left transition-all active:scale-[0.98]"
                    style={{
                      background: selected
                        ? isNight
                          ? 'rgba(239, 199, 121, 0.22)'
                          : 'rgba(198, 161, 107, 0.28)'
                        : chipBg,
                      borderColor: selected ? accent : borderCol,
                    }}
                  >
                    <Icon className="h-4 w-4" style={{ color: selected ? accent : muted }} />
                    <span className="mt-1.5 text-xs font-semibold">{title}</span>
                    <span className="mt-0.5 line-clamp-1 text-[10px]" style={{ color: muted }}>
                      {sub}
                    </span>
                  </button>
                ))}
              </div>

              {attendance === 'hadir' && guestCount === 2 ? (
                <div
                  className="flex flex-col gap-1.5 rounded-xl px-2.5 py-2 text-[10.5px]"
                  style={{
                    background: isNight ? 'rgba(239,199,121,0.12)' : 'rgba(231,182,174,0.28)',
                    color: isNight ? NIGHT_PALETTE.lanternWarm : '#6E4538',
                  }}
                >
                  <p className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    Avatar chibi pasangan akan ikut menemanimu berjalan di dunia 3D!
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveAndPickPartnerOutfit}
                    className="inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-opacity hover:opacity-90"
                    style={{
                      borderColor: borderCol,
                      background: isNight ? 'rgba(13,21,41,0.45)' : 'rgba(255,250,242,0.72)',
                      color: isNight ? '#F6EAD5' : '#3E281C',
                    }}
                  >
                    <Shirt className="h-3 w-3" style={{ color: accent }} />
                    Atur busana {invite.companionLabel?.toLowerCase() ?? 'pasangan'} (opsional)
                  </button>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                {[
                  { id: 'ragu' as const, label: 'Masih Ragu', Icon: HelpCircle },
                  { id: 'tidak_hadir' as const, label: 'Berhalangan', Icon: XCircle },
                ].map(({ id, label, Icon }) => {
                  const selected = attendance === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setAttendance(id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-medium transition-all"
                      style={{
                        background: selected
                          ? isNight
                            ? 'rgba(239, 199, 121, 0.2)'
                            : 'rgba(198, 161, 107, 0.24)'
                          : chipBg,
                        borderColor: selected ? accent : borderCol,
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5" role="radiogroup" aria-label="Status kehadiran">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'hadir' as const, label: 'Hadir', Icon: CheckCircle2 },
                  { id: 'ragu' as const, label: 'Ragu', Icon: HelpCircle },
                  { id: 'tidak_hadir' as const, label: 'Maaf', Icon: XCircle },
                ].map(({ id, label, Icon }) => {
                  const selected = attendance === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setAttendance(id)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-semibold transition-all"
                      style={{
                        background: selected
                          ? isNight
                            ? 'rgba(239, 199, 121, 0.22)'
                            : 'rgba(198, 161, 107, 0.28)'
                          : chipBg,
                        borderColor: selected ? accent : borderCol,
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" style={{ color: selected ? accent : muted }} />
                      {label}
                    </button>
                  );
                })}
              </div>

              {isGroupInvite && attendance === 'hadir' ? (
                <div
                  className="flex items-center justify-between rounded-2xl border px-3.5 py-2.5"
                  style={{ background: chipBg, borderColor: borderCol }}
                >
                  <div>
                    <p className="text-xs font-semibold">Jumlah yang hadir</p>
                    <p className="text-[10px]" style={{ color: muted }}>
                      Maksimal {invite.maxGuests} orang · ≥2 menampilkan avatar pendamping
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setGuestCount((c) => Math.max(1, c - 1))}
                      disabled={guestCount <= 1}
                      aria-label="Kurangi jumlah tamu"
                      className="flex h-7 w-7 items-center justify-center rounded-full border disabled:opacity-35"
                      style={{ borderColor: borderCol }}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-bold tabular-nums">
                      {guestCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGuestCount((c) => Math.min(invite.maxGuests, c + 1))}
                      disabled={guestCount >= invite.maxGuests}
                      aria-label="Tambah jumlah tamu"
                      className="flex h-7 w-7 items-center justify-center rounded-full border disabled:opacity-35"
                      style={{ borderColor: borderCol }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : null}

              {isGroupInvite && attendance === 'hadir' && guestCount >= 2 ? (
                <button
                  type="button"
                  onClick={handleSaveAndPickPartnerOutfit}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10.5px] font-semibold transition-opacity hover:opacity-90"
                  style={{ borderColor: borderCol, background: chipBg }}
                >
                  <Shirt className="h-3 w-3" style={{ color: accent }} />
                  Atur busana avatar pendamping (opsional)
                </button>
              ) : null}
            </div>
          )}

          {/* Optional brief wish */}
          <div>
            <label htmlFor="world-rsvp-note" className="mb-1 block text-[11px] font-medium" style={{ color: muted }}>
              Doa / Catatan singkat (opsional)
            </label>
            <input
              id="world-rsvp-note"
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Selamat berbahagia Ferry & Nurul..."
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
              style={{
                background: chipBg,
                borderColor: borderCol,
                color: isNight ? '#F6EAD5' : '#3E281C',
              }}
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border px-4 py-2.5 text-xs font-medium transition-opacity hover:opacity-90"
              style={{ borderColor: borderCol, color: muted }}
            >
              Nanti Saja
            </button>
            <button
              type="submit"
              className="flex-1 rounded-full py-2.5 text-xs font-semibold shadow-lg transition-transform active:scale-[0.98]"
              style={{
                background: isNight ? NIGHT_PALETTE.lanternGold : '#7E573B',
                color: isNight ? '#10182B' : '#FAF2E6',
              }}
            >
              {savedToast
                ? '✓ Tersimpan! Selamat Menjelajah'
                : existing
                  ? 'Perbarui Konfirmasi'
                  : 'Simpan & Masuk Dunia 3D'}
            </button>
          </div>

          <p className="text-center text-[9.5px] opacity-75" style={{ color: muted }}>
            Tahap 1 preview lokal (tersimpan per kode link di browser · siap sinkron ke Supabase di Tahap 2).
          </p>
        </form>
      </div>
    </div>
  );
}
