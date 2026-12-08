'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { NIGHT_PALETTE } from '../palette';
import { getOutfit } from '../outfits';
import { computeEmotePose, formatEmoteBubble } from '../multiplayer';
import { AvatarOutfitModel, type AvatarRig } from './AvatarOutfitModel';
import { useWorldStore, worldRuntime } from '../store';
import { useFishingStore } from '../fishing/fishingStore';
import { fishingRuntime } from '../fishing/runtime';
import { findNearestInteractable, getGroundHeight, resolvePlayerCollision } from '../collision';

const MAX_SPEED = 3.7;
const ACCEL = 11;
const DECEL = 13;

/**
 * Playable stylized chibi wedding guest avatar matching the receptionist NPC art language.
 * Supports:
 * - Desktop: WASD & Arrow keys (aligned to current camera orbit azimuth), E / Enter / Space to interact
 * - Mobile: Virtual joystick vector via `worldRuntime.joyX / joyY`
 * - Smooth acceleration, deceleration, directional turn, bouncy walk cycle, blinking, collision sliding,
 *   and stair height interpolation through the Gapura.
 */
export function GuestAvatar() {
  const outfit = getOutfit(useWorldStore((s) => s.outfitId));
  const selfEmote = useWorldStore((s) => s.selfEmote);
  const isNight = useWorldStore((s) => s.theme === 'night');
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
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

  const keysRef = useRef<Set<string>>(new Set());
  const velRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const walkPhaseRef = useRef(0);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      // The Photo Booth modal owns the keyboard (Enter/Space must press its buttons)
      const ui = useWorldStore.getState();
      if (ui.photoBoothOpen || ui.photoAlbumOpen) return;
      // The fishing panel owns Space/E (cast & hold to pull) and Escape while a line is out
      const fishing = useFishingStore.getState();
      if (fishing.pondId || fishing.bookTab) return;
      const code = e.code;

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      const store = useWorldStore.getState();

      if (code === 'Escape') {
        if (store.confirmModalOpen) {
          store.setConfirmModalOpen(false);
          return;
        }
        if (store.activeDialogue) {
          store.closeDialogue();
          return;
        }
        if (store.selectedRemotePeerId) {
          store.setSelectedRemotePeerId(null);
          return;
        }
      }
      if (store.confirmModalOpen || store.multiplayerStatus === 'full') return;
      if (code === 'KeyQ' && !store.activeDialogue) {
        store.triggerEmote('wave');
        return;
      }
      if (code === 'KeyE' || code === 'Enter' || code === 'Space') {
        if (store.activeDialogue) {
          store.advanceDialogue();
        } else if (store.nearbyInteractable) {
          store.openDialogue(store.nearbyInteractable);
        }
        return;
      }
      if (code === 'KeyR') {
        store.requestCameraReset();
        return;
      }
      if (code === 'KeyN') {
        store.toggleTheme();
        return;
      }
      if (code === 'Digit1') {
        store.enterRoom('pelataran-pambagya');
        return;
      }
      if (code === 'Digit2') {
        store.enterRoom('galeri-tresna');
        return;
      }
      if (code === 'Digit3') {
        store.enterRoom('pendopo-agung');
        return;
      }
      if (code === 'Digit4') {
        store.enterRoom('taman-rembug');
        return;
      }

      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const store = useWorldStore.getState();
    const keys = keysRef.current;

    // Collect screen-space directional input (-1..1)
    let inputRight = worldRuntime.joyX;
    let inputForward = worldRuntime.joyY;

    if (
      !store.activeDialogue &&
      !store.isTransitioning &&
      !store.confirmModalOpen &&
      !store.photoBoothOpen &&
      !store.photoAlbumOpen &&
      !fishingRuntime.active &&
      store.multiplayerStatus !== 'full'
    ) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) inputForward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inputForward -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inputRight += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inputRight -= 1;
    } else {
      inputRight = 0;
      inputForward = 0;
    }

    const inputMag = Math.hypot(inputRight, inputForward);
    if (inputMag > 1) {
      inputRight /= inputMag;
      inputForward /= inputMag;
    }

    // Rotate input into world space relative to OrbitControls horizontal azimuth
    const az = worldRuntime.cameraAzimuth;
    const forwardX = -Math.sin(az);
    const forwardZ = -Math.cos(az);
    const rightX = Math.cos(az);
    const rightZ = -Math.sin(az);

    const desiredVx = (forwardX * inputForward + rightX * inputRight) * MAX_SPEED;
    const desiredVz = (forwardZ * inputForward + rightZ * inputRight) * MAX_SPEED;

    const rate = inputMag > 0.04 ? ACCEL : DECEL;
    velRef.current.x = THREE.MathUtils.damp(velRef.current.x, desiredVx, rate, dt);
    velRef.current.z = THREE.MathUtils.damp(velRef.current.z, desiredVz, rate, dt);

    const speed = Math.hypot(velRef.current.x, velRef.current.z);
    worldRuntime.playerSpeed = speed;

    const roomId = store.currentRoom;

    if (speed > 0.02) {
      const next = resolvePlayerCollision(
        worldRuntime.playerX + velRef.current.x * dt,
        worldRuntime.playerZ + velRef.current.z * dt,
        roomId,
      );
      worldRuntime.playerX = next.x;
      worldRuntime.playerZ = next.z;

      // Smooth shortest-arc yaw turn in travel direction
      const targetYaw = Math.atan2(velRef.current.x, velRef.current.z);
      let diff = targetYaw - worldRuntime.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      worldRuntime.playerYaw += diff * (1 - Math.exp(-12 * dt));
    }

    // Fishing: stand still and face the float
    if (fishingRuntime.active) {
      const targetYaw = Math.atan2(
        fishingRuntime.targetX - worldRuntime.playerX,
        fishingRuntime.targetZ - worldRuntime.playerZ,
      );
      let diff = targetYaw - worldRuntime.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      worldRuntime.playerYaw += diff * (1 - Math.exp(-10 * dt));
    }

    const targetY = getGroundHeight(worldRuntime.playerX, worldRuntime.playerZ, roomId);
    worldRuntime.playerY = THREE.MathUtils.damp(worldRuntime.playerY, targetY, 14, dt);

    if (groupRef.current) {
      groupRef.current.position.set(
        worldRuntime.playerX,
        worldRuntime.playerY,
        worldRuntime.playerZ,
      );
      groupRef.current.rotation.y = worldRuntime.playerYaw;
    }

    // Walking cycle vs cozy idle breathing
    const normSpeed = Math.min(1, speed / MAX_SPEED);
    if (normSpeed > 0.05) {
      walkPhaseRef.current += dt * (7.5 + normSpeed * 5.2);
    }

    const swing = Math.sin(walkPhaseRef.current) * normSpeed;
    const bounce = Math.abs(Math.sin(walkPhaseRef.current)) * 0.065 * normSpeed;
    const idleBreath = Math.sin(worldRuntime.elapsed * 2.4) * 0.014 * (1 - normSpeed);

    const emotePose = computeEmotePose(store.selfEmote, Date.now());
    const ew = emotePose?.weight ?? 0;

    if (bodyRef.current) {
      bodyRef.current.position.y = bounce + idleBreath + (emotePose?.bodyY ?? 0) * ew;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(normSpeed * 0.08, emotePose?.bodyRotX ?? 0, ew);
      bodyRef.current.rotation.z = THREE.MathUtils.lerp(swing * 0.055, emotePose?.bodyRotZ ?? 0, ew);
    }

    const baseLeftX = swing * 0.62;
    const baseRightX = -swing * 0.62;
    const targetLeftX =
      emotePose && emotePose.leftArmX !== null
        ? THREE.MathUtils.lerp(baseLeftX, emotePose.leftArmX, ew)
        : baseLeftX;
    const targetRightX =
      emotePose && emotePose.rightArmX !== null
        ? THREE.MathUtils.lerp(baseRightX, emotePose.rightArmX, ew)
        : baseRightX;
    let targetLeftZ = (emotePose?.leftArmZ ?? 0) * ew;
    let targetRightZ = (emotePose?.rightArmZ ?? 0) * ew;
    let armLeftX = targetLeftX;
    let armRightX = targetRightX;

    // Both hands forward on the rod; tugging back while reeling
    if (fishingRuntime.active) {
      const reel = fishingRuntime.phase === 'reeling';
      const tug = reel ? Math.sin(worldRuntime.elapsed * 14) * 0.08 * fishingRuntime.pull : 0;
      armLeftX = -0.95 + (reel ? 0.15 * fishingRuntime.tension : 0) + tug;
      armRightX = -0.95 + (reel ? 0.15 * fishingRuntime.tension : 0) - tug;
      targetLeftZ = 0.25;
      targetRightZ = -0.25;
      if (bodyRef.current && reel) {
        bodyRef.current.rotation.x = -0.1 * fishingRuntime.tension;
      }
    }

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.damp(leftArmRef.current.rotation.x, armLeftX, 18, dt);
      leftArmRef.current.rotation.z = THREE.MathUtils.damp(leftArmRef.current.rotation.z, targetLeftZ, 18, dt);
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.damp(rightArmRef.current.rotation.x, armRightX, 18, dt);
      rightArmRef.current.rotation.z = THREE.MathUtils.damp(rightArmRef.current.rotation.z, targetRightZ, 18, dt);
    }
    if (leftLegRef.current) {
      leftLegRef.current.position.z = -swing * 0.11 + 0.03;
      leftLegRef.current.position.y = 0.045 + Math.max(0, -swing) * 0.05;
    }
    if (rightLegRef.current) {
      rightLegRef.current.position.z = swing * 0.11 + 0.03;
      rightLegRef.current.position.y = 0.045 + Math.max(0, swing) * 0.05;
    }

    // Periodic blinking
    const blinkCycle = (worldRuntime.elapsed + 1.4) % 4.3;
    const blinkY = blinkCycle > 4.14 ? Math.max(0.12, Math.abs(blinkCycle - 4.22) * 12) : 1;
    if (leftEyeRef.current) leftEyeRef.current.scale.y = blinkY;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = blinkY;

    // Update nearby interactable for active room (only writes Zustand state when ID changes)
    const nearest = store.isTransitioning
      ? null
      : findNearestInteractable(worldRuntime.playerX, worldRuntime.playerZ, roomId);
    if (store.nearbyInteractable?.id !== nearest?.id) {
      store.setNearbyInteractable(nearest);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[worldRuntime.playerX, worldRuntime.playerY, worldRuntime.playerZ]}
      rotation={[0, worldRuntime.playerYaw, 0]}
      name="GuestAvatar"
    >
      {/* Subtle golden avatar locator halo on ground so the player reads clearly from isometric distance */}
      <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.26, 0.36, 28]} />
        <meshBasicMaterial
          color={NIGHT_PALETTE.lanternGold}
          transparent
          opacity={0.58}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.25, 20]} />
        <meshBasicMaterial color="#2C2019" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Javanese outfit chosen in the HUD wardrobe (Busana) */}
      <AvatarOutfitModel outfit={outfit} rig={rig} />

      {/* Floating quick-emote bubble above local avatar */}
      {selfEmote ? (
        <Html
          position={[0, 1.72, 0]}
          center
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <span
            className="block whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-lg"
            style={{
              background: isNight ? 'rgba(239, 199, 121, 0.96)' : 'rgba(255, 250, 242, 0.96)',
              borderColor: isNight ? '#FFF3CE' : '#C6A16B',
              color: isNight ? '#111A2E' : '#3E281C',
            }}
          >
            {formatEmoteBubble(selfEmote)}
          </span>
        </Html>
      ) : null}
    </group>
  );
}
