'use client';

import { useMemo } from 'react';
import { DAY_PALETTE, DIORAMA_TONES, NIGHT_PALETTE } from '../palette';

export interface FloralArrangementProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  /** 'pot' sits in a carved terracotta/brass planter; 'cluster' mounts on arches/gates/easels */
  variant?: 'pot' | 'cluster' | 'bed';
  /** Restraint maroon blossom accents blended with blush & ivory */
  withMaroonAccent?: boolean;
  seed?: number;
}

/**
 * Handcrafted blush-pink, ivory, and sage botanical miniature floral arrangements.
 */
export function FloralArrangement({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  variant = 'cluster',
  withMaroonAccent = false,
  seed = 1,
}: FloralArrangementProps) {
  const { leaves, blooms } = useMemo(() => {
    let s = (seed * 9301 + 49297) % 233280;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };

    const leafCount = variant === 'bed' ? 12 : 8;
    const bloomCount = variant === 'bed' ? 11 : variant === 'pot' ? 9 : 7;

    const lItems = Array.from({ length: leafCount }, (_, i) => {
      const ang = (i / leafCount) * Math.PI * 2 + rand() * 0.35;
      const spread = variant === 'bed' ? 0.34 + rand() * 0.2 : 0.18 + rand() * 0.11;
      const y = variant === 'pot' ? 0.34 + rand() * 0.08 : 0.02 + rand() * 0.08;
      return {
        pos: [Math.cos(ang) * spread, y, Math.sin(ang) * spread] as [number, number, number],
        rot: [0.35 + rand() * 0.3, -ang, 0.2] as [number, number, number],
        sc: [0.13 + rand() * 0.06, 0.07, 0.1 + rand() * 0.035] as [number, number, number],
        color: i % 2 === 0 ? DIORAMA_TONES.leafMid : DIORAMA_TONES.leafDeep,
      };
    });

    const bloomColors = withMaroonAccent
      ? [DAY_PALETTE.ivory, DAY_PALETTE.blushPink, '#F7EFE4', DAY_PALETTE.blushDeep, NIGHT_PALETTE.restrainedMaroon]
      : [DAY_PALETTE.ivory, DAY_PALETTE.blushPink, '#FBF3E8', DAY_PALETTE.blushDeep, '#F2D3CB'];

    const bItems = Array.from({ length: bloomCount }, (_, i) => {
      const isCenter = i === 0;
      const ang = (i / Math.max(1, bloomCount - 1)) * Math.PI * 2 + rand() * 0.4;
      const rad = isCenter ? 0 : (variant === 'bed' ? 0.24 : 0.13) + rand() * (variant === 'bed' ? 0.22 : 0.1);
      const baseY = variant === 'pot' ? 0.42 : 0.07;
      const y = baseY + (isCenter ? 0.09 : rand() * 0.09);
      return {
        pos: [Math.cos(ang) * rad, y, Math.sin(ang) * rad] as [number, number, number],
        r: (isCenter ? 0.11 : 0.068 + rand() * 0.038) * (variant === 'bed' ? 1.15 : 1),
        color: bloomColors[i % bloomColors.length]!,
        hasGoldCore: i % 3 === 0,
      };
    });

    return { leaves: lItems, blooms: bItems };
  }, [variant, withMaroonAccent, seed]);

  return (
    <group position={position} rotation={rotation} scale={scale} name="FloralArrangement">
      {variant === 'pot' ? (
        <group>
          {/* Decorative Javanese carved terracotta & champagne-gold planter */}
          <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.2, 0.17, 0.08, 28]} />
            <meshStandardMaterial color={DIORAMA_TONES.gold} roughness={0.28} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.27, 0.18, 0.26, 28]} />
            <meshStandardMaterial color="#C4714B" roughness={0.6} metalness={0.02} />
          </mesh>
          <mesh position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.26, 0.038, 12, 32]} />
            <meshStandardMaterial color={DIORAMA_TONES.gold} roughness={0.28} metalness={0.8} />
          </mesh>
          <mesh position={[0, 0.31, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.04, 28]} />
            <meshStandardMaterial color="#594334" roughness={0.95} />
          </mesh>
        </group>
      ) : null}

      {/* Rounded botanical leaves */}
      {leaves.map((leaf, i) => (
        <mesh key={`l-${i}`} position={leaf.pos} rotation={leaf.rot} scale={leaf.sc} castShadow>
          <sphereGeometry args={[1, 18, 12]} />
          <meshStandardMaterial color={leaf.color} roughness={0.7} metalness={0} />
        </mesh>
      ))}

      {/* Sculpted layered clay-style roses & hydrangeas */}
      {blooms.map((bloom, i) => (
        <group key={`b-${i}`} position={bloom.pos}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[bloom.r, 20, 14]} />
            <meshStandardMaterial color={bloom.color} roughness={0.58} metalness={0} />
          </mesh>
          {bloom.hasGoldCore ? (
            <mesh position={[0, bloom.r * 0.72, 0]}>
              <sphereGeometry args={[bloom.r * 0.28, 10, 8]} />
              <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.45} />
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}
