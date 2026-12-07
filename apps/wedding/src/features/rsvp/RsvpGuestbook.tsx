'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, HeartHandshake, HelpCircle, Send, XCircle } from 'lucide-react';
import type { AttendanceStatus, RsvpEntry } from '@repo/types';
import { formatRelativeWibDate } from '@repo/utils';
import { MAX_RSVP_MESSAGE_LENGTH } from '@repo/validation';

interface RsvpGuestbookProps {
  initialGuestName: string;
}

const ATTENDANCE_LABELS: Record<AttendanceStatus, { label: string; badge: string }> = {
  hadir: { label: 'Hadir', badge: 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300' },
  ragu: { label: 'Masih Ragu', badge: 'bg-amber-600/15 text-amber-700 dark:text-amber-300' },
  tidak_hadir: { label: 'Berhalangan', badge: 'bg-rose-600/15 text-rose-700 dark:text-rose-300' },
};

export function RsvpGuestbook({ initialGuestName }: RsvpGuestbookProps) {
  const defaultName = initialGuestName === 'Tamu Undangan' ? '' : initialGuestName;
  const [name, setName] = useState(defaultName);
  const [attendance, setAttendance] = useState<AttendanceStatus>('hadir');
  const [guestCount, setGuestCount] = useState(1);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot

  const [entries, setEntries] = useState<RsvpEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [source, setSource] = useState<'supabase' | 'memory' | null>(null);

  const loadEntries = useCallback(async () => {
    try {
      const res = await fetch('/api/rsvp', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { entries?: RsvpEntry[]; source?: 'supabase' | 'memory' };
      if (Array.isArray(data.entries)) {
        setEntries(data.entries);
      }
      if (data.source) setSource(data.source);
    } catch {
      // keep existing entries
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, attendance, guestCount, message, website }),
      });
      const data = (await res.json()) as { entry?: RsvpEntry; error?: string; ok?: boolean };
      if (!res.ok) {
        setError(data.error ?? 'Gagal mengirim konfirmasi. Periksa kembali isian Anda.');
        return;
      }
      if (data.entry) {
        setEntries((prev) => [data.entry as RsvpEntry, ...prev]);
      }
      setMessage('');
      setSuccess('Terima kasih atas doa restu dan konfirmasi kehadiran Anda.');
    } catch {
      setError('Koneksi terganggu. Silakan coba kirim ulang.');
    } finally {
      setSubmitting(false);
    }
  };

  const hadirCount = entries
    .filter((item) => item.attendance === 'hadir')
    .reduce((sum, item) => sum + item.guestCount, 0);

  return (
    <div className="space-y-3 text-left">
      <div className="flex items-center justify-center gap-2 text-[11px]">
        <span
          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium"
          style={{ background: 'var(--surface-chip)', borderColor: 'var(--border-ornament)', color: 'var(--text-primary)' }}
        >
          <HeartHandshake className="h-3 w-3" style={{ color: 'var(--accent)' }} />
          {entries.length} Ucapan
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium"
          style={{ background: 'var(--surface-chip)', borderColor: 'var(--border-ornament)', color: 'var(--text-primary)' }}
        >
          <CheckCircle2 className="h-3 w-3 text-emerald-500" />
          {hadirCount} Tamu Hadir
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2.5">
        {/* Hidden honeypot for anti-bot protection */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="rsvp-website">Website</label>
          <input
            id="rsvp-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="rsvp-name"
            className="mb-1 block text-[11px] font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            Nama Lengkap
          </label>
          <input
            id="rsvp-name"
            type="text"
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Masukkan nama Anda"
            className="wedding-input w-full rounded-xl px-3 py-2 text-xs outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Status kehadiran">
          {(
            [
              { id: 'hadir', label: 'Hadir', Icon: CheckCircle2 },
              { id: 'ragu', label: 'Ragu', Icon: HelpCircle },
              { id: 'tidak_hadir', label: 'Maaf', Icon: XCircle },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = attendance === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setAttendance(id)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-medium transition-all"
                style={{
                  background: active ? 'var(--accent)' : 'var(--surface-chip)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-ornament)',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {attendance !== 'tidak_hadir' ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5" style={{ background: 'var(--surface-chip)', borderColor: 'var(--border-ornament)' }}>
            <label htmlFor="rsvp-count" className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Jumlah Tamu
            </label>
            <select
              id="rsvp-count"
              value={guestCount}
              onChange={(e) => setGuestCount(Number(e.target.value))}
              className="bg-transparent text-xs font-semibold outline-none"
              style={{ color: 'var(--text-primary)' }}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n} className="text-neutral-900">
                  {n} Orang
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <label htmlFor="rsvp-message" className="font-medium">
              Ucapan & Doa
            </label>
            <span className="tabular-nums opacity-70">
              {message.length}/{MAX_RSVP_MESSAGE_LENGTH}
            </span>
          </div>
          <textarea
            id="rsvp-message"
            required
            minLength={2}
            maxLength={MAX_RSVP_MESSAGE_LENGTH}
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tulis doa terbaik untuk Ferry & Nurul..."
            className="wedding-input w-full resize-none rounded-xl px-3 py-2 text-xs outline-none"
          />
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-600 dark:text-rose-300">
            {error}
          </p>
        ) : null}
        {success ? (
          <p role="status" className="rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] text-emerald-700 dark:text-emerald-300">
            {success}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="wedding-btn-primary flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold tracking-wide transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" />
          {submitting ? 'Mengirim...' : 'Kirim Ucapan & RSVP'}
        </button>
      </form>

      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <span className="font-semibold tracking-[0.14em] uppercase">Buku Tamu</span>
          {source === 'memory' ? <span>Mode preview lokal (belum terhubung Supabase)</span> : null}
        </div>
        <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
          {loading ? (
            <p className="py-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Memuat ucapan...
            </p>
          ) : entries.length === 0 ? (
            <p className="py-4 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Jadilah yang pertama mengirimkan doa restu.
            </p>
          ) : (
            entries.map((entry) => {
              const badgeInfo = ATTENDANCE_LABELS[entry.attendance];
              return (
                <article
                  key={entry.id}
                  className="rounded-xl border p-2.5"
                  style={{
                    background: 'var(--surface-chip)',
                    borderColor: 'var(--border-ornament)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="truncate text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {entry.name}
                    </h4>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold ${badgeInfo.badge}`}
                    >
                      {badgeInfo.label}
                      {entry.attendance === 'hadir' ? ` · ${entry.guestCount}` : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {entry.message}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[9px]" style={{ color: 'var(--text-muted)' }}>
                    <Clock3 className="h-2.5 w-2.5" />
                    {formatRelativeWibDate(entry.createdAt)} WIB
                  </p>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
