'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, DIORAMA_TONES } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { worldRuntime } from '../store';
import { Lantern } from './Lantern';
import { createBlossomGeometry } from './blossomGeometry';

function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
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

function createInnerCourtyardShape(width: number, zFront: number, zBack: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hx = width / 2;
  const r = radius;
  // Note: ExtrudeGeometry XY gets rotated by rotateX(+PI/2) mapping (x, y, z) -> (x, -z, y),
  // so shape Y corresponds directly to world Z!
  s.moveTo(-hx, zFront);
  s.lineTo(hx, zFront);
  s.lineTo(hx, zBack + r);
  s.quadraticCurveTo(hx, zBack, hx - r, zBack);
  s.lineTo(-hx + r, zBack);
  s.quadraticCurveTo(-hx, zBack, -hx, zBack + r);
  s.closePath();
  return s;
}

function scaleExtrudeUVs(geo: THREE.BufferGeometry, factor: number): void {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * factor, uv.getY(i) * factor);
  }
  uv.needsUpdate = true;
}

/** Smooth crescent tendril between two concentric-ish arcs (for the gold base flourish) */
function createCrescentShape(R: number, r: number, offset: number, a0: number, a1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, R, a0, a1, false);
  s.absarc(offset, 0, r, a1, a0, true);
  s.closePath();
  return s;
}

/**
 * Carved champagne-gold ukiran flourish (central lotus bud + mirrored scroll tendrils + leaves),
 * mounted on the teak display base like a museum collectible plaque.
 */
function BaseOrnament({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  const geo = useMemo(() => {
    const shapes: THREE.Shape[] = [];

    const bud = new THREE.Shape();
    bud.moveTo(0, -0.17);
    bud.bezierCurveTo(0.16, -0.1, 0.15, 0.08, 0, 0.22);
    bud.bezierCurveTo(-0.15, 0.08, -0.16, -0.1, 0, -0.17);
    shapes.push(bud);

    const leaf = (cx: number, cy: number, ang: number, len: number) => {
      const l = new THREE.Shape();
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const p = (x: number, y: number): [number, number] => [cx + x * c - y * sn, cy + x * sn + y * c];
      l.moveTo(...p(0, 0));
      l.bezierCurveTo(...p(len * 0.3, len * 0.22), ...p(len * 0.7, len * 0.2), ...p(len, 0));
      l.bezierCurveTo(...p(len * 0.7, -len * 0.2), ...p(len * 0.3, -len * 0.22), ...p(0, 0));
      return l;
    };

    for (const side of [-1, 1]) {
      shapes.push(leaf(side * 0.1, -0.08, side === 1 ? -0.35 : Math.PI + 0.35, 0.26));
      shapes.push(leaf(side * 0.08, 0.04, side === 1 ? 0.45 : Math.PI - 0.45, 0.2));
      const scroll = createCrescentShape(0.16, 0.12, side * 0.03, 0, Math.PI * 1.35);
      const m = new THREE.Matrix3().makeScale(side, 1);
      const pts = scroll.getPoints(24).map((v) => v.applyMatrix3(m).add(new THREE.Vector2(side * 0.48, -0.02)));
      shapes.push(new THREE.Shape(side === 1 ? pts : pts.reverse()));
      const tail = createCrescentShape(0.11, 0.085, side * 0.02, Math.PI * 0.2, Math.PI * 1.25);
      const pts2 = tail
        .getPoints(20)
        .map((v) => v.applyMatrix3(new THREE.Matrix3().makeScale(-side, -1)).add(new THREE.Vector2(side * 0.78, 0.03)));
      shapes.push(new THREE.Shape(side === 1 ? pts2.reverse() : pts2));
    }

    const g = new THREE.ExtrudeGeometry(shapes, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 3,
      curveSegments: 16,
    });
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh geometry={geo} position={position} rotation={[0, rotationY, 0]} scale={1.25}>
      <meshStandardMaterial color={DIORAMA_TONES.gold} roughness={0.26} metalness={0.85} />
    </mesh>
  );
}

const DAY_GRASS_TINT = new THREE.Color('#FFFFFF');
/** Moonlit lawn: cool blue-green so the island still reads at night, never black */
const NIGHT_GRASS_TINT = new THREE.Color('#5F7F8E');
const DAY_MOUND_COLOR = new THREE.Color('#86B152');
const NIGHT_MOUND_COLOR = DAY_MOUND_COLOR.clone().multiply(NIGHT_GRASS_TINT);
const DAY_SHRUB_TINT = new THREE.Color('#FFFFFF');
const NIGHT_SHRUB_TINT = new THREE.Color('#6F8FA0');

export interface DioramaFoundationProps {
  grassTuftCount?: number;
}

/**
 * Handcrafted collectible architectural miniature diorama island foundation:
 * - Rounded bevelled sage grass terrace + slightly raised inner Pelataran courtyard terrace
 * - Layered carved sandstone & warm earth cross-section strata
 * - Deep teak wood museum display base skirt with champagne-gold brass inlay band
 * - Low sandstone dwarf garden walls & corner bollards with warm brass lanterns
 * - Sculpted grass mounds, miniature shrub clusters, and instanced swaying grass tufts & garden blooms
 */
export function DioramaFoundation({ grassTuftCount = 190 }: DioramaFoundationProps) {
  const textures = useWorldTextures();
  const outerGrassMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const innerGrassMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tuftInstRef = useRef<THREE.InstancedMesh>(null);
  const shrubInstRef = useRef<THREE.InstancedMesh>(null);
  const wildBloomRef = useRef<THREE.InstancedMesh>(null);
  const shrubMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tuftMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bloomMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const moundMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const blossomGeo = useMemo(() => createBlossomGeometry(), []);
  useEffect(() => () => blossomGeo.dispose(), [blossomGeo]);

  const { topLawnGeo, innerLawnGeo, stoneRimGeo, soilGeo, woodBaseGeo, brassTrimGeo } = useMemo(() => {
    const lawnShape = createRoundedSquareShape(19.6, 2.5);
    const lawn = new THREE.ExtrudeGeometry(lawnShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    lawn.rotateX(Math.PI / 2);
    scaleExtrudeUVs(lawn, 0.05);

    const innerShape = createInnerCourtyardShape(19.32, 3.85, -9.62, 2.38);
    const inner = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    inner.rotateX(Math.PI / 2);
    scaleExtrudeUVs(inner, 0.05);

    const rimShape = createRoundedSquareShape(19.86, 2.6);
    const rim = new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    rim.rotateX(Math.PI / 2);

    const soilShape = createRoundedSquareShape(19.45, 2.45);
    const soil = new THREE.ExtrudeGeometry(soilShape, {
      depth: 0.85,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    soil.rotateX(Math.PI / 2);
    scaleExtrudeUVs(soil, 0.12);

    const baseShape = createRoundedSquareShape(20.1, 2.7);
    const base = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    base.rotateX(Math.PI / 2);
    scaleExtrudeUVs(base, 0.12);

    const trimShape = createRoundedSquareShape(20.26, 2.75);
    const trim = new THREE.ExtrudeGeometry(trimShape, {
      depth: 0.08,
      bevelEnabled: false,
    });
    trim.rotateX(Math.PI / 2);

    return {
      topLawnGeo: lawn,
      innerLawnGeo: inner,
      stoneRimGeo: rim,
      soilGeo: soil,
      woodBaseGeo: base,
      brassTrimGeo: trim,
    };
  }, []);

  useEffect(() => {
    return () => {
      topLawnGeo.dispose();
      innerLawnGeo.dispose();
      stoneRimGeo.dispose();
      soilGeo.dispose();
      woodBaseGeo.dispose();
      brassTrimGeo.dispose();
    };
  }, [topLawnGeo, innerLawnGeo, stoneRimGeo, soilGeo, woodBaseGeo, brassTrimGeo]);

  // Populate instanced miniature grass tufts, rounded garden shrubs, and tiny flower beds outside paved walkways
  const { tufts, shrubs, wildBlooms } = useMemo(() => {
    let s = 9001;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const isOnGrass = (x: number, z: number): boolean => {
      if (Math.abs(x) > 8.7 || z > 8.7 || z < -6.3) return false;
      // Exclude rounded corners
      if (Math.hypot(Math.max(0, Math.abs(x) - 6.8), Math.max(0, Math.abs(z) - 6.8)) > 1.9) {
        return false;
      }
      // Exclude south approach & NPC reception terrace
      if (z > 3.1 && Math.abs(x) < 3.4) return false;
      // Exclude gate dwarf wall
      if (z > 3.25 && z < 4.45) return false;
      // Exclude central courtyard medallion plaza
      if (Math.hypot(x, z + 0.8) < 3.7) return false;
      // Exclude N/S and E/W axial walkways
      if (Math.abs(x) < 1.65 && z < 4.5 && z > -6.4) return false;
      if (Math.abs(z + 0.8) < 1.38 && Math.abs(x) < 7.2) return false;
      // Exclude west/east portal footprints
      if (Math.abs(x) > 6.2 && z > -3.5 && z < 2.0) return false;
      // Exclude north Pendopo footprint
      if (z < -5.8 && Math.abs(x) < 5.0) return false;
      // Exclude benches
      if (z < -4.0 && z > -5.4 && Math.abs(x) > 3.2 && Math.abs(x) < 5.6) return false;
      return true;
    };

    const dummy = new THREE.Object3D();
    const tMats: THREE.Matrix4[] = [];
    const tCols: THREE.Color[] = [];
    const gPalette = [
      new THREE.Color(DIORAMA_TONES.leafMid),
      new THREE.Color(DIORAMA_TONES.leafLight),
      new THREE.Color(DIORAMA_TONES.lawnDeep),
      new THREE.Color('#7DAF4A'),
    ];

    let attempts = 0;
    while (tMats.length < grassTuftCount && attempts < 1800) {
      attempts++;
      const x = (rand() - 0.5) * 17.6;
      const z = -6.2 + rand() * 14.8;
      if (!isOnGrass(x, z)) continue;
      const y = z < 3.4 ? 0.18 : 0;
      const h = 0.1 + rand() * 0.14;
      dummy.position.set(x, y + h * 0.4, z);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      dummy.scale.set(0.06 + rand() * 0.05, h, 0.06 + rand() * 0.05);
      dummy.updateMatrix();
      tMats.push(dummy.matrix.clone());
      tCols.push(gPalette[Math.floor(rand() * gPalette.length)]!);
    }

    // Curated manicured miniature shrub clusters hugging walls, tree bases & corners
    const shrubAnchors: Array<[number, number, number]> = [
      [-4.6, 4.5, 0.45], [-5.3, 4.6, 0.36], [-6.4, 4.55, 0.42],
      [4.6, 4.5, 0.45], [5.3, 4.6, 0.36], [6.4, 4.55, 0.42],
      [-5.6, 7.6, 0.52], [-6.3, 7.9, 0.4], [-7.8, 5.5, 0.48],
      [5.5, 7.7, 0.48], [6.2, 8.0, 0.38], [7.8, 5.4, 0.46],
      [-4.3, 2.8, 0.48], [-5.9, 2.75, 0.4], [-6.8, 2.6, 0.36],
      [4.3, 2.8, 0.48], [5.9, 2.75, 0.4], [6.8, 2.6, 0.36],
      [-4.8, -5.8, 0.52], [-5.6, -5.5, 0.42], [-6.6, -4.8, 0.44],
      [4.8, -5.8, 0.52], [5.6, -5.5, 0.42], [6.6, -4.8, 0.44],
      [-3.8, -2.9, 0.38], [3.8, -2.9, 0.38],
      [-3.7, 1.35, 0.38], [3.7, 1.35, 0.38],
      [-7.4, -3.5, 0.44], [7.4, -3.5, 0.44],
    ];

    const sMats: THREE.Matrix4[] = [];
    const sCols: THREE.Color[] = [];
    const bMats: THREE.Matrix4[] = [];
    const bCols: THREE.Color[] = [];
    const bloomPalette = [
      new THREE.Color(DIORAMA_TONES.blossomPink),
      new THREE.Color(DIORAMA_TONES.blossomWhite),
      new THREE.Color(DIORAMA_TONES.blossomWhite),
      new THREE.Color(DIORAMA_TONES.blossomCream),
    ];

    for (const [ax, az, ar] of shrubAnchors) {
      const y = az < 3.4 ? 0.18 : 0;
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2 + rand() * 0.8;
        const off = k === 0 ? 0 : ar * 0.55;
        const r = ar * (k === 0 ? 1 : 0.62 + rand() * 0.25);
        const sx = ax + Math.cos(ang) * off;
        const sz = az + Math.sin(ang) * off;
        dummy.position.set(sx, y + r * 0.42, sz);
        dummy.rotation.set(0, rand() * 3, 0);
        dummy.scale.set(r * 1.08, r * 0.82, r * 1.05);
        dummy.updateMatrix();
        sMats.push(dummy.matrix.clone());
        sCols.push(gPalette[(k + Math.floor(rand() * 2)) % gPalette.length]!);

        // Add tiny pastel flower dots on top of miniature shrubs
        for (let f = 0; f < 2; f++) {
          const fa = rand() * Math.PI * 2;
          const fr = rand() * r * 0.62;
          // Sit the blossom on the shrub's ellipsoid surface, facing outward
          const nx = (Math.cos(fa) * fr) / (r * 1.08);
          const nz = (Math.sin(fa) * fr) / (r * 1.05);
          const ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz));
          dummy.position.set(
            sx + Math.cos(fa) * fr,
            y + r * 0.42 + ny * r * 0.8,
            sz + Math.sin(fa) * fr,
          );
          dummy.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(nx, ny, nz).normalize(),
          );
          const bs = 0.06 + rand() * 0.03;
          dummy.scale.set(bs, bs, bs);
          dummy.updateMatrix();
          bMats.push(dummy.matrix.clone());
          bCols.push(bloomPalette[Math.floor(rand() * bloomPalette.length)]!);
        }
      }
    }

    return {
      tufts: { mats: tMats, cols: tCols },
      shrubs: { mats: sMats, cols: sCols },
      wildBlooms: { mats: bMats, cols: bCols },
    };
  }, [grassTuftCount]);

  useEffect(() => {
    if (tuftInstRef.current) {
      tufts.mats.forEach((m, i) => {
        tuftInstRef.current!.setMatrixAt(i, m);
        tuftInstRef.current!.setColorAt(i, tufts.cols[i]!);
      });
      tuftInstRef.current.instanceMatrix.needsUpdate = true;
      if (tuftInstRef.current.instanceColor) tuftInstRef.current.instanceColor.needsUpdate = true;
    }
    if (shrubInstRef.current) {
      shrubs.mats.forEach((m, i) => {
        shrubInstRef.current!.setMatrixAt(i, m);
        shrubInstRef.current!.setColorAt(i, shrubs.cols[i]!);
      });
      shrubInstRef.current.instanceMatrix.needsUpdate = true;
      if (shrubInstRef.current.instanceColor) shrubInstRef.current.instanceColor.needsUpdate = true;
    }
    if (wildBloomRef.current) {
      wildBlooms.mats.forEach((m, i) => {
        wildBloomRef.current!.setMatrixAt(i, m);
        wildBloomRef.current!.setColorAt(i, wildBlooms.cols[i]!);
      });
      wildBloomRef.current.instanceMatrix.needsUpdate = true;
      if (wildBloomRef.current.instanceColor) wildBloomRef.current.instanceColor.needsUpdate = true;
    }
  }, [tufts, shrubs, wildBlooms]);

  useFrame(() => {
    const nf = worldRuntime.nightFactor;
    if (outerGrassMatRef.current) {
      outerGrassMatRef.current.color.lerpColors(DAY_GRASS_TINT, NIGHT_GRASS_TINT, nf * 0.8);
    }
    if (innerGrassMatRef.current) {
      innerGrassMatRef.current.color.lerpColors(DAY_GRASS_TINT, NIGHT_GRASS_TINT, nf * 0.8);
    }
    for (const m of moundMatRefs.current) {
      m?.color.lerpColors(DAY_MOUND_COLOR, NIGHT_MOUND_COLOR, nf * 0.8);
    }
    shrubMatRef.current?.color.lerpColors(DAY_SHRUB_TINT, NIGHT_SHRUB_TINT, nf * 0.7);
    tuftMatRef.current?.color.lerpColors(DAY_SHRUB_TINT, NIGHT_SHRUB_TINT, nf * 0.7);
    if (bloomMatRef.current) bloomMatRef.current.emissiveIntensity = nf * 0.22;
  });

  // Sculpted subtle rolling garden mounds (gives organic miniature diorama topography)
  const grassMounds: Array<[number, number, number, number, number]> = [
    [-6.9, 0, 6.7, 2.3, 0.24],
    [6.8, 0, 6.5, 2.2, 0.22],
    [-6.6, 0.18, -5.8, 2.4, 0.28],
    [6.6, 0.18, -5.8, 2.4, 0.28],
    [-5.1, 0.18, 2.0, 1.55, 0.16],
    [5.1, 0.18, 2.0, 1.55, 0.16],
  ];

  return (
    <group name="DioramaFoundation">
      {/* Main rounded lawn terrace cap (top sits cleanly at y = 0) */}
      <mesh geometry={topLawnGeo} position={[0, -0.08, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          ref={outerGrassMatRef}
          map={textures.grassMap}
          color="#FFFFFF"
          roughness={0.86}
          metalness={0}
        />
      </mesh>

      {/* Slightly elevated inner courtyard terrace north of the Gapura matching rounded island corners (top at y = 0.18) */}
      <mesh geometry={innerLawnGeo} position={[0, 0.16, 0]} receiveShadow>
        <meshStandardMaterial
          ref={innerGrassMatRef}
          map={textures.grassMap}
          color="#FFFFFF"
          roughness={0.86}
          metalness={0}
        />
      </mesh>
      {/* Sandstone retaining lip dividing outer welcome lawn & raised inner courtyard */}
      {[-1, 1].map((side) => (
        <group key={`wall-${side}`} position={[side * 6.32, 0, 3.85]}>
          {/* Low carved sandstone garden wall flanking main Gapura */}
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[5.85, 0.68, 0.42]} />
            <meshStandardMaterial
              map={textures.sandstoneMap}
              bumpMap={textures.sandstoneBump}
              bumpScale={0.015}
              color="#DDD0BA"
              roughness={0.86}
            />
          </mesh>
          {/* Terracotta wall coping tiles */}
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <boxGeometry args={[5.96, 0.1, 0.54]} />
            <meshStandardMaterial color={DAY_PALETTE.terracotta} roughness={0.8} />
          </mesh>
          {/* Decorative Candi-inspired pier bollards along the dwarf wall */}
          {[-2.4, 0, 2.55].map((bx, i) => (
            <group key={bx} position={[bx, 0, 0]}>
              <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.58, 1.08, 0.58]} />
                <meshStandardMaterial color={DAY_PALETTE.sandstoneEdge} roughness={0.86} />
              </mesh>
              <mesh position={[0, 1.14, 0]} castShadow>
                <boxGeometry args={[0.68, 0.12, 0.68]} />
                <meshStandardMaterial color={DAY_PALETTE.terracottaDark} roughness={0.78} />
              </mesh>
              {i === 1 ? (
                <Lantern position={[0, 1.2, 0]} variant="bollard" scale={0.78} />
              ) : (
                <mesh position={[0, 1.28, 0]} castShadow>
                  <coneGeometry args={[0.2, 0.18, 4]} />
                  <meshStandardMaterial
                    color={DAY_PALETTE.champagneGold}
                    roughness={0.4}
                    metalness={0.54}
                  />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}

      {/* Collectible miniature island cross-section: carved stone rim -> soil stratum -> teak display plinth */}
      <mesh geometry={stoneRimGeo} position={[0, -0.34, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#D8C8B0" roughness={0.88} />
      </mesh>
      <mesh geometry={soilGeo} position={[0, -0.58, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          map={textures.sandstoneMap}
          color="#C2AC8E"
          roughness={0.92}
        />
      </mesh>
      {/* Thin champagne-gold brass museum frame inlay */}
      <mesh geometry={brassTrimGeo} position={[0, -1.42, 0]}>
        <meshStandardMaterial color={DIORAMA_TONES.gold} roughness={0.28} metalness={0.82} />
      </mesh>
      {/* Deep carved teak collectible display base */}
      <mesh geometry={woodBaseGeo} position={[0, -1.52, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          map={textures.teakMap}
          color="#6A4834"
          roughness={0.62}
          metalness={0.08}
        />
      </mesh>

      {/* Gold ukiran flourish plaques on the two camera-facing sides + lower gold band */}
      <BaseOrnament position={[0, -1.9, 10.17]} rotationY={0} />
      <BaseOrnament position={[10.17, -1.9, 0]} rotationY={Math.PI / 2} />
      <BaseOrnament position={[0, -1.9, -10.17]} rotationY={Math.PI} />
      <BaseOrnament position={[-10.17, -1.9, 0]} rotationY={-Math.PI / 2} />
      <mesh geometry={brassTrimGeo} position={[0, -2.2, 0]} scale={[1.002, 0.5, 1.002]}>
        <meshStandardMaterial color={DIORAMA_TONES.gold} roughness={0.28} metalness={0.82} />
      </mesh>

      {/* Soft sculpted rolling lawn mounds under corner trees */}
      {grassMounds.map(([mx, my, mz, mr, mh], i) => (
        <mesh key={i} position={[mx, my - mh * 0.15, mz]} scale={[mr, mh, mr]} receiveShadow>
          <sphereGeometry args={[1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            ref={(m) => {
              moundMatRefs.current[i] = m;
            }}
            color="#86B152"
            roughness={0.86}
          />
        </mesh>
      ))}

      {/* Instanced miniature grass tufts */}
      <instancedMesh ref={tuftInstRef} args={[undefined, undefined, tufts.mats.length]}>
        <coneGeometry args={[1, 1.5, 8]} />
        <meshStandardMaterial ref={tuftMatRef} roughness={0.8} />
      </instancedMesh>

      {/* Instanced manicured miniature rounded garden shrubs */}
      <instancedMesh
        ref={shrubInstRef}
        args={[undefined, undefined, shrubs.mats.length]}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[1, 28, 18]} />
        <meshStandardMaterial ref={shrubMatRef} roughness={0.72} />
      </instancedMesh>

      {/* Instanced pastel flower accents on shrubs */}
      <instancedMesh ref={wildBloomRef} args={[undefined, undefined, wildBlooms.mats.length]}>
        <primitive object={blossomGeo} attach="geometry" />
        <meshStandardMaterial ref={bloomMatRef} vertexColors roughness={0.5} emissive="#C9D6F2" emissiveIntensity={0} />
      </instancedMesh>
    </group>
  );
}
