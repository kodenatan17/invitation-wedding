'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { worldRuntime } from '../store';
import { CarvedWoodPillar } from './CarvedWoodPillar';
import { JogloRoof } from './JogloRoof';
import { JasmineGarland } from './JasmineGarland';
import { FloralArrangement } from './FloralArrangement';
import { Lantern } from './Lantern';

export interface JavaneseGateProps {
  position?: [number, number, number];
  detailedTiles?: boolean;
}

/**
 * Hero Room 01 entrance: Traditional Javanese Gapura with authentic Joglo roof,
 * carved Soko Guru teak pillars, open double Gebyok doors, arched Gunungan gold crest,
 * flanking carved wood panels, ceremonial sandstone entrance stairs, florals, and jasmine garlands.
 *
 * Central doorway (x in [-1.18, +1.18]) stays open so the guest avatar can walk straight through.
 */
export function JavaneseGate({
  position = [0, 0, 3.85],
  detailedTiles = true,
}: JavaneseGateProps) {
  const textures = useWorldTextures();
  const crestMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Carved Gunungan / Kala lintel medallion crest centered above doorway
  const archCrestGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.18, 0);
    s.quadraticCurveTo(-0.98, 0.42, -0.45, 0.56);
    s.quadraticCurveTo(-0.18, 0.82, 0, 0.96);
    s.quadraticCurveTo(0.18, 0.82, 0.45, 0.56);
    s.quadraticCurveTo(0.98, 0.42, 1.18, 0);
    s.quadraticCurveTo(0.65, 0.24, 0, 0.26);
    s.quadraticCurveTo(-0.65, 0.24, -1.18, 0);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.07);
    return geo;
  }, []);

  useEffect(() => () => archCrestGeo.dispose(), [archCrestGeo]);

  useFrame(() => {
    if (crestMatRef.current) {
      // Gently catches warm lantern light at night
      crestMatRef.current.emissiveIntensity = 0.08 + worldRuntime.nightFactor * 0.42;
    }
  });

  const baseY = 0.18;

  return (
    <group position={position} name="JavaneseGate">
      {/* 3-step ceremonial sandstone stairs leading up from outer path (z > 0) into courtyard (z < 0) */}
      <group>
        {[
          { y: 0.03, z: 0.96, w: 3.1, d: 0.54 },
          { y: 0.09, z: 0.56, w: 2.86, d: 0.54 },
          { y: 0.15, z: 0.12, w: 2.7, d: 0.72 },
        ].map((step, i) => (
          <mesh key={i} position={[0, step.y, step.z]} receiveShadow castShadow>
            <boxGeometry args={[step.w, 0.06, step.d]} />
            <meshStandardMaterial
              map={textures.sandstoneMap}
              bumpMap={textures.sandstoneBump}
              bumpScale={0.012}
              color={i === 2 ? '#EFE2CE' : '#E5D5BE'}
              roughness={0.86}
            />
          </mesh>
        ))}

        {/* Carved stone cheek walls (pipi tangga) flanking steps */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 1.56, 0, 0.62]}>
            <mesh position={[0, 0.14, 0.06]} castShadow receiveShadow>
              <boxGeometry args={[0.26, 0.28, 1.15]} />
              <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.3, 0.54]} castShadow receiveShadow>
              <boxGeometry args={[0.32, 0.09, 0.32]} />
              <meshStandardMaterial color={DAY_PALETTE.stoneDark} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.38, 0.54]} castShadow>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial
                color={DAY_PALETTE.champagneGold}
                roughness={0.38}
                metalness={0.55}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Left & right raised sandstone foundation plinths under flanking Gebyok wings */}
      {[-1, 1].map((side) => (
        <group key={`plinth-${side}`} position={[side * 2.38, 0, 0]}>
          <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.1, 0.24, 1.32]} />
            <meshStandardMaterial
              map={textures.sandstoneMap}
              color="#D9C7AE"
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, 0.25, 0]} receiveShadow>
            <boxGeometry args={[2.18, 0.04, 1.4]} />
            <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.84} />
          </mesh>
        </group>
      ))}

      {/* Main carved Soko Guru pillars (inner doorway pair + outer flanking pair) */}
      <CarvedWoodPillar position={[-1.44, baseY, 0.34]} height={2.86} thickness={0.25} />
      <CarvedWoodPillar position={[1.44, baseY, 0.34]} height={2.86} thickness={0.25} />
      <CarvedWoodPillar position={[-1.44, baseY, -0.34]} height={2.86} thickness={0.22} withBrackets={false} />
      <CarvedWoodPillar position={[1.44, baseY, -0.34]} height={2.86} thickness={0.22} withBrackets={false} />
      <CarvedWoodPillar position={[-3.22, baseY, 0.26]} height={2.64} thickness={0.21} ornamentScale={0.85} />
      <CarvedWoodPillar position={[3.22, baseY, 0.26]} height={2.64} thickness={0.21} ornamentScale={0.85} />
      <CarvedWoodPillar position={[-3.22, baseY, -0.26]} height={2.64} thickness={0.19} withBrackets={false} />
      <CarvedWoodPillar position={[3.22, baseY, -0.26]} height={2.64} thickness={0.19} withBrackets={false} />

      {/* Open carved Gebyok double swing doors (hinged at outer jambs, swung inward welcomingly!) */}
      {[-1, 1].map((side) => (
        <group
          key={`door-${side}`}
          position={[side * 1.24, baseY + 0.04, 0.08]}
          rotation={[0, side * -1.18, 0]}
        >
          <group position={[-side * 0.54, 1.15, 0]}>
            {/* Outer thick teak door frame */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.04, 2.28, 0.095]} />
              <meshStandardMaterial
                map={textures.teakMap}
                color="#B89072"
                roughness={0.68}
                metalness={0.05}
              />
            </mesh>
            {/* Front & back carved relief Gebyok panels */}
            {[-1, 1].map((face) => (
              <mesh key={face} position={[0, 0, face * 0.051]} castShadow>
                <boxGeometry args={[0.84, 2.02, 0.022]} />
                <meshStandardMaterial
                  map={textures.gebyokMap}
                  bumpMap={textures.gebyokBump}
                  bumpScale={0.04}
                  roughness={0.58}
                  metalness={0.14}
                />
              </mesh>
            ))}
            {/* Brass ring door-pull */}
            <mesh position={[-side * 0.34, -0.05, 0.08]} castShadow>
              <torusGeometry args={[0.065, 0.015, 8, 16]} />
              <meshStandardMaterial
                color={DAY_PALETTE.champagneGold}
                roughness={0.3}
                metalness={0.75}
              />
            </mesh>
            <mesh position={[-side * 0.34, -0.05, 0.068]}>
              <cylinderGeometry args={[0.04, 0.04, 0.02, 10]} />
              <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.72} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Flanking carved Gebyok wooden screen wings (with upper krawangan lattice bars) */}
      {[-1, 1].map((side) => (
        <group key={`wing-${side}`} position={[side * 2.33, baseY, 0]}>
          {/* Solid lower wainscot panel */}
          <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.56, 1.02, 0.14]} />
            <meshStandardMaterial
              map={textures.teakMap}
              color="#AD8264"
              roughness={0.7}
            />
          </mesh>
          {/* Decorative carved Gebyok relief inlay (both sides visible) */}
          {[-1, 1].map((face) => (
            <mesh key={face} position={[0, 1.24, face * 0.065]} castShadow>
              <boxGeometry args={[1.38, 1.98, 0.028]} />
              <meshStandardMaterial
                map={textures.gebyokMap}
                bumpMap={textures.gebyokBump}
                bumpScale={0.036}
                roughness={0.6}
                metalness={0.14}
              />
            </mesh>
          ))}
          {/* Horizontal mid & top carved rails */}
          {[1.08, 1.88, 2.38].map((ry) => (
            <mesh key={ry} position={[0, ry, 0]} castShadow>
              <boxGeometry args={[1.64, 0.1, 0.22]} />
              <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.68} />
            </mesh>
          ))}
          {/* Krawangan vertical carved spindles in upper transom */}
          {[-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54].map((sx) => (
            <mesh key={sx} position={[sx, 2.13, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.44, 6]} />
              <meshStandardMaterial
                color={DAY_PALETTE.champagneGold}
                roughness={0.38}
                metalness={0.55}
              />
            </mesh>
          ))}
          {/* Side mini-eave terracotta canopy over wing */}
          <mesh position={[0, 2.66, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.95, 0.1, 1.18]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.72} />
          </mesh>
          <mesh position={[0, 2.74, 0]} castShadow>
            <boxGeometry args={[2.02, 0.08, 1.24]} />
            <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.82} />
          </mesh>

          {/* Hanging warm brass gate lantern on front & rear eaves */}
          <Lantern
            position={[0, 2.52, 0.52]}
            variant="hanging"
            scale={0.82}
            withPointLight={true}
            lightIntensity={4.6}
            lightDistance={7.0}
          />
          <Lantern position={[0, 2.52, -0.52]} variant="hanging" scale={0.78} />

          {/* Hanging jasmine ronce melati & decorative floral pots */}
          <JasmineGarland mode="swag" position={[0, 2.48, 0.44]} span={1.45} sag={0.24} count={13} />
          <FloralArrangement
            variant="pot"
            position={[side * 0.42, 0.07, 0.86]}
            scale={0.95}
            withMaroonAccent
            seed={side > 0 ? 11 : 22}
          />
          <FloralArrangement
            variant="cluster"
            position={[side * 0.65, 2.52, 0.52]}
            scale={0.88}
            seed={side > 0 ? 31 : 41}
          />
        </group>
      ))}

      {/* Stepped Tumpangsari central lintel beams over doorway */}
      <mesh position={[0, baseY + 2.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.45, 0.24, 1.05]} />
        <meshStandardMaterial
          map={textures.teakMap}
          color="#9A7254"
          roughness={0.68}
        />
      </mesh>
      <mesh position={[0, baseY + 2.76, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.95, 0.16, 1.28]} />
        <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.7} />
      </mesh>
      <mesh position={[0, baseY + 2.9, 0]}>
        <boxGeometry args={[4.12, 0.06, 1.38]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.34} metalness={0.62} />
      </mesh>

      {/* Ornate arched gold Gunungan crest above central entrance (front & back) */}
      {[0.48, -0.48].map((fz, i) => (
        <group key={i} position={[0, baseY + 2.18, fz]}>
          <mesh geometry={archCrestGeo} castShadow>
            <meshStandardMaterial
              ref={i === 0 ? crestMatRef : undefined}
              color={DAY_PALETTE.champagneGold}
              emissive="#EFC779"
              emissiveIntensity={0.08}
              roughness={0.34}
              metalness={0.62}
            />
          </mesh>
          {/* Lush pink & ivory wedding floral centerpiece flanking the gold crest */}
          <FloralArrangement variant="cluster" position={[0, 0.56, i === 0 ? 0.12 : -0.12]} scale={1.15} seed={7 + i} />
          <FloralArrangement variant="cluster" position={[-0.95, 0.26, i === 0 ? 0.1 : -0.1]} scale={0.9} withMaroonAccent seed={9 + i} />
          <FloralArrangement variant="cluster" position={[0.95, 0.26, i === 0 ? 0.1 : -0.1]} scale={0.9} withMaroonAccent seed={13 + i} />
        </group>
      ))}

      {/* Draped jasmine garlands across open doorway arch */}
      <JasmineGarland mode="swag" position={[-0.64, baseY + 2.38, 0.42]} span={1.2} sag={0.22} count={13} />
      <JasmineGarland mode="swag" position={[0.64, baseY + 2.38, 0.42]} span={1.2} sag={0.22} count={13} />
      <JasmineGarland mode="strand" position={[-1.18, baseY + 2.36, 0.44]} length={0.82} count={14} />
      <JasmineGarland mode="strand" position={[1.18, baseY + 2.36, 0.44]} length={0.82} count={14} />
      <JasmineGarland mode="strand" position={[-0.92, baseY + 2.34, 0.44]} length={0.56} count={10} />
      <JasmineGarland mode="strand" position={[0.92, baseY + 2.34, 0.44]} length={0.56} count={10} />

      {/* Center grand Javanese Joglo roof over Gapura */}
      <JogloRoof
        position={[0, baseY + 3.04, 0]}
        width={5.65}
        depth={3.05}
        variant="joglo"
        detailedTiles={detailedTiles}
        finialScale={1.08}
      />
    </group>
  );
}
