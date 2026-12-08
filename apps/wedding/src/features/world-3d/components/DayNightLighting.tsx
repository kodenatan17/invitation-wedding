'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { DAY_PALETTE, NIGHT_PALETTE } from '../palette';
import { useWorldStore, worldRuntime, type QualityTier } from '../store';

export interface DayNightLightingProps {
  quality: QualityTier;
  /** Key light shadow map size (lighter profile on Safari, see browser.ts) */
  shadowMapSize: number;
  shadowBlurSamples: number;
}

const C_DAY_BG = new THREE.Color('#C8DFEC');
const C_NIGHT_BG = new THREE.Color(NIGHT_PALETTE.midnightBlue);
const C_DAY_FOG = new THREE.Color(DAY_PALETTE.fog);
const C_NIGHT_FOG = new THREE.Color(NIGHT_PALETTE.fog);
const C_DAY_SUN = new THREE.Color('#FFF0D6');
const C_NIGHT_MOON = new THREE.Color(NIGHT_PALETTE.moonColor);
const C_DAY_HEMI_SKY = new THREE.Color('#DCEBF6');
const C_NIGHT_HEMI_SKY = new THREE.Color(NIGHT_PALETTE.hemiSky);
const C_DAY_HEMI_GND = new THREE.Color('#C9B48C');
const C_NIGHT_HEMI_GND = new THREE.Color(NIGHT_PALETTE.hemiGround);
const C_DAY_RIM = new THREE.Color(DAY_PALETTE.fillColor);
const C_NIGHT_RIM = new THREE.Color(NIGHT_PALETTE.rimColor);
const C_DAY_PLINTH_SHADOW = new THREE.Color('#9AAFB8');
const C_NIGHT_PLINTH_SHADOW = new THREE.Color('#060B18');

const C_TMP_POS = new THREE.Vector3();
const SUN_POS = new THREE.Vector3(14, 24, 13);
const MOON_POS = new THREE.Vector3(-14, 21, -11);

/**
 * Smoothly animated Day (Sekar Arum) <-> Night (Ratri Kencana) lighting & atmosphere rig.
 * - Zero world rebuild or reload when switching themes.
 * - Strictly midnight-blue / indigo night sky, fog & ambient light (NEVER red).
 * - Warm golden reflected courtyard bounce light, twinkling stars, floating day petals,
 *   and drifting night golden particles.
 */
export function DayNightLighting({
  quality,
  shadowMapSize,
  shadowBlurSamples,
}: DayNightLightingProps) {
  const { scene } = useThree();
  const theme = useWorldStore((s) => s.theme);

  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const courtyardBounceRef = useRef<THREE.PointLight>(null);
  const entranceBounceRef = useRef<THREE.PointLight>(null);
  const pendopoGlowRef = useRef<THREE.PointLight>(null);
  const bgFloorMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const starsRef = useRef<THREE.Points>(null);
  const starsMatRef = useRef<THREE.PointsMaterial>(null);

  const petalsRef = useRef<THREE.InstancedMesh>(null);
  const goldDustRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const petalCount = quality === 'low' ? 14 : 28;
  const dustCount = quality === 'low' ? 18 : 36;
  const starCount = quality === 'low' ? 110 : 220;

  // Deterministic twinkling midnight starfield dome
  const starGeo = useMemo(() => {
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    let s = 4242;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const palette = [
      new THREE.Color('#FFF7E2'),
      new THREE.Color('#CFE0FF'),
      new THREE.Color(NIGHT_PALETTE.lanternWarm),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 34 + rand() * 14;
      const theta = rand() * Math.PI * 2;
      const phi = 0.25 + rand() * 1.1; // Scattered around visible isometric upper backdrop
      positions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      positions[i * 3 + 1] = -4 + Math.cos(phi) * r * 0.9;
      positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
      const col = palette[Math.floor(rand() * palette.length)]!;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [starCount]);

  useEffect(() => () => starGeo.dispose(), [starGeo]);

  // Day floating pastel flower petals metadata
  const floatingPetals = useMemo(() => {
    let s = 5151;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return Array.from({ length: petalCount }, () => ({
      x: (rand() - 0.5) * 16.5,
      z: (rand() - 0.5) * 16.5,
      yStart: 2.2 + rand() * 4.8,
      speed: 0.24 + rand() * 0.24,
      drift: 0.45 + rand() * 0.65,
      phase: rand() * Math.PI * 2,
      size: 0.048 + rand() * 0.036,
      color: rand() > 0.42 ? DAY_PALETTE.blushPink : '#FFF6EA',
    }));
  }, [petalCount]);

  // Night floating warm golden dust particles metadata
  const goldDust = useMemo(() => {
    let s = 8181;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return Array.from({ length: dustCount }, () => ({
      x: (rand() - 0.5) * 15,
      z: (rand() - 0.5) * 15,
      baseY: 0.5 + rand() * 3.8,
      speed: 0.16 + rand() * 0.2,
      phase: rand() * Math.PI * 2,
      size: 0.025 + rand() * 0.022,
    }));
  }, [dustCount]);

  useEffect(() => {
    const mesh = petalsRef.current;
    if (!mesh) return;
    floatingPetals.forEach((p, i) => mesh.setColorAt(i, new THREE.Color(p.color)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [floatingPetals]);

  // Initialize background & fog objects once
  useEffect(() => {
    scene.background = C_DAY_BG.clone();
    scene.fog = new THREE.FogExp2(C_DAY_FOG.getHex(), 0.0085);
    return () => {
      scene.fog = null;
    };
  }, [scene]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    worldRuntime.elapsed += dt;
    const t = worldRuntime.elapsed;

    // Smoothly transition nightFactor (0 = Day Sekar Arum, 1 = Night Ratri Kencana)
    const targetNight = theme === 'night' ? 1 : 0;
    worldRuntime.nightFactor = THREE.MathUtils.damp(worldRuntime.nightFactor, targetNight, 2.4, dt);
    const nf = worldRuntime.nightFactor;

    // Background & atmospheric fog (strictly soft sky blue -> deep midnight blue)
    if (scene.background instanceof THREE.Color) {
      scene.background.lerpColors(C_DAY_BG, C_NIGHT_BG, nf);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerpColors(C_DAY_FOG, C_NIGHT_FOG, nf);
      scene.fog.density = THREE.MathUtils.lerp(0.0075, 0.0115, nf);
    }

    // Soft floating drop shadow disc under collectible diorama plinth
    if (bgFloorMatRef.current) {
      bgFloorMatRef.current.color.lerpColors(C_DAY_PLINTH_SHADOW, C_NIGHT_PLINTH_SHADOW, nf);
      bgFloorMatRef.current.opacity = THREE.MathUtils.lerp(0.28, 0.52, nf);
    }

    // Primary Sun (warm morning light) -> Moon (cool indigo-silver light)
    if (keyLightRef.current) {
      C_TMP_POS.lerpVectors(SUN_POS, MOON_POS, nf);
      keyLightRef.current.position.copy(C_TMP_POS);
      keyLightRef.current.color.lerpColors(C_DAY_SUN, C_NIGHT_MOON, nf);
      keyLightRef.current.intensity = THREE.MathUtils.lerp(2.35, 1.05, nf);
    }

    // Opposite Rim / Fill light (gives crisp miniature sculpting at night!)
    if (rimLightRef.current) {
      rimLightRef.current.color.lerpColors(C_DAY_RIM, C_NIGHT_RIM, nf);
      // Cool moon rim is stronger at night so roofs & canopies keep a readable silhouette
      rimLightRef.current.intensity = THREE.MathUtils.lerp(0.42, 1.1, nf);
    }

    // Natural sky/ground hemisphere illumination
    if (hemiLightRef.current) {
      hemiLightRef.current.color.lerpColors(C_DAY_HEMI_SKY, C_NIGHT_HEMI_SKY, nf);
      hemiLightRef.current.groundColor.lerpColors(C_DAY_HEMI_GND, C_NIGHT_HEMI_GND, nf);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(0.62, 0.7, nf);
    }

    // Subtle warm golden bounced light over sandstone courtyard & entrance at night
    const flicker = 1 + Math.sin(t * 3.1) * 0.04;
    if (courtyardBounceRef.current) {
      courtyardBounceRef.current.intensity = nf * 10.5 * flicker;
    }
    if (entranceBounceRef.current) {
      entranceBounceRef.current.intensity = nf * 8.5 * flicker;
    }
    if (pendopoGlowRef.current) {
      pendopoGlowRef.current.intensity = nf * 7.5 * (1 + Math.sin(t * 2.3 + 1.1) * 0.035);
    }

    // Image-based light: soft glossy highlights on clay & gold by day, a faint glint by night
    scene.environmentIntensity = THREE.MathUtils.lerp(0.32, 0.12, nf);

    // Twinkling stars (visible at night only)
    if (starsMatRef.current && starsRef.current) {
      const starOp = Math.max(0, (nf - 0.25) / 0.75) * (0.78 + Math.sin(t * 1.9) * 0.14);
      starsMatRef.current.opacity = starOp;
      starsRef.current.visible = starOp > 0.01;
      starsRef.current.rotation.y = t * 0.008;
    }

    // Floating pastel petals in Day Mode (Sekar Arum)
    if (petalsRef.current) {
      const dayVis = Math.max(0, 1 - nf * 1.35);
      petalsRef.current.visible = dayVis > 0.02;
      if (petalsRef.current.visible) {
        for (let i = 0; i < floatingPetals.length; i++) {
          const p = floatingPetals[i]!;
          const fall = ((t * p.speed + p.phase) % 5.4);
          const y = 5.6 - fall;
          const x = p.x + Math.sin(t * 0.9 + p.phase) * p.drift;
          const z = p.z + Math.cos(t * 0.75 + p.phase) * p.drift * 0.7;
          const edgeFade = Math.min(1, y / 1.2) * Math.min(1, (5.6 - y) / 0.8);
          const sc = p.size * dayVis * Math.max(0, edgeFade);
          dummy.position.set(x, Math.max(0.25, y), z);
          dummy.rotation.set(t * 1.2 + p.phase, t * 0.8 + p.phase, Math.sin(t + p.phase));
          dummy.scale.set(sc * 1.4, sc, sc);
          dummy.updateMatrix();
          petalsRef.current.setMatrixAt(i, dummy.matrix);
        }
        petalsRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // Floating warm golden dust particles in Night Mode (Ratri Kencana)
    if (goldDustRef.current) {
      const nightVis = Math.max(0, (nf - 0.2) / 0.8);
      goldDustRef.current.visible = nightVis > 0.02;
      if (goldDustRef.current.visible) {
        for (let i = 0; i < goldDust.length; i++) {
          const d = goldDust[i]!;
          const rise = (t * d.speed + d.phase) % 3.6;
          const y = 0.45 + rise;
          const x = d.x + Math.sin(t * 0.65 + d.phase) * 0.35;
          const z = d.z + Math.cos(t * 0.55 + d.phase * 1.3) * 0.35;
          const pulse = 0.55 + 0.45 * Math.sin(t * 2.4 + d.phase * 2);
          const fade = Math.min(1, rise / 0.7) * Math.min(1, (3.6 - rise) / 0.9);
          const sc = d.size * nightVis * pulse * Math.max(0, fade);
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          goldDustRef.current.setMatrixAt(i, dummy.matrix);
        }
        goldDustRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group name="DayNightLighting">
      {/* Local studio environment (no network): softboxes give clay & gold their smooth sheen */}
      <Environment resolution={128} frames={1} environmentIntensity={0.32}>
        <color attach="background" args={['#CFE3EF']} />
        <Lightformer form="rect" intensity={2.4} color="#FFF4E2" position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[18, 18, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#D7E8F5" position={[-12, 5, 6]} rotation-y={Math.PI / 2} scale={[14, 5, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#FFE6C2" position={[12, 5, 8]} rotation-y={-Math.PI / 2} scale={[14, 5, 1]} />
        <Lightformer form="ring" intensity={3} color="#FFFFFF" position={[6, 9, 10]} scale={4} />
      </Environment>

      <hemisphereLight ref={hemiLightRef} args={['#DCEBF6', '#C9B48C', 0.62]} />

      {/* Primary Shadow-Casting Key Light (Sun in day -> Moon in night) */}
      <directionalLight
        ref={keyLightRef}
        position={[14, 24, 13]}
        intensity={2.55}
        color="#FFF0D6"
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-camera-near={4}
        shadow-camera-far={55}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-radius={6}
        shadow-blurSamples={shadowBlurSamples}
      />

      {/* Opposite Soft Rim / Fill Light */}
      <directionalLight
        ref={rimLightRef}
        position={[-14, 14, 15]}
        intensity={0.58}
        color={DAY_PALETTE.fillColor}
      />

      {/* Subtle warm golden lantern bounce over the central courtyard & gapura entry at night */}
      <pointLight
        ref={courtyardBounceRef}
        position={[0, 3.6, -0.8]}
        color={NIGHT_PALETTE.lanternGold}
        intensity={0}
        distance={16}
        decay={2}
      />
      {/* Warm lamplight spilling from the Pendopo Agung porch at night */}
      <pointLight
        ref={pendopoGlowRef}
        position={[0, 2.2, -4.6]}
        color={NIGHT_PALETTE.lanternWarm}
        intensity={0}
        distance={10}
        decay={2}
      />
      <pointLight
        ref={entranceBounceRef}
        position={[0, 3.0, 6.2]}
        color={NIGHT_PALETTE.lanternWarm}
        intensity={0}
        distance={14}
        decay={2}
      />

      {/* Twinkling midnight stars */}
      <points ref={starsRef} geometry={starGeo} visible={false}>
        <pointsMaterial
          ref={starsMatRef}
          size={0.28}
          vertexColors
          transparent
          opacity={0}
          sizeAttenuation={false}
          depthWrite={false}
        />
      </points>

      {/* Day floating pastel blossom petals */}
      <instancedMesh ref={petalsRef} args={[undefined, undefined, petalCount]}>
        <circleGeometry args={[1, 6]} />
        <meshStandardMaterial roughness={0.62} side={THREE.DoubleSide} />
      </instancedMesh>

      {/* Night drifting warm golden particles */}
      <instancedMesh ref={goldDustRef} args={[undefined, undefined, dustCount]} visible={false}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color={NIGHT_PALETTE.lanternWarm} toneMapped={false} />
      </instancedMesh>

      {/* Subtle floating plinth drop shadow underneath the collectible diorama island */}
      <mesh position={[0, -2.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[12.8, 36]} />
        <meshBasicMaterial
          ref={bgFloorMatRef}
          color="#9AAFB8"
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
