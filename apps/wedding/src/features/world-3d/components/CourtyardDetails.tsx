'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, INTERACTABLES, NIGHT_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { useWorldStore, worldRuntime } from '../store';
import { FloralArrangement } from './FloralArrangement';
import { JasmineGarland } from './JasmineGarland';

const DAY_WATER = new THREE.Color(DAY_PALETTE.water);
const NIGHT_WATER = new THREE.Color(NIGHT_PALETTE.water);

/**
 * Handcrafted environmental storytelling props:
 * - Central Javanese stone lotus water basin fountain with shimmering water & floating petals
 * - Carved wooden welcome signage easel ("Sugeng Rawuh — Ferry & Nurul")
 * - Carved teak guestbook podium beside Mas Bagas
 * - Twin carved Javanese courtyard garden benches with restrained batik/maroon cushions
 */
export function CourtyardDetails() {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const waterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ripplesRef = useRef<THREE.Mesh>(null);
  const floatingRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const t = worldRuntime.elapsed;
    const nf = worldRuntime.nightFactor;

    if (waterMatRef.current) {
      waterMatRef.current.color.lerpColors(DAY_WATER, NIGHT_WATER, nf);
      waterMatRef.current.emissiveIntensity = 0.03 + nf * 0.24;
    }
    if (ripplesRef.current) {
      const s = 0.65 + ((t * 0.35) % 1) * 0.62;
      ripplesRef.current.scale.set(s, s, 1);
      const mat = ripplesRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - ((t * 0.35) % 1)) * (0.34 - nf * 0.08);
    }
    if (floatingRef.current) {
      floatingRef.current.rotation.y = t * 0.14;
    }
  });

  const openSignDialogue = () => {
    const sign = INTERACTABLES.find((i) => i.id === 'welcome-sign');
    if (sign) openDialogue(sign);
  };

  return (
    <group name="CourtyardDetails">
      {/* ==============================================================
          Central Javanese Stone Lotus Water Basin (Kolam Gentong Teratai)
         ============================================================== */}
      <group position={[0, 0.19, -0.8]}>
        {/* Outer octagonal stone step */}
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.96, 1.04, 0.1, 12]} />
          <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.86} />
        </mesh>
        {/* Carved circular stone basin wall */}
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.82, 0.72, 0.32, 20]} />
          <meshStandardMaterial
            map={textures.sandstoneMap}
            color="#D9C8B0"
            roughness={0.84}
          />
        </mesh>
        {/* Rounded basin rim */}
        <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.76, 0.08, 10, 24]} />
          <meshStandardMaterial color="#E9DBC6" roughness={0.78} />
        </mesh>
        {/* Shimmering reflective water disc */}
        <mesh position={[0, 0.37, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.72, 24]} />
          <meshStandardMaterial
            ref={waterMatRef}
            color={DAY_PALETTE.water}
            emissive={NIGHT_PALETTE.lanternGold}
            emissiveIntensity={0.04}
            roughness={0.14}
            metalness={0.35}
          />
        </mesh>
        {/* Subtle expanding water ripple ring */}
        <mesh ref={ripplesRef} position={[0, 0.376, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.36, 0.4, 24]} />
          <meshBasicMaterial color="#FFF8EB" transparent opacity={0.28} depthWrite={false} />
        </mesh>
        {/* Center sculpted terracotta & brass gentong lotus spout */}
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.22, 0.28, 12]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.58} />
        </mesh>
        <mesh position={[0, 0.66, 0]} castShadow>
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.58} />
        </mesh>
        <mesh position={[0, 0.77, 0]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.68} />
        </mesh>
        {/* Slowly drifting lotus lily pads & rose blooms on water */}
        <group ref={floatingRef} position={[0, 0.382, 0]}>
          {[0, 1.3, 2.5, 3.8, 5.1].map((ang, i) => {
            const rad = 0.38 + (i % 2) * 0.14;
            return (
              <group key={i} position={[Math.cos(ang) * rad, 0, Math.sin(ang) * rad]}>
                <mesh rotation={[-Math.PI / 2, 0, ang]}>
                  <circleGeometry args={[0.095, 10, 0, Math.PI * 1.75]} />
                  <meshStandardMaterial color={DAY_PALETTE.sageRich} roughness={0.72} />
                </mesh>
                {i % 2 === 0 ? (
                  <mesh position={[0, 0.025, 0]}>
                    <dodecahedronGeometry args={[0.046, 0]} />
                    <meshStandardMaterial
                      color={i === 0 ? DAY_PALETTE.blushPink : '#FFF6E8'}
                      roughness={0.55}
                    />
                  </mesh>
                ) : null}
              </group>
            );
          })}
        </group>
      </group>

      {/* ==============================================================
          Carved Wooden Wedding Welcome Signage Easel
         ============================================================== */}
      <group
        position={[3.65, 0, 7.65]}
        rotation={[0, -0.58, 0]}
        onClick={(e) => {
          e.stopPropagation();
          openSignDialogue();
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* A-frame teak legs */}
        <mesh position={[-0.36, 0.85, 0]} rotation={[0.12, 0, -0.1]} castShadow>
          <cylinderGeometry args={[0.032, 0.036, 1.78, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
        </mesh>
        <mesh position={[0.36, 0.85, 0]} rotation={[0.12, 0, 0.1]} castShadow>
          <cylinderGeometry args={[0.032, 0.036, 1.78, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.8, -0.34]} rotation={[-0.32, 0, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.032, 1.72, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
        </mesh>
        {/* Horizontal ledge */}
        <mesh position={[0, 0.56, 0.09]} castShadow>
          <boxGeometry args={[0.96, 0.055, 0.12]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.56} />
        </mesh>
        {/* Framed welcome board */}
        <group position={[0, 1.08, 0.03]} rotation={[-0.12, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.92, 1.12, 0.06]} />
            <meshStandardMaterial
              map={textures.teakMap}
              color="#9C7152"
              roughness={0.64}
            />
          </mesh>
          <mesh position={[0, 0, 0.034]}>
            <planeGeometry args={[0.8, 1.0]} />
            <meshStandardMaterial map={textures.welcomeSign} roughness={0.72} />
          </mesh>
          {/* Decorative corner florals & small jasmine strand */}
          <FloralArrangement variant="cluster" position={[-0.36, 0.48, 0.05]} scale={0.48} seed={91} />
          <FloralArrangement variant="cluster" position={[0.36, -0.46, 0.05]} scale={0.42} seed={92} />
          <JasmineGarland mode="strand" position={[-0.4, 0.4, 0.05]} length={0.34} count={7} beadRadius={0.02} />
        </group>
      </group>

      {/* ==============================================================
          Carved Teak Guestbook Podium beside Mas Bagas (NPC 01)
         ============================================================== */}
      <group position={[-1.55, 0.04, 5.95]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.48, 0.1, 0.44]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.48, 0]} castShadow>
          <boxGeometry args={[0.34, 0.78, 0.3]} />
          <meshStandardMaterial
            map={textures.gebyokMap}
            bumpMap={textures.gebyokBump}
            bumpScale={0.025}
            roughness={0.62}
          />
        </mesh>
        {/* Batik runner draped across slanted top */}
        <mesh position={[0, 0.9, 0]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.52, 0.055, 0.44]} />
          <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.65} />
        </mesh>
        {/* Open ivory guestbook & gold pen */}
        <mesh position={[0, 0.945, 0.01]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.36, 0.03, 0.26]} />
          <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.78} />
        </mesh>
        <mesh position={[0.14, 0.968, 0.04]} rotation={[0.2, 0.4, Math.PI / 2]}>
          <cylinderGeometry args={[0.008, 0.008, 0.14, 6]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.75} />
        </mesh>
      </group>

      {/* ==============================================================
          Twin Carved Teak Courtyard Garden Benches (NW & NE Corners)
         ============================================================== */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          position={[side * 4.4, 0.18, -4.65]}
          rotation={[0, side * -0.45, 0]}
        >
          {/* Legs */}
          {[-0.64, 0.64].map((lx) =>
            [-0.22, 0.22].map((lz) => (
              <mesh key={`${lx}-${lz}`} position={[lx, 0.22, lz]} castShadow>
                <boxGeometry args={[0.08, 0.44, 0.08]} />
                <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.7} />
              </mesh>
            )),
          )}
          {/* Seat */}
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.08, 0.56]} />
            <meshStandardMaterial map={textures.teakMap} color="#AA7E5F" roughness={0.68} />
          </mesh>
          {/* Soft ivory cushion + restrained maroon-batik bolster pillows */}
          <mesh position={[0, 0.52, 0.02]} castShadow>
            <boxGeometry args={[1.32, 0.07, 0.46]} />
            <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.86} />
          </mesh>
          {[-0.5, 0.5].map((px) => (
            <mesh key={px} position={[px, 0.61, -0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.075, 0.075, 0.22, 10]} />
              <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.84} />
            </mesh>
          ))}
          {/* Carved backrest */}
          <mesh position={[0, 0.78, -0.24]} rotation={[-0.12, 0, 0]} castShadow>
            <boxGeometry args={[1.44, 0.48, 0.07]} />
            <meshStandardMaterial
              map={textures.gebyokMap}
              bumpMap={textures.gebyokBump}
              bumpScale={0.024}
              roughness={0.64}
            />
          </mesh>
          {/* Armrests */}
          {[-0.69, 0.69].map((ax) => (
            <mesh key={ax} position={[ax, 0.6, 0]} castShadow>
              <boxGeometry args={[0.08, 0.06, 0.56]} />
              <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
