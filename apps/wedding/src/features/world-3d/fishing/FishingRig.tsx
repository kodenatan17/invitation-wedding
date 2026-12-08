'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE } from '../palette';
import { worldRuntime } from '../store';
import { FISHING_TUNING, type FishingPhase } from './engine';
import { fishingRuntime } from './runtime';

const ROD_LENGTH = 1.5;
/** Grip between the guest's raised hands (avatar local space) */
const GRIP = new THREE.Vector3(0.08, 0.64, 0.24);
const WATER_Y = 0.045;
const LINE_POINTS = 16;

/** One frame of what a fishing guest looks like (local guest or a remote peer) */
export interface RigFrame {
  active: boolean;
  phase: FishingPhase;
  tension: number;
  progress: number;
  pull: number;
  targetX: number;
  targetZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  fishColor: string;
}

export function createRigFrame(): RigFrame {
  return {
    active: false,
    phase: 'ready',
    tension: 0,
    progress: 0,
    pull: 0,
    targetX: 0,
    targetZ: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    fishColor: '#C9CFC4',
  };
}

/** The local guest's rod, driven by `fishingRuntime` + `worldRuntime` */
export function FishingRig() {
  const read = useCallback((f: RigFrame) => {
    f.active = fishingRuntime.active;
    f.phase = fishingRuntime.phase;
    f.tension = fishingRuntime.tension;
    f.progress = fishingRuntime.progress;
    f.pull = fishingRuntime.pull;
    f.targetX = fishingRuntime.targetX;
    f.targetZ = fishingRuntime.targetZ;
    f.x = worldRuntime.playerX;
    f.y = worldRuntime.playerY;
    f.z = worldRuntime.playerZ;
    f.yaw = worldRuntime.playerYaw;
    f.fishColor = fishingRuntime.fishColor;
  }, []);
  return <FishingRigView read={read} />;
}

/**
 * Bamboo rod in a guest's hands, the line and a red-white float (pelampung) on the water.
 * `read` fills the frame each render tick; hidden while the guest is not fishing.
 */
export function FishingRigView({ read }: { read: (frame: RigFrame) => void }) {
  const frame = useMemo(createRigFrame, []);
  const rootRef = useRef<THREE.Group>(null);
  const rodPivotRef = useRef<THREE.Group>(null);
  const tipRef = useRef<THREE.Object3D>(null);
  const floatRef = useRef<THREE.Group>(null);
  const fishRef = useRef<THREE.Mesh>(null);
  const fishMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rippleRef = useRef<THREE.Mesh>(null);
  const rippleMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const phaseRef = useRef<{ phase: FishingPhase; since: number }>({ phase: 'ready', since: 0 });
  const reducedMotion = useRef(false);

  const tip = useMemo(() => new THREE.Vector3(), []);
  const floatPos = useMemo(() => new THREE.Vector3(), []);
  const ctrl = useMemo(() => new THREE.Vector3(), []);

  const line = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3));
    const mat = new THREE.LineBasicMaterial({ color: '#F4EEDF', transparent: true, opacity: 0.9 });
    const l = new THREE.Line(geo, mat);
    l.frustumCulled = false;
    return l;
  }, []);

  useEffect(() => {
    reducedMotion.current =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return () => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    };
  }, [line]);

  useFrame(() => {
    const root = rootRef.current;
    if (!root) return;
    read(frame);
    const active = frame.active;
    root.visible = active;
    line.visible = false;
    if (!active) {
      if (floatRef.current) floatRef.current.visible = false;
      if (fishRef.current) fishRef.current.visible = false;
      if (rippleRef.current) rippleRef.current.visible = false;
      return;
    }

    const now = worldRuntime.elapsed;
    const phase = frame.phase;
    if (phaseRef.current.phase !== phase) phaseRef.current = { phase, since: now };
    const t = now - phaseRef.current.since;
    const calm = reducedMotion.current ? 0.25 : 1;

    // Follow the guest
    root.position.set(frame.x, frame.y, frame.z);
    root.rotation.y = frame.yaw;

    // Rod pitch above the horizontal
    let pitch = 0.8;
    if (phase === 'casting') {
      const s = Math.min(1, t / FISHING_TUNING.castSeconds);
      pitch = s < 0.4 ? THREE.MathUtils.lerp(0.8, 1.55, s / 0.4) : THREE.MathUtils.lerp(1.55, 0.55, (s - 0.4) / 0.6);
    } else if (phase === 'bite') {
      pitch = 0.55 - Math.abs(Math.sin(t * 18)) * 0.08 * calm;
    } else if (phase === 'reeling') {
      pitch = 0.9 + frame.tension * 0.3 - frame.pull * 0.18 + Math.sin(now * 14) * 0.03 * frame.pull * calm;
    } else if (phase === 'caught') {
      pitch = 1.25;
    }
    if (rodPivotRef.current) rodPivotRef.current.rotation.x = Math.PI / 2 - pitch;

    root.updateMatrixWorld(true);
    tipRef.current?.getWorldPosition(tip);

    const tx = frame.targetX;
    const tz = frame.targetZ;
    let showFloat = true;
    let sag = 0.25;
    let showFish = false;

    switch (phase) {
      case 'ready':
        showFloat = false;
        break;
      case 'casting': {
        const s = Math.min(1, Math.max(0, (t / FISHING_TUNING.castSeconds - 0.4) / 0.6));
        floatPos.set(
          THREE.MathUtils.lerp(tip.x, tx, s),
          THREE.MathUtils.lerp(tip.y, WATER_Y, s) + Math.sin(Math.PI * s) * 0.6,
          THREE.MathUtils.lerp(tip.z, tz, s),
        );
        sag = 0;
        break;
      }
      case 'waiting':
      case 'escaped':
        floatPos.set(tx, WATER_Y + Math.sin(now * 2.6) * 0.012 * calm, tz);
        break;
      case 'bite':
        floatPos.set(
          tx + Math.sin(now * 23) * 0.025 * calm,
          WATER_Y - 0.035 - Math.abs(Math.sin(now * 16)) * 0.03 * calm,
          tz,
        );
        sag = 0.12;
        break;
      case 'reeling': {
        // Wind the float from the landing point towards the guest's bank, the fish tugging sideways
        const bankX = THREE.MathUtils.lerp(tx, frame.x, 0.55);
        const bankZ = THREE.MathUtils.lerp(tz, frame.z, 0.55);
        const p = frame.progress;
        const px = THREE.MathUtils.lerp(tx, bankX, p);
        const pz = THREE.MathUtils.lerp(tz, bankZ, p);
        const dx = tx - frame.x;
        const dz = tz - frame.z;
        const len = Math.hypot(dx, dz) || 1;
        const side = Math.sin(now * 7.5) * 0.14 * frame.pull * calm;
        floatPos.set(px + (-dz / len) * side, WATER_Y - 0.03, pz + (dx / len) * side);
        sag = 0.4 * (1 - frame.tension);
        break;
      }
      case 'caught': {
        const s = Math.min(1, t / 0.6);
        floatPos.set(
          THREE.MathUtils.lerp(tx, tip.x, s * 0.85),
          THREE.MathUtils.lerp(WATER_Y, tip.y - 0.45, s),
          THREE.MathUtils.lerp(tz, tip.z, s * 0.85),
        );
        sag = 0;
        showFish = true;
        break;
      }
      case 'snapped':
        floatPos.set(tx, WATER_Y, tz);
        break;
    }

    if (floatRef.current) {
      floatRef.current.visible = showFloat && !showFish;
      floatRef.current.position.copy(floatPos);
    }
    if (fishRef.current) {
      fishRef.current.visible = showFish;
      fishRef.current.position.set(floatPos.x, floatPos.y - 0.12, floatPos.z);
      fishRef.current.rotation.z = Math.sin(now * 12) * 0.5 * calm;
      if (fishMatRef.current) fishMatRef.current.color.set(frame.fishColor);
    }

    // Ripples where the float sits
    if (rippleRef.current && rippleMatRef.current) {
      const onWater = showFloat && (phase === 'waiting' || phase === 'bite' || phase === 'reeling' || phase === 'escaped');
      rippleRef.current.visible = onWater;
      const cycle = phase === 'bite' || phase === 'reeling' ? 0.55 : 1.4;
      const k = reducedMotion.current ? 0.5 : (now % cycle) / cycle;
      const size = (phase === 'bite' ? 0.32 : 0.2) * (0.3 + k);
      rippleRef.current.position.set(floatPos.x, WATER_Y - 0.02, floatPos.z);
      rippleRef.current.scale.setScalar(size);
      rippleMatRef.current.opacity = 0.55 * (1 - k);
    }

    // Line: gentle curve from the rod tip to the float (or the landed fish)
    if (showFloat && phase !== 'snapped') {
      line.visible = true;
      ctrl.set((tip.x + floatPos.x) / 2, (tip.y + floatPos.y) / 2 - sag, (tip.z + floatPos.z) / 2);
      const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < LINE_POINTS; i++) {
        const u = i / (LINE_POINTS - 1);
        const a = (1 - u) * (1 - u);
        const b = 2 * (1 - u) * u;
        const c = u * u;
        pos.setXYZ(
          i,
          a * tip.x + b * ctrl.x + c * floatPos.x,
          a * tip.y + b * ctrl.y + c * floatPos.y,
          a * tip.z + b * ctrl.z + c * floatPos.z,
        );
      }
      pos.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={rootRef} visible={false} name="FishingRig">
        <group ref={rodPivotRef} position={GRIP}>
          {/* Cork grip */}
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.03, 0.22, 8]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.8} />
          </mesh>
          {/* Reel */}
          <mesh position={[0.045, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 0.03, 12]} />
            <meshStandardMaterial color={DAY_PALETTE.champagneGold} metalness={0.6} roughness={0.35} />
          </mesh>
          {/* Bamboo rod */}
          <mesh position={[0, ROD_LENGTH / 2, 0]} castShadow>
            <cylinderGeometry args={[0.009, 0.022, ROD_LENGTH, 6]} />
            <meshStandardMaterial color="#C9A266" roughness={0.6} />
          </mesh>
          {[0.45, 0.85, 1.2].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <cylinderGeometry args={[0.02 - y * 0.007, 0.02 - y * 0.007, 0.02, 6]} />
              <meshStandardMaterial color="#8E6A3C" roughness={0.6} />
            </mesh>
          ))}
          <object3D ref={tipRef} position={[0, ROD_LENGTH, 0]} />
        </group>
      </group>

      <primitive object={line} />

      <group ref={floatRef} visible={false}>
        <mesh position={[0, 0.03, 0]}>
          <sphereGeometry args={[0.045, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#D8432F" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[Math.PI, 0, 0]}>
          <sphereGeometry args={[0.045, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#FFF8EC" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.07, 5]} />
          <meshStandardMaterial color="#2B2520" />
        </mesh>
      </group>

      <mesh ref={fishRef} visible={false} rotation={[0, 0, 0]}>
        <capsuleGeometry args={[0.06, 0.2, 4, 10]} />
        <meshStandardMaterial ref={fishMatRef} color="#C9CFC4" roughness={0.4} />
      </mesh>

      <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.8, 1, 28]} />
        <meshBasicMaterial ref={rippleMatRef} color="#FFFFFF" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </>
  );
}
