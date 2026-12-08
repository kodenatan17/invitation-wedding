import type { WorldRoomId } from './palette';
import type { RemoteFishingSnapshot } from './fishing/remote';

export const MAX_ONLINE_PLAYERS = 15;
export const DEFAULT_WEDDING_CHANNEL = 'ferry-nurul';
export const EMOTE_DURATION_MS = 3400;
export const EMOTE_COOLDOWN_MS = 1200;

export type GuestEmoteId = 'wave' | 'salam' | 'congrats' | 'cheer' | 'love';

export interface GuestEmoteDefinition {
  id: GuestEmoteId;
  emoji: string;
  label: string;
  /** Short phrase shown inside floating bubble when waving generally */
  bubbleText: string;
  /** Short verb shown in toast when directed at another guest ("Raka <verb>!") */
  targetedToastVerb: string;
}

export const GUEST_EMOTES: readonly GuestEmoteDefinition[] = [
  {
    id: 'wave',
    emoji: '👋',
    label: 'Sapa',
    bubbleText: 'Halo!',
    targetedToastVerb: 'menyapamu',
  },
  {
    id: 'salam',
    emoji: '🙏',
    label: 'Salam',
    bubbleText: 'Sugeng rawuh',
    targetedToastVerb: 'memberi salam',
  },
  {
    id: 'congrats',
    emoji: '💛',
    label: 'Selamat',
    bubbleText: 'Selamat!',
    targetedToastVerb: 'mengirim salam hangat',
  },
  {
    id: 'cheer',
    emoji: '🎉',
    label: 'Hore',
    bubbleText: 'Ikut bahagia!',
    targetedToastVerb: 'bersorak bersamamu',
  },
  {
    id: 'love',
    emoji: '💐',
    label: 'Doa',
    bubbleText: 'Doa terbaik',
    targetedToastVerb: 'mengirim bunga',
  },
] as const;

const EMOTE_ID_SET = new Set<string>(GUEST_EMOTES.map((e) => e.id));

export function isValidEmoteId(raw: unknown): raw is GuestEmoteId {
  return typeof raw === 'string' && EMOTE_ID_SET.has(raw);
}

export function getEmoteDefinition(id: GuestEmoteId): GuestEmoteDefinition {
  return GUEST_EMOTES.find((e) => e.id === id) ?? GUEST_EMOTES[0]!;
}

export interface ActiveEmoteState {
  emoteId: GuestEmoteId;
  targetId?: string;
  targetName?: string;
  sentAt: number;
  expiresAt: number;
}

export function formatEmoteBubble(emote: ActiveEmoteState): string {
  const def = getEmoteDefinition(emote.emoteId);
  if (emote.targetName) {
    const cleanTarget = sanitizePeerName(emote.targetName);
    if (emote.emoteId === 'wave') return `${def.emoji} Halo, ${cleanTarget}!`;
    if (emote.emoteId === 'salam') return `${def.emoji} Salam, ${cleanTarget}`;
    return `${def.emoji} ${def.bubbleText} · ${cleanTarget}`;
  }
  return `${def.emoji} ${def.bubbleText}`;
}

export interface EmotePoseOffsets {
  weight: number;
  bodyY: number;
  bodyRotX: number;
  bodyRotZ: number;
  leftArmX: number | null;
  leftArmZ: number;
  rightArmX: number | null;
  rightArmZ: number;
}

/**
 * Pure right-hand-rule chibi animation offsets for active guest emotes.
 * Assumes avatar faces +Z, leftArm hangs at -X, rightArm hangs at +X.
 */
export function computeEmotePose(
  emote: ActiveEmoteState | null | undefined,
  nowMs: number,
  phaseOffsetSec: number = 0,
): EmotePoseOffsets | null {
  if (!emote || nowMs >= emote.expiresAt) return null;
  const elapsed = Math.max(0, (nowMs - emote.sentAt) / 1000);
  const remaining = Math.max(0, (emote.expiresAt - nowMs) / 1000);
  const fadeIn = Math.min(1, elapsed / 0.18);
  const fadeOut = Math.min(1, remaining / 0.35);
  const weight = fadeIn * fadeOut;
  const t = elapsed + phaseOffsetSec;

  switch (emote.emoteId) {
    case 'wave':
      return {
        weight,
        bodyY: Math.abs(Math.sin(t * 4.2)) * 0.025,
        bodyRotX: 0,
        bodyRotZ: -0.045,
        leftArmX: null,
        leftArmZ: 0,
        rightArmX: 0.16,
        rightArmZ: 2.38 + Math.sin(t * 13) * 0.36,
      };
    case 'salam':
      return {
        weight,
        bodyY: -0.012,
        bodyRotX: 0.22,
        bodyRotZ: 0,
        leftArmX: -0.95,
        leftArmZ: 0.38,
        rightArmX: -0.95,
        rightArmZ: -0.38,
      };
    case 'congrats':
      return {
        weight,
        bodyY: Math.abs(Math.sin(t * 7.5)) * 0.11,
        bodyRotX: -0.04,
        bodyRotZ: 0,
        leftArmX: 0.12,
        leftArmZ: -2.2 + Math.sin(t * 9) * 0.18,
        rightArmX: 0.12,
        rightArmZ: 2.2 - Math.sin(t * 9) * 0.18,
      };
    case 'cheer':
      return {
        weight,
        bodyY: Math.abs(Math.sin(t * 9.5)) * 0.14,
        bodyRotX: -0.04,
        bodyRotZ: Math.sin(t * 7) * 0.075,
        leftArmX: 0.14,
        leftArmZ: -2.42 + Math.sin(t * 14) * 0.34,
        rightArmX: 0.14,
        rightArmZ: 2.42 + Math.sin(t * 14) * 0.34,
      };
    case 'love':
      return {
        weight,
        bodyY: (Math.sin(t * 4.5) * 0.5 + 0.5) * 0.03,
        bodyRotX: 0.04,
        bodyRotZ: Math.sin(t * 4.5) * 0.085,
        leftArmX: -0.58,
        leftArmZ: -0.32,
        rightArmX: -0.58,
        rightArmZ: 0.32,
      };
  }
}

export type MultiplayerStatus = 'connecting' | 'connected' | 'full' | 'solo' | 'offline';
export type MultiplayerTransportKind = 'supabase' | 'local-tabs' | 'simulated';

/** Re-announce presence this often so Safari background-tab throttling never drops a guest */
export const PRESENCE_HEARTBEAT_MS = 25_000;

/**
 * Which transport the world uses. Supabase Realtime is the only one that connects different
 * browsers and devices; `local-tabs` (BroadcastChannel) only links tabs of the same browser, so
 * a Chrome guest and a Safari guest never meet in that mode.
 * NEXT_PUBLIC_* values are inlined at build time: changing them on Vercel needs a redeploy.
 */
export function resolveTransport(
  env: { supabaseUrl?: string; supabaseAnonKey?: string },
  simulatedPlayers: number,
): MultiplayerTransportKind {
  if (simulatedPlayers > 0) return 'simulated';
  if (env.supabaseUrl?.trim() && env.supabaseAnonKey?.trim()) return 'supabase';
  return 'local-tabs';
}

export interface LobbyPresenceEntry {
  id: string;
  name: string;
  room: WorldRoomId;
  joinedAt: number;
  hasCompanion: boolean;
  colorIndex: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  room: WorldRoomId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hasCompanion: boolean;
  outfitId: string;
  companionOutfitId: string;
  colorIndex: number;
  lastSeen: number;
  activeEmote: ActiveEmoteState | null;
  /** What the peer is doing at a fishing pond (null when not fishing) */
  fishing: RemoteFishingSnapshot | null;
}

export interface LobbySlotDecision {
  status: 'connected' | 'full';
  /** Number of active players currently occupying the 1..maxPlayers slots */
  activeCount: number;
  /** Total present including queued waiting users */
  totalPresent: number;
  /** 0 if connected, >= 1 if waiting in queue */
  queuePosition: number;
  /** IDs currently admitted inside the room cap */
  admittedIds: Set<string>;
}

/**
 * Pure deterministic admission gate for the 10–15 concurrent player cap.
 * Sorts all live peers by (joinedAt ascending, id ascending) so every client agrees
 * who holds the 1..maxPlayers active slots and who sees "Server Penuh — Mohon Menunggu".
 */
export function evaluateLobbySlot(
  entries: LobbyPresenceEntry[],
  selfId: string,
  maxPlayers: number = MAX_ONLINE_PLAYERS,
  simulatedOthersCount: number = 0,
): LobbySlotDecision {
  const unique = new Map<string, LobbyPresenceEntry>();
  for (const entry of entries) {
    if (!entry?.id) continue;
    const prev = unique.get(entry.id);
    if (!prev || entry.joinedAt < prev.joinedAt) {
      unique.set(entry.id, entry);
    }
  }

  // Optional test simulation (?simPlayers=15) places synthetic earlier arrivals ahead of self
  const sim = Math.max(0, Math.min(30, Math.floor(simulatedOthersCount)));
  for (let i = 0; i < sim; i++) {
    const sid = `sim-guest-${String(i + 1).padStart(2, '0')}`;
    unique.set(sid, {
      id: sid,
      name: `Tamu ${i + 1}`,
      room: 'pelataran-pambagya',
      joinedAt: 1000 + i,
      hasCompanion: false,
      colorIndex: i % 5,
    });
  }

  const sorted = Array.from(unique.values()).sort((a, b) =>
    a.joinedAt !== b.joinedAt ? a.joinedAt - b.joinedAt : a.id.localeCompare(b.id),
  );

  const admittedIds = new Set(sorted.slice(0, maxPlayers).map((e) => e.id));
  const selfIdx = sorted.findIndex((e) => e.id === selfId);
  const activeCount = Math.min(maxPlayers, sorted.length);

  if (selfIdx === -1 || selfIdx < maxPlayers) {
    return {
      status: 'connected',
      activeCount,
      totalPresent: sorted.length,
      queuePosition: 0,
      admittedIds,
    };
  }

  return {
    status: 'full',
    activeCount,
    totalPresent: sorted.length,
    queuePosition: selfIdx - maxPlayers + 1,
    admittedIds,
  };
}

/**
 * Adaptive position broadcast interval keeping Supabase Free Realtime Broadcast
 * comfortably below the 100 msg/s burst ceiling (since 1 broadcast to N peers counts as N msgs).
 */
export function getAdaptiveBroadcastIntervalMs(playersInSameRoom: number): number {
  if (playersInSameRoom <= 5) return 180; // ~5.5 Hz
  if (playersInSameRoom <= 10) return 360; // ~2.8 Hz
  return 540; // ~1.85 Hz (smooth client-side damp interpolation bridges frames seamlessly)
}

/** Deterministic avatar tunic palette index from session ID */
export function hashColorIndex(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 5;
}

export function sanitizePeerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Tamu';
  const clean = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 26);
  return clean.length > 0 ? clean : 'Tamu';
}

/** Soft, harmonious Javanese guest tunic colors for remote players */
export const REMOTE_TUNIC_COLORS = [
  { day: '#7D9285', night: '#3B564B' }, // Sage
  { day: '#A78B76', night: '#5D4434' }, // Warm sogan
  { day: '#B98D87', night: '#64343E' }, // Dusty blush / maroon
  { day: '#7B8CA3', night: '#2B405E' }, // Soft slate indigo
  { day: '#B8A074', night: '#6F5834' }, // Champagne bronze
] as const;

/**
 * Mutable high-frequency remote player map read directly in `useFrame` (0 React re-renders/frame).
 */
export const remotePlayersMap = new Map<string, RemotePlayerState>();

export function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 12);
  }
  return `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface BroadcastPosePayload {
  id: string;
  name: string;
  room: WorldRoomId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hasCompanion: boolean;
  outfitId?: string;
  companionOutfitId?: string;
  colorIndex: number;
  joinedAt: number;
  fishing?: RemoteFishingSnapshot | null;
}

export interface BroadcastEmotePayload {
  id: string;
  name: string;
  room: WorldRoomId;
  emoteId: GuestEmoteId;
  targetId?: string;
  targetName?: string;
  sentAt: number;
}

export type LocalTabMessage =
  | { type: 'presence' | 'pose' | 'leave'; payload: BroadcastPosePayload }
  | { type: 'emote'; payload: BroadcastEmotePayload };
