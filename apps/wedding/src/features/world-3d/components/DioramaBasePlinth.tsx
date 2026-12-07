'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, INTERACTABLES_BY_ROOM, NIGHT_PALETTE, type WorldRoomId } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { useWorldStore, worldRuntime } from '../store';
import { CarvedWoodPillar } from './CarvedWoodPillar';
import { JasmineGarland } from './JasmineGarland';
import { FloralArrangement } from './FloralArrangement';
import { Lantern } from './Lantern';

function roundedSquare(size: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = radius;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

function scaleUVs(geo: THREE.BufferGeometry, factor: number): void {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * factor, uv.getY(i) * factor);
  }
  uv.needsUpdate = true;
}

const DAY_GRASS_TINT = new THREE.Color('#F3F5EC');
const NIGHT_GRASS_TINT = new THREE.Color('#476252');

/**
 * Shared collectible museum plinth base matching Room 01's silhouette across Rooms 02, 03, and 04.
 * Top grass surface sits cleanly at y = 0.000.
 */
export function DioramaBasePlinth() {
  const textures = useWorldTextures();
  const grassMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { topLawnGeo, stoneRimGeo, soilGeo, woodBaseGeo, brassTrimGeo } = useMemo(() => {
    const lawn = new THREE.ExtrudeGeometry(roundedSquare(19.6, 2.5), {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    lawn.rotateX(Math.PI / 2);
    scaleUVs(lawn, 0.05);

    const rim = new THREE.ExtrudeGeometry(roundedSquare(19.86, 2.6), {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    rim.rotateX(Math.PI / 2);

    const soil = new THREE.ExtrudeGeometry(roundedSquare(19.45, 2.45), {
      depth: 0.85,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    soil.rotateX(Math.PI / 2);
    scaleUVs(soil, 0.12);

    const base = new THREE.ExtrudeGeometry(roundedSquare(20.1, 2.7), {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    base.rotateX(Math.PI / 2);
    scaleUVs(base, 0.12);

    const trim = new THREE.ExtrudeGeometry(roundedSquare(20.26, 2.75), {
      depth: 0.08,
      bevelEnabled: false,
    });
    trim.rotateX(Math.PI / 2);

    return {
      topLawnGeo: lawn,
      stoneRimGeo: rim,
      soilGeo: soil,
      woodBaseGeo: base,
      brassTrimGeo: trim,
    };
  }, []);

  useEffect(() => {
    return () => {
      topLawnGeo.dispose();
      stoneRimGeo.dispose();
      soilGeo.dispose();
      woodBaseGeo.dispose();
      brassTrimGeo.dispose();
    };
  }, [topLawnGeo, stoneRimGeo, soilGeo, woodBaseGeo, brassTrimGeo]);

  useFrame(() => {
    if (grassMatRef.current) {
      grassMatRef.current.color.lerpColors(
        DAY_GRASS_TINT,
        NIGHT_GRASS_TINT,
        worldRuntime.nightFactor * 0.8,
      );
    }
  });

  return (
    <group name="DioramaBasePlinth">
      <mesh geometry={topLawnGeo} position={[0, -0.08, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          ref={grassMatRef}
          map={textures.grassMap}
          color="#F3F5EC"
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>
      <mesh geometry={stoneRimGeo} position={[0, -0.34, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#D8C8B0" roughness={0.88} />
      </mesh>
      <mesh geometry={soilGeo} position={[0, -0.58, 0]} receiveShadow castShadow>
        <meshStandardMaterial map={textures.sandstoneMap} color="#C2AC8E" roughness={0.92} />
      </mesh>
      <mesh geometry={brassTrimGeo} position={[0, -1.42, 0]}>
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.68} />
      </mesh>
      <mesh geometry={woodBaseGeo} position={[0, -1.52, 0]} receiveShadow castShadow>
        <meshStandardMaterial map={textures.teakMap} color="#6A4834" roughness={0.62} metalness={0.08} />
      </mesh>
    </group>
  );
}

interface ReturnPortalGateProps {
  roomId: WorldRoomId;
  interactableId: string;
  position: [number, number, number];
  rotationY?: number;
}

/**
 * Handcrafted carved Javanese archway returning seamlessly back to Room 01 — Pelataran Pambagya.
 * Clickable directly or triggered with [E] / tap prompt when walking close.
 */
export function ReturnPortalGate({
  roomId,
  interactableId,
  position,
  rotationY = 0,
}: ReturnPortalGateProps) {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const isNearby = useWorldStore((s) => s.nearbyInteractable?.id === interactableId);
  const beaconRef = useRef<THREE.Mesh>(null);
  const padMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const item = useMemo(
    () => INTERACTABLES_BY_ROOM[roomId].find((i) => i.id === interactableId),
    [roomId, interactableId],
  );

  useFrame(() => {
    const t = worldRuntime.elapsed;
    if (beaconRef.current) {
      beaconRef.current.position.y = 2.0 + Math.sin(t * 3.1) * 0.08;
      beaconRef.current.rotation.y = t * 1.4;
    }
    if (padMatRef.current) {
      const pulse = 0.42 + Math.sin(t * 2.5) * 0.16;
      padMatRef.current.opacity = isNearby ? 0.78 : pulse * (0.4 + worldRuntime.nightFactor * 0.45);
    }
  });

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        if (item) openDialogue(item);
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Warm golden floor threshold ring indicating live portal */}
      <mesh position={[0, 0.02, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.62, 24]} />
        <meshBasicMaterial
          ref={padMatRef}
          color={NIGHT_PALETTE.lanternGold}
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </mesh>

      <CarvedWoodPillar position={[-1.25, 0, 0]} height={2.55} thickness={0.2} ornamentScale={0.8} />
      <CarvedWoodPillar position={[1.25, 0, 0]} height={2.55} thickness={0.2} ornamentScale={0.8} />

      {/* Teak lintel & mini terracotta coping roof */}
      <mesh position={[0, 2.52, 0]} castShadow>
        <boxGeometry args={[3.2, 0.2, 0.68]} />
        <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.68, 0]} castShadow>
        <boxGeometry args={[3.45, 0.12, 0.88]} />
        <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.82} />
      </mesh>
      <mesh position={[0, 2.79, 0]} castShadow>
        <boxGeometry args={[2.5, 0.1, 0.52]} />
        <meshStandardMaterial color={DAY_PALETTE.terracottaDark} roughness={0.82} />
      </mesh>

      {/* Plaque readable on both sides */}
      <mesh position={[0, 2.34, 0.36]} castShadow>
        <boxGeometry args={[2.0, 0.52, 0.06]} />
        <meshStandardMaterial map={textures.portalPelataran} roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.34, -0.36]} rotation={[0, Math.PI, 0]}>
        <boxGeometry args={[2.0, 0.52, 0.06]} />
        <meshStandardMaterial map={textures.portalPelataran} roughness={0.5} />
      </mesh>

      <JasmineGarland mode="swag" position={[0, 2.15, 0.25]} span={2.1} sag={0.22} count={15} />
      <FloralArrangement variant="cluster" position={[-1.18, 2.48, 0.35]} scale={0.72} seed={301} />
      <FloralArrangement variant="cluster" position={[1.18, 2.48, 0.35]} scale={0.72} seed={302} />
      <Lantern
        position={[-1.25, 2.42, 0.42]}
        variant="hanging"
        scale={0.7}
        withPointLight
        lightIntensity={3.6}
        lightDistance={6}
      />
      <Lantern position={[1.25, 2.42, 0.42]} variant="hanging" scale={0.7} />

      {isNearby ? (
        <mesh ref={beaconRef} position={[0, 2.0, 0.6]}>
          <octahedronGeometry args={[0.14, 0]} />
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
