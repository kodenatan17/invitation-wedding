'use client';

import { DAY_PALETTE, NIGHT_PALETTE } from '../palette';
import { useWorldTextures } from '../TextureContext';

type Vec3 = [number, number, number];

/** Nurul's chibi head: Paes Ageng hair, konde, 5 golden cunduk mentul and long ronce melati */
export function BrideHead({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <sphereGeometry args={[0.238, 18, 16]} />
        <meshStandardMaterial color="#F2CDB3" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.068, -0.068]} castShadow>
        <sphereGeometry args={[0.252, 16, 14]} />
        <meshStandardMaterial color="#241B17" roughness={0.72} />
      </mesh>
      {/* Konde bun */}
      <mesh position={[0, 0, -0.25]} scale={[1.32, 0.9, 0.85]} castShadow>
        <sphereGeometry args={[0.13, 12, 10]} />
        <meshStandardMaterial color="#241B17" roughness={0.72} />
      </mesh>
      {/* Iconic 5 Javanese golden Cunduk Mentul sunburst ornaments! */}
      {[-0.62, -0.31, 0, 0.31, 0.62].map((ang, i) => (
        <group key={i} rotation={[0, 0, ang]} position={[0, 0.06, -0.04]}>
          <mesh position={[0, 0.29, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.16, 4]} />
            <meshStandardMaterial color={DAY_PALETTE.goldBright} metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.37, 0]}>
            <octahedronGeometry args={[0.036, 0]} />
            <meshStandardMaterial
              color={NIGHT_PALETTE.lanternWarm}
              emissive={NIGHT_PALETTE.lanternGold}
              emissiveIntensity={0.4}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}
      {/* Long cascading ivory Ronce Melati beside right cheek */}
      {[0, 1, 2, 3, 4, 5, 6].map((k) => (
        <mesh key={k} position={[-0.2, 0.02 - k * 0.072, 0.04]}>
          <sphereGeometry args={[0.028, 6, 6]} />
          <meshStandardMaterial color="#FFF9EE" roughness={0.5} />
        </mesh>
      ))}
      {/* Soft eyes, cheeks, smile */}
      {[-0.078, 0.078].map((ex) => (
        <mesh key={ex} position={[ex, 0.015, 0.21]}>
          <sphereGeometry args={[0.026, 8, 8]} />
          <meshStandardMaterial color="#241813" roughness={0.2} />
        </mesh>
      ))}
      {[-0.128, 0.128].map((cx) => (
        <mesh key={cx} position={[cx, -0.04, 0.19]} scale={[1.2, 0.7, 0.4]}>
          <sphereGeometry args={[0.034, 8, 8]} />
          <meshStandardMaterial color="#E7A39A" roughness={0.88} />
        </mesh>
      ))}
      <mesh position={[0, -0.064, 0.218]} rotation={[0.1, 0, Math.PI]}>
        <torusGeometry args={[0.034, 0.008, 6, 10, Math.PI]} />
        <meshStandardMaterial color="#8A5448" roughness={0.6} />
      </mesh>
    </group>
  );
}

/** Ferry's chibi head with batik blangkon */
export function GroomHead({ position }: { position: Vec3 }) {
  const textures = useWorldTextures();
  return (
    <group position={position}>
      <mesh castShadow>
        <sphereGeometry args={[0.242, 18, 16]} />
        <meshStandardMaterial color="#F2CDB3" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.075, -0.01]} castShadow>
        <sphereGeometry args={[0.256, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial map={textures.batikParang} roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.085, 0.005]} rotation={[Math.PI / 2 + 0.1, 0, 0]} castShadow>
        <torusGeometry args={[0.238, 0.032, 8, 20]} />
        <meshStandardMaterial map={textures.batikParang} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.105, 0.25]}>
        <octahedronGeometry args={[0.028, 0]} />
        <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.24} metalness={0.84} />
      </mesh>
      <mesh position={[0, -0.01, -0.245]} castShadow>
        <sphereGeometry args={[0.086, 10, 10]} />
        <meshStandardMaterial map={textures.batikParang} roughness={0.76} />
      </mesh>
      {[-0.08, 0.08].map((ex) => (
        <mesh key={ex} position={[ex, 0.015, 0.212]}>
          <sphereGeometry args={[0.026, 8, 8]} />
          <meshStandardMaterial color="#241813" roughness={0.2} />
        </mesh>
      ))}
      {[-0.13, 0.13].map((cx) => (
        <mesh key={cx} position={[cx, -0.04, 0.192]} scale={[1.2, 0.7, 0.4]}>
          <sphereGeometry args={[0.034, 8, 8]} />
          <meshStandardMaterial color="#E7A39A" roughness={0.88} />
        </mesh>
      ))}
      <mesh position={[0, -0.065, 0.222]} rotation={[0.1, 0, Math.PI]}>
        <torusGeometry args={[0.036, 0.008, 6, 10, Math.PI]} />
        <meshStandardMaterial color="#8A5448" roughness={0.6} />
      </mesh>
    </group>
  );
}

const SKIN = '#F2CDB3';

export interface StandingFigureProps {
  position?: Vec3;
  rotationY?: number;
  /** Kebaya / beskap colour (day and night attire differ) */
  attireColor: string;
  /** Raises the outer arm in a friendly wave */
  waving?: boolean;
}

/**
 * Standing Nurul for the Photo Booth studio. Same head and palette as the seated bride on the
 * Pelaminan, with guest-avatar proportions (head centre at y 1.08) so everyone lines up.
 */
export function StandingBride({ position = [0, 0, 0], rotationY = 0, attireColor, waving = true }: StandingFigureProps) {
  const textures = useWorldTextures();
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 0.04, 0.04]} scale={[1.05, 0.62, 1.35]}>
          <sphereGeometry args={[0.066, 12, 10]} />
          <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.4} metalness={0.4} />
        </mesh>
      ))}
      {/* Long batik parang jarik */}
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.17, 0.2, 0.5, 20]} />
        <meshStandardMaterial map={textures.batikParang} roughness={0.8} />
      </mesh>
      {/* Kebaya bodice */}
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.168, 0.19, 0.42, 18]} />
        <meshStandardMaterial color={attireColor} roughness={0.7} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.86, 0.15]} rotation={[0.28, 0, Math.PI]}>
        <torusGeometry args={[0.085, 0.014, 6, 14, Math.PI]} />
        <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.24} metalness={0.82} />
      </mesh>
      {/* Arms: outer one waves, inner one links toward the groom */}
      <group position={[-0.2, 0.84, 0]} rotation={[0, 0, waving ? -2.3 : -0.12]}>
        <mesh position={[0, -0.13, 0]}>
          <capsuleGeometry args={[0.05, 0.16, 6, 8]} />
          <meshStandardMaterial color={attireColor} roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.25, 0]}>
          <sphereGeometry args={[0.046, 8, 8]} />
          <meshStandardMaterial color={SKIN} roughness={0.72} />
        </mesh>
      </group>
      <mesh position={[0.19, 0.7, 0.05]} rotation={[0, 0, 0.5]}>
        <capsuleGeometry args={[0.048, 0.18, 6, 8]} />
        <meshStandardMaterial color={attireColor} roughness={0.72} />
      </mesh>
      <BrideHead position={[0, 1.08, 0]} />
    </group>
  );
}

/** Standing Ferry for the Photo Booth studio (beskap, keris, kalung melati, blangkon) */
export function StandingGroom({ position = [0, 0, 0], rotationY = 0, attireColor, waving = true }: StandingFigureProps) {
  const textures = useWorldTextures();
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[-0.08, 0.08].map((x) => (
        <mesh key={x} position={[x, 0.045, 0.03]} scale={[1, 0.85, 1.25]}>
          <sphereGeometry args={[0.068, 12, 10]} />
          <meshStandardMaterial color="#3A2A20" roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, 0.29, 0]}>
        <cylinderGeometry args={[0.18, 0.2, 0.46, 20]} />
        <meshStandardMaterial map={textures.batikParang} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.2, 0.198, 0.42, 18]} />
        <meshStandardMaterial color={attireColor} roughness={0.72} metalness={0.06} />
      </mesh>
      {[-0.1, -0.06, 0, 0.06, 0.1].map((mx, i) => (
        <mesh key={i} position={[mx, 0.84 - Math.abs(i - 2) * 0.02 + (i === 2 ? -0.14 : -0.06), 0.19]}>
          <sphereGeometry args={[0.026, 6, 6]} />
          <meshStandardMaterial color="#FFF9EE" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0.04, 0.58, 0.21]} rotation={[0.2, 0, -0.15]}>
        <boxGeometry args={[0.055, 0.22, 0.04]} />
        <meshStandardMaterial color={DAY_PALETTE.goldBright} roughness={0.28} metalness={0.78} />
      </mesh>
      <group position={[0.22, 0.85, 0]} rotation={[0, 0, waving ? 2.3 : 0.12]}>
        <mesh position={[0, -0.13, 0]}>
          <capsuleGeometry args={[0.054, 0.17, 6, 8]} />
          <meshStandardMaterial color={attireColor} roughness={0.74} />
        </mesh>
        <mesh position={[0, -0.26, 0]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color={SKIN} roughness={0.72} />
        </mesh>
      </group>
      <mesh position={[-0.2, 0.7, 0.05]} rotation={[0, 0, -0.5]}>
        <capsuleGeometry args={[0.052, 0.18, 6, 8]} />
        <meshStandardMaterial color={attireColor} roughness={0.74} />
      </mesh>
      <GroomHead position={[0, 1.08, 0]} />
    </group>
  );
}

/** Day / night attire, matching the seated couple on the Pelaminan */
export const COUPLE_ATTIRE = {
  day: { bride: '#F2CCC5', groom: '#F3E6D3' },
  night: { bride: '#6E2834', groom: '#652530' },
} as const;
