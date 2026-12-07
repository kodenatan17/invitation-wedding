'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { ThemeMode } from '@repo/types';
import { ROOMS_3D, type Room3DDefinition, type Room3DId } from './rooms/registry';

interface CameraRigProps {
  activeRoom: Room3DDefinition;
  reducedMotion: boolean;
}

function CameraRig({ activeRoom, reducedMotion }: CameraRigProps) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(...activeRoom.position));
  const targetLook = useRef(new THREE.Vector3(...activeRoom.target));
  const currentLook = useRef(new THREE.Vector3(...activeRoom.target));

  useEffect(() => {
    targetPos.current.set(...activeRoom.position);
    targetLook.current.set(...activeRoom.target);
    if (reducedMotion) {
      camera.position.copy(targetPos.current);
      currentLook.current.copy(targetLook.current);
      camera.lookAt(currentLook.current);
    }
  }, [activeRoom, camera, reducedMotion]);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const step = 1 - Math.exp(-3.2 * Math.min(delta, 0.05));
    // Subtle breathing mouse parallax
    const px = state.pointer.x * 0.35;
    const py = state.pointer.y * 0.18;
    const desired = targetPos.current;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desired.x + px, step);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, desired.y + py, step);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desired.z, step);
    currentLook.current.lerp(targetLook.current, step);
    camera.lookAt(currentLook.current);
  });

  return null;
}

interface PendopoPavilionProps {
  room: Room3DDefinition;
  isActive: boolean;
  theme: ThemeMode;
  onSelect: (id: Room3DId) => void;
}

function PendopoPavilion({ room, isActive, theme, onSelect }: PendopoPavilionProps) {
  const isMalam = theme === 'malam';
  const x = room.target[0];
  const z = room.target[2];

  const woodColor = isMalam ? '#3b151a' : '#d8b498';
  const goldColor = isMalam ? '#dfb055' : '#c99768';
  const accent = isMalam ? room.accentColorMalam : room.accentColorSiang;
  const floorColor = isMalam ? '#1f1018' : '#f7ede3';

  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(room.id);
      }}
    >
      {/* Stepped octagonal pendopo terrace */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[2.55, 2.8, 0.16, 8]} />
        <meshStandardMaterial color={floorColor} roughness={0.65} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[2.15, 2.35, 0.14, 8]} />
        <meshStandardMaterial color={goldColor} roughness={0.42} metalness={0.5} />
      </mesh>

      {/* Four Soko Guru Javanese pillars */}
      {[
        [-1.35, -1.1],
        [1.35, -1.1],
        [-1.35, 1.1],
        [1.35, 1.1],
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px ?? 0, 1.45, pz ?? 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, 2.4, 12]} />
          <meshStandardMaterial color={woodColor} roughness={0.55} metalness={0.18} />
        </mesh>
      ))}

      {/* Stylized Joglo tiered roof */}
      <mesh position={[0, 2.85, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.75, 0.72, 4]} />
        <meshStandardMaterial color={woodColor} roughness={0.6} metalness={0.15} />
      </mesh>
      <mesh position={[0, 3.45, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.45, 0.95, 4]} />
        <meshStandardMaterial color={goldColor} roughness={0.38} metalness={0.55} />
      </mesh>

      {/* Glowing archway ring focal hotspot */}
      <Float speed={1.5} rotationIntensity={0.06} floatIntensity={0.18}>
        <mesh position={[0, 1.45, 0]}>
          <torusGeometry args={[0.82, isActive ? 0.06 : 0.04, 16, 48]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={isMalam ? (isActive ? 1.15 : 0.5) : isActive ? 0.45 : 0.15}
            roughness={0.3}
            metalness={0.4}
          />
        </mesh>
      </Float>
    </group>
  );
}

interface Scene3DCanvasProps {
  activeRoomId: Room3DId;
  theme: ThemeMode;
  reducedMotion: boolean;
  onSelectRoom: (id: Room3DId) => void;
}

export function Scene3DCanvas({
  activeRoomId,
  theme,
  reducedMotion,
  onSelectRoom,
}: Scene3DCanvasProps) {
  const isMalam = theme === 'malam';
  const uniqueRooms = useMemo(() => ROOMS_3D.filter((r) => r.id !== 'closing'), []);
  const activeRoom = ROOMS_3D.find((r) => r.id === activeRoomId) ?? ROOMS_3D[0]!;

  const bgColor = isMalam ? '#0c1124' : '#f4e8dd';
  const fogColor = isMalam ? '#0c1124' : '#f7ede4';

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 2.2, 8.8], fov: 44, near: 0.1, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[fogColor, 10, 34]} />

      <ambientLight intensity={isMalam ? 0.45 : 0.95} color={isMalam ? '#b8c4ff' : '#fff7ee'} />
      <directionalLight
        position={[8, 12, 10]}
        intensity={isMalam ? 0.9 : 1.35}
        color={isMalam ? '#ffd28a' : '#fff0dc'}
      />
      <pointLight
        position={[activeRoom.target[0], 2.4, activeRoom.target[2] + 1.5]}
        intensity={isMalam ? 12 : 4}
        distance={14}
        color={isMalam ? '#ffbf5e' : '#ffe5d4'}
      />

      {/* Ground promenade connecting all rooms */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18, 0, 0]} receiveShadow>
        <planeGeometry args={[90, 48]} />
        <meshStandardMaterial
          color={isMalam ? '#10152a' : '#efe1d4'}
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>

      {uniqueRooms.map((room) => (
        <PendopoPavilion
          key={room.id}
          room={room}
          isActive={activeRoomId === room.id || (activeRoomId === 'closing' && room.id === 'foyer')}
          theme={theme}
          onSelect={onSelectRoom}
        />
      ))}

      {!reducedMotion ? (
        <Sparkles
          count={90}
          scale={[46, 6, 12]}
          position={[18, 2.5, 0]}
          size={isMalam ? 3.2 : 2.2}
          speed={0.35}
          color={isMalam ? '#ffd978' : '#fff3e2'}
          opacity={isMalam ? 0.85 : 0.65}
        />
      ) : null}

      <CameraRig activeRoom={activeRoom} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
