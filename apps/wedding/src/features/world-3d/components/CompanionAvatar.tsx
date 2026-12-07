'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { getCompanionOutfit } from '../outfits';
import { computeEmotePose } from '../multiplayer';
import { AvatarOutfitModel, type AvatarRig } from './AvatarOutfitModel';
import { useWorldStore, worldRuntime } from '../store';
import { getGroundHeight } from '../collision';

/**
 * Companion chibi avatar spawned automatically (100% client-side, 0 server load)
 * when the invited guest confirms attending with a partner / 2+ guests (e.g. Raka & Pasangan).
 * Reuses the full Javanese `AvatarOutfitModel` so couples can optionally customize the partner's
 * attire in the Wardrobe panel (all 12 Pria / Wanita / Hijab outfits supported).
 */
export function CompanionAvatar() {
  const visible = useWorldStore(
    (s) => s.guestConfirmation?.attendance === 'hadir' && s.guestConfirmation.guestCount >= 2,
  );
  const companionOutfitId = useWorldStore((s) => s.companionOutfitId);
  const outfit = useMemo(() => getCompanionOutfit(companionOutfitId), [companionOutfitId]);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const walkPhaseRef = useRef(0);

  const rig = useMemo<AvatarRig>(
    () => ({
      body: bodyRef,
      leftArm: leftArmRef,
      rightArm: rightArmRef,
      leftShoe: leftLegRef,
      rightShoe: rightLegRef,
      leftEye: leftEyeRef,
      rightEye: rightEyeRef,
    }),
    [],
  );

  useFrame((_, delta) => {
    if (!visible || !rootRef.current) return;
    const dt = Math.min(delta, 0.05);
    const store = useWorldStore.getState();
    const roomId = store.currentRoom;

    // Desired trailing point slightly behind & to the right of the primary avatar
    const backX = -Math.sin(worldRuntime.playerYaw);
    const backZ = -Math.cos(worldRuntime.playerYaw);
    const sideX = Math.cos(worldRuntime.playerYaw);
    const sideZ = -Math.sin(worldRuntime.playerYaw);

    const targetX = worldRuntime.playerX + backX * 0.64 + sideX * 0.58;
    const targetZ = worldRuntime.playerZ + backZ * 0.64 + sideZ * 0.58;

    const dx = targetX - worldRuntime.companionX;
    const dz = targetZ - worldRuntime.companionZ;
    const dist = Math.hypot(dx, dz);

    // Snap softly if just teleported between rooms
    if (dist > 6) {
      worldRuntime.companionX = targetX;
      worldRuntime.companionZ = targetZ;
    } else if (dist > 0.14) {
      const followStep = 1 - Math.exp(-5.4 * dt);
      worldRuntime.companionX += dx * followStep;
      worldRuntime.companionZ += dz * followStep;
    }

    const approxSpeed = dist > 0.16 && dist < 6 ? Math.min(3.5, dist * 4.5) : 0;
    const targetYaw =
      approxSpeed > 0.25 ? Math.atan2(dx, dz) : worldRuntime.playerYaw;
    let diff = targetYaw - worldRuntime.companionYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    worldRuntime.companionYaw += diff * (1 - Math.exp(-9 * dt));

    const targetY = getGroundHeight(worldRuntime.companionX, worldRuntime.companionZ, roomId);
    worldRuntime.companionY = THREE.MathUtils.damp(worldRuntime.companionY, targetY, 14, dt);

    rootRef.current.position.set(
      worldRuntime.companionX,
      worldRuntime.companionY,
      worldRuntime.companionZ,
    );
    rootRef.current.rotation.y = worldRuntime.companionYaw;

    const norm = Math.min(1, approxSpeed / 3.2);
    if (norm > 0.06) {
      walkPhaseRef.current += dt * (7.2 + norm * 5.0);
    }
    const swing = Math.sin(walkPhaseRef.current) * norm;
    const bounce = Math.abs(Math.sin(walkPhaseRef.current)) * 0.055 * norm;
    const breath = Math.sin(worldRuntime.elapsed * 2.3 + 1.1) * 0.013 * (1 - norm);

    // Companion warmly joins the player's emote gesture (tiny phase offset feels natural!)
    const emotePose = computeEmotePose(store.selfEmote, Date.now(), 0.28);
    const ew = emotePose?.weight ?? 0;

    if (bodyRef.current) {
      bodyRef.current.position.y = bounce + breath + (emotePose?.bodyY ?? 0) * ew;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(norm * 0.06, emotePose?.bodyRotX ?? 0, ew);
      bodyRef.current.rotation.z = THREE.MathUtils.lerp(swing * 0.045, emotePose?.bodyRotZ ?? 0, ew);
    }

    const baseLeftX = swing * 0.55;
    const baseRightX = -swing * 0.55;
    const targetLeftX =
      emotePose && emotePose.leftArmX !== null
        ? THREE.MathUtils.lerp(baseLeftX, emotePose.leftArmX, ew)
        : baseLeftX;
    const targetRightX =
      emotePose && emotePose.rightArmX !== null
        ? THREE.MathUtils.lerp(baseRightX, emotePose.rightArmX, ew)
        : baseRightX;
    const targetLeftZ = (emotePose?.leftArmZ ?? 0) * ew;
    const targetRightZ = (emotePose?.rightArmZ ?? 0) * ew;

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.damp(leftArmRef.current.rotation.x, targetLeftX, 16, dt);
      leftArmRef.current.rotation.z = THREE.MathUtils.damp(leftArmRef.current.rotation.z, targetLeftZ, 16, dt);
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.damp(rightArmRef.current.rotation.x, targetRightX, 16, dt);
      rightArmRef.current.rotation.z = THREE.MathUtils.damp(rightArmRef.current.rotation.z, targetRightZ, 16, dt);
    }
    if (leftLegRef.current) {
      leftLegRef.current.position.z = -swing * 0.1 + 0.03;
      leftLegRef.current.position.y = 0.045 + Math.max(0, -swing) * 0.045;
    }
    if (rightLegRef.current) {
      rightLegRef.current.position.z = swing * 0.1 + 0.03;
      rightLegRef.current.position.y = 0.045 + Math.max(0, swing) * 0.045;
    }

    const blinkCycle = (worldRuntime.elapsed + 2.8) % 4.1;
    const blinkY = blinkCycle > 3.94 ? Math.max(0.12, Math.abs(blinkCycle - 4.02) * 12) : 1;
    if (leftEyeRef.current) leftEyeRef.current.scale.y = blinkY;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = blinkY;
  });

  if (!visible) return null;

  return (
    <group
      ref={rootRef}
      position={[worldRuntime.companionX, worldRuntime.companionY, worldRuntime.companionZ]}
      scale={0.96}
      name="CompanionAvatar"
    >
      {/* Subtle soft blush locator ring linking companion visually with player */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.23, 0.32, 24]} />
        <meshBasicMaterial
          color={DAY_PALETTE.blushPink}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.22, 18]} />
        <meshBasicMaterial color="#2C2019" transparent opacity={0.18} depthWrite={false} />
      </mesh>

      <AvatarOutfitModel outfit={outfit} rig={rig} />
    </group>
  );
}
