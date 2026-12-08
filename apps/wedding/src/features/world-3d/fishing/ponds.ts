import { FISHING_POND_RULES, type FishingPondId } from '@/lib/fishing';

/** Placement of the two Taman Rembug fishing ponds (shared by the room, collision and interactables) */
export interface FishingPondPlacement {
  id: FishingPondId;
  name: string;
  /** Water centre on the ground plane */
  x: number;
  z: number;
  /** Water radius */
  radius: number;
  /** How close the guest must stand to start fishing */
  interactRadius: number;
}

export const FISHING_PONDS: readonly FishingPondPlacement[] = [
  // South-west, beside the path from the west gate
  { id: 'sendang-tirta', name: FISHING_POND_RULES['sendang-tirta'].name, x: -5.0, z: 2.95, radius: 1.05, interactRadius: 2.25 },
  // East, between the koi pond and the garden edge
  { id: 'sendang-kencana', name: FISHING_POND_RULES['sendang-kencana'].name, x: 5.55, z: -0.15, radius: 0.95, interactRadius: 2.1 },
];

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

/**
 * Where the float lands: inside the water, on the line from the guest towards the pond centre,
 * about 40% of the way in from the near bank.
 */
export function castTarget(pond: FishingPondPlacement, playerX: number, playerZ: number): { x: number; z: number } {
  const dx = playerX - pond.x;
  const dz = playerZ - pond.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-3) return { x: pond.x, z: pond.z };
  const r = pond.radius * 0.38;
  return { x: pond.x + (dx / len) * r, z: pond.z + (dz / len) * r };
}
