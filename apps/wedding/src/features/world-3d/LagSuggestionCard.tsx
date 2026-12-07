'use client';

import { useEffect } from 'react';
import { Gauge, X } from 'lucide-react';
import { useWorldStore, type QualityTier } from './store';
import { LAG_THRESHOLDS } from './perfAdvisor';

const TIER_LABEL: Record<QualityTier, string> = { high: 'Tinggi', medium: 'Sedang', low: 'Ringan' };

interface LagSuggestionCardProps {
  isNight: boolean;
  panelStyle: React.CSSProperties & { borderColor: string; color: string };
  mutedText: string;
  accentColor: string;
}

/**
 * Gentle, non-blocking "lower the quality?" suggestion. Shown only on severe sustained lag,
 * at most twice per device with a cool-down (see perfAdvisor.ts); hides itself after a few seconds.
 */
export function LagSuggestionCard({ isNight, panelStyle, mutedText, accentColor }: LagSuggestionCardProps) {
  const suggestion = useWorldStore((s) => s.lagSuggestion);
  const quality = useWorldStore((s) => s.quality);
  const accept = useWorldStore((s) => s.acceptLagSuggestion);
  const dismiss = useWorldStore((s) => s.dismissLagSuggestion);

  useEffect(() => {
    if (!suggestion) return;
    const t = window.setTimeout(() => dismiss(), LAG_THRESHOLDS.autoHideMs);
    return () => window.clearTimeout(t);
  }, [suggestion, dismiss]);

  if (!suggestion) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto mx-auto mt-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl border px-3.5 py-3 backdrop-blur-lg"
      style={panelStyle}
    >
      <div className="flex items-start gap-2.5">
        <Gauge className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accentColor }} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">Tampilan terasa berat di perangkat ini</p>
          <p className="mt-0.5 text-[11px] leading-snug" style={{ color: mutedText }}>
            Sekitar {suggestion.fps} FPS. Turunkan kualitas dari {TIER_LABEL[quality]} ke{' '}
            {TIER_LABEL[suggestion.target]} agar lebih lancar?
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={accept}
              className="rounded-full px-3 py-1 text-[11px] font-semibold transition-transform active:scale-95"
              style={{
                background: isNight ? 'rgba(239,199,121,0.92)' : '#7E573B',
                color: isNight ? '#12192E' : '#FAF2E6',
              }}
            >
              Ya, ke {TIER_LABEL[suggestion.target]}
            </button>
            <button
              type="button"
              onClick={() => dismiss()}
              className="rounded-full border px-3 py-1 text-[11px] font-medium"
              style={{ borderColor: panelStyle.borderColor }}
            >
              Nanti saja
            </button>
            <button
              type="button"
              onClick={() => dismiss(true)}
              className="px-1 text-[10.5px] underline underline-offset-2"
              style={{ color: mutedText }}
            >
              Jangan tampilkan lagi
            </button>
          </div>
        </div>
        <button type="button" onClick={() => dismiss()} aria-label="Tutup saran" className="opacity-70 hover:opacity-100">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
