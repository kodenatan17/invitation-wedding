'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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

interface GaleriTresnaRoomProps {
  detailedTiles?: boolean;
}

const DAY_MAT_BG = new THREE.Color('#F7ECE0');
const NIGHT_MAT_BG = new THREE.Color('#142038');
const DAY_WALL = new THREE.Color('#F3E6D3');
const NIGHT_WALL = new THREE.Color('#27354E');

/**
 * Gold-framed gallery portrait mounted on the cutaway Limasan wall.
 * Dynamically displays the couple's existing optimized WebP artwork and swaps seamlessly
 * between Siang (pastel Sekar Arum) and Malam (maroon-gold Ratri Kencana) when toggled!
 */
function FramedPortrait({
  id,
  assetKey,
  position,
  rotationY = 0,
}: {
  id: string;
  assetKey: string;
  position: [number, number, number];
  rotationY?: number;
}) {
  const theme = useWorldStore((s) => s.theme);
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const isNearby = useWorldStore((s) => s.nearbyInteractable?.id === id);

  const [texPair, setTexPair] = useState<{
    siang: THREE.Texture | null;
    malam: THREE.Texture | null;
  }>({ siang: null, malam: null });

  const backingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lampBulbRef = useRef<THREE.MeshStandardMaterial>(null);
  const artMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  const item = useMemo(
    () => INTERACTABLES_BY_ROOM['galeri-tresna'].find((i) => i.id === id),
    [id],
  );

  useEffect(() => {
    let disposed = false;
    const loader = new THREE.TextureLoader();
    const loaded: THREE.Texture[] = [];

    const loadOne = (url: string, slot: 'siang' | 'malam') => {
      loader.load(
        url,
        (tex) => {
          if (disposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          loaded.push(tex);
          setTexPair((prev) => ({ ...prev, [slot]: tex }));
        },
        undefined,
        () => {
          // Graceful fallback: colored matte backing stays visible if offline/missing
        },
      );
    };

    loadOne(`/images/2d/siang/${assetKey}.webp`, 'siang');
    loadOne(`/images/2d/malam/${assetKey}.webp`, 'malam');

    return () => {
      disposed = true;
      for (const t of loaded) t.dispose();
    };
  }, [assetKey]);

  const activeTex = theme === 'night' ? (texPair.malam ?? texPair.siang) : texPair.siang;

  useFrame(() => {
    const nf = worldRuntime.nightFactor;
    if (backingMatRef.current) {
      backingMatRef.current.color.lerpColors(DAY_MAT_BG, NIGHT_MAT_BG, nf);
    }
    if (lampBulbRef.current) {
      lampBulbRef.current.emissiveIntensity = 0.2 + nf * 2.1;
    }
    if (artMatRef.current) {
      // Keeps illustrated portrait softly illuminated under warm picture light at night
      artMatRef.current.emissiveIntensity = nf * 0.24;
    }
    if (beaconRef.current) {
      beaconRef.current.position.y = 1.48 + Math.sin(worldRuntime.elapsed * 3.4) * 0.06;
      beaconRef.current.rotation.y = worldRuntime.elapsed * 1.6;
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
      {/* Outer teak shadow box */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.76, 2.18, 0.1]} />
        <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.62} />
      </mesh>
      {/* Beveled champagne-gold inner frame */}
      <mesh position={[0, 0, 0.04]} castShadow>
        <boxGeometry args={[1.58, 1.98, 0.06]} />
        <meshStandardMaterial
          color={isNearby ? NIGHT_PALETTE.lanternWarm : DAY_PALETTE.champagneGold}
          emissive={NIGHT_PALETTE.lanternGold}
          emissiveIntensity={isNearby ? 0.55 : 0.06}
          roughness={0.32}
          metalness={0.64}
        />
      </mesh>
      {/* Matting backdrop */}
      <mesh position={[0, 0, 0.075]}>
        <planeGeometry args={[1.34, 1.74]} />
        <meshStandardMaterial ref={backingMatRef} color="#F7ECE0" roughness={0.86} />
      </mesh>
      {/* Crisp themed portrait illustration plane */}
      {activeTex ? (
        <mesh position={[0, 0, 0.085]}>
          <planeGeometry args={[1.22, 1.6]} />
          <meshStandardMaterial
            ref={artMatRef}
            map={activeTex}
            emissive="#FFF1D6"
            emissiveMap={activeTex}
            emissiveIntensity={0}
            transparent
            alphaTest={0.04}
            roughness={0.68}
          />
        </mesh>
      ) : null}

      {/* Top carved gold crest accent */}
      <mesh position={[0, 1.14, 0.05]} castShadow>
        <coneGeometry args={[0.18, 0.16, 4]} />
        <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.7} />
      </mesh>

      {/* Miniature brass museum picture light overhanging top of frame */}
      <group position={[0, 1.24, 0.24]}>
        <mesh position={[0, 0.02, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.28, 6]} />
          <meshStandardMaterial color={NIGHT_PALETTE.antiqueBronze} roughness={0.38} metalness={0.68} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.048, 0.048, 0.66, 8]} />
          <meshStandardMaterial color={NIGHT_PALETTE.antiqueBronze} roughness={0.36} metalness={0.7} />
        </mesh>
        <mesh position={[0, -0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.56, 8]} />
          <meshStandardMaterial
            ref={lampBulbRef}
            color="#FFF6DF"
            emissive={NIGHT_PALETTE.lanternWarm}
            emissiveIntensity={0.2}
            toneMapped={false}
          />
        </mesh>
      </group>

      {isNearby ? (
        <mesh ref={beaconRef} position={[0, 1.48, 0.25]}>
          <octahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial
            color={NIGHT_PALETTE.lanternWarm}
            emissive={NIGHT_PALETTE.lanternGold}
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}

/**
 * Handcrafted miniature keepsake pedestal for the 4 love story milestones (2022–2027).
 */
function StoryPedestal({
  id,
  position,
  sculpture,
}: {
  id: string;
  position: [number, number, number];
  sculpture: 'coffee' | 'compass' | 'rings' | 'gunungan';
}) {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const isNearby = useWorldStore((s) => s.nearbyInteractable?.id === id);
  const relicRef = useRef<THREE.Group>(null);
  const item = useMemo(
    () => INTERACTABLES_BY_ROOM['galeri-tresna'].find((i) => i.id === id),
    [id],
  );

  useFrame(() => {
    if (relicRef.current) {
      relicRef.current.rotation.y = worldRuntime.elapsed * 0.55;
      relicRef.current.position.y = 1.04 + Math.sin(worldRuntime.elapsed * 2.2 + position[0]) * 0.025;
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
      {/* Interactive ground ring */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, isNearby ? 0.56 : 0.48, 20]} />
        <meshBasicMaterial
          color={NIGHT_PALETTE.lanternGold}
          transparent
          opacity={isNearby ? 0.8 : 0.22}
          depthWrite={false}
        />
      </mesh>
      {/* Stone & carved teak column plinth */}
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.14, 0.72]} />
        <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.49, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.72, 0.5]} />
        <meshStandardMaterial
          map={textures.gebyokMap}
          bumpMap={textures.gebyokBump}
          bumpScale={0.028}
          roughness={0.62}
        />
      </mesh>
      <mesh position={[0, 0.89, 0]} castShadow>
        <boxGeometry args={[0.64, 0.09, 0.64]} />
        <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.94, 0]}>
        <boxGeometry args={[0.52, 0.03, 0.52]} />
        <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.86} />
      </mesh>

      {/* Subtle hovering miniature symbolic sculpture */}
      <group ref={relicRef} position={[0, 1.04, 0]}>
        {sculpture === 'coffee' ? (
          <group>
            <mesh position={[0, -0.02, 0]}>
              <cylinderGeometry args={[0.2, 0.18, 0.025, 14]} />
              <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.6} />
            </mesh>
            {[-0.08, 0.08].map((cx) => (
              <mesh key={cx} position={[cx, 0.055, 0]} castShadow>
                <cylinderGeometry args={[0.055, 0.042, 0.11, 10]} />
                <meshStandardMaterial color="#FAF4EA" roughness={0.45} />
              </mesh>
            ))}
          </group>
        ) : null}

        {sculpture === 'compass' ? (
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.14, 0.024, 8, 20]} />
              <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.76} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.12, 0.12, 0.022, 16]} />
              <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.025, 0]} rotation={[0, 0.5, 0]}>
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.4} />
            </mesh>
          </group>
        ) : null}

        {sculpture === 'rings' ? (
          <group>
            <mesh position={[-0.06, 0.05, 0]} rotation={[0.45, 0.35, 0]} castShadow>
              <torusGeometry args={[0.095, 0.022, 10, 22]} />
              <meshStandardMaterial
                color={NIGHT_PALETTE.lanternWarm}
                emissive={NIGHT_PALETTE.lanternGold}
                emissiveIntensity={0.35}
                roughness={0.2}
                metalness={0.88}
              />
            </mesh>
            <mesh position={[0.06, 0.06, 0.02]} rotation={[-0.45, -0.35, 0]} castShadow>
              <torusGeometry args={[0.095, 0.022, 10, 22]} />
              <meshStandardMaterial
                color={NIGHT_PALETTE.lanternWarm}
                emissive={NIGHT_PALETTE.lanternGold}
                emissiveIntensity={0.35}
                roughness={0.2}
                metalness={0.88}
              />
            </mesh>
          </group>
        ) : null}

        {sculpture === 'gunungan' ? (
          <group>
            <mesh position={[0, 0.11, 0]} castShadow>
              <coneGeometry args={[0.14, 0.28, 4]} />
              <meshStandardMaterial
                color={DAY_PALETTE.goldBright}
                emissive={NIGHT_PALETTE.lanternGold}
                emissiveIntensity={0.4}
                roughness={0.25}
                metalness={0.8}
              />
            </mesh>
            <mesh position={[0, 0.28, 0]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshStandardMaterial color="#FFF3CC" roughness={0.2} metalness={0.85} />
            </mesh>
          </group>
        ) : null}
      </group>
    </group>
  );
}

/**
 * ROOM 02 — GALERI TRESNA (Wedding Photography & Love Story Gallery)
 * Cutaway Javanese Limasan pavilion with 6 dual-theme gold-framed portraits,
 * 4 sculptural love story milestone pedestals (2022–2027), curator NPC Mbak Laras,
 * overhead jasmine pergola beams, warm museum picture lights at night, and return portal to Room 01.
 */
export function GaleriTresnaRoom({ detailedTiles = true }: GaleriTresnaRoomProps) {
  const textures = useWorldTextures();
  const northWallRef = useRef<THREE.MeshStandardMaterial>(null);
  const westWallRef = useRef<THREE.MeshStandardMaterial>(null);

  const floorY = 0.2;

  useFrame(() => {
    const nf = worldRuntime.nightFactor;
    if (northWallRef.current) northWallRef.current.color.lerpColors(DAY_WALL, NIGHT_WALL, nf * 0.72);
    if (westWallRef.current) westWallRef.current.color.lerpColors(DAY_WALL, NIGHT_WALL, nf * 0.72);
  });

  return (
    <group name="GaleriTresnaRoom">
      <DioramaBasePlinth />

      {/* Elevated sandstone & warm teakwood gallery deck */}
      <mesh position={[-0.2, 0.1, -0.3]} castShadow receiveShadow>
        <boxGeometry args={[14.8, 0.2, 13.6]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.012}
          color="#E9DBC6"
          roughness={0.8}
        />
      </mesh>
      {/* Inlaid teak parquet runner border framing central exhibition hall */}
      <mesh position={[0.1, floorY + 0.008, 0.1]} receiveShadow>
        <boxGeometry args={[10.8, 0.014, 9.2]} />
        <meshStandardMaterial
          map={textures.teakMap}
          color="#C8A281"
          roughness={0.72}
          metalness={0.06}
        />
      </mesh>
      {/* Central inlaid medallion carpet path */}
      <mesh position={[0, floorY + 0.018, 0.1]} receiveShadow>
        <boxGeometry args={[8.4, 0.012, 6.2]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          color="#EFE3D0"
          roughness={0.82}
        />
      </mesh>
      {/* Restrained maroon gallery runner guiding guests from East entrance */}
      <mesh position={[3.2, floorY + 0.025, 0.2]} receiveShadow>
        <boxGeometry args={[8.4, 0.01, 1.55]} />
        <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.92} />
      </mesh>

      {/* =================================================================
          CUTAWAY NORTH GALLERY WALL (4 Framed Portraits + Limasan Eave!)
         ================================================================= */}
      <group position={[0, floorY, -6.35]}>
        <mesh position={[0, 1.78, 0]} castShadow receiveShadow>
          <boxGeometry args={[13.4, 3.56, 0.34]} />
          <meshStandardMaterial ref={northWallRef} color="#F3E6D3" roughness={0.88} />
        </mesh>
        {/* Lower carved teak wainscot skirting */}
        <mesh position={[0, 0.42, 0.18]} castShadow>
          <boxGeometry args={[13.2, 0.84, 0.08]} />
          <meshStandardMaterial map={textures.teakMap} color="#9E7456" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.86, 0.22]}>
          <boxGeometry args={[13.3, 0.06, 0.1]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.58} />
        </mesh>

        {/* Dividing Soko Guru carved pillars */}
        {[-6.3, -2.95, 0.1, 3.05, 6.1].map((px) => (
          <CarvedWoodPillar
            key={px}
            position={[px, 0, 0.26]}
            height={3.45}
            thickness={0.22}
            withBrackets={false}
          />
        ))}

        {/* Terracotta coping canopy + central Limasan crown roof */}
        <mesh position={[0, 3.62, 0.1]} castShadow>
          <boxGeometry args={[13.8, 0.18, 1.3]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.72} />
        </mesh>
        <mesh position={[0, 3.78, 0.12]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[14.0, 0.14, 1.48]} />
          <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.82} />
        </mesh>
        <JogloRoof
          position={[0.05, 3.85, -0.35]}
          width={6.8}
          depth={2.8}
          variant="limasan"
          detailedTiles={detailedTiles}
          finialScale={0.95}
        />

        {/* Hanging jasmine & warm gallery lanterns */}
        <Lantern
          position={[-4.5, 3.45, 0.65]}
          variant="hanging"
          scale={0.78}
          withPointLight
          lightIntensity={4.6}
          lightDistance={7.5}
        />
        <Lantern
          position={[0.1, 3.45, 0.65]}
          variant="hanging"
          scale={0.82}
          withPointLight
          lightIntensity={5.0}
          lightDistance={8.0}
        />
        <Lantern
          position={[4.5, 3.45, 0.65]}
          variant="hanging"
          scale={0.78}
          withPointLight
          lightIntensity={4.6}
          lightDistance={7.5}
        />
        <JasmineGarland mode="swag" position={[-4.6, 3.32, 0.42]} span={2.7} sag={0.26} count={17} />
        <JasmineGarland mode="swag" position={[-1.4, 3.32, 0.42]} span={2.7} sag={0.26} count={17} />
        <JasmineGarland mode="swag" position={[1.6, 3.32, 0.42]} span={2.7} sag={0.26} count={17} />
        <JasmineGarland mode="swag" position={[4.55, 3.32, 0.42]} span={2.6} sag={0.26} count={17} />

        {/* 4 Framed Themed Wedding Portraits */}
        <FramedPortrait id="gal-frame-1" assetKey="calon-pengantin" position={[-4.55, 2.02, 0.22]} />
        <FramedPortrait id="gal-frame-2" assetKey="calon-pengantin-duduk" position={[-1.42, 2.02, 0.22]} />
        <FramedPortrait id="gal-frame-3" assetKey="altar" position={[1.58, 2.02, 0.22]} />
        <FramedPortrait id="gal-frame-4" assetKey="pagar" position={[4.52, 2.02, 0.22]} />
      </group>

      {/* =================================================================
          CUTAWAY WEST GALLERY WALL (Solo Bride & Groom Portraits!)
         ================================================================= */}
      <group position={[-6.7, floorY, -0.4]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 1.78, 0]} castShadow receiveShadow>
          <boxGeometry args={[11.6, 3.56, 0.34]} />
          <meshStandardMaterial ref={westWallRef} color="#F3E6D3" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.42, 0.18]} castShadow>
          <boxGeometry args={[11.4, 0.84, 0.08]} />
          <meshStandardMaterial map={textures.teakMap} color="#9E7456" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.86, 0.22]}>
          <boxGeometry args={[11.5, 0.06, 0.1]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.58} />
        </mesh>

        {[-4.8, 0, 4.8].map((px) => (
          <CarvedWoodPillar
            key={px}
            position={[px, 0, 0.26]}
            height={3.45}
            thickness={0.22}
            withBrackets={false}
          />
        ))}
        {/* Carved Gebyok center relief panel between Bride & Groom */}
        <mesh position={[0, 2.0, 0.22]} castShadow>
          <boxGeometry args={[1.3, 2.1, 0.06]} />
          <meshStandardMaterial
            map={textures.gebyokMap}
            bumpMap={textures.gebyokBump}
            bumpScale={0.04}
            roughness={0.58}
            metalness={0.14}
          />
        </mesh>
        <mesh position={[0, 3.62, 0.1]} castShadow>
          <boxGeometry args={[12.0, 0.18, 1.25]} />
          <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.72} />
        </mesh>
        <mesh position={[0, 3.78, 0.12]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[12.2, 0.14, 1.42]} />
          <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.82} />
        </mesh>
        <Lantern
          position={[0, 3.42, 0.65]}
          variant="hanging"
          scale={0.8}
          withPointLight
          lightIntensity={4.6}
          lightDistance={7.8}
        />

        {/* Solo Bride (Nurul) & Groom (Ferry) Portraits */}
        <FramedPortrait id="gal-frame-5" assetKey="calon-pengantin-wanita" position={[2.25, 2.02, 0.22]} />
        <FramedPortrait id="gal-frame-6" assetKey="calon-pengantin-pria" position={[-2.25, 2.02, 0.22]} />
      </group>

      {/* 4 Chronological Love Story Keepsake Pedestals (2022 -> 2024 -> 2026 -> 2027) */}
      <StoryPedestal id="story-2022" position={[-2.7, floorY, 1.4]} sculpture="coffee" />
      <StoryPedestal id="story-2024" position={[-0.9, floorY, -1.1]} sculpture="compass" />
      <StoryPedestal id="story-2026" position={[1.1, floorY, 1.4]} sculpture="rings" />
      <StoryPedestal id="story-2027" position={[2.7, floorY, -1.1]} sculpture="gunungan" />

      {/* Two cozy carved gallery viewing benches */}
      {[-2.5, 1.1].map((bx) => (
        <group key={bx} position={[bx, floorY, 4.55]}>
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.65, 0.08, 0.62]} />
            <meshStandardMaterial map={textures.teakMap} color="#9E7354" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[1.48, 0.06, 0.5]} />
            <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.86} />
          </mesh>
          {[-0.65, 0.65].map((lx) => (
            <mesh key={lx} position={[lx, 0.17, 0]} castShadow>
              <boxGeometry args={[0.12, 0.34, 0.52]} />
              <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Corner floral urns, flower beds & garden lanterns */}
      <FloralArrangement variant="pot" position={[-5.4, floorY, -4.9]} scale={1.1} seed={201} />
      <FloralArrangement variant="pot" position={[5.4, floorY, -4.9]} scale={1.1} withMaroonAccent seed={202} />
      <FloralArrangement variant="pot" position={[-5.1, floorY, 4.5]} scale={1.0} withMaroonAccent seed={203} />
      <FloralArrangement variant="pot" position={[5.3, floorY, 4.5]} scale={1.0} seed={204} />
      <FloralArrangement variant="bed" position={[-3.2, 0, 7.6]} scale={1.35} seed={205} />
      <FloralArrangement variant="bed" position={[2.8, 0, 7.6]} scale={1.35} withMaroonAccent seed={206} />
      <Lantern position={[-4.5, 0, 7.4]} variant="post" />
      <Lantern position={[4.4, 0, 7.4]} variant="post" />

      {/* Outer perimeter miniature flowering trees framing the gallery */}
      <MiniatureTree position={[-7.8, 0, 6.6]} scale={1.15} variant="blossom" seed={211} />
      <MiniatureTree position={[7.6, 0, -6.5]} scale={1.2} variant="kamboja" seed={212} />
      <MiniatureTree position={[7.5, 0, 6.2]} scale={1.08} variant="canopy" seed={213} />
      <MiniatureTree position={[-7.8, 0, -7.6]} scale={1.25} variant="canopy" seed={214} />

      {/* Curator NPC — Mbak Laras */}
      <ReceptionistNPC
        id="npc-laras"
        roomId="galeri-tresna"
        variant="female"
        position={[3.2, floorY, 2.7]}
        baseRotationY={-0.75}
        dayOutfitColor="#C9D4BA"
        nightOutfitColor="#3B5449"
        sleeveColor="#B7C5A6"
      />

      {/* East Return Portal back to Room 01 — Pelataran Pambagya */}
      <ReturnPortalGate
        roomId="galeri-tresna"
        interactableId="galeri-return"
        position={[7.45, floorY, 0.2]}
        rotationY={-Math.PI / 2}
      />
    </group>
  );
}
