'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { worldRuntime } from '../store';

export interface ButterflySystemProps {
  count?: number;
}

interface ButterflySeed {
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  flapSpeed: number;
  phase: number;
  scale: number;
  color: string;
}

const ANCHORS: Array<[number, number, number]> = [
  [-2.4, 1.35, 6.4],
  [2.5, 1.55, 6.2],
  [0, 1.25, -0.8],
  [-3.8, 1.45, 2.2],
  [3.8, 1.5, 2.2],
  [-4.4, 1.5, -2.9],
  [4.4, 1.4, -2.9],
  [-1.5, 2.9, 4.1],
  [1.6, 3.0, 4.1],
  [5.4, 1.75, -0.8],
  [-5.4, 1.65, -0.8],
  [0.2, 2.3, -4.6],
];

const WING_COLORS = [
  DAY_PALETTE.blushPink,
  '#FBF1E4',
  '#F2CCC4',
  DAY_PALETTE.goldBright,
  '#EBC5B9',
];

/**
 * Daytime-only animated 3D butterfly flock with articulated flapping wings
 * gliding in graceful figure-eight loops near flowers, Janur Kuning, and the lotus basin.
 * Smoothly shrinks & vanishes during transitions into Night Mode (Ratri Kencana).
 */
export function ButterflySystem({ count = 12 }: ButterflySystemProps) {
  const containerRef = useRef<THREE.Group>(null);
  const itemsRef = useRef<Array<THREE.Group | null>>([]);
  const leftWingsRef = useRef<Array<THREE.Mesh | null>>([]);
  const rightWingsRef = useRef<Array<THREE.Mesh | null>>([]);

  // Sculpted butterfly single-side wing shape (forewing + rounded hindwing)
  const wingGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.06, 0.14, 0.22, 0.16, 0.2, 0.03);
    s.bezierCurveTo(0.18, -0.02, 0.1, -0.02, 0.14, -0.07);
    s.bezierCurveTo(0.16, -0.14, 0.05, -0.16, 0, -0.05);
    s.closePath();
    const g = new THREE.ShapeGeometry(s, 6);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  useEffect(() => () => wingGeo.dispose(), [wingGeo]);

  const seeds = useMemo<ButterflySeed[]>(() => {
    let s = 3301;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return Array.from({ length: count }, (_, i) => {
      const [ax, ay, az] = ANCHORS[i % ANCHORS.length]!;
      return {
        anchorX: ax + (rand() - 0.5) * 0.8,
        anchorY: ay + (rand() - 0.5) * 0.45,
        anchorZ: az + (rand() - 0.5) * 0.8,
        radiusX: 0.7 + rand() * 0.85,
        radiusZ: 0.65 + rand() * 0.8,
        speed: 0.55 + rand() * 0.45,
        flapSpeed: 10 + rand() * 5,
        phase: rand() * Math.PI * 2,
        scale: 0.55 + rand() * 0.32,
        color: WING_COLORS[i % WING_COLORS.length]!,
      };
    });
  }, [count]);

  useFrame(() => {
    const dayVis = Math.max(0, 1 - worldRuntime.nightFactor * 1.45);
    if (containerRef.current) {
      containerRef.current.visible = dayVis > 0.02;
    }
    if (dayVis <= 0.02) return;

    const t = worldRuntime.elapsed;
    for (let i = 0; i < seeds.length; i++) {
      const b = seeds[i]!;
      const g = itemsRef.current[i];
      if (!g) continue;

      const u = t * b.speed + b.phase;
      const x = b.anchorX + Math.sin(u) * b.radiusX;
      const z = b.anchorZ + Math.sin(u * 2) * b.radiusZ * 0.55;
      const y = b.anchorY + Math.sin(u * 2.7 + 0.6) * 0.24;

      const dx = Math.cos(u) * b.radiusX;
      const dz = Math.cos(u * 2) * 2 * b.radiusZ * 0.55;

      g.position.set(x, y, z);
      g.rotation.y = Math.atan2(dx, dz);
      g.rotation.x = 0.14 + Math.sin(u * 2.7) * 0.12;
      const sc = b.scale * dayVis;
      g.scale.set(sc, sc, sc);

      const flap = Math.sin(t * b.flapSpeed + b.phase) * 0.92 + 0.12;
      const lw = leftWingsRef.current[i];
      const rw = rightWingsRef.current[i];
      if (rw) rw.rotation.z = flap;
      if (lw) lw.rotation.z = -flap;
    }
  });

  return (
    <group ref={containerRef} name="ButterflySystem">
      {seeds.map((b, i) => (
        <group
          key={i}
          ref={(el) => {
            itemsRef.current[i] = el;
          }}
        >
          {/* Slender body */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.014, 0.08, 4, 6]} />
            <meshStandardMaterial color="#6A4D3E" roughness={0.7} />
          </mesh>
          {/* Right wing */}
          <mesh
            ref={(el) => {
              rightWingsRef.current[i] = el;
            }}
            geometry={wingGeo}
          >
            <meshStandardMaterial
              color={b.color}
              roughness={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Mirrored left wing */}
          <mesh
            ref={(el) => {
              leftWingsRef.current[i] = el;
            }}
            geometry={wingGeo}
            scale={[-1, 1, 1]}
          >
            <meshStandardMaterial
              color={b.color}
              roughness={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
