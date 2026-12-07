'use client';

import { type ComponentRef, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { WORLD_ROOMS } from '../palette';
import { useWorldStore, worldRuntime } from '../store';

/**
 * Default isometric orientation:
 * - Azimuth: 45 degrees (+X, +Z South-East looking toward North-West)
 * - Elevation: ~35 degrees downward viewing angle (polar angle ≈ 55 deg)
 */
const DEFAULT_AZIMUTH = Math.PI / 4; // 45°
const DEFAULT_POLAR = (55 * Math.PI) / 180; // 35° downward from horizontal
const ORBIT_DISTANCE = 32;
const HERO_TARGET = new THREE.Vector3(0, 0.65, 0.7);

function offsetFromSpherical(dist: number, polar: number, azimuth: number): THREE.Vector3 {
  const sinP = Math.sin(polar);
  return new THREE.Vector3(
    dist * sinP * Math.sin(azimuth),
    dist * Math.cos(polar),
    dist * sinP * Math.cos(azimuth),
  );
}

/**
 * Orthographic isometric camera rig with:
 * - Smooth cinematic introductory reveal into the collectible miniature diorama
 * - Clamped smooth mouse/touch orbit & controlled zoom (responsive to desktop & portrait mobile)
 * - Optional smart player-follow tracking
 * - Room portal focus transitions & smooth Reset Camera action
 */
export function CameraController() {
  const { camera, size } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);

  const resetCameraSeq = useWorldStore((s) => s.resetCameraSeq);
  const focusSeq = useWorldStore((s) => s.focusSeq);
  const markIntroDone = useWorldStore((s) => s.markIntroDone);

  // Compute responsive hero zoom so the entire 20x20 diorama fits harmoniously on desktop AND portrait mobile
  const heroZoom = useMemo(() => {
    const minDim = Math.min(size.width * 0.94, size.height * 1.12);
    return Math.max(15.5, Math.min(44, minDim / 27.5));
  }, [size.width, size.height]);

  const minZoom = Math.max(12, heroZoom * 0.72);
  const maxZoom = Math.max(58, heroZoom * 2.85);

  const reducedMotionRef = useRef(false);
  const introTimerRef = useRef(0);
  const introActiveRef = useRef(true);
  const transitionModeRef = useRef<'none' | 'reset' | 'focus'>('none');
  const desiredTargetRef = useRef(HERO_TARGET.clone());
  const desiredZoomRef = useRef(heroZoom);
  const hasPlayerMovedRef = useRef(false);
  const tmpOffset = useMemo(() => new THREE.Vector3(), []);
  const heroOffset = useMemo(
    () => offsetFromSpherical(ORBIT_DISTANCE, DEFAULT_POLAR, DEFAULT_AZIMUTH),
    [],
  );

  // Initial pose for smooth intro reveal
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reducedMotionRef.current = reduced;

    const ortho = camera as THREE.OrthographicCamera;
    if (reduced) {
      camera.position.copy(HERO_TARGET).add(heroOffset);
      ortho.zoom = heroZoom;
      ortho.updateProjectionMatrix();
      if (controlsRef.current) {
        controlsRef.current.target.copy(HERO_TARGET);
        controlsRef.current.update();
      }
      introActiveRef.current = false;
      markIntroDone();
    } else {
      const startOff = offsetFromSpherical(ORBIT_DISTANCE, DEFAULT_POLAR - 0.16, DEFAULT_AZIMUTH - 0.36);
      camera.position.copy(HERO_TARGET).add(startOff);
      ortho.zoom = heroZoom * 0.76;
      ortho.updateProjectionMatrix();
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 1.4, 0.7);
        controlsRef.current.update();
      }
      introActiveRef.current = true;
      introTimerRef.current = 0;
    }
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Respond to Reset Camera button / R hotkey / room change
  useEffect(() => {
    if (resetCameraSeq === 0) return;
    introActiveRef.current = false;
    hasPlayerMovedRef.current = false;
    transitionModeRef.current = 'reset';
    const roomId = useWorldStore.getState().currentRoom;
    const roomTarget = WORLD_ROOMS.find((r) => r.id === roomId)?.cameraTarget ?? [0, 0.65, 0.7];
    desiredTargetRef.current.set(roomTarget[0], roomTarget[1], roomTarget[2]);
    desiredZoomRef.current = heroZoom;
  }, [resetCameraSeq, heroZoom]);

  // Respond to World Navigation panel room focus clicks
  useEffect(() => {
    if (focusSeq === 0) return;
    const fp = useWorldStore.getState().focusPoint;
    if (!fp) return;
    introActiveRef.current = false;
    transitionModeRef.current = 'focus';
    desiredTargetRef.current.set(fp[0], fp[1], fp[2]);
    const isMain = useWorldStore.getState().currentRoom === 'pelataran-pambagya';
    desiredZoomRef.current = isMain ? heroZoom : Math.min(maxZoom * 0.85, heroZoom * 1.55);
  }, [focusSeq, heroZoom, maxZoom]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(delta, 0.05);
    const ortho = camera as THREE.OrthographicCamera;
    const store = useWorldStore.getState();

    // Stop intro immediately if user starts walking
    if (worldRuntime.playerSpeed > 0.18) {
      hasPlayerMovedRef.current = true;
      if (introActiveRef.current) {
        introActiveRef.current = false;
        markIntroDone();
      }
      if (transitionModeRef.current !== 'none') {
        transitionModeRef.current = 'none';
      }
    }

    // 1. Introductory cinematic reveal (0 -> 1.75s)
    if (introActiveRef.current) {
      introTimerRef.current += dt;
      const t = Math.min(1, introTimerRef.current / 1.75);
      const ease = 1 - Math.pow(1 - t, 3);
      const curAz = THREE.MathUtils.lerp(DEFAULT_AZIMUTH - 0.36, DEFAULT_AZIMUTH, ease);
      const curPolar = THREE.MathUtils.lerp(DEFAULT_POLAR - 0.16, DEFAULT_POLAR, ease);
      const off = offsetFromSpherical(ORBIT_DISTANCE, curPolar, curAz);
      controls.target.set(0, THREE.MathUtils.lerp(1.4, HERO_TARGET.y, ease), HERO_TARGET.z);
      camera.position.copy(controls.target).add(off);
      ortho.zoom = THREE.MathUtils.lerp(heroZoom * 0.76, heroZoom, ease);
      ortho.updateProjectionMatrix();
      controls.update();
      worldRuntime.cameraAzimuth = controls.getAzimuthalAngle();
      if (t >= 1) {
        introActiveRef.current = false;
        markIntroDone();
      }
      return;
    }

    // 2. Smooth Reset Camera back to exact 45° / 35° collectible framing for active room
    if (transitionModeRef.current === 'reset') {
      const k = 1 - Math.exp(-5.6 * dt);
      controls.target.lerp(desiredTargetRef.current, k);
      const desiredPos = tmpOffset.copy(desiredTargetRef.current).add(heroOffset);
      camera.position.lerp(desiredPos, k);
      ortho.zoom = THREE.MathUtils.lerp(ortho.zoom, desiredZoomRef.current, k);
      ortho.updateProjectionMatrix();
      if (
        controls.target.distanceTo(desiredTargetRef.current) < 0.04 &&
        Math.abs(ortho.zoom - desiredZoomRef.current) < 0.15
      ) {
        transitionModeRef.current = 'none';
      }
    } else if (transitionModeRef.current === 'focus') {
      // 3. Smooth focus on selected room entrance portal (keeps current orbit direction!)
      const k = 1 - Math.exp(-4.8 * dt);
      tmpOffset.subVectors(camera.position, controls.target);
      controls.target.lerp(desiredTargetRef.current, k);
      camera.position.copy(controls.target).add(tmpOffset);
      ortho.zoom = THREE.MathUtils.lerp(ortho.zoom, desiredZoomRef.current, k);
      ortho.updateProjectionMatrix();
      if (
        controls.target.distanceTo(desiredTargetRef.current) < 0.05 &&
        Math.abs(ortho.zoom - desiredZoomRef.current) < 0.2
      ) {
        transitionModeRef.current = 'none';
      }
    } else if (store.cameraFollow && hasPlayerMovedRef.current) {
      // 4. Smooth player-follow while preserving user's chosen orbit angle & zoom
      const followRate = 1 - Math.exp(-4.6 * dt);
      const fx = THREE.MathUtils.clamp(worldRuntime.playerX * 0.88, -6.5, 6.5);
      const fy = worldRuntime.playerY + 0.55;
      const fz = THREE.MathUtils.clamp(worldRuntime.playerZ * 0.88, -5.2, 7.2);

      tmpOffset.subVectors(camera.position, controls.target);
      controls.target.x = THREE.MathUtils.lerp(controls.target.x, fx, followRate);
      controls.target.y = THREE.MathUtils.lerp(controls.target.y, fy, followRate);
      controls.target.z = THREE.MathUtils.lerp(controls.target.z, fz, followRate);
      camera.position.copy(controls.target).add(tmpOffset);
    }

    // Gently keep target within diorama neighborhood when user drags pan
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -8, 8);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, -0.5, 4);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -8, 8);

    // drei's <OrbitControls> already calls controls.update() once per frame (priority -1).
    // Calling it again here applied damping twice per frame, which made drag/pinch feel jumpy
    // and frame-rate dependent. Only re-sync when this rig moved the camera itself.
    if (transitionModeRef.current !== 'none' || (store.cameraFollow && hasPlayerMovedRef.current)) {
      controls.update();
    }
    worldRuntime.cameraAzimuth = controls.getAzimuthalAngle();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.085}
      enablePan={false}
      enableRotate
      enableZoom
      rotateSpeed={0.9}
      zoomSpeed={0.9}
      // One finger orbits; two fingers pinch-zoom and twist-rotate (no accidental panning on mobile)
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE }}
      minZoom={minZoom}
      maxZoom={maxZoom}
      minPolarAngle={0.48}
      maxPolarAngle={1.16}
      onStart={() => {
        if (introActiveRef.current) {
          introActiveRef.current = false;
          markIntroDone();
        }
        if (transitionModeRef.current !== 'none') {
          transitionModeRef.current = 'none';
        }
      }}
    />
  );
}
