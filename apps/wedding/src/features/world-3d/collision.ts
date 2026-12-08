import { ROUND_FISHING_PONDS } from './fishing/ponds';
import {
  INTERACTABLES_BY_ROOM,
  type InteractableDefinition,
  type WorldRoomId,
} from './palette';

export interface CircleObstacle {
  x: number;
  z: number;
  r: number;
}

export interface BoxObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cornerRadius: number;
}

export const PLAYER_RADIUS = 0.38;

/** Outer playable bounds inside Room 01 (preserved for backward compatibility) */
export const WORLD_BOUNDS: RoomBounds = {
  minX: -8.65,
  maxX: 8.65,
  minZ: -6.9,
  maxZ: 8.95,
  cornerRadius: 2.4,
};

const BOUNDS_BY_ROOM: Record<WorldRoomId, RoomBounds> = {
  'pelataran-pambagya': WORLD_BOUNDS,
  'galeri-tresna': { minX: -6.15, maxX: 7.45, minZ: -5.6, maxZ: 6.4, cornerRadius: 1.9 },
  'pendopo-agung': { minX: -7.1, maxX: 7.1, minZ: -4.2, maxZ: 7.9, cornerRadius: 2.0 },
  'taman-rembug': { minX: -7.45, maxX: 7.45, minZ: -6.8, maxZ: 7.2, cornerRadius: 2.2 },
};

/** Room 01 obstacles (exported for reference) */
export const BOX_OBSTACLES: BoxObstacle[] = [
  // Main Gapura left & right carved pillar wings (open doorway between -1.25 and +1.25)
  { minX: -3.55, maxX: -1.28, minZ: 3.15, maxZ: 4.55 },
  { minX: 1.28, maxX: 3.55, minZ: 3.15, maxZ: 4.55 },
  // Outer low sandstone garden dwarf walls flanking the main gate
  { minX: -9.4, maxX: -3.5, minZ: 3.55, maxZ: 4.18 },
  { minX: 3.5, maxX: 9.4, minZ: 3.55, maxZ: 4.18 },
  // North Portal — Pendopo Agung grand facade & raised veranda steps
  { minX: -4.8, maxX: 4.8, minZ: -9.5, maxZ: -6.25 },
  // West Portal — Galeri Tresna pavilion facade
  { minX: -9.5, maxX: -6.65, minZ: -3.45, maxZ: 1.85 },
  // East Portal — Taman Rembug garden pergola piers
  { minX: 6.65, maxX: 9.5, minZ: -3.25, maxZ: 1.65 },
  // Carved courtyard garden benches (NW & NE corners)
  { minX: -5.3, maxX: -3.5, minZ: -5.1, maxZ: -4.25 },
  { minX: 3.5, maxX: 5.3, minZ: -5.1, maxZ: -4.25 },
];

export const CIRCLE_OBSTACLES: CircleObstacle[] = [
  { x: 0, z: -0.8, r: 0.96 },
  { x: -2.25, z: 5.55, r: 0.56 },
  { x: 2.25, z: 5.55, r: 0.56 },
  { x: -1.55, z: 5.95, r: 0.34 },
  { x: -3.75, z: 6.55, r: 0.44 },
  { x: 3.75, z: 6.55, r: 0.44 },
  { x: 3.65, z: 7.65, r: 0.58 },
  { x: -3.15, z: 4.85, r: 0.36 },
  { x: 3.15, z: 4.85, r: 0.36 },
  { x: -3.35, z: -5.55, r: 0.36 },
  { x: 3.35, z: -5.55, r: 0.36 },
  { x: -7.1, z: 6.8, r: 0.72 },
  { x: 7.0, z: 6.6, r: 0.72 },
  { x: -7.0, z: -6.2, r: 0.78 },
  { x: 7.0, z: -6.2, r: 0.78 },
  { x: -5.2, z: 1.9, r: 0.52 },
  { x: 5.2, z: 1.9, r: 0.52 },
  { x: -5.9, z: -3.9, r: 0.55 },
  { x: 5.9, z: -3.9, r: 0.55 },
  { x: -1.95, z: 7.85, r: 0.28 },
  { x: 1.95, z: 7.85, r: 0.28 },
  { x: -2.9, z: 1.45, r: 0.28 },
  { x: 2.9, z: 1.45, r: 0.28 },
  { x: -2.9, z: -3.05, r: 0.28 },
  { x: 2.9, z: -3.05, r: 0.28 },
];

const BOX_OBSTACLES_BY_ROOM: Record<WorldRoomId, BoxObstacle[]> = {
  'pelataran-pambagya': BOX_OBSTACLES,

  'galeri-tresna': [
    // North cutaway gallery wall
    { minX: -7.5, maxX: 6.8, minZ: -7.2, maxZ: -5.85 },
    // West cutaway gallery wall
    { minX: -7.5, maxX: -6.2, minZ: -6.5, maxZ: 5.5 },
    // Viewing benches at south promenade
    { minX: -3.4, maxX: -1.6, minZ: 4.1, maxZ: 4.95 },
    { minX: 0.2, maxX: 2.0, minZ: 4.1, maxZ: 4.95 },
    // East return portal piers (open doorway z in [-0.7, 1.1])
    { minX: 7.0, maxX: 8.6, minZ: -2.4, maxZ: -0.95 },
    { minX: 7.0, maxX: 8.6, minZ: 1.35, maxZ: 2.8 },
  ],

  'pendopo-agung': [
    // Elevated north Pelaminan royal stage
    { minX: -5.8, maxX: 5.8, minZ: -8.8, maxZ: -3.95 },
    // Left & right guest seating clusters (wide central aisle x in [-2.05, +2.05])
    { minX: -5.8, maxX: -2.35, minZ: 1.75, maxZ: 4.7 },
    { minX: 2.35, maxX: 5.8, minZ: 1.75, maxZ: 4.7 },
    // Ceremonial Akad table (left mid)
    { minX: -5.5, maxX: -3.4, minZ: -0.8, maxZ: 0.55 },
    // Miniature Gamelan & Gong Ageng corner (right mid)
    { minX: 3.45, maxX: 6.2, minZ: -1.6, maxZ: 0.45 },
    // South return gate piers (open center x in [-1.25, +1.25])
    { minX: -3.1, maxX: -1.35, minZ: 7.1, maxZ: 8.2 },
    { minX: 1.35, maxX: 3.1, minZ: 7.1, maxZ: 8.2 },
    // Papan Kenangan photo board (south-east, facing the gate)
    { minX: 3.75, maxX: 5.65, minZ: 5.5, maxZ: 6.0 },
  ],

  'taman-rembug': [
    // Pond water blockers split cleanly on either side of the walkable arched wooden footbridge!
    // Bridge corridor is x in [-0.92, +0.92], spanning z from -3.1 to +1.5.
    { minX: -2.9, maxX: -0.98, minZ: -2.6, maxZ: 0.8 },
    { minX: 0.98, maxX: 3.3, minZ: -2.5, maxZ: 0.95 },
    // Raised Bale Rembug gazebo deck in NW
    { minX: -6.2, maxX: -3.2, minZ: -6.6, maxZ: -3.65 },
    // Wedang beverage cart in SE
    { minX: 4.4, maxX: 6.4, minZ: 3.85, maxZ: 5.35 },
    // West return portal piers (open doorway z in [-1.35, +0.55])
    { minX: -8.6, maxX: -7.05, minZ: -2.9, maxZ: -1.55 },
    { minX: -8.6, maxX: -7.05, minZ: 0.75, maxZ: 2.1 },
  ],
};

const CIRCLE_OBSTACLES_BY_ROOM: Record<WorldRoomId, CircleObstacle[]> = {
  'pelataran-pambagya': CIRCLE_OBSTACLES,

  'galeri-tresna': [
    // 4 Love Story milestone keepsake pedestals
    { x: -2.7, z: 1.4, r: 0.56 },
    { x: -0.9, z: -1.1, r: 0.56 },
    { x: 1.1, z: 1.4, r: 0.56 },
    { x: 2.7, z: -1.1, r: 0.56 },
    // Curator NPC Mbak Laras
    { x: 3.2, z: 2.7, r: 0.54 },
    // Corner floral urns & lanterns
    { x: -5.4, z: -4.9, r: 0.42 },
    { x: 5.4, z: -4.9, r: 0.42 },
    { x: 5.3, z: 4.5, r: 0.48 },
    { x: -5.1, z: 4.5, r: 0.48 },
  ],

  'pendopo-agung': [
    // 4 main Soko Guru structural teak pillars framing central pavilion
    { x: -2.65, z: -2.65, r: 0.36 },
    { x: 2.65, z: -2.65, r: 0.36 },
    { x: -2.65, z: 0.95, r: 0.36 },
    { x: 2.65, z: 0.95, r: 0.36 },
    // Flanking standing floral urns along aisle
    { x: -2.15, z: 5.5, r: 0.38 },
    { x: 2.15, z: 5.5, r: 0.38 },
    // Kembar Mayang pedestals at foot of Pelaminan stairs
    { x: -2.35, z: -3.55, r: 0.4 },
    { x: 2.35, z: -3.55, r: 0.4 },
  ],

  'taman-rembug': [
    // Ancient Pohon Harapan (Wishing Tree) trunk in NE
    { x: 4.8, z: -4.6, r: 0.88 },
    // Pak Wiryo host NPC
    { x: 2.2, z: 4.3, r: 0.54 },
    // Round garden bistro tea tables
    { x: 1.2, z: 2.6, r: 0.62 },
    { x: 3.5, z: 2.4, r: 0.62 },
    { x: -3.2, z: 4.4, r: 0.62 },
    // Corner miniature garden trees
    { x: -6.4, z: 5.6, r: 0.72 },
    { x: 6.4, z: 5.9, r: 0.65 },
    { x: 6.6, z: -2.6, r: 0.62 },
    { x: -0.9, z: -5.6, r: 0.62 },
    // Two round fishing ponds (Sendang Tirta SW, Sendang Kencana E) — guests fish from the bank
    ...ROUND_FISHING_PONDS.map((p) => ({ x: p.x, z: p.z, r: p.radius + 0.05 })),
    // Pathway lanterns
    { x: -1.35, z: 2.0, r: 0.28 },
    { x: 1.35, z: 2.0, r: 0.28 },
    { x: -1.35, z: -3.5, r: 0.28 },
    { x: 1.35, z: -3.5, r: 0.28 },
  ],
};

/**
 * Resolves 2D circle movement against room bounds, box obstacles, and circular props
 * with smooth sliding response so the avatar glides naturally along walls.
 */
export function resolvePlayerCollision(
  nextX: number,
  nextZ: number,
  radiusOrRoom: number | WorldRoomId = PLAYER_RADIUS,
  maybeRoom: WorldRoomId = 'pelataran-pambagya',
): { x: number; z: number } {
  const radius = typeof radiusOrRoom === 'number' ? radiusOrRoom : PLAYER_RADIUS;
  const roomId = typeof radiusOrRoom === 'string' ? radiusOrRoom : maybeRoom;

  const boxes = BOX_OBSTACLES_BY_ROOM[roomId] ?? BOX_OBSTACLES;
  const circles = CIRCLE_OBSTACLES_BY_ROOM[roomId] ?? CIRCLE_OBSTACLES;
  const bounds = BOUNDS_BY_ROOM[roomId] ?? WORLD_BOUNDS;

  let x = nextX;
  let z = nextZ;

  for (let pass = 0; pass < 2; pass++) {
    for (const box of boxes) {
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          x += (dx / dist) * overlap;
          z += (dz / dist) * overlap;
        } else {
          const penLeft = Math.abs(x - box.minX);
          const penRight = Math.abs(box.maxX - x);
          const penTop = Math.abs(z - box.minZ);
          const penBottom = Math.abs(box.maxZ - z);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) x = box.minX - radius;
          else if (minPen === penRight) x = box.maxX + radius;
          else if (minPen === penTop) z = box.minZ - radius;
          else z = box.maxZ + radius;
        }
      }
    }

    for (const c of circles) {
      const dx = x - c.x;
      const dz = z - c.z;
      const minDist = radius + c.r;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = distSq > 1e-6 ? Math.sqrt(distSq) : 1;
        const nx = distSq > 1e-6 ? dx / dist : 0;
        const nz = distSq > 1e-6 ? dz / dist : 1;
        x = c.x + nx * minDist;
        z = c.z + nz * minDist;
      }
    }

    const { minX, maxX, minZ, maxZ, cornerRadius } = bounds;
    x = Math.max(minX + radius, Math.min(maxX - radius, x));
    z = Math.max(minZ + radius, Math.min(maxZ - radius, z));

    const innerMinX = minX + cornerRadius;
    const innerMaxX = maxX - cornerRadius;
    const innerMinZ = minZ + cornerRadius;
    const innerMaxZ = maxZ - cornerRadius;
    const clampedX = Math.max(innerMinX, Math.min(innerMaxX, x));
    const clampedZ = Math.max(innerMinZ, Math.min(innerMaxZ, z));
    const cdx = x - clampedX;
    const cdz = z - clampedZ;
    const maxCorner = Math.max(0.2, cornerRadius - radius);
    const cDistSq = cdx * cdx + cdz * cdz;
    if (cDistSq > maxCorner * maxCorner && cDistSq > 1e-6) {
      const cDist = Math.sqrt(cDistSq);
      x = clampedX + (cdx / cDist) * maxCorner;
      z = clampedZ + (cdz / cDist) * maxCorner;
    }
  }

  return { x, z };
}

/**
 * Smooth ground elevation per room:
 * - Pelataran Pambagya: steps up the 3-step Gapura stairs (0 -> 0.18)
 * - Galeri Tresna: elevated wooden/sandstone gallery terrace (0.20)
 * - Pendopo Agung: grand pavilion floor (0.22) + subtle step-up approaching Pelaminan
 * - Taman Rembug: smooth sinusoidal arch over the wooden koi-pond footbridge (0.04 -> 0.56 -> 0.04!)
 */
export function getGroundHeight(
  x: number,
  z: number,
  roomId: WorldRoomId = 'pelataran-pambagya',
): number {
  if (roomId === 'galeri-tresna') {
    return 0.2;
  }

  if (roomId === 'pendopo-agung') {
    if (z > 6.6) {
      const t = Math.max(0, Math.min(1, (7.7 - z) / 1.1));
      return t * 0.22;
    }
    return 0.22;
  }

  if (roomId === 'taman-rembug') {
    // Walkable arched wooden footbridge over the koi pond (x in [-1.05, +1.05], z in [-2.95, +1.25])
    if (Math.abs(x) <= 1.05 && z >= -2.95 && z <= 1.25) {
      const u = (z - -2.95) / (1.25 - -2.95); // 0..1 across span
      return 0.06 + Math.sin(u * Math.PI) * 0.48;
    }
    if (z < -2.95) return 0.1;
    return 0.04;
  }

  // Room 01 — Pelataran Pambagya
  if (z <= 3.35) return 0.18;
  if (z < 4.85 && Math.abs(x) <= 1.65) {
    const t = (4.85 - z) / (4.85 - 3.35);
    return Math.max(0, Math.min(1, t)) * 0.18;
  }
  if (z >= 4.75 && z <= 6.25 && Math.abs(x) <= 3.2) {
    return 0.04;
  }
  return 0;
}

/** Finds the closest interactable NPC, exhibit, wishing tree, signage, or room portal within range */
export function findNearestInteractable(
  x: number,
  z: number,
  roomId: WorldRoomId = 'pelataran-pambagya',
): InteractableDefinition | null {
  const list = INTERACTABLES_BY_ROOM[roomId] ?? [];
  let best: InteractableDefinition | null = null;
  let bestDistSq = Infinity;

  for (const item of list) {
    const dx = x - item.position[0];
    const dz = z - item.position[2];
    const distSq = dx * dx + dz * dz;
    if (distSq <= item.radius * item.radius && distSq < bestDistSq) {
      best = item;
      bestDistSq = distSq;
    }
  }
  return best;
}
