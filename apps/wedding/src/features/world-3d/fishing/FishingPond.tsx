'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, NIGHT_PALETTE } from '../palette';
import { worldRuntime } from '../store';
import type { FishingPondPlacement } from './ponds';

const DAY_WATER = new THREE.Color('#79AEBF');
const NIGHT_WATER = new THREE.Color('#12294A');
const FISH_COLORS = ['#F2956B', '#FAF2E6', '#9AA5A8', '#F5C469'];

/** Small round stone-edged fishing pond with reeds, lilies, a bait bucket and fish circling below */
export function FishingPond({
  pond,
  seed,
  onInteract,
}: {
  pond: FishingPondPlacement;
  seed: number;
  onInteract: () => void;
}) {
  const waterRef = useRef<THREE.MeshStandardMaterial>(null);
  const stonesRef = useRef<THREE.InstancedMesh>(null);
  const fishRefs = useRef<Array<THREE.Group | null>>([]);
  const r = pond.radius;

  const stones = useMemo(() => {
    const count = Math.round(r * 18);
    const dummy = new THREE.Object3D();
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + seed * 0.37;
      const wobble = 0.05 * Math.sin(i * 2.3 + seed);
      dummy.position.set(Math.cos(a) * (r + 0.1 + wobble), 0.07, Math.sin(a) * (r + 0.1 + wobble));
      dummy.rotation.set(0, a + i, 0);
      const s = 0.13 + ((i * 7 + seed) % 5) * 0.025;
      dummy.scale.set(s * 1.3, s * 0.7, s);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    });
  }, [r, seed]);

  useEffect(() => {
    const mesh = stonesRef.current;
    if (!mesh) return;
    stones.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [stones]);

  const fish = useMemo(
    () =>
      [0, 1, 2].map((i) => ({
        orbit: r * (0.35 + i * 0.17),
        speed: 0.35 + i * 0.12,
        phase: seed + i * 2.1,
        color: FISH_COLORS[(seed + i) % FISH_COLORS.length]!,
        dir: i % 2 === 0 ? 1 : -1,
      })),
    [r, seed],
  );

  useFrame(() => {
    const nf = worldRuntime.nightFactor;
    if (waterRef.current) {
      waterRef.current.color.lerpColors(DAY_WATER, NIGHT_WATER, nf);
      waterRef.current.emissiveIntensity = 0.03 + nf * 0.3;
    }
    const t = worldRuntime.elapsed;
    fish.forEach((f, i) => {
      const g = fishRefs.current[i];
      if (!g) return;
      const u = t * f.speed * f.dir + f.phase;
      g.position.set(Math.cos(u) * f.orbit, 0.012, Math.sin(u) * f.orbit);
      g.rotation.y = -u - (f.dir > 0 ? 0 : Math.PI);
    });
  });

  const reeds: Array<[number, number, number]> = [
    [Math.cos(seed) * (r + 0.28), 0, Math.sin(seed) * (r + 0.28)],
    [Math.cos(seed + 0.35) * (r + 0.3), 0, Math.sin(seed + 0.35) * (r + 0.3)],
    [Math.cos(seed + 3.4) * (r + 0.26), 0, Math.sin(seed + 3.4) * (r + 0.26)],
  ];

  return (
    <group
      name={`FishingPond-${pond.id}`}
      position={[pond.x, 0.02, pond.z]}
      onClick={(e) => {
        e.stopPropagation();
        onInteract();
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Water */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <circleGeometry args={[r, 32]} />
        <meshStandardMaterial
          ref={waterRef}
          color="#79AEBF"
          emissive={NIGHT_PALETTE.lanternGold}
          emissiveIntensity={0.03}
          roughness={0.14}
          metalness={0.36}
        />
      </mesh>
      {/* Darker deep centre */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
        <circleGeometry args={[r * 0.55, 24]} />
        <meshBasicMaterial color="#1F4256" transparent opacity={0.16} depthWrite={false} />
      </mesh>

      <instancedMesh ref={stonesRef} args={[undefined, undefined, stones.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#B3A693" roughness={0.88} />
      </instancedMesh>

      {/* Lily pads */}
      {[0.6, 2.4, 4.3].map((a, i) => (
        <group key={a} position={[Math.cos(a + seed) * r * 0.62, 0.022, Math.sin(a + seed) * r * 0.62]}>
          <mesh rotation={[-Math.PI / 2, 0, a * 2]}>
            <circleGeometry args={[0.17, 12, 0, Math.PI * 1.8]} />
            <meshStandardMaterial color={DAY_PALETTE.sageRich} roughness={0.74} />
          </mesh>
          {i === 1 ? (
            <mesh position={[0, 0.04, 0]}>
              <dodecahedronGeometry args={[0.06, 0]} />
              <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.6} />
            </mesh>
          ) : null}
        </group>
      ))}

      {/* Fish circling below the surface */}
      {fish.map((f, i) => (
        <group
          key={i}
          ref={(el) => {
            fishRefs.current[i] = el;
          }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.7, 1, 0.55]}>
            <capsuleGeometry args={[0.04, 0.12, 4, 8]} />
            <meshStandardMaterial color={f.color} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Reeds */}
      {reeds.map(([x, , z], i) => (
        <group key={i} position={[x, 0, z]}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[(k - 1) * 0.05, 0.22 + k * 0.03, (k % 2) * 0.04]} rotation={[0, 0, (k - 1) * 0.12]}>
              <cylinderGeometry args={[0.012, 0.016, 0.44 + k * 0.06, 5]} />
              <meshStandardMaterial color={DAY_PALETTE.sageDark} roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[0, 0.5, 0.04]}>
            <capsuleGeometry args={[0.025, 0.08, 3, 6]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Bait bucket on the bank */}
      <group position={[Math.cos(seed + 1.6) * (r + 0.42), 0, Math.sin(seed + 1.6) * (r + 0.42)]}>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.08, 0.2, 10]} />
          <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.2, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.1, 0.008, 4, 14, Math.PI]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}
