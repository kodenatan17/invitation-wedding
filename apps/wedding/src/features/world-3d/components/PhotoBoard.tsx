'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DAY_PALETTE, INTERACTABLES_BY_ROOM, NIGHT_PALETTE } from '../palette';
import { useWorldStore, worldRuntime } from '../store';

/** Photos shown on the board itself (3 × 2); the album shows the rest */
const BOARD_SLOTS = 6;
const COLS = 3;
const PHOTO_W = 0.42;
const PHOTO_H = PHOTO_W * 1.25; // 4:5 like the Photo Booth output
const GAP_X = 0.1;
const GAP_Y = 0.1;
const PANEL_W = COLS * PHOTO_W + (COLS + 1) * GAP_X;
const PANEL_H = 2 * PHOTO_H + 3 * GAP_Y;
const PANEL_Y = 1.25;

function makeTitleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5C2A2E';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#D9AE5F';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
    ctx.fillStyle = '#F6E3B4';
    ctx.font = '600 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Papan Kenangan', c.width / 2, c.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Loads the board thumbnails as textures; disposes the old ones when the list changes */
function useThumbTextures(urls: string[]): (THREE.Texture | null)[] {
  const [textures, setTextures] = useState<(THREE.Texture | null)[]>([]);
  const key = urls.join('|');
  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const loaded: (THREE.Texture | null)[] = urls.map(() => null);
    urls.forEach((url, i) => {
      loader.load(
        url,
        (tex) => {
          if (cancelled) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          loaded[i] = tex;
          setTextures([...loaded]);
        },
        undefined,
        () => undefined,
      );
    });
    return () => {
      cancelled = true;
      loaded.forEach((t) => t?.dispose());
    };
    // `key` captures the url list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return textures;
}

/**
 * Papan Kenangan: a carved teak board in Pendopo Agung showing the latest Photo Booth photos
 * guests chose to pin. Walk up (or click) to open the full album.
 */
export function PhotoBoard({ position }: { position: [number, number, number] }) {
  const photos = useWorldStore((s) => s.boardPhotos);
  const loadBoardPhotos = useWorldStore((s) => s.loadBoardPhotos);
  const openDialogue = useWorldStore((s) => s.openDialogue);
  const isNearby = useWorldStore((s) => s.nearbyInteractable?.id === 'photo-board');
  const beaconRef = useRef<THREE.Mesh>(null);

  const item = useMemo(
    () => INTERACTABLES_BY_ROOM['pendopo-agung'].find((i) => i.id === 'photo-board'),
    [],
  );
  const titleTex = useMemo(() => makeTitleTexture(), []);
  useEffect(() => () => titleTex.dispose(), [titleTex]);

  // Refresh whenever the guest enters the Pendopo so photos from other guests show up
  useEffect(() => {
    void loadBoardPhotos(true);
  }, [loadBoardPhotos]);

  const thumbUrls = useMemo(() => photos.slice(0, BOARD_SLOTS).map((p) => p.thumbUrl), [photos]);
  const textures = useThumbTextures(thumbUrls);

  useFrame(() => {
    if (beaconRef.current) {
      const t = worldRuntime.elapsed;
      beaconRef.current.position.y = PANEL_Y + PANEL_H / 2 + 0.55 + Math.sin(t * 3.1) * 0.06;
      beaconRef.current.rotation.y = t * 1.4;
    }
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        if (item) openDialogue(item);
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Teak posts and feet */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (PANEL_W / 2 + 0.05), 0, 0]}>
          <mesh position={[0, (PANEL_Y + PANEL_H / 2 + 0.2) / 2, 0]} castShadow>
            <boxGeometry args={[0.09, PANEL_Y + PANEL_H / 2 + 0.2, 0.09]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.04, 0]} castShadow>
            <boxGeometry args={[0.16, 0.08, 0.42]} />
            <meshStandardMaterial color={DAY_PALETTE.teakDark} roughness={0.62} />
          </mesh>
        </group>
      ))}

      {/* Maroon panel with gold trim */}
      <mesh position={[0, PANEL_Y, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[PANEL_W + 0.08, PANEL_H + 0.08, 0.06]} />
        <meshStandardMaterial color={DAY_PALETTE.champagneGold} roughness={0.36} metalness={0.6} />
      </mesh>
      <mesh position={[0, PANEL_Y, 0.012]}>
        <boxGeometry args={[PANEL_W, PANEL_H, 0.01]} />
        <meshStandardMaterial color={NIGHT_PALETTE.restrainedMaroon} roughness={0.9} />
      </mesh>

      {/* Title plate */}
      <mesh position={[0, PANEL_Y + PANEL_H / 2 + 0.18, 0.02]}>
        <planeGeometry args={[1.1, 0.206]} />
        <meshStandardMaterial map={titleTex} roughness={0.6} />
      </mesh>

      {/* Photo grid (newest first); empty slots stay as pale paper */}
      {Array.from({ length: BOARD_SLOTS }, (_, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const x = -PANEL_W / 2 + GAP_X + PHOTO_W / 2 + col * (PHOTO_W + GAP_X);
        const y = PANEL_Y + PANEL_H / 2 - GAP_Y - PHOTO_H / 2 - row * (PHOTO_H + GAP_Y);
        const tex = textures[i] ?? null;
        return (
          <group key={i} position={[x, y, 0.024]} rotation={[0, 0, ((i * 37) % 7 - 3) * 0.012]}>
            <mesh position={[0, 0, -0.002]}>
              <planeGeometry args={[PHOTO_W + 0.03, PHOTO_H + 0.03]} />
              <meshStandardMaterial color="#FFF8EA" roughness={0.8} />
            </mesh>
            <mesh>
              <planeGeometry args={[PHOTO_W, PHOTO_H]} />
              {tex ? (
                <meshBasicMaterial map={tex} toneMapped={false} />
              ) : (
                <meshStandardMaterial color="#E9DDC6" roughness={0.9} />
              )}
            </mesh>
            {/* Brass pin */}
            <mesh position={[0, PHOTO_H / 2 - 0.02, 0.01]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.3} metalness={0.8} />
            </mesh>
          </group>
        );
      })}

      {isNearby ? (
        <mesh ref={beaconRef} position={[0, PANEL_Y + PANEL_H / 2 + 0.55, 0.1]}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial
            color={NIGHT_PALETTE.lanternWarm}
            emissive={NIGHT_PALETTE.lanternGold}
            emissiveIntensity={1.75}
            toneMapped={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}
