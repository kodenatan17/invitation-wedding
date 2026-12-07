'use client';

import { useState } from 'react';
import { Check, Copy, Gift, MapPin } from 'lucide-react';
import type { WeddingContent } from '@repo/types';

interface GiftSectionProps {
  gift: WeddingContent['gift'];
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea copy
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function GiftSection({ gift }: GiftSectionProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, value: string) => {
    const cleaned = value.replace(/\s+/g, '');
    const ok = await copyText(id === 'physical' ? value : cleaned);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 2200);
    }
  };

  return (
    <div className="space-y-2.5 text-left">
      <p className="text-center text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {gift.intro}
      </p>

      <div className="space-y-2.5">
        {gift.accounts.map((acc) => {
          const isCopied = copiedId === acc.id;
          return (
            <div
              key={acc.id}
              className="rounded-2xl border p-3.5 transition-colors"
              style={{
                background: 'var(--surface-chip)',
                borderColor: 'var(--border-ornament)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Gift className="h-3.5 w-3.5" />
                    {acc.bank}
                  </p>
                  <p
                    className="mt-1 font-mono text-base font-semibold tracking-wider select-all"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {acc.accountNumber}
                  </p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    a.n. {acc.accountName}
                  </p>
                  {acc.branch ? (
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {acc.branch}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(acc.id, acc.accountNumber)}
                  className="wedding-btn-primary shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium transition-transform active:scale-95"
                  aria-label={`Salin nomor rekening ${acc.bank}`}
                >
                  {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {isCopied ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            </div>
          );
        })}

        {gift.physicalAddress ? (
          <div
            className="rounded-2xl border p-3.5"
            style={{
              background: 'var(--surface-chip)',
              borderColor: 'var(--border-ornament)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Kirim Kado Fisik
                </p>
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {gift.physicalAddress.recipient}
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {gift.physicalAddress.address}
                </p>
                {gift.physicalAddress.note ? (
                  <p className="text-[10px] italic" style={{ color: 'var(--text-muted)' }}>
                    {gift.physicalAddress.note}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'physical',
                    `${gift.physicalAddress?.recipient ?? ''} — ${gift.physicalAddress?.address ?? ''}`,
                  )
                }
                className="wedding-btn-secondary shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium transition-transform active:scale-95"
                aria-label="Salin alamat pengiriman kado"
              >
                {copiedId === 'physical' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedId === 'physical' ? 'Tersalin' : 'Salin'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
