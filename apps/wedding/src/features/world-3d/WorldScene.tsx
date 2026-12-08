'use client';

import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { WorldTextureProvider } from './TextureContext';
import { useWorldStore, type QualityTier } from './store';
import { detectSafari, getRenderProfile, type RenderProfile } from './browser';
import { DayNightLighting } from './components/DayNightLighting';
import { LagSampler } from './components/LagSampler';
import { DioramaFoundation } from './components/DioramaFoundation';
import { GardenPath } from './components/GardenPath';
import { JavaneseGate } from './components/JavaneseGate';
import { RoomPortals } from './components/RoomPortals';
import { JanurDecoration } from './components/JanurDecoration';
import { TraditionalUmbrella } from './components/TraditionalUmbrella';
import { FloralArrangement } from './components/FloralArrangement';
import { Lantern } from './components/Lantern';
import { MiniatureTree } from './components/MiniatureTree';
import { CourtyardDetails } from './components/CourtyardDetails';
import { ReceptionistNPC } from './components/ReceptionistNPC';
import { GuestAvatar } from './components/GuestAvatar';
import { CompanionAvatar } from './components/CompanionAvatar';
import { RemotePlayers } from './components/RemotePlayers';
import { ButterflySystem } from './components/ButterflySystem';
import { FireflySystem } from './components/FireflySystem';
import { CameraController } from './components/CameraController';
import { GaleriTresnaRoom } from './rooms/GaleriTresnaRoom';
import { PendopoAgungRoom } from './rooms/PendopoAgungRoom';
import { TamanRembugRoom } from './rooms/TamanRembugRoom';
import { FishingRig } from './fishing/FishingRig';

function PelataranPambagyaRoom({ quality }: { quality: QualityTier }) {
  const detailedTiles = quality !== 'low';
  const innerY = 0.18;

  return (
    <group name="PelataranPambagyaRoom">
      <DioramaFoundation
        grassTuftCount={quality === 'high' ? 210 : quality === 'medium' ? 140 : 75}
      />
      <GardenPath petalCount={quality === 'high' ? 145 : quality === 'medium' ? 95 : 50} />
      <JavaneseGate position={[0, 0, 3.85]} detailedTiles={detailedTiles} />
      <RoomPortals detailedTiles={detailedTiles} />

      <JanurDecoration
        position={[-3.75, 0, 6.55]}
        archDirection={1}
        rotationY={-0.18}
        height={5.2}
      />
      <JanurDecoration
        position={[3.75, 0, 6.55]}
        archDirection={-1}
        rotationY={0.18}
        height={5.2}
      />

      <TraditionalUmbrella position={[-3.15, 0.03, 4.85]} height={2.72} radius={0.72} />
      <TraditionalUmbrella position={[3.15, 0.03, 4.85]} height={2.72} radius={0.72} />
      <TraditionalUmbrella position={[-3.35, innerY, -5.55]} height={3.05} radius={0.82} />
      <TraditionalUmbrella position={[3.35, innerY, -5.55]} height={3.05} radius={0.82} />

      <Lantern
        position={[-1.95, 0, 7.85]}
        variant="post"
        withPointLight
        lightIntensity={4.4}
        lightDistance={6.8}
      />
      <Lantern
        position={[1.95, 0, 7.85]}
        variant="post"
        withPointLight
        lightIntensity={4.4}
        lightDistance={6.8}
      />
      <Lantern position={[-2.9, innerY, 1.45]} variant="post" scale={0.96} />
      <Lantern position={[2.9, innerY, 1.45]} variant="post" scale={0.96} />
      <Lantern position={[-2.9, innerY, -3.05]} variant="post" scale={0.96} />
      <Lantern position={[2.9, innerY, -3.05]} variant="post" scale={0.96} />

      <FloralArrangement variant="bed" position={[-2.75, 0, 7.3]} scale={1.15} seed={101} />
      <FloralArrangement variant="bed" position={[2.75, 0, 7.3]} scale={1.15} seed={102} />
      <FloralArrangement variant="bed" position={[-4.55, 0, 5.8]} scale={1.25} withMaroonAccent seed={103} />
      <FloralArrangement variant="bed" position={[4.55, 0, 5.8]} scale={1.25} withMaroonAccent seed={104} />
      <FloralArrangement variant="bed" position={[-3.95, innerY, 0.95]} scale={1.2} seed={105} />
      <FloralArrangement variant="bed" position={[3.95, innerY, 0.95]} scale={1.2} seed={106} />
      <FloralArrangement variant="bed" position={[-3.95, innerY, -2.65]} scale={1.2} withMaroonAccent seed={107} />
      <FloralArrangement variant="bed" position={[3.95, innerY, -2.65]} scale={1.2} withMaroonAccent seed={108} />
      <FloralArrangement variant="pot" position={[-1.6, innerY, 2.7]} scale={0.86} seed={109} />
      <FloralArrangement variant="pot" position={[1.6, innerY, 2.7]} scale={0.86} seed={110} />
      <FloralArrangement variant="pot" position={[-1.95, innerY, -5.2]} scale={0.92} withMaroonAccent seed={111} />
      <FloralArrangement variant="pot" position={[1.95, innerY, -5.2]} scale={0.92} withMaroonAccent seed={112} />

      <MiniatureTree position={[-7.1, 0, 6.8]} scale={1.18} variant="canopy" seed={11} />
      <MiniatureTree position={[7.0, 0, 6.6]} scale={1.12} variant="kamboja" seed={23} />
      <MiniatureTree position={[-7.0, innerY, -6.2]} scale={1.32} variant="canopy" seed={37} />
      <MiniatureTree position={[7.0, innerY, -6.2]} scale={1.26} variant="canopy" seed={43} />
      <MiniatureTree position={[-5.2, innerY, 1.9]} scale={0.88} variant="blossom" seed={59} />
      <MiniatureTree position={[5.2, innerY, 1.9]} scale={0.88} variant="kamboja" seed={67} />
      <MiniatureTree position={[-5.9, innerY, -3.9]} scale={0.95} variant="kamboja" seed={73} />
      <MiniatureTree position={[5.9, innerY, -3.9]} scale={0.96} variant="blossom" seed={89} />

      <CourtyardDetails />

      <ReceptionistNPC
        id="npc-bagas"
        roomId="pelataran-pambagya"
        variant="male"
        position={[-2.25, 0.048, 5.55]}
        baseRotationY={0.42}
      />
      <ReceptionistNPC
        id="npc-sekar"
        roomId="pelataran-pambagya"
        variant="female"
        position={[2.25, 0.048, 5.55]}
        baseRotationY={-0.42}
      />
    </group>
  );
}

function ActiveWeddingWorld({ profile }: { profile: RenderProfile }) {
  const quality = useWorldStore((s) => s.quality);
  const currentRoom = useWorldStore((s) => s.currentRoom);
  const detailedTiles = quality !== 'low';

  const shadowY =
    currentRoom === 'pendopo-agung'
      ? 0.23
      : currentRoom === 'galeri-tresna'
        ? 0.21
        : currentRoom === 'taman-rembug'
          ? 0.06
          : 0.195;

  return (
    <WorldTextureProvider>
      {/* Shared animated Day (Sekar Arum) <-> Night (Ratri Kencana) atmosphere across all 4 worlds */}
      <DayNightLighting
        quality={quality}
        shadowMapSize={profile.shadowMapSize}
        shadowBlurSamples={profile.shadowBlurSamples}
      />

      {/* Grounded soft ambient occlusion shadows re-baked once per active room */}
      {quality !== 'low' ? (
        <ContactShadows
          key={`cs-${currentRoom}-${quality}`}
          position={[0, shadowY, -0.4]}
          opacity={0.3}
          scale={21}
          blur={2.6}
          far={4.6}
          frames={1}
          resolution={profile.contactShadowResolution}
          color="#24301C"
        />
      ) : null}

      {/* Mount the active miniature diorama room */}
      {currentRoom === 'pelataran-pambagya' ? <PelataranPambagyaRoom quality={quality} /> : null}
      {currentRoom === 'galeri-tresna' ? <GaleriTresnaRoom detailedTiles={detailedTiles} /> : null}
      {currentRoom === 'pendopo-agung' ? <PendopoAgungRoom detailedTiles={detailedTiles} /> : null}
      {currentRoom === 'taman-rembug' ? <TamanRembugRoom detailedTiles={detailedTiles} /> : null}

      {/* Persistent playable guest avatar + companion (when 2+ confirmed) + online peers */}
      <GuestAvatar />
      <CompanionAvatar />
      <RemotePlayers />
      {currentRoom === 'taman-rembug' ? <FishingRig /> : null}

      {/* Living Day butterflies & Night glowing fireflies present in ALL 4 worlds */}
      <ButterflySystem count={quality === 'low' ? 6 : currentRoom === 'taman-rembug' ? 14 : 11} />
      <FireflySystem
        count={
          quality === 'low'
            ? 14
            : currentRoom === 'taman-rembug'
              ? quality === 'high'
                ? 44
                : 30
              : quality === 'high'
                ? 34
                : 22
        }
      />

      {/* Orthographic isometric camera system */}
      <CameraController />

      {/* Subtle selective Bloom for warm golden lanterns, picture lights, festoon bulbs & fireflies at night */}
      {profile.postProcessing ? (
        <EffectComposer multisampling={0}>
          {/* Soft clay-render ambient occlusion in creases (roof/eave, puff overlaps, wall feet).
              Skipped on Safari, where this pass alone can halve the frame rate. */}
          {profile.ambientOcclusion ? (
            <N8AO
              halfRes={quality !== 'high'}
              quality={quality === 'high' ? 'medium' : 'performance'}
              aoRadius={1.1}
              distanceFalloff={0.6}
              intensity={2.2}
              color="#2B2A33"
            />
          ) : (
            <></>
          )}
          <Bloom
            mipmapBlur
            luminanceThreshold={1.08}
            intensity={quality === 'high' ? 0.52 : 0.4}
            radius={0.62}
          />
          <Vignette eskil={false} offset={0.28} darkness={0.24} />
          {/* The composer bypasses MSAA; SMAA restores smooth edges on roofs & canopies */}
          {profile.smaa ? <SMAA /> : <></>}
        </EffectComposer>
      ) : null}
    </WorldTextureProvider>
  );
}

export function WorldScene() {
  const quality = useWorldStore((s) => s.quality);
  const [safari] = useState(detectSafari);
  const profile = useMemo(() => getRenderProfile(quality, safari), [quality, safari]);
  // Live DPR: starts at the tier maximum and only steps down while the frame rate keeps declining.
  // This never changes the quality tier itself (that stays a suggestion, see perfAdvisor.ts).
  const [dpr, setDpr] = useState<number>(profile.dpr[1]);

  useEffect(() => {
    setDpr(profile.dpr[1]);
  }, [profile]);

  return (
    <Canvas
      orthographic
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ position: [22, 18, 22], zoom: 30, near: -60, far: 140 }}
      gl={{
        antialias: quality !== 'low',
        powerPreference: profile.powerPreference,
        // Neutral tone mapping keeps clay terracotta & lawn greens saturated (ACES washes them out)
        toneMapping: THREE.NeutralToneMapping,
        toneMappingExposure: 1.0,
      }}
      className="h-full w-full touch-none select-none"
    >
      <PerformanceMonitor
        onDecline={() =>
          setDpr((d) => Math.max(profile.dpr[0], Math.round((d - 0.25) * 100) / 100))
        }
      />
      {/* Suggests (never forces) a lighter quality tier on severe sustained lag */}
      <LagSampler />
      <ActiveWeddingWorld profile={profile} />
    </Canvas>
  );
}
