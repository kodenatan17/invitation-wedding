'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';

export interface GardenPathProps {
  petalCount?: number;
}

/**
 * Curved natural sandstone pathways, stone edge kerbs, central inlaid Kawung medallion plaza,
 * stepping stones radiating to the three future room portals, and instanced fallen flower petals.
 */
export function GardenPath({ petalCount = 130 }: GardenPathProps) {
  const textures = useWorldTextures();
  const petalRef = useRef<THREE.InstancedMesh>(null);
  const kerbRef = useRef<THREE.InstancedMesh>(null);

  const innerY = 0.18;

  // Compute instanced rounded sandstone edging pebbles lining the paths
  const kerbMatrices = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // South approach walkway borders (z from 5.1 to 8.9)
    for (let z = 5.0; z <= 8.85; z += 0.42) {
      const curveOffset = Math.sin((z - 5.0) * 0.45) * 0.14;
      for (const side of [-1, 1]) {
        dummy.position.set(side * 1.48 + curveOffset, 0.035, z);
        dummy.rotation.set(0, side * 0.1, 0);
        dummy.scale.set(0.18, 0.07, 0.34);
        dummy.updateMatrix();
        list.push(dummy.matrix.clone());
      }
    }

    // Circular courtyard stone curb ring (with gaps at N/S/E/W axial walkways)
    const ringCount = 44;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      // Leave clean open entrances along the 4 cardinal paths
      const mod = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (mod < 0.34 || mod > Math.PI / 2 - 0.34) continue;
      dummy.position.set(Math.cos(a) * 3.35, innerY + 0.035, -0.8 + Math.sin(a) * 3.35);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(0.2, 0.075, 0.38);
      dummy.updateMatrix();
      list.push(dummy.matrix.clone());
    }

    // Inner N/S/E/W path edge stones
    for (const z of [2.65, 3.05]) {
      for (const side of [-1, 1]) {
        dummy.position.set(side * 1.25, innerY + 0.03, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.16, 0.06, 0.32);
        dummy.updateMatrix();
        list.push(dummy.matrix.clone());
      }
    }
    for (let z = -4.35; z >= -5.45; z -= 0.38) {
      for (const side of [-1, 1]) {
        dummy.position.set(side * 1.35, innerY + 0.03, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.16, 0.06, 0.3);
        dummy.updateMatrix();
        list.push(dummy.matrix.clone());
      }
    }
    for (const side of [-1, 1]) {
      for (let dist = 3.65; dist <= 6.2; dist += 0.42) {
        for (const zOff of [-1.02, 1.02]) {
          dummy.position.set(side * dist, innerY + 0.03, -0.8 + zOff);
          dummy.rotation.set(0, Math.PI / 2, 0);
          dummy.scale.set(0.15, 0.06, 0.3);
          dummy.updateMatrix();
          list.push(dummy.matrix.clone());
        }
      }
    }

    return list;
  }, [innerY]);

  useEffect(() => {
    const mesh = kerbRef.current;
    if (!mesh) return;
    kerbMatrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [kerbMatrices]);

  // Scattered fallen pink & ivory flower petals along pathways & courtyard plaza
  const petalData = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    const palette = [
      new THREE.Color(DAY_PALETTE.blushPink),
      new THREE.Color('#FAF1E4'),
      new THREE.Color('#F2CCC4'),
      new THREE.Color(DAY_PALETTE.blushDeep),
      new THREE.Color('#F5E6A6'),
    ];
    let s = 2027;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < petalCount; i++) {
      let x = 0;
      let z = 0;
      let y = 0.015;
      const zone = rand();
      if (zone < 0.36) {
        // Outer welcome walkway edges
        const side = rand() > 0.5 ? 1 : -1;
        x = side * (0.45 + rand() * 1.35);
        z = 4.9 + rand() * 3.85;
        y = 0.042;
      } else if (zone < 0.78) {
        // Around central courtyard plaza ring
        const ang = rand() * Math.PI * 2;
        const rad = 1.05 + rand() * 2.4;
        x = Math.cos(ang) * rad;
        z = -0.8 + Math.sin(ang) * rad;
        y = innerY + 0.032;
      } else {
        // Along east/west portal paths
        const side = rand() > 0.5 ? 1 : -1;
        x = side * (3.2 + rand() * 3.1);
        z = -0.8 + (rand() - 0.5) * 2.1;
        y = innerY + 0.032;
      }

      dummy.position.set(x, y, z);
      dummy.rotation.set(-Math.PI / 2 + (rand() - 0.5) * 0.12, 0, rand() * Math.PI * 2);
      const sz = 0.038 + rand() * 0.044;
      dummy.scale.set(sz * 1.35, sz, 1);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
      cols.push(palette[Math.floor(rand() * palette.length)]!);
    }
    return { mats, cols };
  }, [petalCount, innerY]);

  useEffect(() => {
    const mesh = petalRef.current;
    if (!mesh) return;
    for (let i = 0; i < petalData.mats.length; i++) {
      mesh.setMatrixAt(i, petalData.mats[i]!);
      mesh.setColorAt(i, petalData.cols[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [petalData]);

  // Decorative curved stepping stones connecting main entrance path softly outward
  const steppingStones: Array<[number, number, number, number]> = [
    [-0.1, 8.95, 0.78, 0.42],
    [0.08, 8.32, 0.92, 0.48],
    [-0.06, 7.66, 0.88, 0.46],
    [0.05, 6.98, 0.94, 0.46],
    [-0.04, 6.32, 0.92, 0.46],
    // Subtle decorative garden stepping stones toward benches
    [-3.15, -3.5, 0.36, 0.32],
    [-3.68, -3.92, 0.34, 0.3],
    [3.15, -3.5, 0.36, 0.32],
    [3.68, -3.92, 0.34, 0.3],
  ];

  return (
    <group name="GardenPath">
      {/* South outer sandstone approach pathway */}
      <mesh position={[0, 0.018, 6.95]} receiveShadow>
        <boxGeometry args={[2.76, 0.036, 4.35]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.015}
          color="#E9D9C3"
          roughness={0.86}
        />
      </mesh>

      {/* Wider outer reception forecourt terrace where Mas Bagas & Mbak Sekar welcome guests */}
      <mesh position={[0, 0.024, 5.5]} receiveShadow>
        <cylinderGeometry args={[3.25, 3.4, 0.048, 28]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.014}
          color="#E6D6BF"
          roughness={0.86}
        />
      </mesh>

      {/* Central elevated Pelataran Pambagya circular inlaid Batik-Kawung medallion plaza */}
      <mesh position={[0, innerY + 0.012, -0.8]} receiveShadow>
        <cylinderGeometry args={[3.28, 3.36, 0.026, 40]} />
        <meshStandardMaterial
          map={textures.courtyardMedallion}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.01}
          roughness={0.8}
          metalness={0.06}
        />
      </mesh>

      {/* Inner North-South axial stone promenade (Gate -> Plaza -> Pendopo Agung) */}
      <mesh position={[0, innerY + 0.008, -1.0]} receiveShadow>
        <boxGeometry args={[2.46, 0.02, 9.2]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.012}
          color="#E7D8C2"
          roughness={0.84}
        />
      </mesh>

      {/* Inner West-East axial stone promenade (Galeri Tresna <-> Plaza <-> Taman Rembug) */}
      <mesh position={[0, innerY + 0.008, -0.8]} receiveShadow>
        <boxGeometry args={[13.2, 0.02, 1.9]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.012}
          color="#E6D7C0"
          roughness={0.84}
        />
      </mesh>

      {/* Subtle gold inlay border strips guiding guests toward Pendopo Agung */}
      {[-1.12, 1.12].map((gx) => (
        <mesh key={gx} position={[gx, innerY + 0.02, -4.55]} receiveShadow>
          <boxGeometry args={[0.05, 0.006, 2.3]} />
          <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.42} metalness={0.5} />
        </mesh>
      ))}

      {/* Sculpted curved stone slab pavers */}
      {steppingStones.map(([sx, sz, rx, rz], i) => {
        const isInner = sz < 3.4;
        return (
          <mesh
            key={i}
            position={[sx, isInner ? innerY + 0.02 : 0.04, sz]}
            scale={[rx, 1, rz]}
            receiveShadow
          >
            <cylinderGeometry args={[0.5, 0.54, 0.022, 12]} />
            <meshStandardMaterial color="#F1E5D2" roughness={0.82} />
          </mesh>
        );
      })}

      {/* Instanced sandstone path border kerbs */}
      <instancedMesh
        ref={kerbRef}
        args={[undefined, undefined, kerbMatrices.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.88} />
      </instancedMesh>

      {/* Instanced fallen blush & ivory wedding petals */}
      <instancedMesh ref={petalRef} args={[undefined, undefined, petalData.mats.length]}>
        <circleGeometry args={[1, 6]} />
        <meshStandardMaterial roughness={0.65} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
