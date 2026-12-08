'use client';

import { type RefObject, useCallback, useEffect, useRef } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { DAY_PALETTE, NIGHT_PALETTE } from '../palette';
import { getCompanionOutfit, getOutfit, type AvatarOutfit } from '../outfits';
import { getGroundHeight } from '../collision';
import { useWorldTextures } from '../TextureContext';
import { useWorldStore, worldRuntime } from '../store';
import { computeEmotePose, formatEmoteBubble, remotePlayersMap } from '../multiplayer';
import { formatWeight, getSpecies } from '@/lib/fishing';
import { FishingRigView, type RigFrame } from '../fishing/FishingRig';
import { fishingArmPose, yawTowards } from '../fishing/remote';

interface LiteChibiRefs {
  body: RefObject<THREE.Group | null>;
  leftArm: RefObject<THREE.Group | null>;
  rightArm: RefObject<THREE.Group | null>;
}

/**
 * Lightweight stylized Javanese chibi mesh for remote guests & their companions.
 * Reflects the peer's live chosen outfit (colours + blangkon / sanggul / hijab silhouette)
 * using shared world batik textures so up to 15 online guests stay GPU-friendly.
 */
function LiteJavaneseChibi({
  outfit,
  refs,
  castShadow,
}: {
  outfit: AvatarOutfit;
  refs: LiteChibiRefs;
  castShadow: boolean;
}) {
  const textures = useWorldTextures();
  const isWoman = outfit.gender === 'wanita';
  const hasBlangkon = outfit.headwear.startsWith('blangkon');
  const isJogjaBlangkon = outfit.headwear === 'blangkon-jogja';
  const hasHijab = outfit.headwear.startsWith('hijab');
  const torsoR = isWoman ? 0.168 : 0.182;
  const batikMap =
    outfit.jarik.motif === 'kawung' || outfit.jarik.motif === 'truntum'
      ? textures.batikKawung
      : textures.batikParang;

  return (
    <group ref={refs.body}>
      {/* Selop feet */}
      <mesh position={[-0.08, 0.04, 0.025]}>
        <sphereGeometry args={[0.058, 8, 6]} />
        <meshStandardMaterial color={outfit.shoes} roughness={0.62} />
      </mesh>
      <mesh position={[0.08, 0.04, 0.025]}>
        <sphereGeometry args={[0.058, 8, 6]} />
        <meshStandardMaterial color={outfit.shoes} roughness={0.62} />
      </mesh>

      {/* Jarik wrap */}
      <mesh position={[0, 0.28, 0]} castShadow={castShadow}>
        <cylinderGeometry args={isWoman ? [0.16, 0.148, 0.44, 12] : [0.168, 0.186, 0.42, 12]} />
        <meshStandardMaterial map={batikMap} color={outfit.jarik.base} roughness={0.82} />
      </mesh>

      {/* Sabuk / stagen belt */}
      <mesh position={[0, 0.48, 0]}>
        <cylinderGeometry args={[torsoR + 0.008, torsoR + 0.008, 0.055, 12]} />
        <meshStandardMaterial color={outfit.belt} roughness={0.42} metalness={0.45} />
      </mesh>

      {/* Top garment (beskap / surjan / kebaya) */}
      <mesh position={[0, 0.65, 0]} castShadow={castShadow}>
        <cylinderGeometry args={[torsoR, isWoman ? torsoR + 0.022 : torsoR - 0.004, 0.36, 12]} />
        <meshStandardMaterial color={outfit.top.color} roughness={0.76} />
      </mesh>

      {/* Subtle gold/trim collar or kutubaru panel */}
      {outfit.top.cut === 'kutubaru' ? (
        <mesh position={[0, 0.67, torsoR + 0.004]}>
          <boxGeometry args={[0.075, 0.18, 0.01]} />
          <meshStandardMaterial color={outfit.top.inner ?? '#F6E7D6'} roughness={0.72} />
        </mesh>
      ) : (
        <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[torsoR * 0.62, 0.012, 6, 14]} />
          <meshStandardMaterial color={outfit.top.trim} roughness={0.38} metalness={0.62} />
        </mesh>
      )}

      {/* Optional selendang sash */}
      {outfit.sash ? (
        <mesh position={[0.02, 0.65, torsoR + 0.012]} rotation={[0, 0, -0.58]}>
          <boxGeometry args={[0.055, 0.42, 0.012]} />
          <meshStandardMaterial color={outfit.sash} roughness={0.65} />
        </mesh>
      ) : null}

      {/* Arms (leftArm at -X, rightArm at +X — matches GuestAvatar rig) */}
      <group ref={refs.leftArm} position={[-(torsoR + 0.024), 0.75, 0]}>
        <mesh position={[0, -0.12, 0]}>
          <capsuleGeometry args={[0.044, 0.14, 4, 6]} />
          <meshStandardMaterial color={outfit.top.color} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.22, 0]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshStandardMaterial color="#F2CDB3" roughness={0.74} />
        </mesh>
      </group>
      <group ref={refs.rightArm} position={[torsoR + 0.024, 0.75, 0]}>
        <mesh position={[0, -0.12, 0]}>
          <capsuleGeometry args={[0.044, 0.14, 4, 6]} />
          <meshStandardMaterial color={outfit.top.color} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.22, 0]}>
          <sphereGeometry args={[0.042, 6, 6]} />
          <meshStandardMaterial color="#F2CDB3" roughness={0.74} />
        </mesh>
      </group>

      {/* Head & recognizable Javanese headwear silhouette */}
      <group position={[0, 1.04, 0]}>
        <mesh castShadow={castShadow}>
          <sphereGeometry args={[0.218, 14, 12]} />
          <meshStandardMaterial color="#F2CDB3" roughness={0.72} />
        </mesh>

        {/* Eyes & warm blush */}
        {[-0.072, 0.072].map((ex) => (
          <mesh key={ex} position={[ex, 0.01, 0.194]}>
            <sphereGeometry args={[0.023, 6, 6]} />
            <meshStandardMaterial color="#241813" />
          </mesh>
        ))}

        {hasBlangkon ? (
          <group>
            <mesh position={[0, -0.02, -0.065]}>
              <sphereGeometry args={[0.218, 12, 10]} />
              <meshStandardMaterial color="#2E211A" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.045, -0.01]}>
              <sphereGeometry args={[0.236, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.48]} />
              <meshStandardMaterial color={outfit.headColor} roughness={0.74} />
            </mesh>
            <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.228, 0.018, 6, 16]} />
              <meshStandardMaterial color={outfit.headAccent} roughness={0.68} />
            </mesh>
            {isJogjaBlangkon ? (
              <mesh position={[0, 0.01, -0.23]}>
                <sphereGeometry args={[0.072, 8, 8]} />
                <meshStandardMaterial color={outfit.headColor} roughness={0.74} />
              </mesh>
            ) : null}
          </group>
        ) : hasHijab ? (
          <group>
            {/* Rounded hijab wrap + neck drape */}
            <mesh position={[0, 0.018, -0.045]}>
              <sphereGeometry args={[0.242, 14, 12]} />
              <meshStandardMaterial color={outfit.headColor} roughness={0.78} />
            </mesh>
            <mesh position={[0, -0.175, -0.01]}>
              <cylinderGeometry args={[0.175, 0.215, 0.15, 12]} />
              <meshStandardMaterial color={outfit.headColor} roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.025, 0.085]} rotation={[0.15, 0, 0]}>
              <torusGeometry args={[0.175, 0.02, 6, 16]} />
              <meshStandardMaterial color={outfit.headAccent} roughness={0.7} />
            </mesh>
            {outfit.headwear === 'hijab-solo-putri' ? (
              <mesh position={[0, 0.26, 0.04]}>
                <octahedronGeometry args={[0.04, 0]} />
                <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.78} />
              </mesh>
            ) : null}
          </group>
        ) : (
          <group>
            {/* Traditional hair + sanggul bun + melati accent */}
            <mesh position={[0, 0.06, -0.06]}>
              <sphereGeometry args={[0.228, 12, 10]} />
              <meshStandardMaterial color={outfit.headColor} roughness={0.78} />
            </mesh>
            <mesh position={[0, -0.01, -0.22]} scale={[1.25, 0.88, 0.82]}>
              <sphereGeometry args={[0.102, 8, 8]} />
              <meshStandardMaterial color={outfit.headColor} roughness={0.78} />
            </mesh>
            <mesh position={[0.135, 0.02, -0.14]}>
              <dodecahedronGeometry args={[0.036, 0]} />
              <meshStandardMaterial color={outfit.headAccent} roughness={0.55} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

function RemoteGuestMesh({ peerId }: { peerId: string }) {
  const isNight = useWorldStore((s) => s.theme === 'night');
  const castShadow = useWorldStore((s) => s.quality !== 'low');
  const isSelected = useWorldStore((s) => s.selectedRemotePeerId === peerId);
  // Subscribe only to metadata/emote version (never fires on x/y/z movement!)
  useWorldStore((s) => s.remoteMetaVersion);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const walkPhaseRef = useRef(0);
  const initRef = useRef(false);
  // Peer fishing values arrive ~5×/s; eased here so the rod and float move smoothly
  const fishSmoothRef = useRef({ tension: 0, progress: 0, pull: 0 });

  // Remote companion chibi refs (shown live when peer.hasCompanion === true)
  const compRootRef = useRef<THREE.Group>(null);
  const compBodyRef = useRef<THREE.Group>(null);
  const compLeftArmRef = useRef<THREE.Group>(null);
  const compRightArmRef = useRef<THREE.Group>(null);
  const compWalkRef = useRef(0);
  const compInitRef = useRef(false);
  const compPosRef = useRef<{ x: number; y: number; z: number; yaw: number }>({
    x: 0,
    y: 0,
    z: 0,
    yaw: Math.PI,
  });

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined' && document.body.style.cursor === 'pointer') {
        document.body.style.cursor = 'auto';
      }
    };
  }, []);

  const peerMeta = remotePlayersMap.get(peerId);
  const outfit = getOutfit(peerMeta?.outfitId);
  const companionOutfit = getCompanionOutfit(peerMeta?.companionOutfitId);
  const hasCompanion = Boolean(peerMeta?.hasCompanion);
  const peerName = peerMeta?.name ?? 'Tamu';
  const labelText = hasCompanion ? `${peerName} (+1)` : peerName;
  const activeEmote = peerMeta?.activeEmote ?? null;
  const fishing = peerMeta?.fishing ?? null;
  const caughtSpecies = fishing?.ph === 'caught' && fishing.sp ? getSpecies(fishing.sp) : null;
  const catchBubble = caughtSpecies && fishing?.w ? `🎣 Dapat ${caughtSpecies.name} ${formatWeight(fishing.w)}!` : null;

  const readFishing = useCallback(
    (f: RigFrame) => {
      const peer = remotePlayersMap.get(peerId);
      const g = rootRef.current;
      const snap = peer?.fishing ?? null;
      f.active = !!snap && !!g;
      if (!snap || !g) return;
      const fs = fishSmoothRef.current;
      f.phase = snap.ph;
      f.tension = fs.tension;
      f.progress = fs.progress;
      f.pull = fs.pull;
      f.targetX = snap.tx;
      f.targetZ = snap.tz;
      f.x = g.position.x;
      f.y = g.position.y;
      f.z = g.position.z;
      f.yaw = g.rotation.y;
      f.fishColor = (snap.sp && getSpecies(snap.sp)?.color) || '#C9CFC4';
    },
    [peerId],
  );

  const handleSelect = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const store = useWorldStore.getState();
    store.setSelectedRemotePeerId(store.selectedRemotePeerId === peerId ? null : peerId);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (typeof document !== 'undefined') document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    if (typeof document !== 'undefined') document.body.style.cursor = 'auto';
  };

  useFrame((_, delta) => {
    const peer = remotePlayersMap.get(peerId);
    const g = rootRef.current;
    if (!peer || !g) return;
    const dt = Math.min(delta, 0.05);
    const now = Date.now();
    const roomId = useWorldStore.getState().currentRoom;

    if (!initRef.current) {
      g.position.set(peer.x, peer.y, peer.z);
      g.rotation.y = peer.yaw;
      initRef.current = true;
    } else {
      const k = 1 - Math.exp(-9.5 * dt);
      g.position.x = THREE.MathUtils.lerp(g.position.x, peer.x, k);
      g.position.y = THREE.MathUtils.lerp(g.position.y, peer.y, k);
      g.position.z = THREE.MathUtils.lerp(g.position.z, peer.z, k);

      // A fishing peer always faces their float
      const targetYaw = peer.fishing
        ? yawTowards(g.position.x, g.position.z, peer.fishing.tx, peer.fishing.tz)
        : peer.yaw;
      let diff = targetYaw - g.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      g.rotation.y += diff * k;
    }

    const norm = Math.min(1, peer.speed / 3.4);
    if (norm > 0.08) {
      walkPhaseRef.current += dt * (7.5 + norm * 4.8);
    }
    const swing = Math.sin(walkPhaseRef.current) * norm;
    const bounce = Math.abs(Math.sin(walkPhaseRef.current)) * 0.05 * norm;

    const emotePose = computeEmotePose(peer.activeEmote, now);
    const ew = emotePose?.weight ?? 0;

    if (bodyRef.current) {
      bodyRef.current.position.y =
        bounce + Math.sin(worldRuntime.elapsed * 2.2) * 0.01 * (1 - norm) + (emotePose?.bodyY ?? 0) * ew;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(norm * 0.06, emotePose?.bodyRotX ?? 0, ew);
      bodyRef.current.rotation.z = THREE.MathUtils.lerp(swing * 0.04, emotePose?.bodyRotZ ?? 0, ew);
    }

    const baseLeftX = swing * 0.55;
    const baseRightX = -swing * 0.55;
    let tLeftX =
      emotePose && emotePose.leftArmX !== null
        ? THREE.MathUtils.lerp(baseLeftX, emotePose.leftArmX, ew)
        : baseLeftX;
    let tRightX =
      emotePose && emotePose.rightArmX !== null
        ? THREE.MathUtils.lerp(baseRightX, emotePose.rightArmX, ew)
        : baseRightX;
    let tLeftZ = (emotePose?.leftArmZ ?? 0) * ew;
    let tRightZ = (emotePose?.rightArmZ ?? 0) * ew;

    const fish = peer.fishing;
    const fs = fishSmoothRef.current;
    if (fish) {
      const kf = 1 - Math.exp(-8 * dt);
      fs.tension += (fish.te - fs.tension) * kf;
      fs.progress += (fish.pr - fs.progress) * kf;
      fs.pull += (fish.pu - fs.pull) * kf;
      const pose = fishingArmPose(fish.ph, fs.tension, fs.pull, worldRuntime.elapsed);
      tLeftX = pose.leftX;
      tRightX = pose.rightX;
      tLeftZ = pose.leftZ;
      tRightZ = pose.rightZ;
      if (bodyRef.current) bodyRef.current.rotation.x = pose.bodyRotX;
    }

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.damp(leftArmRef.current.rotation.x, tLeftX, 16, dt);
      leftArmRef.current.rotation.z = THREE.MathUtils.damp(leftArmRef.current.rotation.z, tLeftZ, 16, dt);
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.damp(rightArmRef.current.rotation.x, tRightX, 16, dt);
      rightArmRef.current.rotation.z = THREE.MathUtils.damp(rightArmRef.current.rotation.z, tRightZ, 16, dt);
    }

    // Update trailing remote companion chibi when present
    const cg = compRootRef.current;
    if (peer.hasCompanion && cg) {
      const yaw = g.rotation.y;
      const targetX = g.position.x - Math.sin(yaw) * 0.62 + Math.cos(yaw) * 0.55;
      const targetZ = g.position.z - Math.cos(yaw) * 0.62 - Math.sin(yaw) * 0.55;
      const cp = compPosRef.current;
      const dx = targetX - cp.x;
      const dz = targetZ - cp.z;
      const dist = Math.hypot(dx, dz);

      if (!compInitRef.current || dist > 6) {
        cp.x = targetX;
        cp.z = targetZ;
        cp.y = getGroundHeight(targetX, targetZ, roomId);
        cp.yaw = yaw;
        compInitRef.current = true;
      } else if (dist > 0.14) {
        const step = 1 - Math.exp(-5.4 * dt);
        cp.x += dx * step;
        cp.z += dz * step;
      }
      const cSpeed = dist > 0.16 && dist < 6 ? Math.min(3.4, dist * 4.2) : 0;
      const cTargetYaw = cSpeed > 0.25 ? Math.atan2(dx, dz) : yaw;
      let cDiff = cTargetYaw - cp.yaw;
      while (cDiff > Math.PI) cDiff -= Math.PI * 2;
      while (cDiff < -Math.PI) cDiff += Math.PI * 2;
      cp.yaw += cDiff * (1 - Math.exp(-9 * dt));
      cp.y = THREE.MathUtils.damp(cp.y, getGroundHeight(cp.x, cp.z, roomId), 14, dt);

      cg.position.set(cp.x, cp.y, cp.z);
      cg.rotation.y = cp.yaw;

      const cNorm = Math.min(1, cSpeed / 3.2);
      if (cNorm > 0.08) compWalkRef.current += dt * (7.2 + cNorm * 4.5);
      const cSwing = Math.sin(compWalkRef.current) * cNorm;
      const cEmote = computeEmotePose(peer.activeEmote, now, 0.26);
      const cew = cEmote?.weight ?? 0;

      if (compBodyRef.current) {
        compBodyRef.current.position.y =
          Math.abs(Math.sin(compWalkRef.current)) * 0.045 * cNorm +
          Math.sin(worldRuntime.elapsed * 2.1 + 1.2) * 0.01 * (1 - cNorm) +
          (cEmote?.bodyY ?? 0) * cew;
        compBodyRef.current.rotation.x = THREE.MathUtils.lerp(cNorm * 0.05, cEmote?.bodyRotX ?? 0, cew);
        compBodyRef.current.rotation.z = THREE.MathUtils.lerp(0, cEmote?.bodyRotZ ?? 0, cew);
      }
      const clx =
        cEmote && cEmote.leftArmX !== null
          ? THREE.MathUtils.lerp(cSwing * 0.5, cEmote.leftArmX, cew)
          : cSwing * 0.5;
      const crx =
        cEmote && cEmote.rightArmX !== null
          ? THREE.MathUtils.lerp(-cSwing * 0.5, cEmote.rightArmX, cew)
          : -cSwing * 0.5;
      if (compLeftArmRef.current) {
        compLeftArmRef.current.rotation.x = THREE.MathUtils.damp(compLeftArmRef.current.rotation.x, clx, 16, dt);
        compLeftArmRef.current.rotation.z = THREE.MathUtils.damp(
          compLeftArmRef.current.rotation.z,
          (cEmote?.leftArmZ ?? 0) * cew,
          16,
          dt,
        );
      }
      if (compRightArmRef.current) {
        compRightArmRef.current.rotation.x = THREE.MathUtils.damp(compRightArmRef.current.rotation.x, crx, 16, dt);
        compRightArmRef.current.rotation.z = THREE.MathUtils.damp(
          compRightArmRef.current.rotation.z,
          (cEmote?.rightArmZ ?? 0) * cew,
          16,
          dt,
        );
      }
    }
  });

  return (
    <group name={`RemoteGuestBundle_${peerId}`}>
      <group
        ref={rootRef}
        name={`RemoteGuest_${peerId}`}
        onClick={handleSelect}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Ground ring (highlights gold when selected for greeting) */}
        <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[isSelected ? 0.27 : 0.22, isSelected ? 0.4 : 0.3, 22]} />
          <meshBasicMaterial
            color={isSelected ? NIGHT_PALETTE.lanternGold : '#FFFFFF'}
            transparent
            opacity={isSelected ? 0.85 : 0.34}
            depthWrite={false}
          />
        </mesh>

        <LiteJavaneseChibi
          outfit={outfit}
          refs={{ body: bodyRef, leftArm: leftArmRef, rightArm: rightArmRef }}
          castShadow={castShadow}
        />

        {/* Floating emote bubble above head (or the fish they just landed) */}
        {activeEmote || catchBubble ? (
          <Html
            position={[0, 1.88, 0]}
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
              {activeEmote ? formatEmoteBubble(activeEmote) : catchBubble}
            </span>
          </Html>
        ) : null}

        {/* Lightweight plain-text nameplate above head (updates live with +1!) */}
        <Html
          position={[0, 1.52, 0]}
          center
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <span
            className="block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-sm"
            style={{
              background: isSelected
                ? isNight
                  ? 'rgba(239, 199, 121, 0.92)'
                  : 'rgba(126, 87, 59, 0.92)'
                : isNight
                  ? 'rgba(13, 21, 41, 0.78)'
                  : 'rgba(252, 245, 234, 0.86)',
              borderColor: isSelected
                ? isNight
                  ? '#FFF3CE'
                  : '#D9B98A'
                : isNight
                  ? 'rgba(239, 199, 121, 0.42)'
                  : 'rgba(146, 104, 75, 0.34)',
              color: isSelected
                ? isNight
                  ? '#111A2E'
                  : '#FAF2E6'
                : isNight
                  ? '#F6EAD5'
                  : '#3E281C',
            }}
          >
            {fishing ? `${labelText} · 🎣` : labelText}
          </span>
        </Html>
      </group>

      {/* Rod, line and float while the peer is fishing */}
      {fishing ? <FishingRigView read={readFishing} /> : null}

      {/* Remote guest's companion chibi (shown when peer confirmed Berdua / 2+ org) */}
      {hasCompanion ? (
        <group
          ref={compRootRef}
          scale={0.94}
          name={`RemoteCompanion_${peerId}`}
          onClick={handleSelect}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
        >
          <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.19, 0.27, 16]} />
            <meshBasicMaterial
              color={DAY_PALETTE.blushPink}
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
          <LiteJavaneseChibi
            outfit={companionOutfit}
            refs={{ body: compBodyRef, leftArm: compLeftArmRef, rightArm: compRightArmRef }}
            castShadow={false}
          />
        </group>
      ) : null}
    </group>
  );
}

/** Renders all active remote online players currently exploring the same room */
export function RemotePlayers() {
  const visibleIds = useWorldStore((s) => s.visibleRemoteIds);
  const status = useWorldStore((s) => s.multiplayerStatus);

  if (status !== 'connected' || visibleIds.length === 0) return null;

  return (
    <group name="RemotePlayers">
      {visibleIds.map((id) => (
        <RemoteGuestMesh key={id} peerId={id} />
      ))}
    </group>
  );
}
