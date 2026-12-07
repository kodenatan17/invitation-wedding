'use client';

import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  AVATAR_OUTFITS,
  getCompanionOutfit,
  getOutfit,
  type AvatarGender,
  type AvatarOutfit,
} from './outfits';
import { useWorldStore, type WardrobeTarget } from './store';

interface WardrobePanelProps {
  isNight: boolean;
  panelStyle: React.CSSProperties & { borderColor: string; color: string };
  mutedText: string;
  accentColor: string;
  onClose: () => void;
}

function Swatches({ outfit }: { outfit: AvatarOutfit }) {
  const colors = [outfit.top.color, outfit.jarik.base, outfit.headColor, outfit.top.trim];
  return (
    <div className="flex shrink-0 -space-x-1.5" aria-hidden="true">
      {colors.map((c, i) => (
        <span
          key={i}
          className="h-5 w-5 rounded-full border-2"
          style={{ background: c, borderColor: 'rgba(255,255,255,0.85)' }}
        />
      ))}
    </div>
  );
}

/**
 * Wardrobe (Busana): pick the guest avatar's Javanese outfit (and optionally the partner's
 * outfit whenever the guest confirmed attending Berdua / 2+ attendees).
 * Pria: 6 setelan adat Jawa. Wanita: 3 setelan adat Jawa + 3 setelan hijab adat Jawa.
 * Selection applies live to the 3D avatar (and syncs to online guests) and is remembered locally.
 */
export function WardrobePanel({
  isNight,
  panelStyle,
  mutedText,
  accentColor,
  onClose,
}: WardrobePanelProps) {
  const outfitId = useWorldStore((s) => s.outfitId);
  const setOutfit = useWorldStore((s) => s.setOutfit);
  const companionOutfitId = useWorldStore((s) => s.companionOutfitId);
  const setCompanionOutfit = useWorldStore((s) => s.setCompanionOutfit);
  const storedTarget = useWorldStore((s) => s.wardrobeTarget);
  const setWardrobeTarget = useWorldStore((s) => s.setWardrobeTarget);
  const guestInvite = useWorldStore((s) => s.guestInvite);
  const hasCompanion = useWorldStore(
    (s) => s.guestConfirmation?.attendance === 'hadir' && s.guestConfirmation.guestCount >= 2,
  );

  const activeTarget: WardrobeTarget = hasCompanion ? storedTarget : 'self';
  const currentOutfit =
    activeTarget === 'companion' ? getCompanionOutfit(companionOutfitId) : getOutfit(outfitId);
  const activeOutfitId = currentOutfit.id;
  const applyOutfit = activeTarget === 'companion' ? setCompanionOutfit : setOutfit;

  const [tab, setTab] = useState<AvatarGender>(currentOutfit.gender);

  // Sync gender tab smoothly when switching between Saya and Pasangan
  useEffect(() => {
    const nextGender =
      activeTarget === 'companion'
        ? getCompanionOutfit(useWorldStore.getState().companionOutfitId).gender
        : getOutfit(useWorldStore.getState().outfitId).gender;
    setTab(nextGender);
  }, [activeTarget]);

  const selfSwatch = getOutfit(outfitId).top.color;
  const companionSwatch = getCompanionOutfit(companionOutfitId).top.color;
  const selfLabel = guestInvite?.isVerifiedInvite ? guestInvite.primaryName : 'Saya';
  const companionLabel = guestInvite?.companionLabel ?? 'Pasangan';

  const groups: Array<{ title: string; items: AvatarOutfit[] }> =
    tab === 'pria'
      ? [{ title: 'Busana Adat Jawa', items: AVATAR_OUTFITS.filter((o) => o.gender === 'pria') }]
      : [
          {
            title: 'Busana Adat Jawa',
            items: AVATAR_OUTFITS.filter((o) => o.gender === 'wanita' && o.style === 'adat'),
          },
          {
            title: 'Hijab · Adat Jawa',
            items: AVATAR_OUTFITS.filter((o) => o.gender === 'wanita' && o.style === 'hijab'),
          },
        ];

  const activeBg = isNight ? 'rgba(239, 199, 121, 0.22)' : 'rgba(198, 161, 107, 0.28)';

  return (
    <div
      role="dialog"
      aria-label={hasCompanion ? 'Pilih busana tamu dan pasangan' : 'Pilih busana tamu'}
      className="absolute right-0 mt-2 flex max-h-[min(72vh,540px)] w-[min(19.5rem,calc(100vw-1.5rem))] flex-col rounded-2xl border p-2.5 backdrop-blur-lg"
      style={panelStyle}
    >
      <div className="flex items-center justify-between px-1.5">
        <p
          className="text-[9.5px] font-semibold tracking-[0.16em] uppercase"
          style={{ color: mutedText }}
        >
          {hasCompanion ? 'Busana Tamu & Pasangan' : 'Busana Tamu'}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pilihan busana"
          className="opacity-70 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Optional avatar target switcher shown only when attending Berdua / 2+ guests */}
      {hasCompanion ? (
        <div className="mt-2">
          <div
            role="tablist"
            aria-label="Pilih avatar yang ingin diganti busananya"
            className="grid grid-cols-2 gap-1 rounded-xl border p-0.5"
            style={{
              borderColor: panelStyle.borderColor,
              background: isNight ? 'rgba(9, 15, 30, 0.35)' : 'rgba(255, 250, 242, 0.5)',
            }}
          >
            {(
              [
                { id: 'self' as const, label: selfLabel, color: selfSwatch },
                { id: 'companion' as const, label: companionLabel, color: companionSwatch },
              ] as const
            ).map((opt) => {
              const selected = activeTarget === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setWardrobeTarget(opt.id)}
                  className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors"
                  style={{
                    background: selected ? activeBg : 'transparent',
                    color: panelStyle.color,
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border"
                    style={{ background: opt.color, borderColor: 'rgba(255,255,255,0.85)' }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
          {activeTarget === 'companion' ? (
            <p className="mt-1 px-1 text-[10px] leading-snug" style={{ color: mutedText }}>
              Opsional — ganti busana avatar {companionLabel.toLowerCase()} (langsung tampil di 3D).
            </p>
          ) : null}
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Jenis busana"
        className="mt-2 grid grid-cols-2 gap-1 rounded-full border p-0.5"
        style={{ borderColor: panelStyle.borderColor }}
      >
        {(
          [
            ['pria', 'Pria'],
            ['wanita', 'Wanita'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className="rounded-full py-1 text-[11px] font-semibold transition-colors"
            style={{
              background:
                tab === id ? (isNight ? 'rgba(239,199,121,0.9)' : '#7E573B') : 'transparent',
              color: tab === id ? (isNight ? '#12192E' : '#FAF2E6') : panelStyle.color,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-2 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
        {groups.map((group) => (
          <section key={group.title}>
            <p
              className="px-1.5 pb-1 text-[9.5px] font-semibold tracking-[0.14em] uppercase"
              style={{ color: accentColor }}
            >
              {group.title}
            </p>
            <ul className="space-y-1">
              {group.items.map((o) => {
                const active = o.id === activeOutfitId;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => applyOutfit(o.id)}
                      aria-pressed={active}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors"
                      style={{ background: active ? activeBg : 'transparent' }}
                    >
                      <Swatches outfit={o} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">{o.name}</span>
                        <span className="block text-[10px] leading-snug" style={{ color: mutedText }}>
                          {o.description}
                        </span>
                      </span>
                      {active ? (
                        <Check className="h-3.5 w-3.5 shrink-0" style={{ color: accentColor }} />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
