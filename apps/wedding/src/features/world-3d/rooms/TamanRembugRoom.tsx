'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, INTERACTABLES_BY_ROOM, NIGHT_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { useWorldStore, worldRuntime } from '../store';
import { DioramaBasePlinth, ReturnPortalGate } from '../components/DioramaBasePlinth';
import { CarvedWoodPillar } from '../components/CarvedWoodPillar';
import { JogloRoof } from '../components/JogloRoof';
import { JasmineGarland } from '../components/JasmineGarland';
import { FloralArrangement } from '../components/FloralArrangement';
import { Lantern } from '../components/Lantern';
import { MiniatureTree } from '../components/MiniatureTree';
import { ReceptionistNPC } from '../components/ReceptionistNPC';
import { FishingPond } from '../fishing/FishingPond';
import { ROUND_FISHING_PONDS, pondInteractableId } from '../fishing/ponds';

interface TamanRembugRoomProps {
  detailedTiles?: boolean;
}

const DAY_POND = new THREE.Color('#7EB0BE');
const NIGHT_POND = new THREE.Color('#142D49');

/** Animated glowing ribbon bulb for festoon strings using shared nightFactor update */
function StringBulb({ position, phase }: { position: [number, number, number]; phase: number }) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    if (!matRef.current) return;
    const nf = worldRuntime.nightFactor;
    matRef.current.emissiveIntensity =
      (0.15 + nf * 2.25) * (1 + Math.sin(worldRuntime.elapsed * 3.5 + phase) * 0.08 * nf);
  });
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.054, 8, 8]} />
      <meshStandardMaterial
        ref={matRef}
        color="#FFF5DC"
        emissive={NIGHT_PALETTE.lanternWarm}
        emissiveIntensity={0.15}
        toneMapped={false}
      />
    </mesh>
  );
}

function GardenFestoon({
  start,
  end,
  sag = 0.5,
  bulbs = 7,
}: {
  start: [number, number, number];
  end: [number, number, number];
  sag?: number;
  bulbs?: number;
}) {
  const { cordGeo, bulbPositions } = useMemo(() => {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const geo = new THREE.TubeGeometry(curve, 16, 0.012, 5, false);
    const pts = Array.from({ length: bulbs }, (_, i) => {
      const p = curve.getPointAt((i + 1) / (bulbs + 1));
      return [p.x, p.y - 0.06, p.z] as [number, number, number];
    });
    return { cordGeo: geo, bulbPositions: pts };
  }, [start, end, sag, bulbs]);

  useEffect(() => () => cordGeo.dispose(), [cordGeo]);

  return (
    <group>
      <mesh geometry={cordGeo}>
        <meshStandardMaterial color="#3E2D22" roughness={0.82} />
      </mesh>
      {bulbPositions.map((p, i) => (
        <StringBulb key={i} position={p} phase={i * 0.9 + start[0]} />
      ))}
    </group>
  );
}

/** Graceful animated koi fish swimming in figure-eight loops beneath the lotus pond surface */
function SwimmingKoiSchool() {
  const fishRefs = useRef<Array<THREE.Group | null>>([]);
  const koiSpecs = useMemo(
    () => [
      { cx: -1.85, cz: -0.9, rx: 0.72, rz: 0.9, speed: 0.42, phase: 0, col: '#F2956B' },
      { cx: -1.65, cz: -0.6, rx: 0.55, rz: 0.7, speed: 0.52, phase: 2.1, col: '#FAF2E6' },
      { cx: 2.05, cz: -0.8, rx: 0.85, rz: 0.95, speed: 0.38, phase: 1.0, col: '#F5C469' },
      { cx: 1.9, cz: -0.5, rx: 0.62, rz: 0.75, speed: 0.48, phase: 3.7, col: '#EB8468' },
      { cx: 2.2, cz: -1.1, rx: 0.5, rz: 0.58, speed: 0.56, phase: 5.0, col: '#FBEBD6' },
    ],
    [],
  );

  useFrame(() => {
    const t = worldRuntime.elapsed;
    koiSpecs.forEach((k, i) => {
      const g = fishRefs.current[i];
      if (!g) return;
      const u = t * k.speed + k.phase;
      const x = k.cx + Math.sin(u) * k.rx;
      const z = k.cz + Math.sin(u * 2) * k.rz * 0.52;
      const dx = Math.cos(u) * k.rx;
      const dz = Math.cos(u * 2) * k.rz * 1.04;
      g.position.set(x, 0.015, z);
      g.rotation.y = Math.atan2(dx, dz);
    });
  });

  return (
    <group>
      {koiSpecs.map((k, i) => (
        <group
          key={i}
          ref={(el) => {
            fishRefs.current[i] = el;
          }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.7, 1, 0.55]}>
            <capsuleGeometry args={[0.048, 0.14, 4, 8]} />
            <meshStandardMaterial color={k.col} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.055, 0.1, 4]} />
            <meshStandardMaterial color="#FFF6E8" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Magical Pohon Harapan (Ancient Wishing Tree draped with swaying wish ribbons & tiny night lanterns) */
function WishingTree({
  position,
  wishCount,
  onInteract,
}: {
  position: [number, number, number];
  wishCount: number;
  onInteract: () => void;
}) {
  const isNearby = useWorldStore((s) => s.nearbyInteractable?.id === 'wishing-tree');
  const charmsRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  const ribbons = useMemo(() => {
    const total = Math.min(18, Math.max(10, wishCount + 8));
    return Array.from({ length: total }, (_, i) => {
      const a = (i / total) * Math.PI * 2;
      const rad = 0.95 + (i % 3) * 0.42;
      return {
        x: Math.cos(a) * rad,
        y: 2.15 + (i % 2) * 0.36,
        z: Math.sin(a) * rad,
        isLantern: i % 3 === 0,
        color:
          i % 3 === 0
            ? NIGHT_PALETTE.lanternWarm
            : i % 2 === 0
              ? DAY_PALETTE.ivory
              : DAY_PALETTE.blushPink,
      };
    });
  }, [wishCount]);

  useFrame(() => {
    const t = worldRuntime.elapsed;
    if (charmsRef.current) {
      charmsRef.current.rotation.y = Math.sin(t * 0.45) * 0.04;
    }
    if (beaconRef.current) {
      beaconRef.current.position.y = 4.45 + Math.sin(t * 3.0) * 0.09;
      beaconRef.current.rotation.y = t * 1.4;
    }
  });

  return (
    <group
      position={position}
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
      {/* Stone circular tree planter ring */}
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.18, 1.28, 0.2, 16]} />
        <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.86} />
      </mesh>
      <MiniatureTree position={[0, 0.12, 0]} scale={1.58} variant="blossom" seed={555} />

      {/* Hanging wish ribbons & miniature glowing paper lanterns */}
      <group ref={charmsRef}>
        {ribbons.map((r, i) => (
          <group key={i} position={[r.x, r.y, r.z]}>
            <mesh position={[0, -0.14, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.28, 4]} />
              <meshStandardMaterial color={DAY_PALETTE.champagneGold} />
            </mesh>
            {r.isLantern ? (
              <StringBulb position={[0, -0.32, 0]} phase={i * 1.3} />
            ) : (
              <mesh position={[0, -0.34, 0]} rotation={[0, i * 0.7, 0]}>
                <boxGeometry args={[0.075, 0.24, 0.014]} />
                <meshStandardMaterial color={r.color} roughness={0.62} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {isNearby ? (
        <mesh ref={beaconRef} position={[0, 4.45, 0]}>
          <octahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial
            color={NIGHT_PALETTE.lanternWarm}
            emissive={NIGHT_PALETTE.lanternGold}
            emissiveIntensity={1.7}
            toneMapped={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}

/**
 * ROOM 04 — TAMAN REMBUG (Cozy Javanese Social Garden)
 * Features:
 * - Tranquil lotus & animated swimming koi fish pond bordered with instanced smooth river pebbles
 * - Walkable arched carved teak footbridge with glowing mini bridge lanterns
 * - Traditional Bale Rembug open Limasan gazebo with batik cushions & tea set
 * - Ancient Pohon Harapan (Wishing Tree) draped with glowing lanterns & interactive local wish cards
 * - Cozy Wedang & Jajanan garden lounge beneath twinkling warm overhead festoon string lights
 * - Friendly host NPC Pak Wiryo & West return portal to Room 01
 */
export function TamanRembugRoom({ detailedTiles = true }: TamanRembugRoomProps) {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const wishCount = useWorldStore((s) => s.localWishes.length);

  const pondMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pebbleRef = useRef<THREE.InstancedMesh>(null);

  const openById = (id: string) => {
    const found = INTERACTABLES_BY_ROOM['taman-rembug'].find((i) => i.id === id);
    if (found) openDialogue(found);
  };

  // Smooth river stones edging the oval koi pond
  const pebbles = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const count = 42;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const px = Math.cos(a) * 3.45;
      const pz = -0.85 + Math.sin(a) * 1.98;
      // Leave clean bridge abutments open
      if (Math.abs(px) < 1.05) continue;
      dummy.position.set(px, 0.08, pz);
      dummy.rotation.set(0, a, 0);
      const r = 0.22 + (i % 3) * 0.07;
      dummy.scale.set(r * 1.25, r * 0.65, r);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    return mats;
  }, []);

  useEffect(() => {
    const mesh = pebbleRef.current;
    if (!mesh) return;
    pebbles.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [pebbles]);

  // Curved arched footbridge planks matching `getGroundHeight` sinusoid in collision.ts!
  const bridgePlanks = useMemo(() => {
    const count = 17;
    return Array.from({ length: count }, (_, i) => {
      const u = i / (count - 1);
      const z = -2.95 + u * (1.25 - -2.95);
      const y = 0.04 + Math.sin(u * Math.PI) * 0.48;
      const slope = Math.cos(u * Math.PI) * ((0.48 * Math.PI) / 4.2);
      return { z, y, pitch: Math.atan(slope) };
    });
  }, []);

  useFrame(() => {
    if (pondMatRef.current) {
      const nf = worldRuntime.nightFactor;
      pondMatRef.current.color.lerpColors(DAY_POND, NIGHT_POND, nf);
      pondMatRef.current.emissiveIntensity = 0.03 + nf * 0.28;
    }
  });

  const cursorOn = () => {
    document.body.style.cursor = 'pointer';
  };
  const cursorOff = () => {
    document.body.style.cursor = 'auto';
  };

  return (
    <group name="TamanRembugRoom">
      <DioramaBasePlinth />

      {/* Organic curved garden stone walkways & stepping stones */}
      <mesh position={[-4.5, 0.025, -0.4]} receiveShadow>
        <boxGeometry args={[5.8, 0.05, 1.85]} />
        <meshStandardMaterial map={textures.sandstoneMap} color="#E6D7C0" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.025, 3.05]} receiveShadow>
        <cylinderGeometry args={[2.25, 2.35, 0.05, 24]} />
        <meshStandardMaterial map={textures.sandstoneMap} color="#E9DBC5" roughness={0.86} />
      </mesh>
      <mesh position={[2.6, 0.025, 3.2]} receiveShadow>
        <cylinderGeometry args={[2.55, 2.65, 0.05, 24]} />
        <meshStandardMaterial map={textures.sandstoneMap} color="#E4D4BC" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.055, -4.15]} receiveShadow>
        <boxGeometry args={[8.4, 0.09, 2.1]} />
        <meshStandardMaterial map={textures.sandstoneMap} color="#E6D7C0" roughness={0.86} />
      </mesh>

      {/* =================================================================
          TRANQUIL LOTUS & ANIMATED KOI FISH POND
         ================================================================= */}
      <group>
        {/* Pond stone basin bed (click to fish in the koi pond) */}
        <mesh
          position={[0.15, 0.022, -0.85]}
          scale={[3.45, 1, 1.95]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            openById(pondInteractableId('kolam-koi'));
          }}
          onPointerOver={cursorOn}
          onPointerOut={cursorOff}
        >
          <circleGeometry args={[1, 32]} />
          <meshStandardMaterial
            ref={pondMatRef}
            color="#7EB0BE"
            emissive={NIGHT_PALETTE.lanternGold}
            emissiveIntensity={0.03}
            roughness={0.14}
            metalness={0.38}
          />
        </mesh>

        {/* Smooth instanced river stone edging */}
        <instancedMesh ref={pebbleRef} args={[undefined, undefined, pebbles.length]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#B5A896" roughness={0.88} />
        </instancedMesh>

        {/* Floating lotus lily pads & blush water lilies */}
        {[
          [-2.35, -1.25, true],
          [-1.55, 0.15, false],
          [-2.1, -0.25, true],
          [1.65, -1.45, true],
          [2.55, -0.3, false],
          [2.15, 0.25, true],
        ].map(([lx, lz, hasBloom], i) => (
          <group key={i} position={[lx as number, 0.034, lz as number]}>
            <mesh rotation={[-Math.PI / 2, 0, i * 1.1]}>
              <circleGeometry args={[0.24, 12, 0, Math.PI * 1.8]} />
              <meshStandardMaterial color={DAY_PALETTE.sageRich} roughness={0.74} />
            </mesh>
            {hasBloom ? (
              <mesh position={[0, 0.05, 0]}>
                <dodecahedronGeometry args={[0.085, 0]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? DAY_PALETTE.blushPink : '#FFF7EA'}
                  roughness={0.55}
                />
              </mesh>
            ) : null}
          </group>
        ))}

        {/* Animated swimming koi school */}
        <SwimmingKoiSchool />
      </group>

      {/* =================================================================
          WALKABLE ARCHED CARVED TEAK FOOTBRIDGE OVER KOI POND
         ================================================================= */}
      <group name="ArchedKoiBridge">
        {bridgePlanks.map((p, i) => (
          <mesh key={i} position={[0, p.y, p.z]} rotation={[-p.pitch, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.92, 0.08, 0.24]} />
            <meshStandardMaterial
              map={textures.teakMap}
              color={i % 2 === 0 ? '#A87B5A' : '#966C4D'}
              roughness={0.7}
            />
          </mesh>
        ))}
        {/* Carved wooden bridge railing posts & handrails */}
        {([-0.92, 0.92] as const).map((rx) => (
          <group key={rx}>
            {[0, 4, 8, 12, 16].map((idx) => {
              const p = bridgePlanks[idx]!;
              return (
                <group key={idx} position={[rx, p.y, p.z]}>
                  <mesh position={[0, 0.34, 0]} castShadow>
                    <boxGeometry args={[0.09, 0.68, 0.09]} />
                    <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
                  </mesh>
                  <mesh position={[0, 0.72, 0]}>
                    <sphereGeometry args={[0.058, 8, 8]} />
                    <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.7} />
                  </mesh>
                </group>
              );
            })}
            {/* Segmented arched handrail */}
            {[0, 4, 8, 12].map((idx) => {
              const a = bridgePlanks[idx]!;
              const b = bridgePlanks[idx + 4]!;
              const dz = b.z - a.z;
              const dy = b.y - a.y;
              const len = Math.hypot(dz, dy);
              return (
                <mesh
                  key={`rail-${idx}`}
                  position={[rx, (a.y + b.y) / 2 + 0.56, (a.z + b.z) / 2]}
                  rotation={[-Math.atan2(dy, dz), 0, 0]}
                  castShadow
                >
                  <boxGeometry args={[0.075, 0.06, len + 0.08]} />
                  <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.66} />
                </mesh>
              );
            })}
          </group>
        ))}
      </group>

      {/* =================================================================
          BALE REMBUG — TRADITIONAL OPEN LIMASAN GAZEBO (NW Corner)
         ================================================================= */}
      <group
        position={[-4.7, 0.08, -5.1]}
        onClick={(e) => {
          e.stopPropagation();
          openById('gazebo-bale');
        }}
        onPointerOver={cursorOn}
        onPointerOut={cursorOff}
      >
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.1, 0.44, 3.1]} />
          <meshStandardMaterial map={textures.teakMap} color="#966A4B" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.46, 0]} receiveShadow>
          <boxGeometry args={[2.8, 0.05, 2.8]} />
          <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.86} />
        </mesh>
        {/* Corner carved pillars */}
        {[
          [-1.25, -1.25],
          [1.25, -1.25],
          [-1.25, 1.25],
          [1.25, 1.25],
        ].map(([px, pz], i) => (
          <CarvedWoodPillar key={i} position={[px!, 0.44, pz!]} height={2.3} thickness={0.18} withBrackets={false} />
        ))}
        {/* Low teak tea table + miniature terracotta teapot (teko) & cups */}
        <mesh position={[0, 0.64, 0]} castShadow>
          <boxGeometry args={[1.05, 0.06, 0.72]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.64} />
        </mesh>
        <mesh position={[-0.14, 0.76, 0]} castShadow>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.58} />
        </mesh>
        {[0.14, 0.28].map((cx) => (
          <mesh key={cx} position={[cx, 0.72, 0.08]}>
            <cylinderGeometry args={[0.04, 0.032, 0.08, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.6} />
          </mesh>
        ))}
        {/* Maroon & batik floor cushions */}
        {[-0.82, 0.82].map((bx) => (
          <mesh key={bx} position={[bx, 0.56, -0.3]} castShadow>
            <boxGeometry args={[0.52, 0.14, 0.52]} />
            <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.88} />
          </mesh>
        ))}
        <JasmineGarland mode="swag" position={[0, 2.52, 1.25]} span={2.2} sag={0.22} count={15} />
        <Lantern
          position={[0, 2.66, 0]}
          variant="hanging"
          scale={0.82}
          withPointLight
          lightIntensity={5.0}
          lightDistance={7.8}
        />
        <JogloRoof
          position={[0, 2.8, 0]}
          width={3.9}
          depth={3.9}
          variant="limasan"
          detailedTiles={detailedTiles}
          finialScale={0.82}
        />
      </group>

      {/* =================================================================
          MAGICAL POHON HARAPAN (Wishing Tree, NE Corner)
         ================================================================= */}
      <WishingTree
        position={[4.8, 0.08, -4.6]}
        wishCount={wishCount}
        onInteract={() => openById('wishing-tree')}
      />

      {/* =================================================================
          COZY WEDANG & JAJANAN TEA LOUNGE + FESTOON STRING LIGHTS (South)
         ================================================================= */}
      {/* String light wooden posts & overhead warm Edison strands */}
      {[
        [-1.35, 0, 2.0],
        [1.35, 0, 2.0],
        [5.4, 0, 2.1],
        [5.4, 0, 5.4],
        [-3.9, 0, 5.4],
      ].map(([px, py, pz], i) => (
        <mesh key={i} position={[px!, py! + 1.55, pz!]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 3.1, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.72} />
        </mesh>
      ))}
      <GardenFestoon start={[-1.35, 3.0, 2.0]} end={[1.35, 3.0, 2.0]} sag={0.32} bulbs={5} />
      <GardenFestoon start={[1.35, 3.0, 2.0]} end={[5.4, 3.0, 2.1]} sag={0.44} bulbs={7} />
      <GardenFestoon start={[5.4, 3.0, 2.1]} end={[5.4, 3.0, 5.4]} sag={0.38} bulbs={6} />
      <GardenFestoon start={[1.35, 3.0, 2.0]} end={[5.4, 3.0, 5.4]} sag={0.54} bulbs={8} />
      <GardenFestoon start={[-1.35, 3.0, 2.0]} end={[-3.9, 3.0, 5.4]} sag={0.48} bulbs={7} />

      {/* Three round garden bistro tea tables with little stools */}
      {[
        [1.2, 2.6],
        [3.5, 2.4],
        [-3.2, 4.4],
      ].map(([tx, tz], i) => (
        <group key={i} position={[tx!, 0.04, tz!]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 0.68, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.48, 0.48, 0.06, 16]} />
            <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.76} />
          </mesh>
          <mesh position={[0, 0.77, 0]}>
            <dodecahedronGeometry args={[0.075, 0]} />
            <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.6} />
          </mesh>
          {[-0.64, 0.64].map((sx) => (
            <mesh key={sx} position={[sx, 0.22, 0]} castShadow>
              <cylinderGeometry args={[0.17, 0.14, 0.44, 10]} />
              <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.72} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Traditional Wedang Beverage Cart (SE Corner) */}
      <group
        position={[5.4, 0.04, 4.6]}
        rotation={[0, -0.55, 0]}
        onClick={(e) => {
          e.stopPropagation();
          openById('wedang-cart');
        }}
        onPointerOver={cursorOn}
        onPointerOut={cursorOff}
      >
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.72, 0.86]} />
          <meshStandardMaterial map={textures.teakMap} color="#9E7152" roughness={0.68} />
        </mesh>
        {/* Front batik apron */}
        <mesh position={[0, 0.52, 0.44]}>
          <planeGeometry args={[1.45, 0.56]} />
          <meshStandardMaterial map={textures.batikKawung} roughness={0.82} />
        </mesh>
        {/* Wooden cart wheels */}
        {[-0.65, 0.65].map((wx) => (
          <mesh key={wx} position={[wx, 0.22, 0.44]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.07, 12]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.74} />
          </mesh>
        ))}
        {/* Canopy posts & terracotta-blush awning */}
        {[-0.75, 0.75].map((px) =>
          [-0.36, 0.36].map((pz) => (
            <mesh key={`${px}-${pz}`} position={[px, 1.38, pz]} castShadow>
              <cylinderGeometry args={[0.03, 0.03, 0.96, 6]} />
              <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
            </mesh>
          )),
        )}
        <mesh position={[0, 1.92, 0]} rotation={[0.12, 0, 0]} castShadow>
          <boxGeometry args={[1.95, 0.1, 1.18]} />
          <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.82} />
        </mesh>
        {/* Miniature wedang jars & teapot on counter */}
        <mesh position={[-0.35, 1.04, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.12, 0.24, 10]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.64} />
        </mesh>
        <mesh position={[0.25, 1.02, 0]} castShadow>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.6} />
        </mesh>
        <Lantern
          position={[0, 1.84, 0.45]}
          variant="hanging"
          scale={0.68}
          withPointLight
          lightIntensity={4.6}
          lightDistance={7.5}
        />
        <FloralArrangement variant="cluster" position={[-0.78, 1.88, 0.5]} scale={0.58} seed={520} />
      </group>

      {/* Pathway lanterns, floral beds & outer tropical miniature trees */}
      <Lantern
        position={[-1.35, 0.04, 2.0]}
        variant="post"
        scale={0.86}
        withPointLight
        lightIntensity={4.2}
        lightDistance={7}
      />
      <Lantern position={[1.35, 0.04, 2.0]} variant="post" scale={0.86} />
      <Lantern position={[-1.35, 0.08, -3.5]} variant="post" scale={0.86} />
      <Lantern
        position={[1.35, 0.08, -3.5]}
        variant="post"
        scale={0.86}
        withPointLight
        lightIntensity={4.5}
        lightDistance={7.5}
      />

      <FloralArrangement variant="bed" position={[3.2, 0, 6.3]} scale={1.15} withMaroonAccent seed={532} />
      <FloralArrangement variant="bed" position={[2.2, 0.06, -5.6]} scale={1.3} seed={533} />
      <FloralArrangement variant="bed" position={[-1.6, 0, 6.2]} scale={1.3} withMaroonAccent seed={534} />

      <MiniatureTree position={[-6.4, 0, 5.6]} scale={1.22} variant="canopy" seed={541} />
      <MiniatureTree position={[6.4, 0, 5.9]} scale={1.06} variant="kamboja" seed={542} />
      <MiniatureTree position={[6.6, 0, -2.6]} scale={1.08} variant="kamboja" seed={543} />
      <MiniatureTree position={[-0.9, 0.04, -5.6]} scale={1.05} variant="canopy" seed={544} />

      {/* Two fishing ponds — Sendang Tirta (SW) & Sendang Kencana (E) */}
      {ROUND_FISHING_PONDS.map((pond, i) => (
        <FishingPond
          key={pond.id}
          pond={pond}
          seed={i * 3 + 1}
          onInteract={() => openById(pondInteractableId(pond.id))}
        />
      ))}

      {/* Friendly Host NPC — Pak Wiryo */}
      <ReceptionistNPC
        id="npc-wiryo"
        roomId="taman-rembug"
        variant="male"
        position={[2.2, 0.04, 4.3]}
        baseRotationY={-0.65}
        dayOutfitColor="#B9C4AB"
        nightOutfitColor="#344B3C"
        sleeveColor="#A5B393"
      />

      {/* West Return Portal back to Room 01 — Pelataran Pambagya */}
      <ReturnPortalGate
        roomId="taman-rembug"
        interactableId="taman-return"
        position={[-7.5, 0.04, -0.4]}
        rotationY={Math.PI / 2}
      />
    </group>
  );
}
