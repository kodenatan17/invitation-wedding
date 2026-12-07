'use client';

import { type RefObject, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { AvatarOutfit } from '../outfits';
import { createClothTexture } from '../outfitTextures';

const SKIN = '#F2CDB3';
const HAIR = '#2E211A';
const JASMINE = '#FFFDF6';
const GOLD = { color: '#D9AE5F', roughness: 0.28, metalness: 0.82, envMapIntensity: 2.5 } as const;

export interface AvatarRig {
  body: RefObject<THREE.Group | null>;
  leftArm: RefObject<THREE.Group | null>;
  rightArm: RefObject<THREE.Group | null>;
  leftShoe: RefObject<THREE.Mesh | null>;
  rightShoe: RefObject<THREE.Mesh | null>;
  leftEye: RefObject<THREE.Mesh | null>;
  rightEye: RefObject<THREE.Mesh | null>;
}

/** Small white jasmine buds along a polyline (ronce / kalung melati) */
function JasmineChain({ points, count, radius = 0.022 }: { points: THREE.Vector3[]; count: number; radius?: number }) {
  // A handful of points sampled only when the avatar re-renders (outfit change), so no memo needed
  const curve = new THREE.CatmullRomCurve3(points);
  const positions = Array.from({ length: count }, (_, i) =>
    curve.getPointAt(i / Math.max(1, count - 1)).toArray(),
  );
  return (
    <group>
      {positions.map((p, i) => (
        <mesh key={i} position={p as [number, number, number]}>
          <sphereGeometry args={[i % 3 === 0 ? radius * 1.2 : radius, 10, 8]} />
          <meshStandardMaterial color={JASMINE} roughness={0.5} emissive="#FFF6DA" emissiveIntensity={0.05} />
        </mesh>
      ))}
    </group>
  );
}

/** Gold cunduk mentul: little gold blossoms trembling on thin stalks */
function CunDukMentul({ position, spread = 0.12, count = 5 }: { position: [number, number, number]; spread?: number; count?: number }) {
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, i) => {
        const t = count === 1 ? 0 : i / (count - 1) - 0.5;
        const x = t * spread * 2;
        const h = 0.09 - Math.abs(t) * 0.04;
        return (
          <group key={i} position={[x, 0, 0]} rotation={[0, 0, -t * 0.7]}>
            <mesh position={[0, h / 2, 0]}>
              <cylinderGeometry args={[0.004, 0.004, h, 5]} />
              <meshStandardMaterial {...GOLD} />
            </mesh>
            <mesh position={[0, h, 0]}>
              <sphereGeometry args={[0.022, 12, 10]} />
              <meshStandardMaterial {...GOLD} color="#E8C47E" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Chibi guest body dressed from a Javanese outfit definition (beskap, surjan, kebaya kutubaru,
 * kebaya Kartini, kebaya beludru; blangkon, sanggul or hijab; keris, melati, cunduk mentul…).
 * Animated parts are exposed through `rig` refs so GuestAvatar keeps driving the walk cycle.
 */
export function AvatarOutfitModel({ outfit, rig }: { outfit: AvatarOutfit; rig: AvatarRig }) {
  const isWoman = outfit.gender === 'wanita';
  const isHijab = outfit.headwear.startsWith('hijab');
  const hasBlangkon = outfit.headwear.startsWith('blangkon');
  const { top, jarik } = outfit;

  const jarikTex = useMemo(
    () => createClothTexture(jarik.motif, jarik.base, jarik.ink, jarik.accent, [2.5, 1.2]),
    [jarik.motif, jarik.base, jarik.ink, jarik.accent],
  );
  // Blangkon batik: fine, low-contrast motif (ink is the fabric colour pulled toward the accent)
  const blangkonTex = useMemo(() => {
    if (!hasBlangkon) return null;
    const ink = new THREE.Color(outfit.headColor).lerp(new THREE.Color(outfit.headAccent), 0.42);
    const dot = new THREE.Color(outfit.headColor).lerp(new THREE.Color(outfit.headAccent), 0.7);
    return createClothTexture('parang', outfit.headColor, `#${ink.getHexString()}`, `#${dot.getHexString()}`, [6, 3]);
  }, [hasBlangkon, outfit.headColor, outfit.headAccent]);
  const topTex = useMemo(
    () => (top.lurik ? createClothTexture('lurik', top.color, top.trim, top.inner ?? top.trim, [3, 1]) : null),
    [top.lurik, top.color, top.trim, top.inner],
  );
  useEffect(() => () => jarikTex.dispose(), [jarikTex]);
  useEffect(() => () => blangkonTex?.dispose(), [blangkonTex]);
  useEffect(() => () => topTex?.dispose(), [topTex]);

  // Garment proportions per cut
  const torsoR = isWoman ? 0.175 : 0.19;
  const kebayaLen = top.cut === 'kartini' ? 0.5 : top.cut === 'beludru' ? 0.42 : top.cut === 'kutubaru' ? 0.4 : 0.36;
  const kebayaBottomY = 0.84 - kebayaLen;
  const isVelvet = top.cut === 'beludru';

  const topMaterial = isVelvet ? (
    <meshPhysicalMaterial color={top.color} roughness={0.82} sheen={1} sheenRoughness={0.45} sheenColor="#FFFFFF" />
  ) : (
    <meshStandardMaterial color={topTex ? '#FFFFFF' : top.color} map={topTex} roughness={0.72} />
  );

  const shoeShape: [number, number, number] = isWoman ? [1.05, 0.62, 1.35] : [1, 0.85, 1.25];

  return (
    <group>
      {/* Selop slippers */}
      <mesh ref={rig.leftShoe} position={[-0.085, 0.045, 0.03]} scale={shoeShape} castShadow>
        <sphereGeometry args={[0.068, 16, 12]} />
        <meshStandardMaterial color={outfit.shoes} roughness={0.55} metalness={isWoman ? 0.35 : 0.05} />
      </mesh>
      <mesh ref={rig.rightShoe} position={[0.085, 0.045, 0.03]} scale={shoeShape} castShadow>
        <sphereGeometry args={[0.068, 16, 12]} />
        <meshStandardMaterial color={outfit.shoes} roughness={0.55} metalness={isWoman ? 0.35 : 0.05} />
      </mesh>

      <group ref={rig.body}>
        {/* ── Jarik (batik wrap) with front wiru pleats ── */}
        <mesh position={[0, 0.29, 0]} castShadow receiveShadow>
          <cylinderGeometry args={isWoman ? [0.17, 0.15, 0.46, 28] : [0.178, 0.198, 0.44, 28]} />
          <meshStandardMaterial map={jarikTex} roughness={0.78} />
        </mesh>
        <mesh position={[isWoman ? 0 : -0.04, 0.27, isWoman ? 0.158 : 0.188]} rotation={[isWoman ? 0.04 : -0.05, 0, 0]} castShadow>
          <boxGeometry args={[0.075, isWoman ? 0.42 : 0.38, 0.018]} />
          <meshStandardMaterial map={jarikTex} roughness={0.78} />
        </mesh>
        {[-1, 0, 1].map((k) => (
          <mesh key={k} position={[(isWoman ? 0 : -0.04) + k * 0.022, 0.27, isWoman ? 0.168 : 0.198]}>
            <boxGeometry args={[0.004, isWoman ? 0.4 : 0.36, 0.006]} />
            <meshStandardMaterial color={jarik.ink} roughness={0.8} />
          </mesh>
        ))}

        {/* ── Sabuk / stagen belt ── */}
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[torsoR + 0.008, torsoR + 0.008, isWoman ? 0.07 : 0.06, 28]} />
          <meshStandardMaterial color={outfit.belt} roughness={0.4} metalness={outfit.belt === '#C9A060' || outfit.belt === '#E3BC6E' ? 0.7 : 0.1} />
        </mesh>
        {!isWoman ? (
          <mesh position={[0, 0.5, torsoR + 0.012]}>
            <boxGeometry args={[0.07, 0.05, 0.012]} />
            <meshStandardMaterial {...GOLD} />
          </mesh>
        ) : null}

        {/* ── Top garment ── */}
        <mesh position={[0, kebayaBottomY + kebayaLen / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry
            args={[torsoR, isWoman ? torsoR + 0.03 + (top.cut === 'kartini' ? 0.02 : 0) : torsoR - 0.004, kebayaLen, 32]}
          />
          {topMaterial}
        </mesh>

        {top.cut === 'beskap' ? (
          <group>
            {/* Asymmetric diagonal front flap with gold edge & buttons */}
            <mesh position={[0.035, 0.66, torsoR - 0.004]} rotation={[0, 0, 0.32]}>
              <boxGeometry args={[0.012, 0.36, 0.014]} />
              <meshStandardMaterial {...GOLD} color={top.trim} />
            </mesh>
            {[0, 1, 2, 3].map((i) => (
              <mesh key={i} position={[0.075 - i * 0.026, 0.58 + i * 0.07, torsoR + 0.006]}>
                <sphereGeometry args={[0.014, 10, 8]} />
                <meshStandardMaterial {...GOLD} color={top.trim} />
              </mesh>
            ))}
            {/* Stand collar */}
            <mesh position={[0, 0.86, 0]}>
              <cylinderGeometry args={[0.1, 0.12, 0.06, 24]} />
              <meshStandardMaterial color={top.color} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.89, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.1, 0.008, 8, 24]} />
              <meshStandardMaterial {...GOLD} color={top.trim} />
            </mesh>
          </group>
        ) : null}

        {top.cut === 'surjan' ? (
          <group>
            {/* Shirt collar wings + centre placket buttons */}
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.05, 0.84, 0.13]} rotation={[0.5, 0, side * 0.5]}>
                <boxGeometry args={[0.08, 0.05, 0.012]} />
                <meshStandardMaterial color={top.inner ?? top.color} roughness={0.7} />
              </mesh>
            ))}
            {[0, 1, 2].map((i) => (
              <mesh key={i} position={[0, 0.62 + i * 0.07, torsoR + 0.004]}>
                <sphereGeometry args={[0.012, 10, 8]} />
                <meshStandardMaterial {...GOLD} color={top.trim === '#3B2618' ? '#D9AE5F' : top.trim} />
              </mesh>
            ))}
            <mesh position={[0, 0.85, 0]}>
              <cylinderGeometry args={[0.1, 0.115, 0.05, 24]} />
              <meshStandardMaterial color={topTex ? '#FFFFFF' : top.color} map={topTex} roughness={0.72} />
            </mesh>
          </group>
        ) : null}

        {isWoman ? (
          <group>
            {/* Kebaya neckline (V) trim */}
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.035, 0.76, torsoR - 0.002]} rotation={[0, 0, side * -0.45]}>
                <boxGeometry args={[0.012, 0.17, 0.012]} />
                <meshStandardMaterial {...GOLD} color={top.trim} metalness={isVelvet ? 0.82 : 0.2} />
              </mesh>
            ))}
            {/* Hem trim (lace for Kartini, gold bordir for velvet) */}
            <mesh position={[0, kebayaBottomY + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[torsoR + 0.03 + (top.cut === 'kartini' ? 0.02 : 0), 0.012, 8, 36]} />
              <meshStandardMaterial {...GOLD} color={top.trim} metalness={isVelvet ? 0.82 : 0.15} roughness={0.45} />
            </mesh>
            {top.cut === 'kartini'
              ? Array.from({ length: 18 }, (_, i) => {
                  const a = (i / 18) * Math.PI * 2;
                  const r = torsoR + 0.052;
                  return (
                    <mesh key={i} position={[Math.sin(a) * r, kebayaBottomY - 0.006, Math.cos(a) * r]}>
                      <sphereGeometry args={[0.014, 8, 6]} />
                      <meshStandardMaterial color={top.trim} roughness={0.6} />
                    </mesh>
                  );
                })
              : null}
            {top.cut === 'kutubaru' ? (
              <group>
                {/* Kutubaru centre panel with three gold brooches */}
                <mesh position={[0, 0.69, torsoR + 0.002]}>
                  <boxGeometry args={[0.085, 0.2, 0.008]} />
                  <meshStandardMaterial color={top.inner ?? '#F6E7D6'} roughness={0.7} />
                </mesh>
                {[0, 1, 2].map((i) => (
                  <mesh key={i} position={[0, 0.62 + i * 0.065, torsoR + 0.01]}>
                    <sphereGeometry args={[0.017, 12, 10]} />
                    <meshStandardMaterial {...GOLD} />
                  </mesh>
                ))}
              </group>
            ) : null}
            {isVelvet ? (
              <group>
                {/* Gold bordir flower sprays on the chest */}
                {[-1, 1].map((side) =>
                  [0, 1, 2, 3].map((i) => (
                    <mesh key={`${side}-${i}`} position={[side * (0.07 + (i % 2) * 0.03), 0.6 + i * 0.05, torsoR + 0.004]}>
                      <sphereGeometry args={[0.012, 10, 8]} />
                      <meshStandardMaterial {...GOLD} color={top.trim} />
                    </mesh>
                  )),
                )}
              </group>
            ) : null}
          </group>
        ) : null}

        {/* ── Accessories ── */}
        {outfit.accessories.includes('keris') ? (
          <group position={[0.1, 0.52, -0.17]} rotation={[0.25, 0, -0.5]}>
            {/* Warangka (boat-shaped sheath top) + gandar + gold-capped hilt, tucked at the back */}
            <mesh scale={[1, 0.4, 0.5]}>
              <capsuleGeometry args={[0.03, 0.12, 6, 12]} />
              <meshStandardMaterial color="#5A3A24" roughness={0.45} />
            </mesh>
            <mesh position={[0, -0.13, 0]}>
              <cylinderGeometry args={[0.014, 0.01, 0.2, 10]} />
              <meshStandardMaterial color="#6E4A2E" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <capsuleGeometry args={[0.016, 0.06, 6, 10]} />
              <meshStandardMaterial color="#3E281C" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <torusGeometry args={[0.018, 0.006, 6, 14]} />
              <meshStandardMaterial {...GOLD} />
            </mesh>
          </group>
        ) : null}

        {outfit.accessories.includes('kalung-melati') ? (
          <JasmineChain
            count={17}
            points={[
              new THREE.Vector3(-0.13, 0.86, 0.06),
              new THREE.Vector3(-0.09, 0.7, 0.17),
              new THREE.Vector3(0, 0.6, 0.205),
              new THREE.Vector3(0.09, 0.7, 0.17),
              new THREE.Vector3(0.13, 0.86, 0.06),
            ]}
          />
        ) : null}

        {outfit.accessories.includes('kalung-emas') ? (
          <group>
            <mesh position={[0, 0.83, 0.05]} rotation={[Math.PI / 2 - 0.5, 0, 0]}>
              <torusGeometry args={[0.11, 0.008, 8, 32, Math.PI]} />
              <meshStandardMaterial {...GOLD} />
            </mesh>
            <mesh position={[0, 0.76, torsoR + 0.008]}>
              <sphereGeometry args={[0.02, 12, 10]} />
              <meshStandardMaterial {...GOLD} color="#E8C47E" />
            </mesh>
          </group>
        ) : null}

        {outfit.accessories.includes('bros') && top.cut !== 'kutubaru' ? (
          <mesh position={[0.06, 0.74, torsoR + 0.006]}>
            <sphereGeometry args={[0.022, 12, 10]} />
            <meshStandardMaterial {...GOLD} />
          </mesh>
        ) : null}

        {outfit.accessories.includes('selendang') && outfit.sash ? (
          <mesh position={[0.02, 0.66, torsoR + 0.012]} rotation={[0, 0, -0.62]}>
            <boxGeometry args={[0.07, 0.48, 0.014]} />
            <meshStandardMaterial color={outfit.sash} roughness={0.6} />
          </mesh>
        ) : null}

        {outfit.accessories.includes('ronce-melati') ? (
          <JasmineChain
            count={14}
            points={
              isHijab
                ? [
                    new THREE.Vector3(0.2, 1.2, 0.05),
                    new THREE.Vector3(0.22, 1.0, 0.1),
                    new THREE.Vector3(0.19, 0.82, 0.16),
                    new THREE.Vector3(0.13, 0.66, 0.2),
                  ]
                : [
                    new THREE.Vector3(0.07, 1.02, -0.25),
                    new THREE.Vector3(0.17, 0.92, -0.12),
                    new THREE.Vector3(0.2, 0.8, 0.06),
                    new THREE.Vector3(0.14, 0.66, 0.18),
                  ]
            }
          />
        ) : null}

        {/* ── Arms (sleeves match the top) ── */}
        {[
          { ref: rig.leftArm, x: -(torsoR + 0.025) },
          { ref: rig.rightArm, x: torsoR + 0.025 },
        ].map(({ ref, x }) => (
          <group key={x} ref={ref} position={[x, 0.77, 0]}>
            <mesh position={[0, -0.13, 0]} castShadow>
              <capsuleGeometry args={[isWoman ? 0.046 : 0.052, 0.16, 8, 14]} />
              {isVelvet ? (
                <meshPhysicalMaterial color={top.color} roughness={0.82} sheen={1} sheenRoughness={0.45} sheenColor="#FFFFFF" />
              ) : (
                <meshStandardMaterial color={topTex ? '#FFFFFF' : top.color} map={topTex} roughness={0.72} />
              )}
            </mesh>
            {top.cut !== 'surjan' ? (
              <mesh position={[0, -0.215, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[isWoman ? 0.046 : 0.052, 0.007, 6, 16]} />
                <meshStandardMaterial {...GOLD} color={top.trim} metalness={top.cut === 'kartini' ? 0.15 : 0.82} />
              </mesh>
            ) : null}
            <mesh position={[0, -0.25, 0]}>
              <sphereGeometry args={[0.048, 14, 12]} />
              <meshStandardMaterial color={SKIN} roughness={0.7} />
            </mesh>
          </group>
        ))}

        {/* Neck (hidden under hijab drape) */}
        {!isHijab ? (
          <mesh position={[0, 0.88, 0]}>
            <cylinderGeometry args={[0.06, 0.07, 0.06, 16]} />
            <meshStandardMaterial color={SKIN} roughness={0.7} />
          </mesh>
        ) : null}

        {/* ── Head ── */}
        <group position={[0, 1.08, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.235, 32, 24]} />
            <meshStandardMaterial color={SKIN} roughness={0.68} />
          </mesh>

          {/* Face */}
          <mesh ref={rig.leftEye} position={[-0.078, 0.01, 0.208]}>
            <sphereGeometry args={[0.026, 12, 10]} />
            <meshStandardMaterial color="#241813" roughness={0.22} />
          </mesh>
          <mesh ref={rig.rightEye} position={[0.078, 0.01, 0.208]}>
            <sphereGeometry args={[0.026, 12, 10]} />
            <meshStandardMaterial color="#241813" roughness={0.22} />
          </mesh>
          {[-0.128, 0.128].map((cx) => (
            <mesh key={cx} position={[cx, -0.04, 0.188]} scale={[1.15, 0.7, 0.4]}>
              <sphereGeometry args={[0.033, 10, 8]} />
              <meshStandardMaterial color={isWoman ? '#EE9C98' : '#E7A39A'} roughness={0.88} />
            </mesh>
          ))}
          <mesh position={[0, -0.065, 0.215]} rotation={[0.1, 0, Math.PI]}>
            <torusGeometry args={[0.032, 0.008, 6, 12, Math.PI]} />
            <meshStandardMaterial color={isWoman ? '#B5545A' : '#8A5448'} roughness={0.6} />
          </mesh>

          {/* Blangkon (men) */}
          {hasBlangkon ? (
            <group>
              <mesh position={[0, -0.03, -0.075]}>
                <sphereGeometry args={[0.232, 24, 18]} />
                <meshStandardMaterial color={HAIR} roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.03, -0.01]} castShadow>
                <sphereGeometry args={[0.252, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.46]} />
                <meshStandardMaterial map={blangkonTex} roughness={0.7} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0.06, 0.02]} rotation={[Math.PI / 2 - 0.25, 0, 0]}>
                <torusGeometry args={[0.236, 0.016, 10, 40]} />
                <meshStandardMaterial color={outfit.headColor} roughness={0.7} />
              </mesh>
              {outfit.headwear === 'blangkon-jogja' ? (
                <mesh position={[0, -0.02, -0.25]} scale={[1.25, 0.95, 0.9]} castShadow>
                  <sphereGeometry args={[0.085, 20, 16]} />
                  <meshStandardMaterial map={blangkonTex} roughness={0.7} />
                </mesh>
              ) : (
                <mesh position={[0, -0.03, -0.235]} rotation={[0.2, 0, 0]} castShadow>
                  <boxGeometry args={[0.2, 0.09, 0.03]} />
                  <meshStandardMaterial map={blangkonTex} roughness={0.7} />
                </mesh>
              )}
              {/* Wiru side tails */}
              {[-1, 1].map((side) => (
                <mesh key={side} position={[side * 0.215, -0.02, -0.1]} rotation={[0, side * 0.6, 0]}>
                  <boxGeometry args={[0.02, 0.07, 0.07]} />
                  <meshStandardMaterial color={outfit.headColor} roughness={0.7} />
                </mesh>
              ))}
            </group>
          ) : null}

          {/* Sanggul (women, no hijab) */}
          {outfit.headwear.startsWith('sanggul') ? (
            <group>
              <mesh position={[0, 0.06, -0.05]} castShadow>
                <sphereGeometry args={[0.248, 32, 22]} />
                <meshStandardMaterial color={outfit.headColor} roughness={0.55} />
              </mesh>
              {/* Centre-parted front hair */}
              {[-1, 1].map((side) => (
                <mesh key={side} position={[side * 0.1, 0.16, 0.13]} scale={[1.2, 0.55, 0.6]} rotation={[0, 0, side * 0.35]}>
                  <sphereGeometry args={[0.1, 18, 14]} />
                  <meshStandardMaterial color={outfit.headColor} roughness={0.55} />
                </mesh>
              ))}
              {outfit.headwear === 'sanggul-ukel' ? (
                <group position={[0, -0.02, -0.26]}>
                  <mesh scale={[1.15, 0.9, 0.8]} castShadow>
                    <sphereGeometry args={[0.1, 24, 18]} />
                    <meshStandardMaterial color={outfit.headColor} roughness={0.5} />
                  </mesh>
                  <mesh rotation={[0, 0, 0]} position={[0, 0, -0.03]}>
                    <torusGeometry args={[0.07, 0.022, 10, 24]} />
                    <meshStandardMaterial color={outfit.headColor} roughness={0.5} />
                  </mesh>
                  {[-0.06, -0.02, 0.02, 0.06].map((x) => (
                    <mesh key={x} position={[x, 0.075, -0.02]}>
                      <sphereGeometry args={[0.02, 10, 8]} />
                      <meshStandardMaterial color={JASMINE} roughness={0.5} />
                    </mesh>
                  ))}
                </group>
              ) : null}
              {outfit.headwear === 'sanggul-bokor' ? (
                <group position={[0, -0.05, -0.27]}>
                  <mesh scale={[1.35, 0.85, 0.85]} castShadow>
                    <sphereGeometry args={[0.13, 28, 20]} />
                    <meshStandardMaterial color={outfit.headColor} roughness={0.5} />
                  </mesh>
                  <mesh position={[0, 0, 0.0]} rotation={[0, 0, 0]} scale={[1.35, 0.85, 1]}>
                    <torusGeometry args={[0.132, 0.008, 8, 36]} />
                    <meshStandardMaterial {...GOLD} color={outfit.headAccent} />
                  </mesh>
                </group>
              ) : null}
              {outfit.headwear === 'sanggul-kartini' ? (
                <group position={[0, 0.06, -0.25]}>
                  <mesh castShadow>
                    <sphereGeometry args={[0.1, 24, 18]} />
                    <meshStandardMaterial color={outfit.headColor} roughness={0.5} />
                  </mesh>
                  {/* Melati net over the konde */}
                  {Array.from({ length: 16 }, (_, i) => {
                    const a = (i / 16) * Math.PI * 2;
                    const row = i % 2;
                    return (
                      <mesh key={i} position={[Math.cos(a) * 0.09, Math.sin(a) * 0.09, -0.04 - row * 0.02]}>
                        <sphereGeometry args={[0.018, 10, 8]} />
                        <meshStandardMaterial color={JASMINE} roughness={0.5} />
                      </mesh>
                    );
                  })}
                </group>
              ) : null}
              {outfit.accessories.includes('cunduk-mentul') ? (
                <CunDukMentul position={[0, 0.27, -0.06]} count={outfit.headwear === 'sanggul-bokor' ? 7 : 5} />
              ) : null}
            </group>
          ) : null}

          {/* Hijab (women) — Javanese styling */}
          {isHijab ? (
            <group>
              <mesh position={[0, 0.025, -0.045]} castShadow>
                <sphereGeometry args={[0.262, 36, 26]} />
                <meshStandardMaterial color={outfit.headColor} roughness={0.66} />
              </mesh>
              {/* Ciput / inner band framing the face — placed exactly on the head/hijab intersection
                  circle (centre (0,-0.051,0.091), r 0.2105, tilted 0.507 rad) so the seam stays clean */}
              <mesh position={[0, -0.051, 0.091]} rotation={[0.507, 0, 0]}>
                <torusGeometry args={[0.2105, 0.02, 12, 56]} />
                <meshStandardMaterial color={outfit.headAccent} roughness={0.6} />
              </mesh>
              {/* Drape over neck and shoulders */}
              <mesh
                position={[0, outfit.headwear === 'hijab-pashmina' ? -0.24 : -0.21, -0.01]}
                castShadow
              >
                <cylinderGeometry
                  args={outfit.headwear === 'hijab-pashmina' ? [0.16, 0.29, 0.26, 36] : [0.16, 0.27, 0.2, 36]}
                />
                <meshStandardMaterial color={outfit.headColor} roughness={0.66} />
              </mesh>
              {outfit.headwear === 'hijab-solo-putri' ? (
                <group>
                  {/* Gold jamang band + cunduk mentul crown over the hijab */}
                  <mesh position={[0, 0.15, -0.045]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.232, 0.014, 10, 48]} />
                    <meshStandardMaterial {...GOLD} color={outfit.headAccent} />
                  </mesh>
                  <mesh position={[0, 0.235, 0.15]} rotation={[-0.45, 0, 0]}>
                    <coneGeometry args={[0.035, 0.07, 16]} />
                    <meshStandardMaterial {...GOLD} color={outfit.headAccent} />
                  </mesh>
                  <CunDukMentul position={[0, 0.27, -0.02]} count={5} spread={0.11} />
                </group>
              ) : null}
              {outfit.accessories.includes('bros') ? (
                <mesh position={[0.13, -0.16, 0.17]}>
                  <sphereGeometry args={[0.022, 12, 10]} />
                  <meshStandardMaterial {...GOLD} />
                </mesh>
              ) : null}
            </group>
          ) : null}
        </group>
      </group>
    </group>
  );
}
