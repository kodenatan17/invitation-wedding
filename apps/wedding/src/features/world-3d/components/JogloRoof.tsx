'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { worldRuntime } from '../store';

const DAY_CLAY_TINT = new THREE.Color('#FFFFFF');
/** Moonlit clay (Ratri Kencana): cool indigo cast so roofs read dusky, not orange, at night */
const NIGHT_CLAY_TINT = new THREE.Color('#8E98BC');
const TMP_TINT = new THREE.Color();

export interface JogloRoofProps {
  position?: [number, number, number];
  /** Outer lower eave width along X */
  width?: number;
  /** Outer lower eave depth along Z */
  depth?: number;
  /** 'joglo' (2-tier steep brunjung), 'grand' (3-tier Pendopo Agung), 'limasan' (classic hipped) */
  variant?: 'joglo' | 'grand' | 'limasan';
  /** Toggle instanced overlapping terracotta genteng tile ridges */
  detailedTiles?: boolean;
  /** Slight scale multiplier for ridge finial ornament */
  finialScale?: number;
}

/**
 * Builds a clean non-indexed trapezoidal hipped roof frustum BufferGeometry
 * with flat crisp per-face outward normals (authentic straight Javanese slope, NO upturned pagoda corners).
 */
function createHippedTierGeometry(
  bw: number,
  bd: number,
  tw: number,
  td: number,
  h: number,
): THREE.BufferGeometry {
  const hx0 = bw / 2;
  const hz0 = bd / 2;
  const hx1 = tw / 2;
  const hz1 = td / 2;

  const bFL = [-hx0, 0, hz0];
  const bFR = [hx0, 0, hz0];
  const bBR = [hx0, 0, -hz0];
  const bBL = [-hx0, 0, -hz0];

  const tFL = [-hx1, h, hz1];
  const tFR = [hx1, h, hz1];
  const tBR = [hx1, h, -hz1];
  const tBL = [-hx1, h, -hz1];

  const quads: Array<[number[], number[], number[], number[]]> = [
    [bFL, bFR, tFR, tFL], // Front (+Z)
    [bFR, bBR, tBR, tFR], // Right (+X)
    [bBR, bBL, tBL, tBR], // Back (-Z)
    [bBL, bFL, tFL, tBL], // Left (-X)
    [tFL, tFR, tBR, tBL], // Top cap
    [bBL, bBR, bFR, bFL], // Bottom soffit
  ];

  const positions: number[] = [];
  for (const [a, b, c, d] of quads) {
    positions.push(...a!, ...b!, ...c!, ...a!, ...c!, ...d!);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

interface TierSpec {
  y: number;
  bw: number;
  bd: number;
  tw: number;
  td: number;
  h: number;
  /** Minimum number of tile courses on this tier (actual count follows slope length) */
  tileRows: number;
  color: string;
}

/** Glazed clay genteng tones — kept close together so the roof reads smooth, not noisy */
const TILE_TONES = ['#D06A42', '#C9623B', '#D7744B', '#CC6640', '#D36E45'].map(
  (hex) => new THREE.Color(hex),
);
/** Underlay colour seen in the gaps between tile columns (reads as soft shadow) */
const TILE_UNDERLAY = '#9C4A2D';
const TILE_PITCH = 0.25;
const COURSE_LENGTH = 0.25;

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Instanced rounded barrel tiles (genteng plentong) laid in neat courses on all 4 slopes of every tier.
 * Each tile is a half-cylinder whose rounded end cap faces down-slope, giving the soft scalloped
 * eave edge of a clay miniature.
 */
function computeTileMatrices(tiers: TierSpec[]): {
  matrices: THREE.Matrix4[];
  colors: THREE.Color[];
} {
  const matrices: THREE.Matrix4[] = [];
  const colors: THREE.Color[] = [];

  let seed = 17;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const xAxis = new THREE.Vector3();
  const upSlope = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  // [outward x, outward z] for front, right, back, left slopes
  const sides: Array<[number, number]> = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];

  for (const tier of tiers) {
    const { y, bw, bd, tw, td, h } = tier;
    if (tier.tileRows <= 0) continue;

    for (const [sx, sz] of sides) {
      const alongZ = sz !== 0; // front/back slope: tiles run across X
      const inset = alongZ ? (bd - td) / 2 : (bw - tw) / 2;
      const halfOut0 = alongZ ? bd / 2 : bw / 2;
      const spanBottom = alongZ ? bw : bd;
      const spanTop = alongZ ? tw : td;
      const slopeLen = Math.hypot(inset, h);
      const rows = Math.max(tier.tileRows, Math.round(slopeLen / COURSE_LENGTH));

      upSlope.set(-sx * inset, h, -sz * inset).normalize();
      normal.set(sx * h, inset, sz * h).normalize();
      xAxis.crossVectors(upSlope, normal).normalize();
      basis.makeBasis(xAxis, upSlope, normal);
      quat.setFromRotationMatrix(basis);

      const tileLen = (slopeLen / rows) * 1.14;

      for (let r = 0; r < rows; r++) {
        const t = (r + 0.5) / rows;
        const span = spanBottom - t * (spanBottom - spanTop) - 0.1;
        if (span <= TILE_PITCH * 0.8) continue;
        const cols = Math.max(1, Math.floor(span / TILE_PITCH));
        const step = span / cols;
        const out = halfOut0 - t * inset;
        // Each upper course sits a hair proud of the one below so the lower lips stay visible
        const lift = 0.012 + (1 - t) * 0.006;

        for (let c = 0; c < cols; c++) {
          const across = -span / 2 + (c + 0.5) * step;
          if (alongZ) pos.set(across, y + t * h, sz * out);
          else pos.set(sx * out, y + t * h, across);
          pos.addScaledVector(normal, lift);
          scl.set(step * 0.92, tileLen, 0.1);
          const m = new THREE.Matrix4().compose(pos, quat, scl);
          matrices.push(m);
          colors.push(TILE_TONES[Math.floor(nextRand() * TILE_TONES.length)]!);
        }
      }
    }
  }

  return { matrices, colors };
}

/** Unit half-cylinder (axis +Y, bulge +Z) used for every barrel tile instance */
function createBarrelTileGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, false, -Math.PI / 2, Math.PI);
  return geo;
}

/** Hip ridge line cylinder between two 3D points */
function HipRidge({
  start,
  end,
  radius = 0.055,
  color = '#B4552F',
}: {
  start: [number, number, number];
  end: [number, number, number];
  radius?: number;
  color?: string;
}) {
  const { mid, len, quat } = useMemo(() => {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const dir = new THREE.Vector3().subVectors(b, a);
    const length = dir.length();
    const center = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
    return { mid: center, len: length, quat: q };
  }, [start, end]);

  return (
    <group>
      <mesh position={mid} quaternion={quat} castShadow>
        <capsuleGeometry args={[radius, Math.max(0.01, len - radius * 2), 6, 16]} />
        <meshStandardMaterial color={color} roughness={0.55} metalness={0.02} />
      </mesh>
      {/* Rounded clay end-cap where the ridge meets the eave */}
      <mesh position={start} castShadow>
        <sphereGeometry args={[radius * 1.45, 16, 12]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
    </group>
  );
}

const GOLD_MATERIAL_PROPS = {
  color: '#D9AE5F',
  roughness: 0.26,
  metalness: 0.85,
  emissive: '#6B4A1A',
  emissiveIntensity: 0.18,
  envMapIntensity: 3.2,
} as const;

/**
 * Javanese Mahkota / Mustaka ridge crown: a sculpted three-pointed golden crown on a fluted base,
 * smooth bevelled silhouette with pearl tips (reads as a crown from every isometric angle).
 */
function MustakaCrown({
  position,
  scale = 1,
  rotationY = 0,
}: {
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
}) {
  const crownGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.4, 0);
    s.lineTo(-0.4, 0.06);
    // Left curled outer horn
    s.bezierCurveTo(-0.46, 0.2, -0.44, 0.36, -0.36, 0.42);
    s.bezierCurveTo(-0.3, 0.3, -0.24, 0.24, -0.16, 0.24);
    // Centre tall spire
    s.bezierCurveTo(-0.12, 0.4, -0.06, 0.56, 0, 0.7);
    s.bezierCurveTo(0.06, 0.56, 0.12, 0.4, 0.16, 0.24);
    // Right curled outer horn
    s.bezierCurveTo(0.24, 0.24, 0.3, 0.3, 0.36, 0.42);
    s.bezierCurveTo(0.44, 0.36, 0.46, 0.2, 0.4, 0.06);
    s.lineTo(0.4, 0);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.035,
      bevelSegments: 5,
      curveSegments: 18,
    });
    geo.translate(0, 0, -0.07);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => crownGeo.dispose(), [crownGeo]);

  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      {/* Fluted golden base collar */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.26, 0.1, 24]} />
        <meshStandardMaterial {...GOLD_MATERIAL_PROPS} />
      </mesh>
      <mesh position={[0, 0.075, 0]}>
        <torusGeometry args={[0.2, 0.028, 10, 28]} />
        <meshStandardMaterial {...GOLD_MATERIAL_PROPS} color="#E8C47E" />
      </mesh>
      <group position={[0, 0.07, 0]}>
        <mesh geometry={crownGeo} castShadow>
          <meshStandardMaterial {...GOLD_MATERIAL_PROPS} />
        </mesh>
        {/* Pearl tips */}
        {(
          [
            [0, 0.76, 0, 0.055],
            [-0.37, 0.46, 0, 0.04],
            [0.37, 0.46, 0, 0.04],
          ] as const
        ).map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[r, 16, 12]} />
            <meshStandardMaterial color="#F6E2B0" roughness={0.2} metalness={0.7} envMapIntensity={3} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Authentic Indonesian Javanese Joglo & Limasan multi-tiered hipped terracotta roof
 * with instanced genteng tiles, carved lisplang eaves, wuwung ridges, and Mustaka finial.
 */
export function JogloRoof({
  position = [0, 0, 0],
  width = 5.4,
  depth = 2.9,
  variant = 'joglo',
  detailedTiles = true,
  finialScale = 1,
}: JogloRoofProps) {
  const tileRef = useRef<THREE.InstancedMesh>(null);
  const tileMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const clayMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  useFrame(() => {
    TMP_TINT.lerpColors(DAY_CLAY_TINT, NIGHT_CLAY_TINT, worldRuntime.nightFactor * 0.85);
    tileMatRef.current?.color.copy(TMP_TINT);
    for (const m of clayMatRefs.current) {
      const base = m?.userData.base as THREE.Color | undefined;
      if (m && base) m.color.copy(base).multiply(TMP_TINT);
    }
  });

  const tiers = useMemo<TierSpec[]>(() => {
    if (variant === 'limasan') {
      return [
        {
          y: 0,
          bw: width,
          bd: depth,
          tw: width * 0.62,
          td: depth * 0.52,
          h: 0.62,
          tileRows: 3,
          color: DAY_PALETTE.terracotta,
        },
        {
          y: 0.6,
          bw: width * 0.66,
          bd: depth * 0.56,
          tw: width * 0.34,
          td: 0.16,
          h: 0.88,
          tileRows: 3,
          color: DAY_PALETTE.terracottaDark,
        },
      ];
    }

    if (variant === 'grand') {
      // Three-tier royal Pendopo Agung Joglo: Emper -> Pananggap -> steep towering Brunjung!
      return [
        {
          y: 0,
          bw: width,
          bd: depth,
          tw: width * 0.72,
          td: depth * 0.68,
          h: 0.58,
          tileRows: 3,
          color: DAY_PALETTE.terracotta,
        },
        {
          y: 0.56,
          bw: width * 0.76,
          bd: depth * 0.72,
          tw: width * 0.44,
          td: depth * 0.42,
          h: 0.72,
          tileRows: 3,
          color: '#B16446',
        },
        {
          y: 1.26,
          bw: width * 0.46,
          bd: depth * 0.44,
          tw: Math.max(0.85, width * 0.18),
          td: 0.16,
          h: 1.85,
          tileRows: 5,
          color: DAY_PALETTE.terracottaDark,
        },
      ];
    }

    // Classic two-tier Javanese Joglo (Gapura): broad Pananggap + steep iconic Brunjung
    return [
      {
        y: 0,
        bw: width,
        bd: depth,
        tw: width * 0.58,
        td: depth * 0.56,
        h: 0.58,
        tileRows: 3,
        color: DAY_PALETTE.terracotta,
      },
      {
        y: 0.56,
        bw: width * 0.61,
        bd: depth * 0.59,
        tw: Math.max(0.75, width * 0.22),
        td: 0.14,
        h: 1.42,
        tileRows: 4,
        color: DAY_PALETTE.terracottaDark,
      },
    ];
  }, [width, depth, variant]);

  const tierGeos = useMemo(
    () => tiers.map((t) => createHippedTierGeometry(t.bw, t.bd, t.tw, t.td, t.h)),
    [tiers],
  );

  useEffect(() => {
    return () => {
      for (const g of tierGeos) g.dispose();
    };
  }, [tierGeos]);

  const tileData = useMemo(
    () => (detailedTiles ? computeTileMatrices(tiers) : { matrices: [], colors: [] }),
    [tiers, detailedTiles],
  );

  useEffect(() => {
    const mesh = tileRef.current;
    if (!mesh || tileData.matrices.length === 0) return;
    for (let i = 0; i < tileData.matrices.length; i++) {
      mesh.setMatrixAt(i, tileData.matrices[i]!);
      mesh.setColorAt(i, tileData.colors[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [tileData]);

  const tileGeo = useMemo(() => createBarrelTileGeometry(), []);
  useEffect(() => () => tileGeo.dispose(), [tileGeo]);

  const topTier = tiers[tiers.length - 1]!;
  const ridgeY = topTier.y + topTier.h;
  const ridgeHalfX = topTier.tw / 2;
  const hasTiles = detailedTiles && tileData.matrices.length > 0;

  return (
    <group position={position} name="JogloRoof">
      {/* Carved wooden lisplang fascia & gold trim along lower eaves */}
      <mesh position={[0, -0.055, 0]} castShadow receiveShadow>
        <boxGeometry args={[width + 0.08, 0.12, depth + 0.08]} />
        <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.105, 0]}>
        <boxGeometry args={[width + 0.13, 0.035, depth + 0.13]} />
        <meshStandardMaterial {...GOLD_MATERIAL_PROPS} />
      </mesh>

      {/* Main hipped roof tiers (underlay when tiles are on, smooth clay when off) */}
      {tiers.map((t, idx) => (
        <group key={idx}>
          <mesh position={[0, t.y, 0]} geometry={tierGeos[idx]} castShadow receiveShadow>
            <meshStandardMaterial
              ref={(m) => {
                clayMatRefs.current[idx] = m;
                if (m) m.userData.base = new THREE.Color(hasTiles ? TILE_UNDERLAY : '#C9643E');
              }}
              color={hasTiles ? TILE_UNDERLAY : '#C9643E'}
              roughness={0.7}
              metalness={0.02}
            />
          </mesh>

          {/* Subtle timber trim lip under upper tier transitions */}
          {idx > 0 ? (
            <mesh position={[0, t.y - 0.02, 0]} castShadow>
              <boxGeometry args={[t.bw + 0.04, 0.06, t.bd + 0.04]} />
              <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.6} />
            </mesh>
          ) : null}

          {/* 4 Diagonal rounded clay hip ridges (wuwung) */}
          {(
            [
              [-1, 1],
              [1, 1],
              [1, -1],
              [-1, -1],
            ] as const
          ).map(([sx, sz], k) => (
            <HipRidge
              key={k}
              start={[sx * (t.bw / 2), t.y + 0.05, sz * (t.bd / 2)]}
              end={[sx * (t.tw / 2), t.y + t.h + 0.05, sz * (t.td / 2)]}
              radius={idx === tiers.length - 1 ? 0.07 : 0.06}
            />
          ))}
        </group>
      ))}

      {/* Instanced rounded clay barrel tiles (genteng plentong) */}
      {hasTiles ? (
        <instancedMesh
          ref={tileRef}
          args={[tileGeo, undefined, tileData.matrices.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial ref={tileMatRef} roughness={0.48} metalness={0.02} />
        </instancedMesh>
      ) : null}

      {/* Top horizontal Molo ridge bar (rounded clay) with gold band */}
      <mesh position={[0, ridgeY + 0.06, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.085, topTier.tw + 0.1, 6, 16]} />
        <meshStandardMaterial color="#B4552F" roughness={0.55} />
      </mesh>
      <mesh position={[0, ridgeY + 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.092, 0.092, topTier.tw * 0.55, 20]} />
        <meshStandardMaterial {...GOLD_MATERIAL_PROPS} />
      </mesh>

      {/* Centre golden Mahkota crown + twin smaller crowns at ridge ends */}
      <MustakaCrown position={[0, ridgeY + 0.12, 0]} scale={finialScale * 1.15} />
      {[-1, 1].map((side) => (
        <MustakaCrown
          key={side}
          position={[side * (ridgeHalfX + 0.1), ridgeY + 0.1, 0]}
          scale={finialScale * 0.55}
          rotationY={Math.PI / 2}
        />
      ))}
    </group>
  );
}
