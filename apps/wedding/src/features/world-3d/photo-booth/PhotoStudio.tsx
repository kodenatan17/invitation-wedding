'use client';

import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { WorldTextureProvider } from '../TextureContext';
import { AvatarOutfitModel, type AvatarRig } from '../components/AvatarOutfitModel';
import { COUPLE_ATTIRE, StandingBride, StandingGroom } from '../components/CoupleFigures';
import type { AvatarOutfit } from '../outfits';
import { PHOTO_HEIGHT, PHOTO_WIDTH, type StudioNameTag } from './composePhoto';
import { NAME_TAG_Y, type StudioSlot } from './studioLineup';

export interface StudioShot {
  canvas: HTMLCanvasElement;
  nameTags: StudioNameTag[];
}

interface PhotoStudioProps {
  lineup: StudioSlot[];
  guestOutfit: AvatarOutfit;
  companionOutfit: AvatarOutfit;
  night: boolean;
  onShot: (shot: StudioShot) => void;
}

/** Frames rendered before reading the canvas (textures uploaded, environment baked) */
const WARMUP_FRAMES = 4;
/** Camera: a gentle portrait lens, ground line lands just above the photo's text band */
const CAMERA_POSITION: [number, number, number] = [0, 1.3, 7.2];
const CAMERA_TARGET = new THREE.Vector3(0, 0.96, 0);

/**
 * Off-screen 3D studio at the exact photo size (1080×1350, DPR 1): the guest's own avatar
 * (and companion) standing with Ferry & Nurul. Transparent background: the themed backdrop
 * and frame are drawn in 2D by `composePhoto`. Unmount after `onShot` to free the WebGL context.
 */
export function PhotoStudio({ lineup, guestOutfit, companionOutfit, night, onShot }: PhotoStudioProps) {
  // Portal to <body>: a parent's backdrop-filter/overflow must not clip or re-anchor the studio
  return createPortal(
    <div
      aria-hidden
      style={{
        position: 'fixed',
        left: -20000,
        top: 0,
        width: PHOTO_WIDTH,
        height: PHOTO_HEIGHT,
        pointerEvents: 'none',
      }}
    >
      <Canvas
        dpr={1}
        camera={{ position: CAMERA_POSITION, fov: 30, near: 0.1, far: 50 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.NeutralToneMapping,
        }}
        style={{ width: PHOTO_WIDTH, height: PHOTO_HEIGHT }}
      >
        <WorldTextureProvider>
          <StudioLights night={night} />
          {lineup.map((slot) => (
            <StudioFigure
              key={slot.role}
              slot={slot}
              guestOutfit={guestOutfit}
              companionOutfit={companionOutfit}
              night={night}
            />
          ))}
          <CaptureWhenReady lineup={lineup} onShot={onShot} />
        </WorldTextureProvider>
      </Canvas>
    </div>,
    document.body,
  );
}

function StudioLights({ night }: { night: boolean }) {
  return (
    <>
      <Environment resolution={64} frames={1} environmentIntensity={0.35}>
        <Lightformer form="rect" intensity={2.2} color="#FFF4E2" position={[0, 6, 6]} scale={[10, 6, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#FFE6C2" position={[6, 3, 2]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
      </Environment>
      <hemisphereLight args={[night ? '#C9D4F0' : '#FFF6E8', night ? '#3B3350' : '#C9B48C', night ? 0.75 : 0.9]} />
      <directionalLight position={[2.5, 5, 6]} intensity={night ? 1.5 : 1.9} color={night ? '#FFE3B8' : '#FFF4E2'} />
      <directionalLight position={[-4, 3, 2]} intensity={0.45} color="#E8EEFF" />
    </>
  );
}

function StudioFigure({
  slot,
  guestOutfit,
  companionOutfit,
  night,
}: {
  slot: StudioSlot;
  guestOutfit: AvatarOutfit;
  companionOutfit: AvatarOutfit;
  night: boolean;
}) {
  const attire = night ? COUPLE_ATTIRE.night : COUPLE_ATTIRE.day;
  if (slot.role === 'bride') {
    return <StandingBride position={[slot.x, 0, 0]} rotationY={slot.rotationY} attireColor={attire.bride} />;
  }
  if (slot.role === 'groom') {
    return <StandingGroom position={[slot.x, 0, 0]} rotationY={slot.rotationY} attireColor={attire.groom} />;
  }
  return (
    <StudioAvatar
      x={slot.x}
      rotationY={slot.rotationY}
      outfit={slot.role === 'guest' ? guestOutfit : companionOutfit}
    />
  );
}

function StudioAvatar({ x, rotationY, outfit }: { x: number; rotationY: number; outfit: AvatarOutfit }) {
  const body = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftShoe = useRef<THREE.Mesh>(null);
  const rightShoe = useRef<THREE.Mesh>(null);
  const leftEye = useRef<THREE.Mesh>(null);
  const rightEye = useRef<THREE.Mesh>(null);
  const rig = useMemo<AvatarRig>(
    () => ({ body, leftArm, rightArm, leftShoe, rightShoe, leftEye, rightEye }),
    [],
  );
  return (
    <group position={[x, 0, 0]} rotation={[0, rotationY, 0]}>
      <AvatarOutfitModel outfit={outfit} rig={rig} />
    </group>
  );
}

function CaptureWhenReady({ lineup, onShot }: { lineup: StudioSlot[]; onShot: (shot: StudioShot) => void }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  const done = useRef(false);

  useEffect(() => {
    camera.lookAt(CAMERA_TARGET);
    camera.updateMatrixWorld();
  }, [camera]);

  useFrame(() => {
    if (done.current) return;
    frames.current += 1;
    if (frames.current < WARMUP_FRAMES) return;
    done.current = true;
    const nameTags: StudioNameTag[] = [];
    const v = new THREE.Vector3();
    for (const slot of lineup) {
      if (!slot.label) continue;
      v.set(slot.x, NAME_TAG_Y, 0).project(camera);
      nameTags.push({
        text: slot.label,
        x: ((v.x + 1) / 2) * PHOTO_WIDTH,
        y: ((1 - v.y) / 2) * PHOTO_HEIGHT,
      });
    }
    // preserveDrawingBuffer keeps the last frame readable; copy it so the studio can unmount
    const snapshot = document.createElement('canvas');
    snapshot.width = gl.domElement.width;
    snapshot.height = gl.domElement.height;
    snapshot.getContext('2d')?.drawImage(gl.domElement, 0, 0);
    onShot({ canvas: snapshot, nameTags });
  });

  return null;
}
