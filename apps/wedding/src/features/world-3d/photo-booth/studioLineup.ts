/**
 * Who stands where in the Photo Booth studio (3D characters, no camera).
 * The couple is always in the centre; the guest stands on their left and the guest's
 * companion (if any) on their right. Without the couple, the guest party is centred.
 */
export type StudioRole = 'guest' | 'companion' | 'bride' | 'groom';

export interface StudioSlot {
  role: StudioRole;
  /** World x (the studio camera looks down -z at x = 0) */
  x: number;
  /** Slight turn toward the centre so the group reads as one photo */
  rotationY: number;
  /** Name shown above the head (guests only) */
  label?: string;
}

export interface StudioLineupInput {
  withCouple: boolean;
  hasCompanion: boolean;
  guestLabel: string;
  companionLabel?: string | null;
}

const COUPLE_HALF_GAP = 0.34;
const SIDE_X = 1.02;
const PAIR_HALF_GAP = 0.36;
const INWARD_TURN = 0.22;

export function computeStudioLineup(input: StudioLineupInput): StudioSlot[] {
  const companionLabel = input.companionLabel?.trim() || 'Pasangan';
  if (input.withCouple) {
    const slots: StudioSlot[] = [
      { role: 'guest', x: -SIDE_X, rotationY: INWARD_TURN, label: input.guestLabel },
      { role: 'bride', x: -COUPLE_HALF_GAP, rotationY: 0.08 },
      { role: 'groom', x: COUPLE_HALF_GAP, rotationY: -0.08 },
    ];
    if (input.hasCompanion) {
      slots.push({ role: 'companion', x: SIDE_X, rotationY: -INWARD_TURN, label: companionLabel });
    }
    return slots;
  }
  if (input.hasCompanion) {
    return [
      { role: 'guest', x: -PAIR_HALF_GAP, rotationY: 0.12, label: input.guestLabel },
      { role: 'companion', x: PAIR_HALF_GAP, rotationY: -0.12, label: companionLabel },
    ];
  }
  return [{ role: 'guest', x: 0, rotationY: 0, label: input.guestLabel }];
}

/**
 * The guest's companion appears in the photo when they confirmed attending with 2+ people,
 * or when they have not answered yet but the invitation is for 2+ ("Dina & Pasangan").
 */
export function shouldShowCompanion(input: {
  maxGuests: number;
  confirmation: { attendance: string; guestCount: number } | null;
}): boolean {
  if (input.confirmation) {
    return input.confirmation.attendance === 'hadir' && input.confirmation.guestCount >= 2;
  }
  return input.maxGuests >= 2;
}

/** Height above the ground where a name tag floats over a guest avatar's head */
export const NAME_TAG_Y = 1.62;
