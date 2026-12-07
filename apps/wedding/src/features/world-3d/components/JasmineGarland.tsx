'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { worldRuntime } from '../store';

export interface JasmineGarlandProps {
  /** 'swag' curves horizontally between endpoints; 'strand' hangs vertically as ronce melati */
  mode?: 'swag' | 'strand';
  position?: [number, number, number];
  rotation?: [number, number, number];
  span?: number;
  sag?: number;
  length?: number;
  count?: number;
  beadRadius?: number;
}

/**
 * Traditional Javanese Ronce Melati (strung ivory jasmine flower buds) with delicate gentle sway.
 */
export function JasmineGarland({
  mode = 'swag',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  span = 1.6,
  sag = 0.28,
  length = 0.72,
  count = 15,
  beadRadius = 0.036,
}: JasmineGarlandProps) {
  const groupRef = useRef<THREE.Group>(null);
  const instRef = useRef<THREE.InstancedMesh>(null);
  const phase = useMemo(
    () => (position[0] * 1.7 + position[2] * 2.3) % (Math.PI * 2),
    [position],
  );

  const beadTransforms = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    const ivory = new THREE.Color('#FAF3E6');
    const warmCream = new THREE.Color(DAY_PALETTE.ivory);
    const tipGreen = new THREE.Color('#9AA87D');
    const tipBlush = new THREE.Color(DAY_PALETTE.blushPink);

    if (mode === 'strand') {
      for (let i = 0; i < count; i++) {
        const t = i / Math.max(1, count - 1);
        const y = -t * length;
        const sc = 1 - t * 0.26;
        dummy.position.set(0, y, 0);
        dummy.scale.set(beadRadius * sc, beadRadius * sc * 1.38, beadRadius * sc);
        dummy.rotation.set(0, i * 0.6, 0);
        dummy.updateMatrix();
        mats.push(dummy.matrix.clone());
        if (i === count - 1) cols.push(tipBlush);
        else if (i % 5 === 0) cols.push(tipGreen);
        else cols.push(i % 2 === 0 ? ivory : warmCream);
      }
    } else {
      for (let i = 0; i < count; i++) {
        const t = i / Math.max(1, count - 1);
        const x = (t - 0.5) * span;
        const y = -Math.sin(t * Math.PI) * sag;
        const sc = 0.85 + Math.sin(t * Math.PI) * 0.3;
        dummy.position.set(x, y, 0);
        dummy.scale.set(beadRadius * sc * 1.15, beadRadius * sc, beadRadius * sc * 1.15);
        dummy.rotation.set(0, 0, (t - 0.5) * 0.5);
        dummy.updateMatrix();
        mats.push(dummy.matrix.clone());
        cols.push(i % 4 === 2 ? tipGreen : i % 2 === 0 ? ivory : warmCream);
      }
    }
    return { mats, cols };
  }, [mode, span, sag, length, count, beadRadius]);

  useEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    for (let i = 0; i < beadTransforms.mats.length; i++) {
      mesh.setMatrixAt(i, beadTransforms.mats[i]!);
      mesh.setColorAt(i, beadTransforms.cols[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [beadTransforms]);

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const t = worldRuntime.elapsed;
    if (mode === 'strand') {
      g.rotation.z = rotation[2] + Math.sin(t * 1.55 + phase) * 0.045;
      g.rotation.x = rotation[0] + Math.cos(t * 1.2 + phase) * 0.025;
    } else {
      g.rotation.x = rotation[0] + Math.sin(t * 1.3 + phase) * 0.03;
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation} name="JasmineGarland">
      <instancedMesh ref={instRef} args={[undefined, undefined, beadTransforms.mats.length]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial roughness={0.62} metalness={0.02} />
      </instancedMesh>
    </group>
  );
}
