import { FISHING_POND_RULES, type FishingPondId } from '@/lib/fishing';

/**
 * Placement of the Taman Rembug fishing spots (shared by the room, collision and interactables):
 * - two small round fishing ponds built for fishing ("sendang"),
 * - the existing oval koi pond with its arched footbridge — fish from the bridge or the bank.
 */
export interface FishingPondPlacement {
  id: FishingPondId;
  name: string;
  /** 'round' ponds are drawn and blocked by the fishing-pond component; 'koi' already exists in the room */
  kind: 'round' | 'koi';
  /** Water centre on the ground plane */
  x: number;
  z: number;
  /** Water radius (round) or half-width along X (koi) */
  radius: number;
  /** Half-depth along Z (koi oval only; equals radius for round ponds) */
  radiusZ: number;
  /** Half-width of the walkable footbridge corridor across the water (koi only) */
  bridgeHalfWidth: number;
  /** How close the guest must stand to start fishing */
  interactRadius: number;
}

export const FISHING_PONDS: readonly FishingPondPlacement[] = [
  // South-west, beside the path from the west gate
  {
    id: 'sendang-tirta',
    name: FISHING_POND_RULES['sendang-tirta'].name,
    kind: 'round',
    x: -5.0,
    z: 2.95,
    radius: 1.05,
    radiusZ: 1.05,
    bridgeHalfWidth: 0,
    interactRadius: 2.25,
  },
  // East, between the koi pond and the garden edge
  {
    id: 'sendang-kencana',
    name: FISHING_POND_RULES['sendang-kencana'].name,
    kind: 'round',
    x: 5.55,
    z: -0.15,
    radius: 0.95,
    radiusZ: 0.95,
    bridgeHalfWidth: 0,
    interactRadius: 2.1,
  },
  // The main oval koi pond under the arched teak footbridge (matches TamanRembugRoom + collision.ts)
  {
    id: 'kolam-koi',
    name: FISHING_POND_RULES['kolam-koi'].name,
    kind: 'koi',
    x: 0.15,
    z: -0.85,
    radius: 3.45,
    radiusZ: 1.95,
    bridgeHalfWidth: 1.05,
    interactRadius: 3.0,
  },
];

/** Round fishing ponds the room draws and collision blocks (the koi pond has its own) */
export const ROUND_FISHING_PONDS = FISHING_PONDS.filter((p) => p.kind === 'round');

export function getPondPlacement(id: FishingPondId): FishingPondPlacement {
  return FISHING_PONDS.find((p) => p.id === id) ?? FISHING_PONDS[0]!;
}

/** Interactable id for a pond, e.g. "pond-sendang-tirta" */
export function pondInteractableId(id: FishingPondId): string {
  return `pond-${id}`;
}

export function pondIdFromInteractable(interactableId: string): FishingPondId | null {
  const found = FISHING_PONDS.find((p) => pondInteractableId(p.id) === interactableId);
  return found ? found.id : null;
}

/** True when (x, z) is open water (inside the pond and, for the koi pond, not under the bridge) */
export function isOpenWater(pond: FishingPondPlacement, x: number, z: number): boolean {
  const nx = (x - pond.x) / pond.radius;
  const nz = (z - pond.z) / pond.radiusZ;
  if (nx * nx + nz * nz >= 1) return false;
  return pond.bridgeHalfWidth <= 0 || Math.abs(x) > pond.bridgeHalfWidth;
}

/** Bridge span over the koi pond (matches getGroundHeight in collision.ts) */
const BRIDGE_MIN_Z = -2.95;
const BRIDGE_MAX_Z = 1.25;

/**
 * Where the float lands: always in open water.
 * - Round ponds / koi bank: on the line towards the pond centre, ~40–55% of the way in.
 * - Koi footbridge: over the rail to the side the guest faces (east when facing along the bridge),
 *   and never on or under the bridge planks.
 */
export function castTarget(
  pond: FishingPondPlacement,
  playerX: number,
  playerZ: number,
  playerYaw = 0,
): { x: number; z: number } {
  if (pond.kind === 'koi') return koiCastTarget(pond, playerX, playerZ, playerYaw);

  const dx = playerX - pond.x;
  const dz = playerZ - pond.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-3) return { x: pond.x, z: pond.z };
  const r = pond.radius * 0.38;
  return { x: pond.x + (dx / len) * r, z: pond.z + (dz / len) * r };
}

function koiCastTarget(pond: FishingPondPlacement, px: number, pz: number, yaw: number): { x: number; z: number } {
  const clearX = pond.bridgeHalfWidth + 0.55;
  const onBridge = Math.abs(px) <= pond.bridgeHalfWidth + 0.05 && pz >= BRIDGE_MIN_Z && pz <= BRIDGE_MAX_Z;

  if (onBridge) {
    // Facing direction picks the side; looking straight along the bridge falls back to the nearer rail
    const facingX = Math.sin(yaw);
    const side = Math.abs(facingX) > 0.35 ? Math.sign(facingX) : px < pond.x - 0.05 ? -1 : 1;
    const z = Math.max(pond.z - pond.radiusZ * 0.55, Math.min(pond.z + pond.radiusZ * 0.55, pz));
    return { x: side * (clearX + 0.45), z };
  }

  // From the bank: aim at the pond centre, landing about halfway into the oval
  const nx = (px - pond.x) / pond.radius;
  const nz = (pz - pond.z) / pond.radiusZ;
  const n = Math.hypot(nx, nz);
  let x = pond.x;
  let z = pond.z;
  if (n > 1e-3) {
    const k = 0.5 / n;
    x = pond.x + (px - pond.x) * k;
    z = pond.z + (pz - pond.z) * k;
  }
  // Keep the float out from under the footbridge
  if (Math.abs(x) < clearX) x = (px < 0 ? -1 : 1) * clearX;
  // Pull back inside the oval if that nudge pushed it onto the stones
  const ex = (x - pond.x) / pond.radius;
  const ez = (z - pond.z) / pond.radiusZ;
  if (ex * ex + ez * ez > 0.6) {
    const ezMax = Math.sqrt(Math.max(0, 0.6 - ex * ex));
    z = pond.z + Math.sign(ez) * ezMax * pond.radiusZ;
  }
  return { x, z };
}
