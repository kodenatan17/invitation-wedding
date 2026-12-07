'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { worldRuntime } from '../store';

export interface CarvedWoodPillarProps {
  position?: [number, number, number];
  height?: number;
  thickness?: number;
  withBrackets?: boolean;
  /** Optional model slot note: swap inner group with <primitive object={gltf.scene}/> when Blender GLB is ready */
  ornamentScale?: number;
}

/**
 * Authentic Javanese Soko Guru carved teak pillar resting on a beveled stone Umpak plinth,
 * accented with champagne-gold/bronze collars and stepped Tumpangsari-inspired corbel capital.
 */
export function CarvedWoodPillar({
  position = [0, 0, 0],
  height = 2.6,
  thickness = 0.24,
  withBrackets = true,
  ornamentScale = 1,
}: CarvedWoodPillarProps) {
  const textures = useWorldTextures();
  const goldMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const umpakH = 0.36;
  const shaftH = Math.max(0.6, height - umpakH - 0.34);
  const capitalY = umpakH + shaftH;

  useFrame(() => {
    if (goldMatRef.current) {
      // Subtle warm glow on gilded collars at night under lantern illumination
      goldMatRef.current.emissiveIntensity = 0.04 + worldRuntime.nightFactor * 0.22;
    }
  });

  return (
    <group position={position} name="CarvedWoodPillar">
      {/* Stone Umpak stepped base plinth */}
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <boxGeometry args={[thickness * 2.05, 0.09, thickness * 2.05]} />
        <meshStandardMaterial color="#7B7065" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[thickness * 0.92, thickness * 1.25, 0.18, 8]} />
        <meshStandardMaterial color="#675D53" roughness={0.86} metalness={0.08} />
      </mesh>
      {/* Carved lotus collar pad atop Umpak */}
      <mesh position={[0, 0.295, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[thickness * 0.78, thickness * 0.92, 0.08, 8]} />
        <meshStandardMaterial color={DAY_PALETTE.stoneDark} roughness={0.82} metalness={0.06} />
      </mesh>

      {/* Lower brass ferrule collar */}
      <mesh position={[0, umpakH + 0.03, 0]} castShadow>
        <boxGeometry args={[thickness * 1.18, 0.075, thickness * 1.18]} />
        <meshStandardMaterial
          ref={goldMatRef}
          color={DAY_PALETTE.champagneGold}
          emissive="#EFC779"
          emissiveIntensity={0.04}
          roughness={0.34}
          metalness={0.62}
        />
      </mesh>

      {/* Main carved teak shaft */}
      <mesh position={[0, umpakH + shaftH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[thickness, shaftH, thickness]} />
        <meshStandardMaterial
          map={textures.teakMap}
          bumpMap={textures.teakBump}
          bumpScale={0.018}
          color="#C9A88E"
          roughness={0.68}
          metalness={0.06}
        />
      </mesh>

      {/* Subtle corner chamfered trim strips & horizontal relief bands */}
      {[0.24, 0.5, 0.76].map((frac) => (
        <mesh key={frac} position={[0, umpakH + shaftH * frac, 0]} castShadow>
          <boxGeometry args={[thickness * 1.12, 0.05, thickness * 1.12]} />
          <meshStandardMaterial
            color={frac === 0.5 ? DAY_PALETTE.champagneGold : DAY_PALETTE.teakDark}
            roughness={frac === 0.5 ? 0.36 : 0.72}
            metalness={frac === 0.5 ? 0.58 : 0.08}
          />
        </mesh>
      ))}

      {/* Upper gilded ring band */}
      <mesh position={[0, capitalY - 0.03, 0]} castShadow>
        <boxGeometry args={[thickness * 1.2, 0.07, thickness * 1.2]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.62} />
      </mesh>

      {/* Stepped Tumpangsari-inspired corbel capital */}
      <mesh position={[0, capitalY + 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[thickness * 1.4, 0.1, thickness * 1.4]} />
        <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.7} metalness={0.08} />
      </mesh>
      <mesh position={[0, capitalY + 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[thickness * 1.72, 0.1, thickness * 1.72]} />
        <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.66} metalness={0.08} />
      </mesh>
      <mesh position={[0, capitalY + 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[thickness * 2.02, 0.08, thickness * 2.02]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.38} metalness={0.55} />
      </mesh>

      {/* Carved ornamental scroll brackets (konsol / bahudendha) */}
      {withBrackets ? (
        <group position={[0, capitalY - 0.06, 0]} scale={ornamentScale}>
          {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((rot) => (
            <group key={rot} rotation={[0, rot, 0]}>
              <mesh position={[thickness * 0.85, 0.02, 0]} rotation={[0, 0, -0.62]} castShadow>
                <boxGeometry args={[thickness * 0.22, thickness * 0.88, thickness * 0.26]} />
                <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
              </mesh>
              <mesh position={[thickness * 0.72, -0.06, 0]} castShadow>
                <sphereGeometry args={[thickness * 0.16, 8, 8]} />
                <meshStandardMaterial
                  color={DAY_PALETTE.champagneGold}
                  roughness={0.36}
                  metalness={0.58}
                />
              </mesh>
            </group>
          ))}
        </group>
      ) : null}
    </group>
  );
}
