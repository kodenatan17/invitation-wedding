'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, NIGHT_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { worldRuntime } from '../store';

export interface LanternProps {
  position?: [number, number, number];
  /** 'post' stands along garden pathways; 'hanging' suspends from eaves/portals; 'bollard' tops low stone piers */
  variant?: 'post' | 'hanging' | 'bollard';
  /** Enables a real local warm pointLight on key hero lanterns to keep WebGL shader cost fast */
  withPointLight?: boolean;
  lightIntensity?: number;
  lightDistance?: number;
  scale?: number;
}

/**
 * Handcrafted Javanese brass & frosted-glass lantern (lampu pendopo / taman).
 * Smoothly warms into glowing golden illumination with delicate organic flicker at night.
 */
export function Lantern({
  position = [0, 0, 0],
  variant = 'post',
  withPointLight = false,
  lightIntensity = 5.5,
  lightDistance = 7.5,
  scale = 1,
}: LanternProps) {
  const textures = useWorldTextures();
  const glassMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const spriteMatRef = useRef<THREE.SpriteMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const phase = useMemo(
    () => (position[0] * 3.1 + position[2] * 2.7 + position[1] * 1.9) % (Math.PI * 2),
    [position],
  );

  const headY = variant === 'post' ? 1.08 : variant === 'bollard' ? 0.34 : -0.34;

  useFrame(() => {
    const nf = worldRuntime.nightFactor;
    const t = worldRuntime.elapsed;
    // Gentle warm candle-like flicker (stronger at night)
    const flicker =
      1 + (Math.sin(t * 5.2 + phase) * 0.045 + Math.sin(t * 8.7 + phase * 1.7) * 0.03) * nf;

    if (glassMatRef.current) {
      // Values > 1.0 trigger subtle selective mipmap Bloom in Night Mode
      glassMatRef.current.emissiveIntensity = (0.12 + nf * 2.15) * flicker;
    }
    if (spriteMatRef.current) {
      spriteMatRef.current.opacity = nf * 0.62 * flicker;
    }
    if (lightRef.current) {
      lightRef.current.intensity = nf * lightIntensity * flicker;
    }
  });

  const lanternHead = (
    <group position={[0, headY, 0]}>
      {/* Lower antique bronze saucer */}
      <mesh position={[0, -0.14, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.09, 0.06, 6]} />
        <meshStandardMaterial color={NIGHT_PALETTE.antiqueBronze} roughness={0.4} metalness={0.62} />
      </mesh>

      {/* Warm frosted lantern glass core */}
      <mesh>
        <cylinderGeometry args={[0.12, 0.1, 0.24, 6]} />
        <meshStandardMaterial
          ref={glassMatRef}
          color="#FFF3D6"
          emissive={NIGHT_PALETTE.lanternGold}
          emissiveIntensity={0.12}
          toneMapped={false}
          roughness={0.25}
          metalness={0.0}
        />
      </mesh>

      {/* Delicate bronze corner ribs */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.122, 0, Math.sin(a) * 0.122]}>
            <boxGeometry args={[0.018, 0.25, 0.018]} />
            <meshStandardMaterial color="#593F28" roughness={0.45} metalness={0.68} />
          </mesh>
        );
      })}

      {/* Tiered mini-Joglo lantern hood */}
      <mesh position={[0, 0.155, 0]} castShadow>
        <coneGeometry args={[0.21, 0.12, 6]} />
        <meshStandardMaterial color="#5A3F29" roughness={0.42} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.235, 0]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.3} metalness={0.72} />
      </mesh>

      {/* Additive soft radial glow halo (works even when postprocessing is off on low quality) */}
      <sprite scale={[1.25, 1.25, 1]}>
        <spriteMaterial
          ref={spriteMatRef}
          map={textures.glowSprite}
          color={NIGHT_PALETTE.lanternWarm}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      {withPointLight ? (
        <pointLight
          ref={lightRef}
          color={NIGHT_PALETTE.lanternGold}
          intensity={0}
          distance={lightDistance}
          decay={2}
        />
      ) : null}
    </group>
  );

  return (
    <group position={position} scale={scale} name="Lantern">
      {variant === 'post' ? (
        <group>
          {/* Carved stone base */}
          <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.17, 0.22, 0.14, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.stoneDark} roughness={0.86} />
          </mesh>
          {/* Turned teak & brass lamp post */}
          <mesh position={[0, 0.52, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.08, 0.78, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.62} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.88, 0]}>
            <cylinderGeometry args={[0.1, 0.06, 0.08, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.62} />
          </mesh>
        </group>
      ) : null}

      {variant === 'bollard' ? (
        <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 0.18, 0.3]} />
          <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.88} />
        </mesh>
      ) : null}

      {variant === 'hanging' ? (
        <mesh position={[0, -0.07, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.24, 6]} />
          <meshStandardMaterial color={NIGHT_PALETTE.antiqueBronze} roughness={0.4} metalness={0.7} />
        </mesh>
      ) : null}

      {lanternHead}
    </group>
  );
}
