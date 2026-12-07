'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { worldRuntime } from '../store';

export interface JanurDecorationProps {
  position?: [number, number, number];
  /** +1 arches right (place on left of path), -1 arches left (place on right of path) */
  archDirection?: 1 | -1;
  rotationY?: number;
  height?: number;
  scale?: number;
}

/**
 * Authentic traditional Indonesian curved Janur Kuning (Penjor) wedding decoration.
 * Built from a gracefully arched bamboo pole (`CatmullRomCurve3`), layered woven young coconut-leaf
 * chevrons along the spine, suspended diamond ketupat/umbul woven ornaments, golden-ivory sampiyan
 * curling tip tassel, and floral rosette base wrapping.
 */
export function JanurDecoration({
  position = [0, 0, 0],
  archDirection = 1,
  rotationY = 0,
  height = 5.1,
  scale = 1,
}: JanurDecorationProps) {
  const swayGroupRef = useRef<THREE.Group>(null);
  const frondRef = useRef<THREE.InstancedMesh>(null);
  const phase = useMemo(
    () => (position[0] * 1.1 + position[2] * 1.9) % (Math.PI * 2),
    [position],
  );

  const { poleGeo, frondData, tipPos, charmPoints } = useMemo(() => {
    const dir = archDirection;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.25, 0),
      new THREE.Vector3(dir * 0.14, height * 0.34, 0),
      new THREE.Vector3(dir * 0.45, height * 0.66, 0),
      new THREE.Vector3(dir * 1.18, height * 0.91, 0),
      new THREE.Vector3(dir * 2.02, height * 0.99, 0),
      new THREE.Vector3(dir * 2.52, height * 0.87, 0),
    ]);

    const tube = new THREE.TubeGeometry(curve, 36, 0.056, 8, false);
    // Taper the pole smoothly toward the drooping tip
    const posAttr = tube.attributes.position!;
    const v = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i++) {
      const ring = Math.floor(i / 9);
      const t = Math.min(1, ring / 36);
      const center = curve.getPointAt(t);
      v.fromBufferAttribute(posAttr, i).sub(center);
      const radiusFactor = 1.15 - t * 0.72;
      v.multiplyScalar(radiusFactor).add(center);
      posAttr.setXYZ(i, v.x, v.y, v.z);
    }
    tube.computeVertexNormals();

    // Generate dense alternating woven janur coconut-leaf fronds along t = 0.22 .. 0.96
    const matrices: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    const colYellow = new THREE.Color(DAY_PALETTE.janurYellow);
    const colGold = new THREE.Color(DAY_PALETTE.janurTip);
    const colPale = new THREE.Color('#F5E6A6');
    const colGreen = new THREE.Color(DAY_PALETTE.janurGreen);
    const up = new THREE.Vector3(0, 1, 0);

    const steps = 28;
    for (let i = 0; i < steps; i++) {
      const t = 0.18 + (i / (steps - 1)) * 0.78;
      const pt = curve.getPointAt(t);
      const tang = curve.getTangentAt(t).normalize();
      const sideVec = new THREE.Vector3(0, 0, 1);
      const normal = new THREE.Vector3().crossVectors(tang, sideVec).normalize();

      const envelope = Math.sin(((t - 0.14) / 0.86) * Math.PI);
      const frondLen = (0.28 + envelope * 0.34) * (1 - t * 0.15);

      for (const s of [-1, 1]) {
        // Splayed pair along Z and slightly trailing downward like real pleated coconut-leaf janur
        const offset = sideVec
          .clone()
          .multiplyScalar(s * 0.04)
          .addScaledVector(normal, -dir * 0.05);
        dummy.position.copy(pt).add(offset);

        const targetDir = sideVec
          .clone()
          .multiplyScalar(s * 0.62)
          .addScaledVector(tang, -0.42)
          .addScaledVector(normal, -dir * 0.66)
          .normalize();
        dummy.quaternion.setFromUnitVectors(up, targetDir);
        dummy.scale.set(0.052, frondLen, 0.018);
        dummy.position.addScaledVector(targetDir, frondLen * 0.42);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());

        if (i < 4) colors.push(colGreen);
        else if (i % 3 === 0) colors.push(colGold);
        else if (i % 2 === 0) colors.push(colYellow);
        else colors.push(colPale);
      }

      // Inner scalloped woven chevron crest following the curve
      if (i % 2 === 0 && t > 0.32) {
        dummy.position.copy(pt).addScaledVector(normal, dir * 0.07);
        const crestDir = normal.clone().multiplyScalar(dir).addScaledVector(tang, -0.25).normalize();
        dummy.quaternion.setFromUnitVectors(up, crestDir);
        dummy.scale.set(0.036, 0.18 + envelope * 0.14, 0.036);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
        colors.push(i % 4 === 0 ? colGold : colPale);
      }
    }

    const charms = [0.68, 0.82].map((t) => curve.getPointAt(t));
    const tip = curve.getPointAt(1);

    return {
      poleGeo: tube,
      frondData: { matrices, colors },
      tipPos: [tip.x, tip.y, tip.z] as [number, number, number],
      charmPoints: charms.map((c) => [c.x, c.y, c.z] as [number, number, number]),
    };
  }, [archDirection, height]);

  useEffect(() => () => poleGeo.dispose(), [poleGeo]);

  useEffect(() => {
    const mesh = frondRef.current;
    if (!mesh) return;
    for (let i = 0; i < frondData.matrices.length; i++) {
      mesh.setMatrixAt(i, frondData.matrices[i]!);
      mesh.setColorAt(i, frondData.colors[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [frondData]);

  useFrame(() => {
    if (!swayGroupRef.current) return;
    const t = worldRuntime.elapsed;
    swayGroupRef.current.rotation.z = Math.sin(t * 1.15 + phase) * 0.022;
    swayGroupRef.current.rotation.x = Math.cos(t * 0.9 + phase) * 0.014;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale} name="JanurDecoration">
      {/* Grounded woven planter pot & stone collar */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.34, 0.16, 10]} />
        <meshStandardMaterial color={DAY_PALETTE.stoneDark} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.2, 0.32, 10]} />
        <meshStandardMaterial color="#B97352" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.47, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.23, 0.032, 8, 14]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.38} metalness={0.55} />
      </mesh>
      {/* Decorative coconut/floral rosette bundle at base of bamboo pole */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.16, 0.56 + (i % 2) * 0.05, Math.sin(a) * 0.16]}
            castShadow
          >
            <dodecahedronGeometry args={[0.085, 0]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? DAY_PALETTE.ivory : DAY_PALETTE.blushPink}
              roughness={0.68}
            />
          </mesh>
        );
      })}

      {/* Gently swaying bamboo arch & woven coconut leaves */}
      <group ref={swayGroupRef}>
        <mesh geometry={poleGeo} castShadow>
          <meshStandardMaterial color="#9E9B5B" roughness={0.72} metalness={0.04} />
        </mesh>

        {/* Instanced woven Janur Kuning pleated coconut-leaf fronds */}
        <instancedMesh
          ref={frondRef}
          args={[undefined, undefined, frondData.matrices.length]}
          castShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.62} metalness={0.05} />
        </instancedMesh>

        {/* Hanging woven diamond ketupat / janur charms along the upper arch */}
        {charmPoints.map((pt, i) => (
          <group key={i} position={pt}>
            <mesh position={[0, -0.18, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.34, 4]} />
              <meshStandardMaterial color={DAY_PALETTE.janurTip} roughness={0.65} />
            </mesh>
            <mesh position={[0, -0.4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <octahedronGeometry args={[0.12, 0]} />
              <meshStandardMaterial
                color={DAY_PALETTE.janurYellow}
                roughness={0.55}
                metalness={0.08}
              />
            </mesh>
            <mesh position={[0, -0.58, 0]}>
              <coneGeometry args={[0.045, 0.16, 6]} />
              <meshStandardMaterial color={DAY_PALETTE.ivory} roughness={0.6} />
            </mesh>
          </group>
        ))}

        {/* Trailing ornamental Sampiyan woven crown tassel hanging from the drooping tip */}
        <group position={tipPos}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.36, 5]} />
            <meshStandardMaterial color={DAY_PALETTE.janurTip} roughness={0.6} />
          </mesh>
          {/* Tiered woven yellow rosette fan */}
          <mesh position={[0, -0.42, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.07, 0.24, 8]} />
            <meshStandardMaterial
              color={DAY_PALETTE.janurYellow}
              emissive="#EFC779"
              emissiveIntensity={0.08}
              roughness={0.52}
            />
          </mesh>
          <mesh position={[0, -0.6, 0]} castShadow>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#F6E9B2" roughness={0.52} />
          </mesh>
          {/* Three trailing ivory-gold ribbons */}
          {[-0.08, 0, 0.08].map((rx, k) => (
            <mesh key={k} position={[rx, -0.88 - (k === 1 ? 0.1 : 0), 0]}>
              <boxGeometry args={[0.028, k === 1 ? 0.56 : 0.42, 0.012]} />
              <meshStandardMaterial
                color={k === 1 ? DAY_PALETTE.janurTip : DAY_PALETTE.ivory}
                roughness={0.58}
              />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
