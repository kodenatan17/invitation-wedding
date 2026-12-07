'use client';

import { useEffect, useState } from 'react';
import { getCountdownParts, type CountdownParts } from '@repo/utils';

interface CountdownTimerProps {
  targetIso: string;
  compact?: boolean;
}

const ZERO: CountdownParts = { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };

export function CountdownTimer({ targetIso, compact = false }: CountdownTimerProps) {
  const [parts, setParts] = useState<CountdownParts>(ZERO);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setParts(getCountdownParts(targetIso));
    const id = window.setInterval(() => {
      setParts(getCountdownParts(targetIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (mounted && parts.isPast) {
    return (
      <p
        className="rounded-full px-4 py-1.5 text-center text-xs font-medium tracking-wider uppercase"
        style={{ background: 'var(--accent-soft)', color: 'var(--text-primary)' }}
      >
        Hari Bahagia Telah Tiba
      </p>
    );
  }

  const cells = [
    { label: 'Hari', value: mounted ? String(parts.days) : '--' },
    { label: 'Jam', value: mounted ? String(parts.hours).padStart(2, '0') : '--' },
    { label: 'Menit', value: mounted ? String(parts.minutes).padStart(2, '0') : '--' },
    { label: 'Detik', value: mounted ? String(parts.seconds).padStart(2, '0') : '--' },
  ];

  return (
    <div
      className={`grid grid-cols-4 ${compact ? 'gap-1.5' : 'gap-2.5'}`}
      role="timer"
      aria-label="Hitung mundur menuju acara (WIB)"
    >
      {cells.map((cell) => (
        <div
          key={cell.label}
          className={`flex flex-col items-center justify-center rounded-xl border ${
            compact ? 'px-1.5 py-1.5' : 'px-2 py-2.5'
          }`}
          style={{
            background: 'var(--surface-chip)',
            borderColor: 'var(--border-ornament)',
          }}
        >
          <span
            className={`font-serif font-semibold tabular-nums leading-none ${
              compact ? 'text-lg' : 'text-2xl'
            }`}
            style={{ color: 'var(--text-primary)' }}
          >
            {cell.value}
          </span>
          <span
            className="mt-1 text-[9px] font-medium tracking-[0.14em] uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            {cell.label}
          </span>
        </div>
      ))}
    </div>
  );
}
