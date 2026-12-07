'use client';

import type { ThemeMode } from '@repo/types';
import { getTheme2DAssets } from '@repo/utils';

interface ParallaxStageProps {
  theme: ThemeMode;
  /** Continuous scroll progress from 0 (cover) to 10 (closing) */
  progress: number;
  isOpened: boolean;
  reducedMotion: boolean;
}

/** Piecewise linear interpolation across scene indices 0..10 */
function lerpKeyframes(progress: number, stops: number[]): number {
  const clamped = Math.max(0, Math.min(stops.length - 1, progress));
  const i = Math.floor(clamped);
  const next = Math.min(stops.length - 1, i + 1);
  const t = clamped - i;
  // Smoothstep easing between adjacent scenes for cinematic Canva Match-&-Move feel
  const smooth = t * t * (3 - 2 * t);
  const a = stops[i] ?? 0;
  const b = stops[next] ?? a;
  return a + (b - a) * smooth;
}

/**
 * Single continuous 2.5D parallax theatrical stage using all 28 optimized
 * WebP layers & isolated sprites for Siang (pastel + kupu-kupu) and
 * Malam (midnight maroon-gold + kunang-kunang).
 *
 * Scene index map:
 * 0: cover | 1: quote | 2: bride | 3: groom | 4: story | 5: event
 * 6: location | 7: gallery | 8: rsvp | 9: gift | 10: closing
 */
export function ParallaxStage({
  theme,
  progress,
  isOpened,
  reducedMotion,
}: ParallaxStageProps) {
  const assets = getTheme2DAssets(theme);
  const isMalam = theme === 'malam';
  const p = progress;

  // Opening bushes/bouquets part outward once the user opens the invitation (or slightly breathe on cover)
  const gateOpenFactor = isOpened ? 1 : 0;

  // --- Plane 0: Sky backdrop (langit) ---
  const skyScale = lerpKeyframes(p, [1.06, 1.1, 1.16, 1.16, 1.12, 1.1, 1.18, 1.12, 1.1, 1.1, 1.15]);
  const skyX = lerpKeyframes(p, [0, 0, 2.8, -2.8, 0, 0, 0, 0, 0, 0, 0]);
  const skyY = lerpKeyframes(p, [0, -1, -2, -2, -3, -2, 4, 2, 1, 1, 3]);

  // --- Plane 1: Distant Altar Pelaminan (altar) ---
  // Glimpsed softly behind pagar in cover/quote, swells into full view after pushing through the gate,
  // pans horizontally between Bride (2) and Groom (3), rises majestically in Location (6) & Closing (10).
  const altarOpacity = lerpKeyframes(p, [0.42, 0.52, 0.88, 0.88, 0.42, 0.68, 0.96, 0.34, 0.28, 0.3, 1.0]);
  const altarScale = lerpKeyframes(p, [0.62, 0.78, 1.16, 1.16, 0.96, 0.92, 1.04, 0.98, 0.95, 0.95, 1.18]);
  const altarX = lerpKeyframes(p, [0, 0, 14, -14, 0, 0, 0, 0, 0, 0, 0]);
  const altarY = lerpKeyframes(p, [4, 2, 8, 8, 6, 4, 13, 8, 8, 8, 11]);

  // --- Plane 1B: Carved Pendopo Stairs (tangga-pendopo) ---
  const stairsOpacity = lerpKeyframes(p, [0.95, 0.9, 0.92, 0.92, 0.55, 0.88, 0.98, 0.45, 0.38, 0.4, 1.0]);
  const stairsScale = lerpKeyframes(p, [1.04, 1.16, 1.24, 1.24, 1.08, 1.08, 1.16, 1.08, 1.06, 1.06, 1.26]);
  const stairsX = lerpKeyframes(p, [0, 0, 10, -10, 0, 0, 0, 0, 0, 0, 0]);
  const stairsY = lerpKeyframes(p, [2, 6, 10, 10, 12, 8, 11, 14, 16, 16, 9]);

  // --- Plane 1C: Payung Agung royal umbrellas (behind solo bride/groom & event) ---
  const payungOpacity = lerpKeyframes(p, [0, 0.12, 0.72, 0.72, 0.3, 0.55, 0.55, 0.15, 0.1, 0.18, 0.68]);
  const payungSpread = lerpKeyframes(p, [0, 2, 10, -10, 0, 0, 4, 0, 0, 0, 6]);

  // --- Plane 2A: Standing Couple (cover, quote, event) ---
  const coupleStandOpacity = lerpKeyframes(p, [1, 1, 0, 0, 0.18, 0.96, 0, 0, 0, 0, 0]);
  const coupleStandScale = lerpKeyframes(p, [0.84, 1.04, 1.32, 1.32, 0.9, 0.96, 0.72, 0.7, 0.7, 0.7, 0.7]);
  const coupleStandY = lerpKeyframes(p, [-4, -12, 8, 8, 22, 18, 38, 42, 42, 42, 42]);

  // --- Plane 2B: Solo Bride — Nurul (scene 2: pans in from right to left side) ---
  const brideOpacity = lerpKeyframes(p, [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  const brideX = lerpKeyframes(p, [28, 14, -28, -68, -72, -72, -72, -72, -72, -72, -72]);
  const brideScale = lerpKeyframes(p, [0.9, 0.94, 1.04, 0.96, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9]);

  // --- Plane 2C: Solo Groom — Ferry (scene 3: pans in from right after Bride) ---
  const groomOpacity = lerpKeyframes(p, [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  const groomX = lerpKeyframes(p, [72, 72, 68, 27, 58, 72, 72, 72, 72, 72, 72]);
  const groomScale = lerpKeyframes(p, [0.9, 0.9, 0.96, 1.04, 0.92, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9]);

  // --- Plane 2D: Seated Couple (location scene 6 & closing scene 10) ---
  const seatedOpacity = lerpKeyframes(p, [0, 0, 0, 0, 0, 0, 1, 0.16, 0.12, 0.16, 1]);
  const seatedScale = lerpKeyframes(p, [0.7, 0.7, 0.7, 0.7, 0.7, 0.8, 0.9, 0.86, 0.84, 0.84, 1.05]);
  const seatedY = lerpKeyframes(p, [26, 26, 26, 26, 26, 22, 1, 18, 20, 20, 6]);

  // --- Plane 3A: Open Gebyok Gate (pagar) — camera ZOOMS THROUGH transparent doorway between scene 1 -> 2! ---
  const gateScale = lerpKeyframes(p, [1.0, 1.24, 2.55, 2.8, 1.5, 1.2, 2.2, 1.6, 1.6, 1.6, 2.3]);
  const gateOpacity = lerpKeyframes(p, [1, 0.98, 0, 0, 0, 0.76, 0, 0, 0, 0, 0]);
  const gateY = lerpKeyframes(p, [3, -2, -16, -18, 6, 4, 48, 48, 48, 48, 48]);

  // --- Plane 3B: Side Carved Pillars (hiasan-dinding left & right) ---
  const pillarSpread = lerpKeyframes(p, [0, 8, 36, 36, 4, 6, 24, 12, 14, 12, 18]);
  const pillarOpacity = lerpKeyframes(p, [0.95, 0.88, 0.25, 0.25, 0.78, 0.85, 0.45, 0.62, 0.55, 0.62, 0.6]);

  // --- Plane 4: Foreground Parting Floral Bouquets (signature Canva opening foliage push!) ---
  const coverPartExtra = lerpKeyframes(p, [0, 26, 44, 44, 30, 22, 26, 34, 36, 34, 20]);
  const bushOutX = gateOpenFactor * 14 + coverPartExtra;
  const bushScale = lerpKeyframes(p, [1.06, 1.28, 1.45, 1.45, 1.1, 1.12, 1.08, 1.15, 1.15, 1.15, 1.05]);
  const bushOpacity = lerpKeyframes(p, [0.98, 0.72, 0.22, 0.22, 0.65, 0.8, 0.88, 0.52, 0.48, 0.55, 0.92]);

  // Top garland drops in subtly for framing
  const topGarlandY = lerpKeyframes(p, [-6, -12, -26, -26, -8, -4, -18, -14, -14, -12, -10]);
  const topGarlandOpacity = lerpKeyframes(p, [0.96, 0.85, 0.35, 0.35, 0.82, 0.92, 0.55, 0.68, 0.65, 0.72, 0.75]);

  // Bottom center floral basket appears softly in location & closing
  const basketOpacity = lerpKeyframes(p, [0, 0, 0.25, 0.25, 0, 0.35, 0.95, 0, 0, 0.2, 0.98]);
  const basketY = lerpKeyframes(p, [30, 30, 24, 24, 30, 18, 0, 30, 30, 22, -2]);

  // Soft vertical atmospheric contrast veil for readability on text-heavy sections (story, gallery, rsvp, gift)
  const readingScrim = lerpKeyframes(p, [0.06, 0.14, 0.08, 0.08, 0.42, 0.18, 0.08, 0.5, 0.56, 0.5, 0.08]);

  const creatureAnimClass = reducedMotion
    ? ''
    : isMalam
      ? 'animate-firefly'
      : 'animate-butterfly';

  const swayClass = reducedMotion ? '' : 'animate-floral-sway';

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Plane 0: Sky Backdrop (Siang pastel clouds / Malam Midnight Batik Lantern Garden) */}
      <div
        className="absolute inset-[-6%] will-change-transform"
        style={{
          transform: `translate3d(${skyX}%, ${skyY}%, 0) scale(${skyScale})`,
          transition: reducedMotion ? 'opacity 300ms ease' : undefined,
        }}
      >
        <img
          src={assets.langit}
          alt=""
          className="h-full w-full object-cover transition-opacity duration-700"
          fetchPriority="high"
        />
      </div>

      {/* Subtle ambient sparkles / firefly bokeh */}
      {!reducedMotion ? (
        <div className="absolute inset-0 overflow-hidden">
          {[
            { left: '14%', top: '22%', size: 5, delay: '0s', dur: '5.5s' },
            { left: '82%', top: '18%', size: 4, delay: '1.1s', dur: '6.2s' },
            { left: '26%', top: '58%', size: 6, delay: '2.2s', dur: '4.8s' },
            { left: '74%', top: '46%', size: 4, delay: '0.6s', dur: '5.8s' },
            { left: '48%', top: '28%', size: 3, delay: '1.8s', dur: '6.8s' },
            { left: '88%', top: '68%', size: 5, delay: '2.9s', dur: '5.1s' },
            { left: '12%', top: '76%', size: 4, delay: '1.5s', dur: '6.0s' },
            { left: '62%', top: '78%', size: 5, delay: '0.3s', dur: '5.4s' },
          ].map((dot, idx) => (
            <span
              key={idx}
              className="animate-mote absolute rounded-full"
              style={{
                left: dot.left,
                top: dot.top,
                width: dot.size,
                height: dot.size,
                animationDelay: dot.delay,
                animationDuration: dot.dur,
                background: isMalam
                  ? 'radial-gradient(circle, rgba(255,224,130,0.95) 0%, rgba(255,180,60,0) 75%)'
                  : 'radial-gradient(circle, rgba(255,250,235,0.95) 0%, rgba(244,205,176,0) 75%)',
                boxShadow: isMalam ? '0 0 12px 3px rgba(255, 206, 98, 0.55)' : '0 0 8px 1px rgba(255, 240, 210, 0.6)',
              }}
            />
          ))}
        </div>
      ) : null}

      {/* Soft sunlit / lantern radial aura behind altar */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          background: isMalam
            ? 'radial-gradient(circle at 50% 48%, rgba(226, 168, 76, 0.22) 0%, rgba(114, 24, 34, 0.14) 38%, rgba(9, 13, 29, 0.42) 82%)'
            : 'radial-gradient(circle at 50% 44%, rgba(255, 250, 244, 0.72) 0%, rgba(255, 236, 224, 0.22) 48%, rgba(235, 210, 198, 0.18) 100%)',
        }}
      />

      {/* Plane 1: Altar Pelaminan (Joglo/Gebyok) */}
      <div
        className="absolute inset-x-0 bottom-[10%] flex items-end justify-center will-change-transform"
        style={{
          opacity: altarOpacity,
          transform: `translate3d(${altarX}%, ${altarY}%, 0) scale(${altarScale})`,
        }}
      >
        <img
          src={assets.altar}
          alt=""
          className="h-auto w-[96%] max-w-[440px] object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.22)]"
        />
      </div>

      {/* Plane 1B: Payung Agung umbrellas flanking the inner pendopo */}
      <div
        className="absolute inset-x-0 bottom-[26%] flex items-end justify-between px-1 will-change-transform"
        style={{
          opacity: payungOpacity,
          transform: `translate3d(${payungSpread}%, 0, 0)`,
        }}
      >
        <img
          src={assets.florals.payungL}
          alt=""
          className="h-auto w-[22%] -translate-x-2 object-contain opacity-90"
        />
        <img
          src={assets.florals.payungR}
          alt=""
          className="h-auto w-[22%] translate-x-2 object-contain opacity-90"
        />
      </div>

      {/* Plane 1C: Pendopo Curved Stairs (soft bottom mask fade so malam edge blends seamlessly) */}
      <div
        className="absolute inset-x-[-6%] bottom-[-2%] flex items-end justify-center will-change-transform"
        style={{
          opacity: stairsOpacity,
          transform: `translate3d(${stairsX}%, ${stairsY}%, 0) scale(${stairsScale})`,
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 16%, black 80%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 16%, black 80%, transparent 100%)',
        }}
      >
        <img
          src={assets.tanggaPendopo}
          alt=""
          className="h-auto w-full object-contain"
        />
      </div>

      {/* Plane 2A: Standing Couple (framed through open pagar doorway on cover/quote & event) */}
      <div
        className="absolute inset-x-0 bottom-[20%] flex h-[38%] max-h-[340px] items-end justify-center will-change-transform"
        style={{
          opacity: coupleStandOpacity,
          transform: `translate3d(0, ${coupleStandY}%, 0) scale(${coupleStandScale})`,
        }}
      >
        <img
          src={assets.calonPengantin}
          alt=""
          className="h-full w-auto object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.2)]"
        />
      </div>

      {/* Plane 2B: Solo Bride — Nurul (pan right focus in scene 2) */}
      <div
        className="absolute inset-x-0 bottom-[11%] flex h-[57%] max-h-[500px] items-end justify-center will-change-transform"
        style={{
          opacity: brideOpacity,
          transform: `translate3d(${brideX}%, 0, 0) scale(${brideScale})`,
        }}
      >
        <img
          src={assets.calonPengantinWanita}
          alt=""
          className="h-full w-auto object-contain drop-shadow-[0_16px_28px_rgba(0,0,0,0.28)]"
        />
      </div>

      {/* Plane 2C: Solo Groom — Ferry (pan left focus in scene 3) */}
      <div
        className="absolute inset-x-0 bottom-[11%] flex h-[57%] max-h-[500px] items-end justify-center will-change-transform"
        style={{
          opacity: groomOpacity,
          transform: `translate3d(${groomX}%, 0, 0) scale(${groomScale})`,
        }}
      >
        <img
          src={assets.calonPengantinPria}
          alt=""
          className="h-full w-auto object-contain drop-shadow-[0_16px_28px_rgba(0,0,0,0.28)]"
        />
      </div>

      {/* Plane 2D: Seated Couple on Pelaminan Bench (location scene 6 & closing scene 10) */}
      <div
        className="absolute inset-x-0 bottom-[17%] flex h-[37%] max-h-[330px] items-end justify-center will-change-transform"
        style={{
          opacity: seatedOpacity,
          transform: `translate3d(0, ${seatedY}%, 0) scale(${seatedScale})`,
        }}
      >
        <img
          src={assets.calonPengantinDuduk}
          alt=""
          className="h-full w-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.3)]"
        />
      </div>

      {/* Plane 3A: Open Carved Gebyok Gate (pagar — 100% transparent center doorway!) */}
      <div
        className="absolute inset-x-[-6%] bottom-[15%] flex items-end justify-center will-change-transform"
        style={{
          opacity: gateOpacity,
          transform: `translate3d(0, ${gateY}%, 0) scale(${gateScale})`,
          transformOrigin: '50% 62%',
        }}
      >
        <img
          src={assets.pagar}
          alt=""
          className="h-auto w-[104%] max-w-[490px] object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]"
          fetchPriority="high"
        />
      </div>

      {/* Plane 3B: Left & Right Carved Floral Pillars (hiasan-dinding) */}
      <div
        className="absolute inset-y-0 left-[-11%] flex items-center will-change-transform"
        style={{
          opacity: pillarOpacity,
          transform: `translate3d(${-pillarSpread}%, 2%, 0)`,
        }}
      >
        <img
          src={assets.pillarLeft}
          alt=""
          className="h-[74%] w-auto object-contain drop-shadow-[4px_8px_16px_rgba(0,0,0,0.18)]"
        />
      </div>
      <div
        className="absolute inset-y-0 right-[-11%] flex items-center will-change-transform"
        style={{
          opacity: pillarOpacity,
          transform: `translate3d(${pillarSpread}%, 2%, 0)`,
        }}
      >
        <img
          src={assets.pillarRight}
          alt=""
          className="h-[74%] w-auto object-contain drop-shadow-[-4px_8px_16px_rgba(0,0,0,0.18)]"
        />
      </div>

      {/* Plane 4A: Top Corner Garlands, Melati & Archway Floral Crest */}
      <div
        className="absolute inset-x-0 top-0 flex justify-between will-change-transform"
        style={{
          opacity: topGarlandOpacity,
          transform: `translate3d(0, ${topGarlandY}%, 0)`,
        }}
      >
        <img
          src={assets.florals.cornerTl}
          alt=""
          className={`h-auto w-[36%] -translate-x-3 -translate-y-2 object-contain ${swayClass}`}
        />
        <img
          src={assets.florals.cornerTr}
          alt=""
          className={`h-auto w-[36%] translate-x-3 -translate-y-2 object-contain ${swayClass}`}
          style={{ animationDelay: '1.2s' }}
        />
      </div>
      <div
        className="absolute inset-x-0 top-[-1%] flex justify-center will-change-transform"
        style={{
          opacity: topGarlandOpacity * 0.92,
          transform: `translate3d(0, ${topGarlandY * 1.2}%, 0)`,
        }}
      >
        <img
          src={assets.florals.garlandLg}
          alt=""
          className="h-auto w-[68%] max-w-[310px] object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.16)]"
        />
      </div>

      {/* Hanging Melati Strands */}
      <img
        src={assets.florals.melatiL}
        alt=""
        className={`absolute left-1 top-[14%] h-auto w-[14%] object-contain will-change-transform ${swayClass}`}
        style={{
          opacity: topGarlandOpacity * 0.85,
          transform: `translate3d(${-pillarSpread * 0.8}%, 0, 0)`,
          animationDelay: '0.6s',
        }}
      />
      <img
        src={assets.florals.melatiR}
        alt=""
        className={`absolute right-1 top-[14%] h-auto w-[14%] object-contain will-change-transform ${swayClass}`}
        style={{
          opacity: topGarlandOpacity * 0.85,
          transform: `translate3d(${pillarSpread * 0.8}%, 0, 0)`,
          animationDelay: '1.7s',
        }}
      />

      {/* Plane 4B: Foreground Opening Floral Clusters (part left & right on opening!) */}
      <div
        className="absolute bottom-[-2%] left-[-12%] w-[56%] will-change-transform transition-transform duration-700 ease-out"
        style={{
          opacity: bushOpacity,
          transform: `translate3d(${-bushOutX}%, 0, 0) scale(${bushScale})`,
        }}
      >
        <img
          src={assets.florals.clusterL}
          alt=""
          className="h-auto w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.26)]"
        />
      </div>
      <div
        className="absolute bottom-[-2%] right-[-12%] w-[56%] will-change-transform transition-transform duration-700 ease-out"
        style={{
          opacity: bushOpacity,
          transform: `translate3d(${bushOutX}%, 0, 0) scale(${bushScale})`,
        }}
      >
        <img
          src={assets.florals.clusterR}
          alt=""
          className="h-auto w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.26)]"
        />
      </div>

      {/* Bottom Center Flower Basket (Location & Closing courtyard foreground) */}
      <div
        className="absolute inset-x-0 bottom-[7%] flex justify-center will-change-transform"
        style={{
          opacity: basketOpacity,
          transform: `translate3d(0, ${basketY}%, 0)`,
        }}
      >
        <img
          src={assets.florals.basket}
          alt=""
          className="h-auto w-[34%] max-w-[155px] object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.28)]"
        />
      </div>

      {/* Plane 4C: 5 Isolated Floating Creatures — Kupu-Kupu (Siang) / Glowing Kunang-Kunang (Malam) */}
      <img
        src={assets.creatures.tl}
        alt=""
        className={`absolute left-[6%] top-[24%] w-[15%] max-w-[66px] object-contain will-change-transform ${creatureAnimClass}`}
        style={{
          transform: `translate3d(${Math.sin(p * 0.9) * 14}px, ${-p * 6}px, 0) rotate(-14deg)`,
          animationDelay: '0s',
          opacity: isMalam ? 0.96 : 0.9,
        }}
      />
      <img
        src={assets.creatures.tr}
        alt=""
        className={`absolute right-[6%] top-[29%] w-[14%] max-w-[62px] object-contain will-change-transform ${creatureAnimClass}`}
        style={{
          transform: `translate3d(${Math.cos(p * 0.85) * 16}px, ${Math.sin(p * 0.7) * 14}px, 0) rotate(12deg)`,
          animationDelay: '1.1s',
          opacity: isMalam ? 0.95 : 0.88,
        }}
      />
      <img
        src={assets.creatures.center}
        alt=""
        className={`absolute right-[12%] top-[17%] w-[12%] max-w-[54px] object-contain will-change-transform ${creatureAnimClass}`}
        style={{
          transform: `translate3d(${lerpKeyframes(p, [0, -10, 4, -46, -12, 8, -22, -4, -18, 10, -8])}px, ${lerpKeyframes(p, [0, 12, 6, 18, -8, 16, 4, 24, 14, 10, -6])}px, 0) rotate(${lerpKeyframes(p, [8, -10, -16, 14, 6, -8, 12, 4, -6, 10, -8])}deg)`,
          animationDelay: '2.1s',
          opacity: lerpKeyframes(p, [0.85, 0.9, 0.95, 0.95, 0.55, 0.9, 0.95, 0.45, 0.4, 0.55, 1]),
        }}
      />
      <img
        src={assets.creatures.bl}
        alt=""
        className={`absolute bottom-[25%] left-[5%] w-[14%] max-w-[60px] object-contain will-change-transform ${creatureAnimClass}`}
        style={{
          transform: `translate3d(${Math.cos(p * 1.1) * 12}px, ${Math.sin(p * 0.9) * -14}px, 0) rotate(16deg)`,
          animationDelay: '0.7s',
          opacity: lerpKeyframes(p, [0.9, 0.85, 0.55, 0.85, 0.4, 0.82, 0.92, 0.35, 0.3, 0.45, 0.96]),
        }}
      />
      <img
        src={assets.creatures.br}
        alt=""
        className={`absolute bottom-[22%] right-[6%] w-[15%] max-w-[64px] object-contain will-change-transform ${creatureAnimClass}`}
        style={{
          transform: `translate3d(${Math.sin(p * 1.05) * -14}px, ${Math.cos(p * 0.8) * 12}px, 0) rotate(-12deg)`,
          animationDelay: '1.6s',
          opacity: lerpKeyframes(p, [0.92, 0.88, 0.88, 0.55, 0.4, 0.85, 0.94, 0.35, 0.3, 0.45, 0.98]),
        }}
      />

      {/* Reading contrast veil (increases softly on dense interactive scenes like Gallery/RSVP/Gift) */}
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{
          opacity: readingScrim,
          background: isMalam
            ? 'linear-gradient(to bottom, rgba(10,14,30,0.88) 0%, rgba(12,16,34,0.82) 50%, rgba(10,13,26,0.92) 100%)'
            : 'linear-gradient(to bottom, rgba(253,247,240,0.86) 0%, rgba(255,250,245,0.78) 50%, rgba(250,240,232,0.88) 100%)',
        }}
      />

      {/* Gentle bottom vignette behind BottomNav */}
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{
          background: isMalam
            ? 'linear-gradient(to top, rgba(8,11,24,0.88) 0%, rgba(8,11,24,0) 100%)'
            : 'linear-gradient(to top, rgba(252,245,238,0.86) 0%, rgba(252,245,238,0) 100%)',
        }}
      />
    </div>
  );
}
