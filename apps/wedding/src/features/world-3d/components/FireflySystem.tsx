'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NIGHT_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { worldRuntime } from '../store';

const FIREFLY_CORE_COLOR = new THREE.Color(2.4, 1.95, 0.95);

export interface FireflySystemProps {
  count?: number;
}

interface FireflySeed {
  baseX: number;
  baseY: number;
  baseZ: number;
  ampX: number;
  ampY: number;
  ampZ: number;
  freq1: number;
  freq2: number;
  pulseFreq: number;
  phase: number;
  size: number;
}

/**
 * Nighttime-only glowing golden fireflies (kunang-kunang) with gentle irregular wandering paths
 * and soft staggered bioluminescent pulsing.
 * Uses instanced emissive cores (triggers subtle bloom) paired with soft additive halo sprites.
 */
export function FireflySystem({ count = 34 }: FireflySystemProps) {
  const textures = useWorldTextures();
  const groupRef = useRef<THREE.Group>(null);
  const coreInstRef = useRef<THREE.InstancedMesh>(null);
  const haloRefs = useRef<Array<THREE.Sprite | null>>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo<FireflySeed[]>(() => {
    let s = 7079;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return Array.from({ length: count }, () => ({
      baseX: (rand() - 0.5) * 15.6,
      baseY: 0.65 + rand() * 3.1,
      baseZ: -5.4 + rand() * 13.6,
      ampX: 0.55 + rand() * 1.15,
      ampY: 0.25 + rand() * 0.55,
      ampZ: 0.55 + rand() * 1.15,
      freq1: 0.38 + rand() * 0.44,
      freq2: 0.72 + rand() * 0.55,
      pulseFreq: 1.6 + rand() * 2.1,
      phase: rand() * Math.PI * 2,
      size: 0.036 + rand() * 0.026,
    }));
  }, [count]);

  useFrame(() => {
    const nf = worldRuntime.nightFactor;
    const vis = Math.max(0, (nf - 0.18) / 0.82);

    if (groupRef.current) {
      groupRef.current.visible = vis > 0.02;
    }
    if (vis <= 0.02 || !coreInstRef.current) return;

    const t = worldRuntime.elapsed;
    for (let i = 0; i < seeds.length; i++) {
      const f = seeds[i]!;
      // Irregular multi-harmonic organic drift
      const x =
        f.baseX +
        Math.sin(t * f.freq1 + f.phase) * f.ampX +
        Math.cos(t * f.freq2 + f.phase * 1.7) * (f.ampX * 0.32);
      const y =
        f.baseY +
        Math.sin(t * (f.freq1 * 1.45) + f.phase * 0.8) * f.ampY +
        Math.sin(t * 0.45 + i) * 0.16;
      const z =
        f.baseZ +
        Math.cos(t * f.freq1 * 0.92 + f.phase * 1.2) * f.ampZ +
        Math.sin(t * f.freq2 * 0.8 + f.phase) * (f.ampZ * 0.28);

      // Smooth asymmetrical glow pulse (bright flash -> gentle linger -> dim)
      const wave = Math.sin(t * f.pulseFreq + f.phase * 2.3);
      const pulse = 0.22 + Math.pow(Math.max(0, wave * 0.5 + 0.5), 1.8) * 0.95;
      const coreSc = f.size * pulse * vis;

      dummy.position.set(x, y, z);
      dummy.scale.set(coreSc, coreSc, coreSc);
      dummy.updateMatrix();
      coreInstRef.current.setMatrixAt(i, dummy.matrix);

      const halo = haloRefs.current[i];
      if (halo) {
        halo.position.set(x, y, z);
        const hSc = (0.34 + f.size * 5) * pulse * vis;
        halo.scale.set(hSc, hSc, 1);
        (halo.material as THREE.SpriteMaterial).opacity = pulse * vis * 0.72;
      }
    }
    coreInstRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={groupRef} visible={false} name="FireflySystem">
      {/* Bright warm golden instanced cores (toneMapped=false triggers soft mipmap bloom) */}
      <instancedMesh ref={coreInstRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color={FIREFLY_CORE_COLOR} toneMapped={false} />
      </instancedMesh>

      {/* Soft additive radial halos */}
      {seeds.map((_, i) => (
        <sprite
          key={i}
          ref={(el) => {
            haloRefs.current[i] = el;
          }}
        >
          <spriteMaterial
            map={textures.glowSprite}
            color={NIGHT_PALETTE.lanternWarm}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      ))}
    </group>
  );
}
