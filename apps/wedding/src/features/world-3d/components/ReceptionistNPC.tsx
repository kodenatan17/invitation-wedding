'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, INTERACTABLES_BY_ROOM, NIGHT_PALETTE, type WorldRoomId } from '../palette';
import { useWorldTextures } from '../TextureContext';
import { useWorldStore, worldRuntime } from '../store';

export interface ReceptionistNPCProps {
  id: string;
  roomId?: WorldRoomId;
  variant: 'male' | 'female';
  position: [number, number, number];
  baseRotationY?: number;
  dayOutfitColor?: string;
  nightOutfitColor?: string;
  sleeveColor?: string;
}

const SKIN_COLOR = '#F2CDB3';
const CHEEK_COLOR = '#E7A39A';
const HAIR_COLOR = '#2C211C';
const EYE_COLOR = '#261A15';

const DAY_BESKAP = new THREE.Color('#EFE2CE');
const NIGHT_BESKAP = new THREE.Color('#653039');
const DAY_KEBAYA = new THREE.Color('#EABDB5');
const NIGHT_KEBAYA = new THREE.Color('#6B323C');

/**
 * Handcrafted stylized chibi Javanese wedding receptionist NPC.
 * - 'male' (Mas Bagas): traditional Beskap, Batik Parang jarik, Blangkon with rear mondolan, tiny keris
 * - 'female' (Mbak Sekar): traditional Kebaya Kutu Baru, Batik Kawung jarik, Konde bun with jasmine ronce
 * Includes subtle idle breathing, periodic blinking, friendly wave, and head tracking toward the player.
 */
export function ReceptionistNPC({
  id,
  roomId = 'pelataran-pambagya',
  variant,
  position,
  baseRotationY = 0,
  dayOutfitColor,
  nightOutfitColor,
  sleeveColor,
}: ReceptionistNPCProps) {
  const textures = useWorldTextures();
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const isNearby = useWorldStore((s) => s.nearbyInteractable?.id === id);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const badgeRef = useRef<THREE.Group>(null);
  const outfitMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const dayColorObj = useMemo(
    () => (dayOutfitColor ? new THREE.Color(dayOutfitColor) : variant === 'male' ? DAY_BESKAP : DAY_KEBAYA),
    [dayOutfitColor, variant],
  );
  const nightColorObj = useMemo(
    () =>
      nightOutfitColor ? new THREE.Color(nightOutfitColor) : variant === 'male' ? NIGHT_BESKAP : NIGHT_KEBAYA,
    [nightOutfitColor, variant],
  );

  const phase = useMemo(() => (variant === 'male' ? 0.2 : 2.1), [variant]);
  const interactable = useMemo(
    () => INTERACTABLES_BY_ROOM[roomId]?.find((i) => i.id === id),
    [roomId, id],
  );

  useFrame((_, delta) => {
    const t = worldRuntime.elapsed;
    const nf = worldRuntime.nightFactor;
    const dt = Math.min(delta, 0.05);

    // Subtle outfit color shift matching Sekar Arum (day) <-> Ratri Kencana (night)
    if (outfitMatRef.current) {
      outfitMatRef.current.color.lerpColors(dayColorObj, nightColorObj, nf * 0.85);
    }

    // Gentle idle breathing
    if (bodyRef.current) {
      const breath = Math.sin(t * 2.15 + phase);
      bodyRef.current.position.y = breath * 0.015;
      bodyRef.current.scale.set(1 + breath * 0.012, 1 - breath * 0.008, 1 + breath * 0.012);
    }

    // Soft periodic eye blink (~every 3.9 seconds)
    const blinkCycle = (t + phase * 1.3) % 3.9;
    const blinkScaleY = blinkCycle > 3.74 ? Math.max(0.12, Math.abs(blinkCycle - 3.82) * 12) : 1;
    if (leftEyeRef.current) leftEyeRef.current.scale.y = blinkScaleY;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = blinkScaleY;

    // Subtle distance calculation for warm greeting wave & head turn toward player
    const dx = worldRuntime.playerX - position[0];
    const dz = worldRuntime.playerZ - position[2];
    const dist = Math.hypot(dx, dz);
    const wantsGreet = dist < 4.2;

    if (headRef.current) {
      let targetYaw = Math.sin(t * 0.8 + phase) * 0.08;
      if (wantsGreet) {
        const worldAngle = Math.atan2(dx, dz);
        let rel = worldAngle - baseRotationY;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        targetYaw = Math.max(-0.65, Math.min(0.65, rel * 0.72));
      }
      headRef.current.rotation.y = THREE.MathUtils.damp(headRef.current.rotation.y, targetYaw, 5, dt);
      headRef.current.rotation.x = Math.sin(t * 1.4 + phase) * 0.03;
    }

    // Friendly outward & upward waving gesture (positive Z rotates hanging right arm outward in RH coords)
    if (rightArmRef.current) {
      const waveAmp = wantsGreet ? 0.32 : 0.065;
      const baseRaise = wantsGreet ? (variant === 'male' ? 2.38 : 2.24) : 0.34;
      const targetZ = baseRaise + Math.sin(t * (wantsGreet ? 6.0 : 1.8) + phase) * waveAmp;
      rightArmRef.current.rotation.z = THREE.MathUtils.damp(
        rightArmRef.current.rotation.z,
        targetZ,
        6,
        dt,
      );
      rightArmRef.current.rotation.x = THREE.MathUtils.damp(
        rightArmRef.current.rotation.x,
        wantsGreet ? -0.32 : -0.18,
        6,
        dt,
      );
    }
    if (leftArmRef.current) {
      leftArmRef.current.rotation.z = -0.26 - Math.sin(t * 1.6 + phase) * 0.03;
      leftArmRef.current.rotation.x = -0.22;
    }

    if (badgeRef.current) {
      badgeRef.current.position.y = 1.62 + Math.sin(t * 3.4) * 0.06;
      badgeRef.current.rotation.y = t * 1.2;
    }
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (interactable) openDialogue(interactable);
  };

  return (
    <group
      ref={rootRef}
      position={position}
      rotation={[0, baseRotationY, 0]}
      name={`ReceptionistNPC_${variant}`}
      onClick={handleClick}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Subtle grounded shadow/highlight ring */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.28, isNearby ? 0.42 : 0.33, 24]} />
        <meshBasicMaterial
          color={isNearby ? NIGHT_PALETTE.lanternGold : '#3B2B22'}
          transparent
          opacity={isNearby ? 0.72 : 0.2}
          depthWrite={false}
        />
      </mesh>

      {/* Dark velvet Javanese selop slippers */}
      {[-0.1, 0.1].map((fx) => (
        <mesh key={fx} position={[fx, 0.045, 0.04]} castShadow>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshStandardMaterial color="#3B241E" roughness={0.75} />
        </mesh>
      ))}

      {/* Breathing body rig */}
      <group ref={bodyRef}>
        {/* Traditional Batik lower garment (kain jarik) */}
        <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.19, variant === 'female' ? 0.21 : 0.22, 0.52, 16]} />
          <meshStandardMaterial
            map={variant === 'male' ? textures.batikParang : textures.batikKawung}
            roughness={0.82}
          />
        </mesh>
        {/* Front pleated wiru fold */}
        <mesh position={[0, 0.3, 0.185]} castShadow>
          <boxGeometry args={[0.08, 0.48, 0.045]} />
          <meshStandardMaterial
            map={variant === 'male' ? textures.batikParang : textures.batikKawung}
            roughness={0.8}
          />
        </mesh>

        {/* Waistband stagen / golden sabuk */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.205, 0.205, 0.07, 16]} />
          <meshStandardMaterial
            color={DAY_PALETTE.champagneGold}
            roughness={0.38}
            metalness={0.54}
          />
        </mesh>

        {/* Upper torso: Beskap (male) or Kebaya Kutu Baru (female) */}
        <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
          <cylinderGeometry
            args={[variant === 'male' ? 0.21 : 0.175, variant === 'male' ? 0.2 : 0.19, 0.34, 16]}
          />
          <meshStandardMaterial
            ref={outfitMatRef}
            color={variant === 'male' ? '#EFE2CE' : '#EABDB5'}
            roughness={0.76}
            metalness={0.04}
          />
        </mesh>

        {/* Soft rounded shoulders */}
        <mesh position={[0, 0.88, 0]} scale={[1.15, 0.42, 0.82]} castShadow>
          <sphereGeometry args={[variant === 'male' ? 0.2 : 0.175, 14, 10]} />
          <meshStandardMaterial
            color={variant === 'male' ? DAY_PALETTE.champagneGold : DAY_PALETTE.ivory}
            roughness={0.72}
          />
        </mesh>

        {/* Outfit-specific Javanese details */}
        {variant === 'male' ? (
          <group>
            {/* Mandarin beskap collar & golden button chain */}
            <mesh position={[0, 0.93, 0]}>
              <cylinderGeometry args={[0.115, 0.13, 0.07, 12]} />
              <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.4} metalness={0.5} />
            </mesh>
            {[0.82, 0.74, 0.66].map((by) => (
              <mesh key={by} position={[0.04, by, 0.195]}>
                <sphereGeometry args={[0.017, 6, 6]} />
                <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.76} />
              </mesh>
            ))}
            {/* Pocket watch chain flourish (saku beskap) */}
            <mesh position={[-0.08, 0.77, 0.19]} rotation={[0, 0, -0.35]}>
              <torusGeometry args={[0.042, 0.008, 6, 12, Math.PI]} />
              <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.75} />
            </mesh>
            {/* Tucked golden Keris hilt at rear waist */}
            <group position={[0.04, 0.62, -0.21]} rotation={[0.15, 0.2, -0.45]}>
              <mesh castShadow>
                <boxGeometry args={[0.05, 0.34, 0.04]} />
                <meshStandardMaterial color={DAY_PALETTE.naturalTeak} roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.19, 0]}>
                <sphereGeometry args={[0.042, 8, 8]} />
                <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.74} />
              </mesh>
            </group>
          </group>
        ) : (
          <group>
            {/* Kebaya peplum flare skirt hem */}
            <mesh position={[0, 0.56, 0]} castShadow>
              <cylinderGeometry args={[0.185, 0.245, 0.16, 16]} />
              <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.78} />
            </mesh>
            {/* Gold kutu-baru brooch (bros susun) */}
            {[0.81, 0.74, 0.67].map((by, i) => (
              <mesh key={by} position={[0, by, 0.182]}>
                <octahedronGeometry args={[0.028 - i * 0.004, 0]} />
                <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.26} metalness={0.78} />
              </mesh>
            ))}
            {/* Restrained maroon selendang sash across left shoulder */}
            <mesh position={[-0.02, 0.75, 0.155]} rotation={[0, 0, 0.55]} castShadow>
              <boxGeometry args={[0.075, 0.42, 0.035]} />
              <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.82} />
            </mesh>
          </group>
        )}

        {/* Left & Right rounded stylized chibi arms */}
        <group ref={leftArmRef} position={[-0.22, 0.84, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <capsuleGeometry args={[0.058, 0.18, 6, 10]} />
            <meshStandardMaterial
              color={sleeveColor ?? (variant === 'male' ? '#E4D3BA' : '#E4B1A9')}
              roughness={0.78}
            />
          </mesh>
          <mesh position={[0, -0.27, 0]} castShadow>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color={SKIN_COLOR} roughness={0.74} />
          </mesh>
        </group>

        <group ref={rightArmRef} position={[0.22, 0.84, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <capsuleGeometry args={[0.058, 0.18, 6, 10]} />
            <meshStandardMaterial
              color={sleeveColor ?? (variant === 'male' ? '#E4D3BA' : '#E4B1A9')}
              roughness={0.78}
            />
          </mesh>
          <mesh position={[0, -0.27, 0]} castShadow>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color={SKIN_COLOR} roughness={0.74} />
          </mesh>
        </group>

        {/* Expressive stylized chibi head */}
        <group ref={headRef} position={[0, 1.15, 0]}>
          {/* Soft rounded head */}
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.245, 18, 16]} />
            <meshStandardMaterial color={SKIN_COLOR} roughness={0.72} metalness={0.02} />
          </mesh>
          {/* Cute tiny ears */}
          {[-0.23, 0.23].map((ex) => (
            <mesh key={ex} position={[ex, -0.01, 0]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshStandardMaterial color={SKIN_COLOR} roughness={0.74} />
            </mesh>
          ))}

          {/* Simple charming blinking eyes with tiny catchlight */}
          <mesh ref={leftEyeRef} position={[-0.082, 0.015, 0.215]}>
            <sphereGeometry args={[0.028, 10, 10]} />
            <meshStandardMaterial color={EYE_COLOR} roughness={0.22} />
          </mesh>
          <mesh ref={rightEyeRef} position={[0.082, 0.015, 0.215]}>
            <sphereGeometry args={[0.028, 10, 10]} />
            <meshStandardMaterial color={EYE_COLOR} roughness={0.22} />
          </mesh>
          {/* Subtle rosy cheeks */}
          {[-0.135, 0.135].map((cx) => (
            <mesh key={cx} position={[cx, -0.042, 0.195]} scale={[1.2, 0.72, 0.4]}>
              <sphereGeometry args={[0.036, 8, 8]} />
              <meshStandardMaterial color={CHEEK_COLOR} roughness={0.88} />
            </mesh>
          ))}
          {/* Gentle friendly smile arc */}
          <mesh position={[0, -0.068, 0.225]} rotation={[0.1, 0, Math.PI]}>
            <torusGeometry args={[0.038, 0.009, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#8A5448" roughness={0.6} />
          </mesh>

          {variant === 'male' ? (
            /* Traditional Javanese Blangkon (Mataram / Yogyakarta style with rear mondolan bun!) */
            <group>
              <mesh position={[0, 0.075, -0.01]} castShadow>
                <sphereGeometry args={[0.258, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
                <meshStandardMaterial map={textures.batikParang} roughness={0.78} />
              </mesh>
              {/* Folded decorative headband ridge (horizontal around brow) */}
              <mesh position={[0, 0.085, 0.005]} rotation={[Math.PI / 2 + 0.1, 0, 0]} castShadow>
                <torusGeometry args={[0.24, 0.032, 8, 20]} />
                <meshStandardMaterial map={textures.batikParang} roughness={0.76} />
              </mesh>
              {/* Small gold center blangkon pin */}
              <mesh position={[0, 0.1, 0.252]}>
                <octahedronGeometry args={[0.024, 0]} />
                <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.76} />
              </mesh>
              {/* Signature rear Mondolan round knot */}
              <mesh position={[0, -0.01, -0.25]} castShadow>
                <sphereGeometry args={[0.088, 10, 10]} />
                <meshStandardMaterial map={textures.batikParang} roughness={0.78} />
              </mesh>
              {/* Subtle sideburns hair peek */}
              <mesh position={[0, 0.01, -0.06]}>
                <sphereGeometry args={[0.242, 12, 10, 0, Math.PI * 2, 0.4, 1.3]} />
                <meshStandardMaterial color={HAIR_COLOR} roughness={0.85} />
              </mesh>
            </group>
          ) : (
            /* Traditional Javanese Sanggul / Konde hair with ivory jasmine ronce spray & gold hairpins */
            <group>
              {/* Smooth dark hair cap shifted slightly back so chibi face & eyes stay brightly visible */}
              <mesh position={[0, 0.068, -0.068]} castShadow>
                <sphereGeometry args={[0.254, 16, 14]} />
                <meshStandardMaterial color={HAIR_COLOR} roughness={0.74} />
              </mesh>
              {/* Sculpted parted front framing bangs (soft Javanese paes hairline) */}
              {[-0.125, 0.125].map((bx) => (
                <mesh key={bx} position={[bx, 0.145, 0.145]} scale={[1.1, 0.66, 0.58]} castShadow>
                  <sphereGeometry args={[0.1, 10, 8]} />
                  <meshStandardMaterial color={HAIR_COLOR} roughness={0.74} />
                </mesh>
              ))}
              {/* Signature oval rear Konde (sanggul Jawa) bun */}
              <mesh position={[0, -0.01, -0.26]} scale={[1.38, 0.92, 0.85]} castShadow>
                <sphereGeometry args={[0.135, 14, 12]} />
                <meshStandardMaterial color={HAIR_COLOR} roughness={0.72} />
              </mesh>
              {/* Tiny golden cunduk hairpins atop konde */}
              {[-0.08, 0, 0.08].map((px, i) => (
                <mesh
                  key={px}
                  position={[px, 0.24 + (i === 1 ? 0.035 : 0), -0.08]}
                  rotation={[0, 0, -px * 1.4]}
                >
                  <sphereGeometry args={[0.025, 8, 8]} />
                  <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.25} metalness={0.8} />
                </mesh>
              ))}
              {/* Blush rose & hanging white jasmine buds (ronce melati) on right side of konde */}
              <mesh position={[0.18, 0.02, -0.15]}>
                <dodecahedronGeometry args={[0.048, 0]} />
                <meshStandardMaterial color={DAY_PALETTE.blushPink} roughness={0.62} />
              </mesh>
              {[0, 1, 2, 3].map((k) => (
                <mesh key={k} position={[0.2, -0.04 - k * 0.055, -0.1 + k * 0.015]}>
                  <sphereGeometry args={[0.024, 6, 6]} />
                  <meshStandardMaterial color="#FFF9EE" roughness={0.55} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      </group>

      {/* Floating gentle golden beacon when player is within dialogue range */}
      {isNearby ? (
        <group ref={badgeRef} position={[0, 1.62, 0]}>
          <mesh>
            <octahedronGeometry args={[0.1, 0]} />
            <meshStandardMaterial
              color={NIGHT_PALETTE.lanternWarm}
              emissive={NIGHT_PALETTE.lanternGold}
              emissiveIntensity={1.65}
              toneMapped={false}
              roughness={0.2}
            />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
