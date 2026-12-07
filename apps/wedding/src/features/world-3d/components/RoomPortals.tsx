'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, INTERACTABLES, NIGHT_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { useWorldStore, worldRuntime } from '../store';
import { CarvedWoodPillar } from './CarvedWoodPillar';
import { JogloRoof } from './JogloRoof';
import { JasmineGarland } from './JasmineGarland';
import { FloralArrangement } from './FloralArrangement';
import { Lantern } from './Lantern';

interface RoomPortalsProps {
  detailedTiles?: boolean;
}

/** Subtle glowing arched screen doorway backing hinting at warm interiors beyond */
function WarmPortalScreen({
  width,
  height,
  position,
}: {
  width: number;
  height: number;
  position: [number, number, number];
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (!matRef.current) return;
    const nf = worldRuntime.nightFactor;
    const pulse = 1 + Math.sin(worldRuntime.elapsed * 1.9) * 0.06;
    matRef.current.emissiveIntensity = (0.14 + nf * 1.05) * pulse;
  });

  return (
    <mesh position={position}>
      <boxGeometry args={[width, height, 0.08]} />
      <meshStandardMaterial
        ref={matRef}
        color="#F8E7C8"
        emissive={NIGHT_PALETTE.lanternGold}
        emissiveIntensity={0.14}
        roughness={0.5}
      />
    </mesh>
  );
}

/** Soft glowing golden threshold ring indicating an open, enterable room portal */
function PortalFloorRing({
  id,
  position,
}: {
  id: string;
  position: [number, number, number];
}) {
  const nearbyId = useWorldStore((s) => s.nearbyInteractable?.id);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const active = nearbyId === id;

  useFrame(() => {
    if (!matRef.current) return;
    const pulse = 0.42 + Math.sin(worldRuntime.elapsed * 2.6 + position[0]) * 0.16;
    matRef.current.opacity = active ? 0.85 : pulse * (0.45 + worldRuntime.nightFactor * 0.45);
  });

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.46, active ? 0.68 : 0.6, 24]} />
      <meshBasicMaterial
        ref={matRef}
        color={NIGHT_PALETTE.lanternGold}
        transparent
        opacity={0.45}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Floating miniature gold chevron beacon when a portal is the active proximity target */
function PortalBeacon({ id, position }: { id: string; position: [number, number, number] }) {
  const nearbyId = useWorldStore((s) => s.nearbyInteractable?.id);
  const meshRef = useRef<THREE.Mesh>(null);
  const active = nearbyId === id;

  useFrame(() => {
    if (!meshRef.current) return;
    const t = worldRuntime.elapsed;
    meshRef.current.position.y = position[1] + Math.sin(t * 3.2) * 0.09;
    meshRef.current.rotation.y = t * 1.4;
  });

  if (!active) return null;

  return (
    <mesh ref={meshRef} position={position}>
      <octahedronGeometry args={[0.16, 0]} />
      <meshStandardMaterial
        color={NIGHT_PALETTE.lanternWarm}
        emissive={NIGHT_PALETTE.lanternGold}
        emissiveIntensity={1.6}
        toneMapped={false}
        roughness={0.2}
      />
    </mesh>
  );
}

/**
 * Architectural entrances / navigation portals representing the three future rooms:
 * - Room 02 (West): Galeri Tresna — Limasan gallery pavilion doorway + flanking miniature art easels
 * - Room 03 (North): Pendopo Agung — Grand elevated 3-tier Joglo wedding pavilion facade (diorama hero backdrop)
 * - Room 04 (East): Taman Rembug — Sandstone & teak floral garden pergola gate
 */
export function RoomPortals({ detailedTiles = true }: RoomPortalsProps) {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);

  const openById = (id: string) => {
    const found = INTERACTABLES.find((i) => i.id === id);
    if (found) openDialogue(found);
  };

  const cursorOn = () => {
    document.body.style.cursor = 'pointer';
  };
  const cursorOff = () => {
    document.body.style.cursor = 'auto';
  };

  const baseY = 0.18;

  return (
    <group name="RoomPortals">
      {/* ===================================================================
          ROOM 03 (NORTH): PENDOPO AGUNG — Grand Javanese Joglo Facade
         =================================================================== */}
      <group
        position={[0, baseY, -7.7]}
        name="PortalPendopoAgung"
        onClick={(e) => {
          e.stopPropagation();
          openById('portal-pendopo');
        }}
        onPointerOver={cursorOn}
        onPointerOut={cursorOff}
      >
        {/* Elevated grand veranda terrace & 4 ceremonial stairs */}
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.8, 0.48, 3.1]} />
          <meshStandardMaterial
            map={textures.sandstoneMap}
            bumpMap={textures.sandstoneBump}
            bumpScale={0.015}
            color="#E1D1B8"
            roughness={0.86}
          />
        </mesh>
        <mesh position={[0, 0.5, 0]} receiveShadow>
          <boxGeometry args={[9.0, 0.06, 3.26]} />
          <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.82} />
        </mesh>

        {/* Four wide sandstone entrance steps */}
        {[0, 1, 2, 3].map((s) => (
          <mesh key={s} position={[0, 0.06 + s * 0.12, 2.28 - s * 0.28]} castShadow receiveShadow>
            <boxGeometry args={[4.2 - s * 0.14, 0.12, 0.34]} />
            <meshStandardMaterial color={s % 2 === 0 ? '#E8D9C2' : '#DFCFAF'} roughness={0.85} />
          </mesh>
        ))}

        {/* Restrained maroon royal carpet runner leading up steps */}
        <mesh position={[0, 0.538, 0.52]} receiveShadow>
          <boxGeometry args={[1.95, 0.014, 2.2]} />
          <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.541, 0.52]} receiveShadow>
          <boxGeometry args={[1.68, 0.014, 2.15]} />
          <meshStandardMaterial color="#753842" roughness={0.92} />
        </mesh>

        {/* Front 4 carved Soko Guru teak pillars */}
        {[-3.6, -1.45, 1.45, 3.6].map((px) => (
          <CarvedWoodPillar
            key={px}
            position={[px, 0.52, 1.05]}
            height={3.25}
            thickness={Math.abs(px) < 2 ? 0.28 : 0.24}
          />
        ))}

        {/* Back recessed grand Gebyok screen facade with glowing golden doorway */}
        <mesh position={[0, 2.08, -0.58]} castShadow receiveShadow>
          <boxGeometry args={[7.8, 3.12, 0.24]} />
          <meshStandardMaterial
            map={textures.teakMap}
            color="#9D7254"
            roughness={0.72}
          />
        </mesh>
        {[-2.55, 2.55].map((gx) => (
          <mesh key={gx} position={[gx, 2.04, -0.43]} castShadow>
            <boxGeometry args={[2.1, 2.55, 0.05]} />
            <meshStandardMaterial
              map={textures.gebyokMap}
              bumpMap={textures.gebyokBump}
              bumpScale={0.04}
              roughness={0.58}
              metalness={0.14}
            />
          </mesh>
        ))}

        {/* Central backlit warm palace doorway hinting at future Pendopo interior */}
        <WarmPortalScreen width={2.35} height={2.48} position={[0, 1.82, -0.42]} />
        {/* Delicate teak lattice bars over glowing archway */}
        {[-0.65, 0, 0.65].map((lx) => (
          <mesh key={lx} position={[lx, 1.82, -0.35]}>
            <boxGeometry args={[0.07, 2.5, 0.06]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.65} />
          </mesh>
        ))}
        {[1.1, 1.75, 2.4].map((ly) => (
          <mesh key={ly} position={[0, ly, -0.35]}>
            <boxGeometry args={[2.4, 0.06, 0.06]} />
            <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.38} metalness={0.56} />
          </mesh>
        ))}

        {/* Layered Tumpangsari eaves beam & carved gold plaque */}
        <mesh position={[0, 3.72, 0.25]} castShadow>
          <boxGeometry args={[8.2, 0.28, 2.3]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.7} />
        </mesh>
        <mesh position={[0, 3.55, 1.38]} castShadow>
          <boxGeometry args={[2.45, 0.72, 0.08]} />
          <meshStandardMaterial map={textures.portalPendopo} roughness={0.52} metalness={0.15} />
        </mesh>

        {/* Hanging golden pendopo lanterns & jasmine garlands */}
        <Lantern
          position={[-2.5, 3.5, 1.25]}
          variant="hanging"
          withPointLight
          lightIntensity={5.8}
          lightDistance={8.5}
        />
        <Lantern
          position={[2.5, 3.5, 1.25]}
          variant="hanging"
          withPointLight
          lightIntensity={5.8}
          lightDistance={8.5}
        />
        <Lantern position={[0, 3.12, 0.55]} variant="hanging" scale={1.08} />

        <JasmineGarland mode="swag" position={[-2.52, 3.42, 1.06]} span={1.9} sag={0.28} count={15} />
        <JasmineGarland mode="swag" position={[2.52, 3.42, 1.06]} span={1.9} sag={0.28} count={15} />
        <FloralArrangement variant="cluster" position={[-1.45, 3.48, 1.25]} scale={1.1} seed={51} />
        <FloralArrangement variant="cluster" position={[1.45, 3.48, 1.25]} scale={1.1} seed={52} />
        <FloralArrangement variant="pot" position={[-2.45, 0.52, 1.32]} scale={1.05} withMaroonAccent seed={53} />
        <FloralArrangement variant="pot" position={[2.45, 0.52, 1.32]} scale={1.05} withMaroonAccent seed={54} />

        {/* Grand 3-tier towering Javanese Joglo roof */}
        <JogloRoof
          position={[0, 3.92, 0.1]}
          width={9.6}
          depth={4.6}
          variant="grand"
          detailedTiles={detailedTiles}
          finialScale={1.35}
        />
        <PortalFloorRing id="portal-pendopo" position={[0, 0.025, 2.72]} />
        <PortalBeacon id="portal-pendopo" position={[0, 2.9, 1.85]} />
      </group>

      {/* ===================================================================
          ROOM 02 (WEST): GALERI TRESNA — Limasan Gallery Pavilion Entrance
         =================================================================== */}
      <group
        position={[-7.85, baseY, -0.8]}
        rotation={[0, Math.PI / 2, 0]}
        name="PortalGaleriTresna"
        onClick={(e) => {
          e.stopPropagation();
          openById('portal-galeri');
        }}
        onPointerOver={cursorOn}
        onPointerOut={cursorOff}
      >
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.8, 0.28, 2.2]} />
          <meshStandardMaterial
            map={textures.sandstoneMap}
            color="#E2D3BC"
            roughness={0.86}
          />
        </mesh>
        <mesh position={[0, 0.06, 1.32]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 0.12, 0.42]} />
          <meshStandardMaterial color="#EBDEC9" roughness={0.86} />
        </mesh>

        <CarvedWoodPillar position={[-1.95, 0.28, 0.72]} height={2.55} thickness={0.2} />
        <CarvedWoodPillar position={[-0.95, 0.28, 0.72]} height={2.55} thickness={0.22} />
        <CarvedWoodPillar position={[0.95, 0.28, 0.72]} height={2.55} thickness={0.22} />
        <CarvedWoodPillar position={[1.95, 0.28, 0.72]} height={2.55} thickness={0.2} />

        {/* Back wall with warm glowing gallery entrance + framed photo previews */}
        <mesh position={[0, 1.56, -0.35]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 2.55, 0.2]} />
          <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.88} />
        </mesh>
        <WarmPortalScreen width={1.48} height={2.05} position={[0, 1.35, -0.22]} />
        {/* Wooden arched door trim */}
        <mesh position={[-0.78, 1.35, -0.18]}>
          <boxGeometry args={[0.1, 2.12, 0.08]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
        </mesh>
        <mesh position={[0.78, 1.35, -0.18]}>
          <boxGeometry args={[0.1, 2.12, 0.08]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
        </mesh>

        {/* Two recognizable framed miniature wedding photo frames flanking doorway */}
        {[-1.48, 1.48].map((fx, i) => (
          <group key={fx} position={[fx, 1.55, -0.19]}>
            <mesh castShadow>
              <boxGeometry args={[0.72, 0.92, 0.06]} />
              <meshStandardMaterial
                color={DAY_PALETTE.champagneGold}
                roughness={0.36}
                metalness={0.58}
              />
            </mesh>
            <mesh position={[0, 0, 0.036]}>
              <planeGeometry args={[0.56, 0.76]} />
              <meshStandardMaterial
                color={i === 0 ? '#F3DFD6' : '#E7DEC8'}
                roughness={0.78}
              />
            </mesh>
            {/* Minimalist stylized heart / botanical medallion inside frame */}
            <mesh position={[0, 0.04, 0.044]}>
              <circleGeometry args={[0.15, 16]} />
              <meshStandardMaterial
                color={i === 0 ? DAY_PALETTE.blushDeep : DAY_PALETTE.sageRich}
                roughness={0.7}
              />
            </mesh>
          </group>
        ))}

        {/* Plaque & roof */}
        <mesh position={[0, 2.66, 0.9]} castShadow>
          <boxGeometry args={[1.95, 0.56, 0.07]} />
          <meshStandardMaterial map={textures.portalGaleri} roughness={0.52} />
        </mesh>
        <Lantern
          position={[-1.42, 2.62, 0.85]}
          variant="hanging"
          scale={0.78}
          withPointLight
          lightIntensity={4.2}
          lightDistance={6.8}
        />
        <Lantern position={[1.42, 2.62, 0.85]} variant="hanging" scale={0.78} />
        <JasmineGarland mode="swag" position={[0, 2.34, 0.75]} span={1.7} sag={0.2} count={13} />
        <FloralArrangement variant="cluster" position={[-0.95, 2.62, 0.88]} scale={0.82} seed={61} />
        <FloralArrangement variant="cluster" position={[0.95, 2.62, 0.88]} scale={0.82} seed={62} />
        <FloralArrangement variant="pot" position={[-1.55, 0.28, 1.05]} scale={0.8} seed={63} />
        <FloralArrangement variant="pot" position={[1.55, 0.28, 1.05]} scale={0.8} seed={64} />

        <JogloRoof
          position={[0, 2.95, 0.1]}
          width={5.4}
          depth={2.9}
          variant="limasan"
          detailedTiles={detailedTiles}
          finialScale={0.88}
        />
        <PortalFloorRing id="portal-galeri" position={[0, 0.025, 1.82]} />
        <PortalBeacon id="portal-galeri" position={[0, 2.25, 1.35]} />
      </group>

      {/* ===================================================================
          ROOM 04 (EAST): TAMAN REMBUG — Paduraksa Floral Garden Pergola Gate
         =================================================================== */}
      <group
        position={[7.85, baseY, -0.8]}
        rotation={[0, -Math.PI / 2, 0]}
        name="PortalTamanRembug"
        onClick={(e) => {
          e.stopPropagation();
          openById('portal-taman');
        }}
        onPointerOver={cursorOn}
        onPointerOut={cursorOff}
      >
        {/* Stepped sandstone garden pillars (Paduraksa-inspired) */}
        {[-1.32, 1.32].map((px, i) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.92, 0.44, 0.92]} />
              <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.88} />
            </mesh>
            <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.68, 1.65, 0.68]} />
              <meshStandardMaterial
                map={textures.sandstoneMap}
                color="#E1D2BC"
                roughness={0.85}
              />
            </mesh>
            {/* Recessed decorative gold terracotta relief tile */}
            <mesh position={[0, 1.25, 0.35]}>
              <boxGeometry args={[0.38, 0.92, 0.04]} />
              <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.78} />
            </mesh>
            <mesh position={[0, 2.18, 0]} castShadow>
              <boxGeometry args={[0.88, 0.2, 0.88]} />
              <meshStandardMaterial color={DAY_PALETTE.stoneDark} roughness={0.82} />
            </mesh>
            <FloralArrangement variant="cluster" position={[0, 2.32, 0.24]} scale={0.95} withMaroonAccent seed={71 + i} />
            <FloralArrangement variant="pot" position={[px > 0 ? 0.55 : -0.55, 0, 0.65]} scale={0.82} seed={75 + i} />
          </group>
        ))}

        {/* Layered carved teak pergola rafters overhead */}
        <mesh position={[0, 2.42, 0]} castShadow>
          <boxGeometry args={[4.1, 0.16, 0.28]} />
          <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.68} />
        </mesh>
        {[-1.6, -1.0, -0.4, 0.2, 0.8, 1.4].map((rx) => (
          <mesh key={rx} position={[rx, 2.58, 0]} castShadow>
            <boxGeometry args={[0.12, 0.14, 1.45]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.72} />
          </mesh>
        ))}

        {/* Lush climbing botanical vine & blush blossoms draping across pergola */}
        <FloralArrangement variant="cluster" position={[-0.65, 2.66, 0.25]} scale={1.05} seed={81} />
        <FloralArrangement variant="cluster" position={[0.65, 2.66, -0.15]} scale={1.05} seed={82} />
        <FloralArrangement variant="cluster" position={[0, 2.74, 0.15]} scale={0.95} withMaroonAccent seed={83} />
        <JasmineGarland mode="strand" position={[-0.86, 2.38, 0.36]} length={0.78} count={12} />
        <JasmineGarland mode="strand" position={[0.86, 2.38, 0.36]} length={0.78} count={12} />

        {/* Soft garden hedge backing + glowing warm teaser light */}
        <mesh position={[0, 0.95, -0.68]} castShadow>
          <boxGeometry args={[3.4, 1.9, 0.45]} />
          <meshStandardMaterial color={DAY_PALETTE.sageDark} roughness={0.9} />
        </mesh>
        <WarmPortalScreen width={1.4} height={1.65} position={[0, 0.95, -0.42]} />

        <mesh position={[0, 2.24, 0.46]} castShadow>
          <boxGeometry args={[1.9, 0.52, 0.06]} />
          <meshStandardMaterial map={textures.portalTaman} roughness={0.52} />
        </mesh>
        <Lantern
          position={[0, 2.36, 0.1]}
          variant="hanging"
          scale={0.82}
          withPointLight
          lightIntensity={4.2}
          lightDistance={6.8}
        />
        <PortalFloorRing id="portal-taman" position={[0, 0.025, 1.45]} />
        <PortalBeacon id="portal-taman" position={[0, 1.95, 1.0]} />
      </group>
    </group>
  );
}
