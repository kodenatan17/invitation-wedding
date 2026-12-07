'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DIORAMA_TONES } from '../palette';
import { worldRuntime } from '../store';
import { createBlossomGeometry } from './blossomGeometry';

export interface MiniatureTreeProps {
  position?: [number, number, number];
  scale?: number;
  /** 'kamboja' (flowering Javanese frangipani), 'canopy' (lush banyan/ketapang), 'blossom' (blush flowering accent) */
  variant?: 'kamboja' | 'canopy' | 'blossom';
  seed?: number;
}

const DAY_FOLIAGE_TINT = new THREE.Color('#FFFFFF');
/** Moonlit deep-forest tint (Ratri Kencana) — keeps a blue cast, never black */
const NIGHT_FOLIAGE_TINT = new THREE.Color('#6F8FA0');

const TRUNK_TUBULAR = 20;
const TRUNK_RADIAL = 14;

// Shared smooth unit sphere for every canopy puff of every tree (one GPU buffer)
let sharedPuffGeo: THREE.SphereGeometry | null = null;
let sharedPuffUsers = 0;
function acquirePuffGeometry(): THREE.SphereGeometry {
  if (!sharedPuffGeo) sharedPuffGeo = new THREE.SphereGeometry(1, 32, 22);
  sharedPuffUsers++;
  return sharedPuffGeo;
}
function releasePuffGeometry(): void {
  sharedPuffUsers--;
  if (sharedPuffUsers <= 0 && sharedPuffGeo) {
    sharedPuffGeo.dispose();
    sharedPuffGeo = null;
    sharedPuffUsers = 0;
  }
}

/**
 * Smooth clay-render miniature tree: curved tapered trunk, soft overlapping spherical canopy
 * "clouds", tiny five-petal blossoms dotted over the crown, and gentle wind sway.
 */
export function MiniatureTree({
  position = [0, 0, 0],
  scale = 1,
  variant = 'kamboja',
  seed = 1,
}: MiniatureTreeProps) {
  const crownRef = useRef<THREE.Group>(null);
  const leafInstRef = useRef<THREE.InstancedMesh>(null);
  const flowerInstRef = useRef<THREE.InstancedMesh>(null);
  const leafMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const flowerMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const phase = useMemo(() => (seed * 1.9 + position[0] * 0.7) % (Math.PI * 2), [seed, position]);

  const puffGeo = useMemo(() => acquirePuffGeometry(), []);
  useEffect(() => () => releasePuffGeometry(), []);
  const flowerGeo = useMemo(() => createBlossomGeometry(), []);
  useEffect(() => () => flowerGeo.dispose(), [flowerGeo]);

  const { trunkGeo, branchGeos, puffs, blooms } = useMemo(() => {
    let s = (seed * 48271) % 2147483647;
    if (s <= 0) s += 2147483646;
    const rand = () => {
      s = (s * 48271) % 2147483647;
      return s / 2147483647;
    };

    const trunkH = variant === 'canopy' ? 2.35 : variant === 'kamboja' ? 1.8 : 1.7;
    const trunkR = variant === 'canopy' ? 0.2 : 0.15;
    const leanX = (rand() - 0.5) * 0.3;
    const leanZ = (rand() - 0.5) * 0.3;

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.05, 0),
      new THREE.Vector3(leanX * 0.4, trunkH * 0.45, leanZ * 0.4),
      new THREE.Vector3(leanX, trunkH, leanZ),
    ]);
    const tGeo = new THREE.TubeGeometry(trunkCurve, TRUNK_TUBULAR, trunkR, TRUNK_RADIAL, false);
    // Taper: wide flared root, slimmer top
    const tPos = tGeo.attributes.position!;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < tPos.count; i++) {
      const ring = Math.floor(i / (TRUNK_RADIAL + 1));
      const t = Math.min(1, ring / TRUNK_TUBULAR);
      const c = trunkCurve.getPointAt(t);
      const flare = 1.05 - t * 0.45 + Math.max(0, 0.12 - t) * 4.2;
      tmp.fromBufferAttribute(tPos, i).sub(c).multiplyScalar(flare).add(c);
      tPos.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    tGeo.computeVertexNormals();

    // Diverging boughs reaching into the canopy
    const branchCount = variant === 'canopy' ? 4 : 3;
    const bGeos: THREE.BufferGeometry[] = [];
    const tips: THREE.Vector3[] = [new THREE.Vector3(leanX, trunkH + 0.45, leanZ)];

    for (let i = 0; i < branchCount; i++) {
      const a = (i / branchCount) * Math.PI * 2 + rand() * 0.5;
      const spread = (variant === 'canopy' ? 0.85 : 0.66) + rand() * 0.22;
      const startPt = trunkCurve.getPointAt(0.62 + rand() * 0.25);
      const midPt = new THREE.Vector3(
        startPt.x + Math.cos(a) * spread * 0.5,
        startPt.y + 0.34 + rand() * 0.18,
        startPt.z + Math.sin(a) * spread * 0.5,
      );
      const endPt = new THREE.Vector3(
        startPt.x + Math.cos(a) * spread,
        startPt.y + 0.6 + rand() * 0.3,
        startPt.z + Math.sin(a) * spread,
      );
      const bCurve = new THREE.CatmullRomCurve3([startPt, midPt, endPt]);
      const bg = new THREE.TubeGeometry(bCurve, 12, 0.07, 10, false);
      bGeos.push(bg);
      tips.push(endPt);
    }

    // Lush, close-toned greens: the light does the shading, not random colour noise
    const leafColors =
      variant === 'blossom'
        ? [
            new THREE.Color(DIORAMA_TONES.leafMid),
            new THREE.Color(DIORAMA_TONES.leafLight),
            new THREE.Color(DIORAMA_TONES.blossomPink),
            new THREE.Color('#F7CDD5'),
          ]
        : variant === 'canopy'
          ? [
              new THREE.Color(DIORAMA_TONES.leafMid),
              new THREE.Color(DIORAMA_TONES.leafDeep),
              new THREE.Color('#6C9F40'),
            ]
          : [
              new THREE.Color(DIORAMA_TONES.leafLight),
              new THREE.Color(DIORAMA_TONES.leafMid),
              new THREE.Color('#82B34D'),
            ];

    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    const flowerMats: THREE.Matrix4[] = [];
    const flowerCols: THREE.Color[] = [];
    const dir = new THREE.Vector3();
    const flowerPalette =
      variant === 'blossom'
        ? [DIORAMA_TONES.blossomWhite, DIORAMA_TONES.blossomPink]
        : [DIORAMA_TONES.blossomWhite, DIORAMA_TONES.blossomWhite, DIORAMA_TONES.blossomCream];

    for (let ti = 0; ti < tips.length; ti++) {
      const tip = tips[ti]!;
      const isTop = ti === 0;
      const clusterSize = variant === 'canopy' ? 6 : 5;
      for (let k = 0; k < clusterSize; k++) {
        const ang = (k / clusterSize) * Math.PI * 2 + rand() * 0.6;
        const rad = k === 0 ? 0 : 0.3 + rand() * 0.28;
        const py = tip.y + (k === 0 ? 0.16 : (rand() - 0.25) * 0.3);
        const px = tip.x + Math.cos(ang) * rad;
        const pz = tip.z + Math.sin(ang) * rad;
        const rBase =
          (variant === 'canopy' ? 0.5 : 0.42) *
          (k === 0 ? (isTop ? 1.25 : 1.12) : 0.74 + rand() * 0.34);
        // Gently flattened spheres, no random tilt: soft round "cotton" clumps
        const sx = rBase * (1.02 + rand() * 0.08);
        const sy = rBase * (0.86 + rand() * 0.08);
        const sz = rBase * (1.02 + rand() * 0.08);
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mats.push(dummy.matrix.clone());
        cols.push(leafColors[Math.floor(rand() * leafColors.length)]!);

        // Tiny five-petal blossoms sitting on the upper hemisphere of each puff
        const flowersHere = variant === 'canopy' ? (k % 2 === 0 ? 1 : 0) : 2;
        for (let f = 0; f < flowersHere; f++) {
          const fa = rand() * Math.PI * 2;
          const fy = 0.25 + rand() * 0.6;
          const fr = Math.sqrt(1 - fy * fy);
          dir.set(Math.cos(fa) * fr, fy, Math.sin(fa) * fr);
          dummy.position.set(px + dir.x * sx * 0.98, py + dir.y * sy * 0.98, pz + dir.z * sz * 0.98);
          dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          const fs = 0.075 + rand() * 0.03;
          dummy.scale.set(fs, fs, fs);
          dummy.updateMatrix();
          flowerMats.push(dummy.matrix.clone());
          flowerCols.push(
            new THREE.Color(flowerPalette[Math.floor(rand() * flowerPalette.length)]!),
          );
          dummy.rotation.set(0, 0, 0);
        }
      }
    }

    return {
      trunkGeo: tGeo,
      branchGeos: bGeos,
      puffs: { mats, cols },
      blooms: { mats: flowerMats, cols: flowerCols },
    };
  }, [variant, seed]);

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
      branchGeos.forEach((g) => g.dispose());
    };
  }, [trunkGeo, branchGeos]);

  useEffect(() => {
    const mesh = leafInstRef.current;
    if (mesh) {
      for (let i = 0; i < puffs.mats.length; i++) {
        mesh.setMatrixAt(i, puffs.mats[i]!);
        mesh.setColorAt(i, puffs.cols[i]!);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    const fm = flowerInstRef.current;
    if (fm) {
      for (let i = 0; i < blooms.mats.length; i++) {
        fm.setMatrixAt(i, blooms.mats[i]!);
        fm.setColorAt(i, blooms.cols[i]!);
      }
      fm.instanceMatrix.needsUpdate = true;
      if (fm.instanceColor) fm.instanceColor.needsUpdate = true;
      fm.computeBoundingSphere();
    }
  }, [puffs, blooms]);

  useFrame(() => {
    const t = worldRuntime.elapsed;
    if (crownRef.current) {
      crownRef.current.rotation.z = Math.sin(t * 0.95 + phase) * 0.022;
      crownRef.current.rotation.x = Math.cos(t * 0.75 + phase) * 0.014;
    }
    const nf = worldRuntime.nightFactor;
    if (leafMatRef.current) {
      // Moonlit foliage at night (Ratri Kencana): cooler and dimmer, never pitch black
      leafMatRef.current.color.lerpColors(DAY_FOLIAGE_TINT, NIGHT_FOLIAGE_TINT, nf * 0.7);
    }
    if (flowerMatRef.current) {
      // Blossoms catch a faint silver glow at night so the crown still sparkles
      flowerMatRef.current.emissiveIntensity = nf * 0.22;
    }
  });

  return (
    <group position={position} scale={scale} name="MiniatureTree">
      {/* Curved tapered bark trunk & branches */}
      <mesh geometry={trunkGeo} castShadow receiveShadow>
        <meshStandardMaterial color={DIORAMA_TONES.bark} roughness={0.78} />
      </mesh>
      {branchGeos.map((bg, i) => (
        <mesh key={i} geometry={bg} castShadow>
          <meshStandardMaterial color={DIORAMA_TONES.bark} roughness={0.78} />
        </mesh>
      ))}

      {/* Gently swaying soft canopy clumps & blossoms */}
      <group ref={crownRef}>
        <instancedMesh
          ref={leafInstRef}
          args={[puffGeo, undefined, puffs.mats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial ref={leafMatRef} roughness={0.72} metalness={0} />
        </instancedMesh>

        {blooms.mats.length > 0 ? (
          <instancedMesh ref={flowerInstRef} args={[flowerGeo, undefined, blooms.mats.length]}>
            <meshStandardMaterial
              ref={flowerMatRef}
              vertexColors
              roughness={0.5}
              emissive="#C9D6F2"
              emissiveIntensity={0}
            />
          </instancedMesh>
        ) : null}
      </group>
    </group>
  );
}
