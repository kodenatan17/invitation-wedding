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
import { TraditionalUmbrella } from '../components/TraditionalUmbrella';
import { Lantern } from '../components/Lantern';
import { MiniatureTree } from '../components/MiniatureTree';

interface PendopoAgungRoomProps {
  detailedTiles?: boolean;
}

const DAY_BRIDE_KEBAYA = new THREE.Color('#F2CCC5');
const NIGHT_BRIDE_KEBAYA = new THREE.Color('#6E2834');
const DAY_GROOM_BESKAP = new THREE.Color('#F3E6D3');
const NIGHT_GROOM_BESKAP = new THREE.Color('#652530');

/**
 * Stylized chibi Bride (Nurul) & Groom (Ferry) seated together on the carved royal
 * Kursi Pelaminan bench, complete with Javanese Paes Ageng, Cunduk Mentul gold sunburst pins,
 * ronce melati, beskap, kalung melati, blangkon, and smooth Day/Night attire transition!
 */
function RoyalCoupleOnPelaminan({ position }: { position: [number, number, number] }) {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const isNearby = useWorldStore((s) => s.nearbyInteractable?.id === 'couple-pelaminan');

  const brideMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const groomMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const brideWaveRef = useRef<THREE.Group>(null);
  const groomWaveRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  const item = useMemo(
    () => INTERACTABLES_BY_ROOM['pendopo-agung'].find((i) => i.id === 'couple-pelaminan'),
    [],
  );

  useFrame((_, delta) => {
    const t = worldRuntime.elapsed;
    const nf = worldRuntime.nightFactor;
    const dt = Math.min(delta, 0.05);

    if (brideMatRef.current) {
      brideMatRef.current.color.lerpColors(DAY_BRIDE_KEBAYA, NIGHT_BRIDE_KEBAYA, nf * 0.9);
    }
    if (groomMatRef.current) {
      groomMatRef.current.color.lerpColors(DAY_GROOM_BESKAP, NIGHT_GROOM_BESKAP, nf * 0.9);
    }

    const greet = isNearby ? 1 : 0;
    if (groomWaveRef.current) {
      const target = greet ? 2.25 + Math.sin(t * 5.2) * 0.25 : 0.34 + Math.sin(t * 1.5) * 0.05;
      groomWaveRef.current.rotation.z = THREE.MathUtils.damp(
        groomWaveRef.current.rotation.z,
        target,
        5,
        dt,
      );
    }
    if (brideWaveRef.current) {
      const target = greet ? -2.2 + Math.sin(t * 5.2 + 0.6) * 0.24 : -0.32 - Math.sin(t * 1.5) * 0.05;
      brideWaveRef.current.rotation.z = THREE.MathUtils.damp(
        brideWaveRef.current.rotation.z,
        target,
        5,
        dt,
      );
    }
    if (beaconRef.current) {
      beaconRef.current.position.y = 2.05 + Math.sin(t * 3.1) * 0.08;
      beaconRef.current.rotation.y = t * 1.4;
    }
  });

  return (
    <group
      position={position}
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
      {/* Carved Royal Kursi Pelaminan Sofa Bench */}
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.05, 0.14, 0.78]} />
        <meshStandardMaterial map={textures.teakMap} color="#92684B" roughness={0.58} />
      </mesh>
      <mesh position={[0, 0.42, 0.04]} castShadow>
        <boxGeometry args={[1.82, 0.12, 0.66]} />
        <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.86, -0.32]} castShadow>
        <boxGeometry args={[2.02, 0.96, 0.14]} />
        <meshStandardMaterial
          map={textures.gebyokMap}
          bumpMap={textures.gebyokBump}
          bumpScale={0.035}
          roughness={0.55}
          metalness={0.18}
        />
      </mesh>
      {/* Carved golden crest atop sofa back */}
      <mesh position={[0, 1.42, -0.32]} castShadow>
        <coneGeometry args={[0.38, 0.28, 4]} />
        <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.72} />
      </mesh>
      {[-0.98, 0.98].map((ax) => (
        <group key={ax} position={[ax, 0, 0]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <boxGeometry args={[0.14, 0.32, 0.72]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[0.14, 0.12, 0.76]} />
            <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.64} />
          </mesh>
        </group>
      ))}

      {/* ================= BRIDE — MBAK NURUL (Seated Left) ================= */}
      <group position={[-0.4, 0.48, 0.04]}>
        {/* Batik Parang seated skirt */}
        <mesh position={[0, 0.08, 0.14]} castShadow>
          <boxGeometry args={[0.42, 0.18, 0.38]} />
          <meshStandardMaterial map={textures.batikParang} roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.14, 0.26]} castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.36, 14]} />
          <meshStandardMaterial map={textures.batikParang} roughness={0.8} />
        </mesh>
        {/* Fitted royal Kebaya bodice */}
        <mesh position={[0, 0.34, 0]} castShadow>
          <cylinderGeometry args={[0.175, 0.195, 0.4, 16]} />
          <meshStandardMaterial ref={brideMatRef} color="#F2CCC5" roughness={0.7} metalness={0.08} />
        </mesh>
        {/* Gold kalung susun necklace draping downward across collarbone */}
        <mesh position={[0, 0.49, 0.165]} rotation={[0.28, 0, Math.PI]}>
          <torusGeometry args={[0.088, 0.015, 6, 14, Math.PI]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.24} metalness={0.82} />
        </mesh>
        {/* Left waving arm */}
        <group ref={brideWaveRef} position={[-0.21, 0.46, 0]}>
          <mesh position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.052, 0.16, 6, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.72} />
          </mesh>
          <mesh position={[0, -0.25, 0]}>
            <sphereGeometry args={[0.048, 8, 8]} />
            <meshStandardMaterial color="#F2CDB3" roughness={0.72} />
          </mesh>
        </group>
        {/* Right arm resting near Ferry */}
        <mesh position={[0.19, 0.32, 0.08]} rotation={[0, 0, 0.45]} castShadow>
          <capsuleGeometry args={[0.05, 0.18, 6, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.72} />
        </mesh>
        {/* Chibi Bride Head + Paes + 5 Golden Cunduk Mentul + Long Ronce Melati */}
        <group position={[0, 0.74, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.238, 18, 16]} />
            <meshStandardMaterial color="#F2CDB3" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.068, -0.068]} castShadow>
            <sphereGeometry args={[0.252, 16, 14]} />
            <meshStandardMaterial color="#241B17" roughness={0.72} />
          </mesh>
          {/* Konde bun */}
          <mesh position={[0, 0, -0.25]} scale={[1.32, 0.9, 0.85]} castShadow>
            <sphereGeometry args={[0.13, 12, 10]} />
            <meshStandardMaterial color="#241B17" roughness={0.72} />
          </mesh>
          {/* Iconic 5 Javanese golden Cunduk Mentul sunburst ornaments! */}
          {[-0.62, -0.31, 0, 0.31, 0.62].map((ang, i) => (
            <group key={i} rotation={[0, 0, ang]} position={[0, 0.06, -0.04]}>
              <mesh position={[0, 0.29, 0]}>
                <cylinderGeometry args={[0.006, 0.006, 0.16, 4]} />
                <meshStandardMaterial color={DAY_PALETTE.goldBright} metalness={0.85} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.37, 0]}>
                <octahedronGeometry args={[0.036, 0]} />
                <meshStandardMaterial
                  color={NIGHT_PALETTE.lanternWarm}
                  emissive={NIGHT_PALETTE.lanternGold}
                  emissiveIntensity={0.4}
                  metalness={0.85}
                  roughness={0.2}
                />
              </mesh>
            </group>
          ))}
          {/* Long cascading ivory Ronce Melati beside right cheek */}
          {[0, 1, 2, 3, 4, 5, 6].map((k) => (
            <mesh key={k} position={[-0.2, 0.02 - k * 0.072, 0.04]}>
              <sphereGeometry args={[0.028, 6, 6]} />
              <meshStandardMaterial color="#FFF9EE" roughness={0.5} />
            </mesh>
          ))}
          {/* Soft eyes, cheeks, smile */}
          {[-0.078, 0.078].map((ex) => (
            <mesh key={ex} position={[ex, 0.015, 0.21]}>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#241813" roughness={0.2} />
            </mesh>
          ))}
          {[-0.128, 0.128].map((cx) => (
            <mesh key={cx} position={[cx, -0.04, 0.19]} scale={[1.2, 0.7, 0.4]}>
              <sphereGeometry args={[0.034, 8, 8]} />
              <meshStandardMaterial color="#E7A39A" roughness={0.88} />
            </mesh>
          ))}
          <mesh position={[0, -0.064, 0.218]} rotation={[0.1, 0, Math.PI]}>
            <torusGeometry args={[0.034, 0.008, 6, 10, Math.PI]} />
            <meshStandardMaterial color="#8A5448" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {/* ================= GROOM — MAS FERRY (Seated Right) ================= */}
      <group position={[0.4, 0.48, 0.04]}>
        {/* Batik Parang seated garment */}
        <mesh position={[0, 0.08, 0.14]} castShadow>
          <boxGeometry args={[0.45, 0.18, 0.38]} />
          <meshStandardMaterial map={textures.batikParang} roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.14, 0.26]} castShadow>
          <cylinderGeometry args={[0.21, 0.22, 0.36, 14]} />
          <meshStandardMaterial map={textures.batikParang} roughness={0.8} />
        </mesh>
        {/* Royal Beskap jacket */}
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.205, 0.2, 0.42, 16]} />
          <meshStandardMaterial ref={groomMatRef} color="#F3E6D3" roughness={0.72} metalness={0.06} />
        </mesh>
        {/* Traditional ivory jasmine wedding necklace (kalung ronce melati) */}
        {[-0.1, -0.06, 0, 0.06, 0.1].map((mx, i) => (
          <mesh key={i} position={[mx, 0.46 - Math.abs(i - 2) * 0.02 + (i === 2 ? -0.14 : -0.06), 0.195]}>
            <sphereGeometry args={[0.026, 6, 6]} />
            <meshStandardMaterial color="#FFF9EE" roughness={0.5} />
          </mesh>
        ))}
        {/* Golden keris hilt resting front-waist */}
        <mesh position={[0.02, 0.26, 0.22]} rotation={[0.2, 0, -0.15]}>
          <boxGeometry args={[0.055, 0.22, 0.04]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.78} />
        </mesh>
        {/* Right waving arm */}
        <group ref={groomWaveRef} position={[0.23, 0.48, 0]}>
          <mesh position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.055, 0.17, 6, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.74} />
          </mesh>
          <mesh position={[0, -0.26, 0]}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshStandardMaterial color="#F2CDB3" roughness={0.72} />
          </mesh>
        </group>
        {/* Left arm warm beside Nurul */}
        <mesh position={[-0.2, 0.34, 0.06]} rotation={[0, 0, -0.35]} castShadow>
          <capsuleGeometry args={[0.054, 0.18, 6, 8]} />
          <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.74} />
        </mesh>
        {/* Chibi Groom Head + Blangkon */}
        <group position={[0, 0.78, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.242, 18, 16]} />
            <meshStandardMaterial color="#F2CDB3" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.075, -0.01]} castShadow>
            <sphereGeometry args={[0.256, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial map={textures.batikParang} roughness={0.76} />
          </mesh>
          <mesh position={[0, 0.085, 0.005]} rotation={[Math.PI / 2 + 0.1, 0, 0]} castShadow>
            <torusGeometry args={[0.238, 0.032, 8, 20]} />
            <meshStandardMaterial map={textures.batikParang} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.105, 0.25]}>
            <octahedronGeometry args={[0.028, 0]} />
            <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.24} metalness={0.84} />
          </mesh>
          <mesh position={[0, -0.01, -0.245]} castShadow>
            <sphereGeometry args={[0.086, 10, 10]} />
            <meshStandardMaterial map={textures.batikParang} roughness={0.76} />
          </mesh>
          {[-0.08, 0.08].map((ex) => (
            <mesh key={ex} position={[ex, 0.015, 0.212]}>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#241813" roughness={0.2} />
            </mesh>
          ))}
          {[-0.13, 0.13].map((cx) => (
            <mesh key={cx} position={[cx, -0.04, 0.192]} scale={[1.2, 0.7, 0.4]}>
              <sphereGeometry args={[0.034, 8, 8]} />
              <meshStandardMaterial color="#E7A39A" roughness={0.88} />
            </mesh>
          ))}
          <mesh position={[0, -0.065, 0.222]} rotation={[0.1, 0, Math.PI]}>
            <torusGeometry args={[0.036, 0.008, 6, 10, Math.PI]} />
            <meshStandardMaterial color="#8A5448" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {isNearby ? (
        <mesh ref={beaconRef} position={[0, 2.05, 0.2]}>
          <octahedronGeometry args={[0.14, 0]} />
          <meshStandardMaterial
            color={NIGHT_PALETTE.lanternWarm}
            emissive={NIGHT_PALETTE.lanternGold}
            emissiveIntensity={1.75}
            toneMapped={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}

/** Authentic Javanese Kembar Mayang ceremonial janur & floral bouquet standing in a brass vessel */
function KembarMayang({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.28, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.14, 0.56, 10]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.65} />
      </mesh>
      <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.19, 0.028, 8, 14]} />
        <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.7} />
      </mesh>
      {/* Radiating woven janur kuning spikes & botanical dome */}
      <mesh position={[0, 0.82, 0]} castShadow>
        <dodecahedronGeometry args={[0.26, 1]} />
        <meshStandardMaterial color={DAY_PALETTE.sageRich} roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.22, 1.06, Math.sin(a) * 0.22]}
            rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}
            castShadow
          >
            <coneGeometry args={[0.048, 0.42, 4]} />
            <meshStandardMaterial color={DAY_PALETTE.janurYellow} roughness={0.54} />
          </mesh>
        );
      })}
      <mesh position={[0, 1.24, 0]} castShadow>
        <octahedronGeometry args={[0.14, 0]} />
        <meshStandardMaterial color={DAY_PALETTE.janurTip} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.96, 0.24]}>
        <dodecahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.62} />
      </mesh>
    </group>
  );
}

/**
 * ROOM 03 — PENDOPO AGUNG (Grand Javanese Wedding Pavilion)
 * Features:
 * - Elevated carved Gebyok Pelaminan stage with towering 3-tier Joglo backdrop roof
 * - Interactive chibi Ferry & Nurul seated on the royal bench
 * - Twin Kembar Mayang bouquets & royal Payung Agung ceremonial umbrellas
 * - Restrained maroon & champagne-gold ceremonial aisle runner + instanced wooden guest chairs
 * - Ceremonial Akad Nikah table (left) & miniature Javanese Gamelan + Gong Ageng (right)
 * - Hanging warm brass chandeliers + South return portal to Room 01
 */
export function PendopoAgungRoom({ detailedTiles = true }: PendopoAgungRoomProps) {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const gununganRef = useRef<THREE.MeshStandardMaterial>(null);

  const floorY = 0.22;

  // Sculpted central Gunungan gold plaque over the Gebyok Pelaminan
  const gununganGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.75, 0);
    s.quadraticCurveTo(-0.82, 0.55, -0.45, 0.95);
    s.quadraticCurveTo(-0.2, 1.38, 0, 1.65);
    s.quadraticCurveTo(0.2, 1.38, 0.45, 0.95);
    s.quadraticCurveTo(0.82, 0.55, 0.75, 0);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.05);
    return geo;
  }, []);

  useEffect(() => () => gununganGeo.dispose(), [gununganGeo]);

  useFrame(() => {
    if (gununganRef.current) {
      gununganRef.current.emissiveIntensity = 0.08 + worldRuntime.nightFactor * 0.55;
    }
  });

  const openById = (id: string) => {
    const found = INTERACTABLES_BY_ROOM['pendopo-agung'].find((i) => i.id === id);
    if (found) openDialogue(found);
  };

  const cursorOn = () => {
    document.body.style.cursor = 'pointer';
  };
  const cursorOff = () => {
    document.body.style.cursor = 'auto';
  };

  return (
    <group name="PendopoAgungRoom">
      <DioramaBasePlinth />

      {/* Elevated grand Pendopo Agung polished sandstone floor deck */}
      <mesh position={[0, floorY / 2, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[15.0, floorY, 15.2]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.012}
          color="#EBE0CD"
          roughness={0.76}
          metalness={0.04}
        />
      </mesh>
      {/* Subtle bronze perimeter trim */}
      <mesh position={[0, floorY + 0.008, -0.15]} receiveShadow>
        <boxGeometry args={[14.2, 0.012, 14.3]} />
        <meshStandardMaterial color="#DFD0B7" roughness={0.78} />
      </mesh>

      {/* Restrained maroon royal aisle carpet runner with champagne-gold edging */}
      <mesh position={[0, floorY + 0.018, 1.55]} receiveShadow>
        <boxGeometry args={[2.55, 0.012, 11.4]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.44} metalness={0.48} />
      </mesh>
      <mesh position={[0, floorY + 0.022, 1.55]} receiveShadow>
        <boxGeometry args={[2.22, 0.012, 11.35]} />
        <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.92} />
      </mesh>

      {/* Four iconic central Soko Guru tall teak pillars + overhead cutaway beam frame */}
      {[
        [-2.65, -2.65],
        [2.65, -2.65],
        [-2.65, 0.95],
        [2.65, 0.95],
      ].map(([px, pz], idx) => (
        <CarvedWoodPillar key={idx} position={[px!, floorY, pz!]} height={3.55} thickness={0.27} />
      ))}
      {/* Open cutaway Tumpangsari perimeter ring beam (keeps isometric interior 100% visible!) */}
      {[-2.65, 0.95].map((bz) => (
        <mesh key={`bz-${bz}`} position={[0, floorY + 3.62, bz]} castShadow>
          <boxGeometry args={[5.8, 0.18, 0.24]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
        </mesh>
      ))}
      {[-2.65, 2.65].map((bx) => (
        <mesh key={`bx-${bx}`} position={[bx, floorY + 3.62, -0.85]} castShadow>
          <boxGeometry args={[0.24, 0.18, 3.9]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
        </mesh>
      ))}
      {/* Warm hanging Pendopo chandelier lanterns on central beams */}
      <Lantern
        position={[-1.35, floorY + 3.52, -0.85]}
        variant="hanging"
        withPointLight
        lightIntensity={5.8}
        lightDistance={9.5}
      />
      <Lantern
        position={[1.35, floorY + 3.52, -0.85]}
        variant="hanging"
        withPointLight
        lightIntensity={5.8}
        lightDistance={9.5}
      />
      <JasmineGarland mode="swag" position={[0, floorY + 3.5, 0.96]} span={4.9} sag={0.34} count={25} />

      {/* =================================================================
          NORTH ROYAL PELAMINAN STAGE (Ferry & Nurul + Grand Gebyok + Joglo!)
         ================================================================= */}
      <group position={[0, floorY, -5.85]}>
        {/* Raised stage deck */}
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.8, 0.48, 3.6]} />
          <meshStandardMaterial map={textures.sandstoneMap} color="#DFCFAF" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.49, 0]} receiveShadow>
          <boxGeometry args={[10.4, 0.02, 3.3]} />
          <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.9} />
        </mesh>
        {/* 3 Wide Ceremonial Front Steps */}
        {[0, 1, 2].map((s) => (
          <mesh key={s} position={[0, 0.08 + s * 0.16, 2.28 - s * 0.26]} castShadow receiveShadow>
            <boxGeometry args={[4.4 - s * 0.15, 0.16, 0.34]} />
            <meshStandardMaterial color={s === 1 ? '#EFE2CE' : '#E2D2BA'} roughness={0.82} />
          </mesh>
        ))}

        {/* Monumental 3-Bay Carved Gebyok Backdrop Wall */}
        <mesh position={[0, 2.32, -1.18]} castShadow receiveShadow>
          <boxGeometry args={[9.8, 3.7, 0.28]} />
          <meshStandardMaterial map={textures.teakMap} color="#8E6244" roughness={0.66} />
        </mesh>
        {[-3.25, 0, 3.25].map((gx, idx) => (
          <mesh key={gx} position={[gx, 2.24, -1.01]} castShadow>
            <boxGeometry args={[idx === 1 ? 2.65 : 2.35, 3.1, 0.06]} />
            <meshStandardMaterial
              map={textures.gebyokMap}
              bumpMap={textures.gebyokBump}
              bumpScale={0.045}
              roughness={0.55}
              metalness={0.18}
            />
          </mesh>
        ))}

        {/* Sculpted gilded Gunungan centerpiece directly behind Ferry & Nurul */}
        <mesh position={[0, 1.85, -0.94]} geometry={gununganGeo} castShadow>
          <meshStandardMaterial
            ref={gununganRef}
            color={DAY_PALETTE.goldBright}
            emissive={NIGHT_PALETTE.lanternGold}
            emissiveIntensity={0.08}
            roughness={0.28}
            metalness={0.72}
          />
        </mesh>

        {/* Stage Pillars */}
        {[-4.7, -1.65, 1.65, 4.7].map((px) => (
          <CarvedWoodPillar key={px} position={[px, 0.48, -0.82]} height={3.55} thickness={0.24} />
        ))}

        {/* Lush floral pelaminan arch canopy & cascading jasmine curtain */}
        {[-3.4, -1.9, -0.7, 0.7, 1.9, 3.4].map((fx, i) => (
          <FloralArrangement
            key={fx}
            variant="cluster"
            position={[fx, 3.68 + (Math.abs(fx) < 1 ? 0.22 : 0), -0.75]}
            scale={1.25}
            withMaroonAccent={i % 2 === 0}
            seed={400 + i}
          />
        ))}
        {[-2.8, -1.95, -1.1, 1.1, 1.95, 2.8].map((jx) => (
          <JasmineGarland
            key={jx}
            mode="strand"
            position={[jx, 3.52, -0.72]}
            length={1.08}
            count={16}
          />
        ))}
        <FloralArrangement variant="bed" position={[-3.4, 0.48, 0.88]} scale={1.3} withMaroonAccent seed={410} />
        <FloralArrangement variant="bed" position={[3.4, 0.48, 0.88]} scale={1.3} withMaroonAccent seed={411} />

        {/* Twin Royal Payung Agung umbrellas & warm Pelaminan lanterns */}
        <TraditionalUmbrella position={[-4.0, 0.48, -0.05]} height={2.95} radius={0.78} />
        <TraditionalUmbrella position={[4.0, 0.48, -0.05]} height={2.95} radius={0.78} />
        <Lantern
          position={[-2.4, 3.62, -0.32]}
          variant="hanging"
          withPointLight
          lightIntensity={6.2}
          lightDistance={9.0}
        />
        <Lantern
          position={[2.4, 3.62, -0.32]}
          variant="hanging"
          withPointLight
          lightIntensity={6.2}
          lightDistance={9.0}
        />

        {/* Hero Bride & Groom — Ferry & Nurul seated on royal bench */}
        <RoyalCoupleOnPelaminan position={[0, 0.49, 0.08]} />

        {/* Towering 3-tier Grand Javanese Joglo roof crowning the Pelaminan backdrop */}
        <JogloRoof
          position={[0, 4.18, -1.32]}
          width={11.0}
          depth={4.0}
          variant="grand"
          detailedTiles={detailedTiles}
          finialScale={1.38}
        />
      </group>

      {/* Twin Kembar Mayang flanking foot of Pelaminan stairs */}
      <KembarMayang position={[-2.35, floorY, -3.55]} />
      <KembarMayang position={[2.35, floorY, -3.55]} />

      {/* =================================================================
          CEREMONIAL AKAD NIKAH TABLE (West side of Pendopo)
         ================================================================= */}
      <group
        position={[-4.45, floorY, -0.15]}
        onClick={(e) => {
          e.stopPropagation();
          openById('akad-table');
        }}
        onPointerOver={cursorOn}
        onPointerOut={cursorOff}
      >
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.72, 1.02]} />
          <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.85} />
        </mesh>
        {/* Gold batik runner strip */}
        <mesh position={[0, 0.728, 0]}>
          <boxGeometry args={[1.68, 0.015, 0.36]} />
          <meshStandardMaterial map={textures.batikParang} roughness={0.78} />
        </mesh>
        {/* Golden mahar keepsake box & small floral bowl */}
        <mesh position={[-0.36, 0.84, 0]} castShadow>
          <boxGeometry args={[0.3, 0.2, 0.24]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.76} />
        </mesh>
        <FloralArrangement variant="cluster" position={[0.32, 0.76, 0]} scale={0.55} seed={420} />
        {/* Four dainty low cushions around Akad table */}
        {[-0.45, 0.45].map((cx) =>
          [-0.74, 0.74].map((cz) => (
            <mesh key={`${cx}-${cz}`} position={[cx, 0.08, cz]} castShadow>
              <cylinderGeometry args={[0.24, 0.26, 0.14, 12]} />
              <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.86} />
            </mesh>
          )),
        )}
      </group>

      {/* =================================================================
          MINIATURE JAVANESE GAMELAN & GONG AGENG (East side of Pendopo)
         ================================================================= */}
      <group
        position={[4.85, floorY, -0.55]}
        rotation={[0, -0.35, 0]}
        onClick={(e) => {
          e.stopPropagation();
          openById('gamelan-set');
        }}
        onPointerOver={cursorOn}
        onPointerOut={cursorOff}
      >
        {/* Gong Ageng carved wooden rack (gayor) */}
        <group position={[0.45, 0, -0.55]}>
          {[-0.65, 0.65].map((gx) => (
            <mesh key={gx} position={[gx, 0.78, 0]} castShadow>
              <boxGeometry args={[0.1, 1.56, 0.12]} />
              <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.62} />
            </mesh>
          ))}
          <mesh position={[0, 1.56, 0]} castShadow>
            <boxGeometry args={[1.65, 0.14, 0.16]} />
            <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.65} />
          </mesh>
          {/* Hanging bronze Gong Ageng disc + center boss (pencu) */}
          <mesh position={[0, 0.88, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.44, 0.44, 0.09, 20]} />
            <meshStandardMaterial color="#8F6A36" roughness={0.28} metalness={0.82} />
          </mesh>
          <mesh position={[0, 0.88, 0.06]}>
            <sphereGeometry args={[0.11, 12, 10]} />
            <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.22} metalness={0.88} />
          </mesh>
        </group>

        {/* Saron bronze xylophone trough */}
        <group position={[-0.35, 0, 0.35]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[1.22, 0.32, 0.36]} />
            <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.62} />
          </mesh>
          {[-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].map((kx, i) => (
            <mesh key={kx} position={[kx, 0.36, 0]}>
              <boxGeometry args={[0.11, 0.03, 0.24 - i * 0.008]} />
              <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.26} metalness={0.84} />
            </mesh>
          ))}
        </group>

        {/* Kendang double-headed Javanese drum */}
        <mesh position={[-0.7, 0.22, -0.35]} rotation={[0.1, 0.5, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.14, 0.19, 0.58, 12]} />
          <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.64} />
        </mesh>
      </group>

      {/* =================================================================
          GUEST SEATING CLUSTERS (Left & Right flanking central aisle)
         ================================================================= */}
      {([-1, 1] as const).map((side) =>
        [2.25, 3.25, 4.25].map((rz) =>
          [2.85, 3.9, 4.95].map((cx) => (
            <group key={`${side}-${rz}-${cx}`} position={[side * cx, floorY, rz]}>
              <mesh position={[0, 0.28, 0]} castShadow>
                <boxGeometry args={[0.48, 0.06, 0.46]} />
                <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.56, 0.2]} castShadow>
                <boxGeometry args={[0.46, 0.5, 0.05]} />
                <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.42} metalness={0.5} />
              </mesh>
              {/* Soft blush chair sash ribbon */}
              <mesh position={[0, 0.54, 0.232]}>
                <boxGeometry args={[0.48, 0.11, 0.025]} />
                <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.82} />
              </mesh>
              {[-0.19, 0.19].map((lx) =>
                [-0.18, 0.18].map((lz) => (
                  <mesh key={`${lx}-${lz}`} position={[lx, 0.14, lz]}>
                    <cylinderGeometry args={[0.022, 0.022, 0.28, 6]} />
                    <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.68} />
                  </mesh>
                )),
              )}
            </group>
          )),
        ),
      )}

      {/* Aisle decorative floral urns & perimeter miniature garden lanterns / trees */}
      <FloralArrangement variant="pot" position={[-2.15, floorY, 5.5]} scale={0.95} withMaroonAccent seed={431} />
      <FloralArrangement variant="pot" position={[2.15, floorY, 5.5]} scale={0.95} withMaroonAccent seed={432} />
      <Lantern position={[-6.4, floorY, 6.2]} variant="post" />
      <Lantern position={[6.4, floorY, 6.2]} variant="post" />
      <Lantern position={[-6.4, floorY, -3.2]} variant="post" />
      <Lantern position={[6.4, floorY, -3.2]} variant="post" />

      <MiniatureTree position={[-8.1, 0, -6.4]} scale={1.18} variant="canopy" seed={441} />
      <MiniatureTree position={[8.1, 0, -6.4]} scale={1.18} variant="canopy" seed={442} />
      <MiniatureTree position={[-8.1, 0, 6.2]} scale={1.0} variant="kamboja" seed={443} />
      <MiniatureTree position={[8.1, 0, 6.2]} scale={1.0} variant="blossom" seed={444} />

      {/* South Return Portal back to Room 01 — Pelataran Pambagya */}
      <ReturnPortalGate
        roomId="pendopo-agung"
        interactableId="pendopo-return"
        position={[0, floorY, 7.35]}
        rotationY={Math.PI}
      />
    </group>
  );
}
