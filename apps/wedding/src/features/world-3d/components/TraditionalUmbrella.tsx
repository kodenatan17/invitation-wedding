'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, NIGHT_PALETTE } from '../palette';
import { worldRuntime } from '../store';

export interface TraditionalUmbrellaProps {
  position?: [number, number, number];
  height?: number;
  radius?: number;
  scale?: number;
}

const DAY_CANOPY = new THREE.Color(DAY_PALETTE.ivory);
const NIGHT_CANOPY = new THREE.Color(NIGHT_PALETTE.restrainedMaroon);

/**
 * Traditional Javanese Payung Agung (royal ceremonial wedding umbrella).
 * Smoothly shifts fabric tone from ivory-champagne (Sekar Arum) to restrained royal maroon (Ratri Kencana)
 * with antique gold fringe and carved tiered mast.
 */
export function TraditionalUmbrella({
  position = [0, 0, 0],
  height = 2.75,
  radius = 0.72,
  scale = 1,
}: TraditionalUmbrellaProps) {
  const canopyMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const topCapMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    const nf = worldRuntime.nightFactor;
    if (canopyMatRef.current) {
      canopyMatRef.current.color.lerpColors(DAY_CANOPY, NIGHT_CANOPY, nf * 0.85);
    }
    if (topCapMatRef.current) {
      topCapMatRef.current.color.lerpColors(DAY_CANOPY, NIGHT_CANOPY, nf * 0.85);
    }
  });

  const tasselCount = 16;

  return (
    <group position={position} scale={scale} name="TraditionalUmbrella">
      {/* Weighted carved stone & brass pedestal base */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.16, 12]} />
        <meshStandardMaterial color={DAY_PALETTE.stoneDark} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 0.1, 12]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.62} />
      </mesh>

      {/* Turned wooden mast with golden ferrule rings */}
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.044, height - 0.2, 10]} />
        <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.58} metalness={0.12} />
      </mesh>
      {[0.32, 0.58, 0.78].map((frac) => (
        <mesh key={frac} position={[0, height * frac, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.046, 0.015, 6, 12]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.32} metalness={0.7} />
        </mesh>
      ))}

      {/* Domed ceremonial umbrella canopy */}
      <group position={[0, height - 0.1, 0]}>
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <coneGeometry args={[radius, 0.34, 16, 1, true]} />
          <meshStandardMaterial
            ref={canopyMatRef}
            color={DAY_PALETTE.ivory}
            side={THREE.DoubleSide}
            roughness={0.76}
            metalness={0.04}
          />
        </mesh>
        {/* Inner rib ring & underside liner */}
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[radius * 0.96, radius * 0.98, 0.04, 16]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.38} metalness={0.55} />
        </mesh>
        {/* Decorative gold skirt band */}
        <mesh position={[0, -0.09, 0]} castShadow>
          <cylinderGeometry args={[radius, radius * 1.02, 0.11, 16, 1, true]} />
          <meshStandardMaterial
            color={DAY_PALETTE.champagneGold}
            side={THREE.DoubleSide}
            roughness={0.38}
            metalness={0.58}
          />
        </mesh>
        {/* Beaded fringe tassels around canopy rim */}
        {Array.from({ length: tasselCount }, (_, i) => {
          const a = (i / tasselCount) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * (radius * 0.99), -0.19, Math.sin(a) * (radius * 0.99)]}
            >
              <coneGeometry args={[0.025, 0.11, 5]} />
              <meshStandardMaterial
                color={DAY_PALETTE.goldBright}
                roughness={0.35}
                metalness={0.62}
              />
            </mesh>
          );
        })}

        {/* Upper secondary small tier cap (classic Payung Susun silhouette) */}
        <mesh position={[0, 0.27, 0]} castShadow>
          <coneGeometry args={[radius * 0.42, 0.14, 14]} />
          <meshStandardMaterial ref={topCapMatRef} color={DAY_PALETTE.ivory} roughness={0.74} />
        </mesh>
        <mesh position={[0, 0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius * 0.4, 0.02, 6, 16]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.32} metalness={0.68} />
        </mesh>

        {/* Turned golden finial (kemuncak) */}
        <mesh position={[0, 0.39, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.06, 0.14, 10]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.74} />
        </mesh>
        <mesh position={[0, 0.49, 0]}>
          <sphereGeometry args={[0.042, 10, 10]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.26} metalness={0.78} />
        </mesh>
      </group>
    </group>
  );
}
