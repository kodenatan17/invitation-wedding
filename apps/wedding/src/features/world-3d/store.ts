'use client';

import { create } from 'zustand';
import {
  INITIAL_LOCAL_WISHES,
  WORLD_ROOMS,
  type InteractableDefinition,
  type SpawnPoint,
  type WorldRoomId,
  type WorldTheme,
} from './palette';
import {
  DEFAULT_COMPANION_OUTFIT_ID,
  DEFAULT_OUTFIT_ID,
  getCompanionOutfit,
  getOutfit,
} from './outfits';
import {
  canSuggest,
  EMPTY_SUGGESTION_RECORD,
  loadSuggestionRecord,
  lowerTier,
  recordSuggestionShown,
  saveSuggestionRecord,
  type SuggestionRecord,
} from './perfAdvisor';
import type { GuestConfirmationRecord, GuestInviteProfile } from './guest-invite';
import type { PhotoBoardEntry } from '@/lib/photo-board';
import { fetchBoardPhotos } from './photo-booth/boardClient';
import {
  EMOTE_COOLDOWN_MS,
  EMOTE_DURATION_MS,
  MAX_ONLINE_PLAYERS,
  sanitizePeerName,
  type ActiveEmoteState,
  type GuestEmoteId,
  type MultiplayerStatus,
  type MultiplayerTransportKind,
} from './multiplayer';

export type WardrobeTarget = 'self' | 'companion';

export interface OutgoingEmoteCommand {
  seq: number;
  emoteId: GuestEmoteId;
  targetId?: string;
  targetName?: string;
  sentAt: number;
}

export interface IncomingGreetingToast {
  id: number;
  fromId: string;
  fromName: string;
  emoteId: GuestEmoteId;
  receivedAt: number;
}

export type QualityTier = 'high' | 'medium' | 'low';

export interface ActiveDialogue {
  interactable: InteractableDefinition;
  lineIndex: number;
}

export interface LocalWish {
  author: string;
  text: string;
}

export interface LagSuggestion {
  fps: number;
  target: QualityTier;
}

const QUALITY_KEY = 'pelataran-world-quality';
const OUTFIT_KEY = 'pelataran-world-outfit';
const COMPANION_OUTFIT_KEY = 'pelataran-world-companion-outfit';

export function loadQualityPreference(): QualityTier | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(QUALITY_KEY);
    if (raw === 'high' || raw === 'medium' || raw === 'low') return raw;
    return null;
  } catch {
    return null;
  }
}

export function loadOutfitPreference(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OUTFIT_KEY);
    if (!raw) return null;
    return getOutfit(raw).id;
  } catch {
    return null;
  }
}

export function loadCompanionOutfitPreference(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(COMPANION_OUTFIT_KEY);
    if (!raw) return null;
    return getCompanionOutfit(raw).id;
  } catch {
    return null;
  }
}

function saveStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage unavailability
  }
}

function readSuggestionRecordSafe(): SuggestionRecord {
  if (typeof window === 'undefined') return { ...EMPTY_SUGGESTION_RECORD };
  return loadSuggestionRecord();
}

let inMemorySuggestionRecord: SuggestionRecord = { ...EMPTY_SUGGESTION_RECORD };

interface WorldStoreState {
  theme: WorldTheme;
  quality: QualityTier;
  qualitySeq: number;
  outfitId: string;
  companionOutfitId: string;
  wardrobeTarget: WardrobeTarget;
  wardrobeOpenRequestSeq: number;
  lagSuggestion: LagSuggestion | null;
  currentRoom: WorldRoomId;
  pendingRoomLabel: string | null;
  isTransitioning: boolean;
  cameraFollow: boolean;
  soundEnabled: boolean;
  introDone: boolean;
  resetCameraSeq: number;
  focusPoint: [number, number, number] | null;
  focusSeq: number;
  nearbyInteractable: InteractableDefinition | null;
  activeDialogue: ActiveDialogue | null;
  isTouchDevice: boolean;
  localWishes: LocalWish[];

  // Phase 1 — Personalized Link Guest Confirmation (1 vs 2+ guests)
  guestInvite: GuestInviteProfile | null;
  guestConfirmation: GuestConfirmationRecord | null;
  confirmModalOpen: boolean;
  /** Photo Booth with the couple (opened from the Ferry & Nurul dialogue) */
  photoBoothOpen: boolean;
  /** Papan Kenangan: photos guests pinned, newest first */
  boardPhotos: PhotoBoardEntry[];
  boardStatus: 'idle' | 'loading' | 'ready' | 'error';
  photoAlbumOpen: boolean;

  // Phase 1 — Realtime Multiplayer (max 15 concurrent online players)
  multiplayerStatus: MultiplayerStatus;
  multiplayerTransport: MultiplayerTransportKind;
  onlineCount: number;
  totalPresent: number;
  queuePosition: number;
  maxOnlinePlayers: number;
  preferSoloMode: boolean;
  simulatedPlayers: number;
  retryMultiplayerSeq: number;
  visibleRemoteIds: string[];
  remoteMetaVersion: number;
  selectedRemotePeerId: string | null;
  selfEmote: ActiveEmoteState | null;
  lastEmoteSentAt: number;
  pendingOutgoingEmote: OutgoingEmoteCommand | null;
  incomingGreeting: IncomingGreetingToast | null;

  setTheme: (theme: WorldTheme) => void;
  toggleTheme: () => void;
  setQuality: (quality: QualityTier, opts?: { manual?: boolean }) => void;
  setOutfit: (id: string) => void;
  setCompanionOutfit: (id: string) => void;
  setWardrobeTarget: (target: WardrobeTarget) => void;
  openWardrobeFor: (target: WardrobeTarget) => void;
  reportSevereLag: (avgFps: number) => void;
  acceptLagSuggestion: () => void;
  dismissLagSuggestion: (optOut?: boolean) => void;
  setCameraFollow: (follow: boolean) => void;
  toggleCameraFollow: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  markIntroDone: () => void;
  requestCameraReset: () => void;
  enterRoom: (roomId: WorldRoomId, spawnOverride?: SpawnPoint) => void;
  focusOnRoom: (roomId: WorldRoomId, target: [number, number, number]) => void;
  setNearbyInteractable: (item: InteractableDefinition | null) => void;
  openDialogue: (item: InteractableDefinition) => void;
  advanceDialogue: () => void;
  closeDialogue: () => void;
  setIsTouchDevice: (isTouch: boolean) => void;
  addLocalWish: (author: string, text: string) => void;

  setGuestInvite: (invite: GuestInviteProfile) => void;
  setGuestConfirmation: (record: GuestConfirmationRecord | null) => void;
  setConfirmModalOpen: (open: boolean) => void;
  setPhotoBoothOpen: (open: boolean) => void;
  setPhotoAlbumOpen: (open: boolean) => void;
  loadBoardPhotos: (force?: boolean) => Promise<void>;
  addBoardPhoto: (entry: PhotoBoardEntry) => void;

  setMultiplayerSnapshot: (patch: {
    status?: MultiplayerStatus;
    transport?: MultiplayerTransportKind;
    onlineCount?: number;
    totalPresent?: number;
    queuePosition?: number;
  }) => void;
  setPreferSoloMode: (solo: boolean) => void;
  setSimulatedPlayers: (count: number) => void;
  retryMultiplayer: () => void;
  setVisibleRemoteIds: (ids: string[]) => void;
  bumpRemoteMetaVersion: () => void;
  setSelectedRemotePeerId: (id: string | null) => void;
  triggerEmote: (
    emoteId: GuestEmoteId,
    target?: { id: string; name: string } | null,
    nowMs?: number,
  ) => boolean;
  clearSelfEmote: () => void;
  showIncomingGreeting: (fromId: string, fromName: string, emoteId: GuestEmoteId) => void;
  dismissIncomingGreeting: () => void;
}

let transitionTimerA: ReturnType<typeof setTimeout> | null = null;
let transitionTimerB: ReturnType<typeof setTimeout> | null = null;
let selfEmoteTimer: ReturnType<typeof setTimeout> | null = null;
let greetingToastTimer: ReturnType<typeof setTimeout> | null = null;
let outgoingEmoteSeq = 0;
let greetingToastSeq = 0;

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export const useWorldStore = create<WorldStoreState>((set, get) => ({
  theme: 'day',
  quality: 'high',
  qualitySeq: 0,
  outfitId: DEFAULT_OUTFIT_ID,
  companionOutfitId: DEFAULT_COMPANION_OUTFIT_ID,
  wardrobeTarget: 'self',
  wardrobeOpenRequestSeq: 0,
  lagSuggestion: null,
  currentRoom: 'pelataran-pambagya',
  pendingRoomLabel: null,
  isTransitioning: false,
  cameraFollow: true,
  soundEnabled: false,
  introDone: false,
  resetCameraSeq: 0,
  focusPoint: null,
  focusSeq: 0,
  nearbyInteractable: null,
  activeDialogue: null,
  isTouchDevice: false,
  localWishes: [...INITIAL_LOCAL_WISHES],

  guestInvite: null,
  guestConfirmation: null,
  confirmModalOpen: false,
  photoBoothOpen: false,
  boardPhotos: [],
  boardStatus: 'idle',
  photoAlbumOpen: false,

  multiplayerStatus: 'connecting',
  multiplayerTransport: 'local-tabs',
  onlineCount: 1,
  totalPresent: 1,
  queuePosition: 0,
  maxOnlinePlayers: MAX_ONLINE_PLAYERS,
  preferSoloMode: false,
  simulatedPlayers: 0,
  retryMultiplayerSeq: 0,
  visibleRemoteIds: [],
  remoteMetaVersion: 0,
  selectedRemotePeerId: null,
  selfEmote: null,
  lastEmoteSentAt: 0,
  pendingOutgoingEmote: null,
  incomingGreeting: null,

  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set((s) => ({ theme: s.theme === 'day' ? 'night' : 'day' })),
  setQuality: (quality, opts) => {
    if (opts?.manual) saveStorage(QUALITY_KEY, quality);
    set((s) => ({ quality, qualitySeq: s.qualitySeq + 1, lagSuggestion: null }));
  },
  setOutfit: (id) => {
    const valid = getOutfit(id).id;
    saveStorage(OUTFIT_KEY, valid);
    set({ outfitId: valid });
  },
  setCompanionOutfit: (id) => {
    const valid = getCompanionOutfit(id).id;
    saveStorage(COMPANION_OUTFIT_KEY, valid);
    set({ companionOutfitId: valid });
  },
  setWardrobeTarget: (wardrobeTarget) => set({ wardrobeTarget }),
  openWardrobeFor: (target) =>
    set((s) => ({
      wardrobeTarget: target,
      wardrobeOpenRequestSeq: s.wardrobeOpenRequestSeq + 1,
    })),
  reportSevereLag: (avgFps) => {
    const { quality, lagSuggestion } = get();
    if (lagSuggestion) return;
    const target = lowerTier(quality);
    if (!target) return;
    const now = Date.now();
    const stored = typeof window !== 'undefined' ? readSuggestionRecordSafe() : inMemorySuggestionRecord;
    if (!canSuggest(stored, now)) return;
    const next = recordSuggestionShown(stored, now);
    inMemorySuggestionRecord = next;
    if (typeof window !== 'undefined') saveSuggestionRecord(next);
    set({ lagSuggestion: { fps: Math.max(1, Math.round(avgFps)), target } });
  },
  acceptLagSuggestion: () => {
    const suggestion = get().lagSuggestion;
    if (!suggestion) return;
    get().setQuality(suggestion.target, { manual: true });
  },
  dismissLagSuggestion: (optOut = false) => {
    if (optOut) {
      const stored = typeof window !== 'undefined' ? readSuggestionRecordSafe() : inMemorySuggestionRecord;
      const next: SuggestionRecord = { ...stored, optedOut: true };
      inMemorySuggestionRecord = next;
      if (typeof window !== 'undefined') saveSuggestionRecord(next);
    }
    set({ lagSuggestion: null });
  },
  setCameraFollow: (cameraFollow) => set({ cameraFollow }),
  toggleCameraFollow: () => set((s) => ({ cameraFollow: !s.cameraFollow })),
  setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
  toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
  markIntroDone: () => set({ introDone: true }),

  requestCameraReset: () =>
    set((s) => ({
      resetCameraSeq: s.resetCameraSeq + 1,
      focusPoint: null,
    })),

  enterRoom: (roomId, spawnOverride) => {
    const targetInfo = WORLD_ROOMS.find((r) => r.id === roomId);
    if (!targetInfo) return;

    if (get().currentRoom === roomId && !spawnOverride) {
      get().requestCameraReset();
      return;
    }

    if (transitionTimerA) clearTimeout(transitionTimerA);
    if (transitionTimerB) clearTimeout(transitionTimerB);

    const spawn = spawnOverride ?? targetInfo.defaultSpawn;

    set({
      isTransitioning: true,
      pendingRoomLabel: `${targetInfo.order} · ${targetInfo.name}`,
      activeDialogue: null,
      nearbyInteractable: null,
      selectedRemotePeerId: null,
    });

    transitionTimerA = setTimeout(() => {
      worldRuntime.playerX = spawn.x;
      worldRuntime.playerZ = spawn.z;
      worldRuntime.playerYaw = spawn.yaw;
      worldRuntime.playerSpeed = 0;
      worldRuntime.joyX = 0;
      worldRuntime.joyY = 0;
      worldRuntime.companionX = spawn.x - Math.sin(spawn.yaw) * 0.85;
      worldRuntime.companionZ = spawn.z - Math.cos(spawn.yaw) * 0.85;
      worldRuntime.companionYaw = spawn.yaw;

      set((s) => ({
        currentRoom: roomId,
        focusPoint: null,
        resetCameraSeq: s.resetCameraSeq + 1,
        cameraFollow: true,
      }));

      transitionTimerB = setTimeout(() => {
        set({ isTransitioning: false, pendingRoomLabel: null });
      }, 280);
    }, 220);
  },

  focusOnRoom: (roomId, target) => {
    if (roomId !== get().currentRoom) {
      get().enterRoom(roomId);
      return;
    }
    set((s) => ({
      focusPoint: target,
      focusSeq: s.focusSeq + 1,
    }));
  },

  setNearbyInteractable: (nearbyInteractable) =>
    set((s) => (s.nearbyInteractable?.id === nearbyInteractable?.id ? s : { nearbyInteractable })),
  openDialogue: (interactable) => {
    if (interactable.kind === 'portal' && interactable.targetRoom) {
      get().enterRoom(interactable.targetRoom, interactable.targetSpawn);
      return;
    }
    set({ activeDialogue: { interactable, lineIndex: 0 } });
  },
  advanceDialogue: () =>
    set((s) => {
      if (!s.activeDialogue) return s;
      const next = s.activeDialogue.lineIndex + 1;
      if (next >= s.activeDialogue.interactable.lines.length) {
        return { activeDialogue: null };
      }
      return {
        activeDialogue: {
          interactable: s.activeDialogue.interactable,
          lineIndex: next,
        },
      };
    }),
  closeDialogue: () => set({ activeDialogue: null }),
  setIsTouchDevice: (isTouchDevice) => set({ isTouchDevice }),
  addLocalWish: (author, text) =>
    set((s) => {
      const cleanAuthor = author.trim().slice(0, 40) || 'Tamu Undangan';
      const cleanText = text.trim().slice(0, 180);
      if (!cleanText) return s;
      return {
        localWishes: [{ author: cleanAuthor, text: cleanText }, ...s.localWishes].slice(0, 20),
      };
    }),

  setGuestInvite: (guestInvite) => set({ guestInvite }),
  setGuestConfirmation: (guestConfirmation) => set({ guestConfirmation }),
  setConfirmModalOpen: (confirmModalOpen) => set({ confirmModalOpen }),
  setPhotoBoothOpen: (photoBoothOpen) =>
    set(photoBoothOpen ? { photoBoothOpen, activeDialogue: null } : { photoBoothOpen }),
  setPhotoAlbumOpen: (photoAlbumOpen) =>
    set(photoAlbumOpen ? { photoAlbumOpen, activeDialogue: null } : { photoAlbumOpen }),
  loadBoardPhotos: async (force = false) => {
    const status = get().boardStatus;
    if (status === 'loading' || (status === 'ready' && !force)) return;
    set({ boardStatus: 'loading' });
    try {
      const boardPhotos = await fetchBoardPhotos();
      set({ boardPhotos, boardStatus: 'ready' });
    } catch {
      set({ boardStatus: 'error' });
    }
  },
  addBoardPhoto: (entry) =>
    set((s) => ({
      boardPhotos: [entry, ...s.boardPhotos.filter((p) => p.id !== entry.id)].slice(0, 24),
    })),

  setMultiplayerSnapshot: (patch) =>
    set((s) => ({
      multiplayerStatus: patch.status ?? s.multiplayerStatus,
      multiplayerTransport: patch.transport ?? s.multiplayerTransport,
      onlineCount: patch.onlineCount ?? s.onlineCount,
      totalPresent: patch.totalPresent ?? s.totalPresent,
      queuePosition: patch.queuePosition ?? s.queuePosition,
    })),
  setPreferSoloMode: (preferSoloMode) =>
    set((s) => ({
      preferSoloMode,
      multiplayerStatus: preferSoloMode ? 'solo' : 'connecting',
      visibleRemoteIds: preferSoloMode ? [] : s.visibleRemoteIds,
      selectedRemotePeerId: preferSoloMode ? null : s.selectedRemotePeerId,
      incomingGreeting: preferSoloMode ? null : s.incomingGreeting,
      retryMultiplayerSeq: preferSoloMode ? s.retryMultiplayerSeq : s.retryMultiplayerSeq + 1,
    })),
  setSimulatedPlayers: (simulatedPlayers) => set({ simulatedPlayers }),
  retryMultiplayer: () =>
    set((s) => ({
      preferSoloMode: false,
      simulatedPlayers: 0,
      multiplayerStatus: 'connecting',
      retryMultiplayerSeq: s.retryMultiplayerSeq + 1,
    })),
  setVisibleRemoteIds: (ids) =>
    set((s) => {
      const nextSelected =
        s.selectedRemotePeerId && !ids.includes(s.selectedRemotePeerId)
          ? null
          : s.selectedRemotePeerId;
      if (arraysEqual(s.visibleRemoteIds, ids) && nextSelected === s.selectedRemotePeerId) {
        return s;
      }
      return { visibleRemoteIds: ids, selectedRemotePeerId: nextSelected };
    }),
  bumpRemoteMetaVersion: () => set((s) => ({ remoteMetaVersion: s.remoteMetaVersion + 1 })),
  setSelectedRemotePeerId: (selectedRemotePeerId) => set({ selectedRemotePeerId }),
  triggerEmote: (emoteId, target, nowMs) => {
    const now = nowMs ?? Date.now();
    const { lastEmoteSentAt } = get();
    if (now - lastEmoteSentAt < EMOTE_COOLDOWN_MS) return false;

    const cleanTargetName = target?.name ? sanitizePeerName(target.name) : undefined;
    const cleanTargetId = target?.id ? target.id.slice(0, 32) : undefined;
    const active: ActiveEmoteState = {
      emoteId,
      targetId: cleanTargetId,
      targetName: cleanTargetName,
      sentAt: now,
      expiresAt: now + EMOTE_DURATION_MS,
    };

    outgoingEmoteSeq += 1;
    const cmd: OutgoingEmoteCommand = {
      seq: outgoingEmoteSeq,
      emoteId,
      targetId: cleanTargetId,
      targetName: cleanTargetName,
      sentAt: now,
    };

    if (selfEmoteTimer) clearTimeout(selfEmoteTimer);
    selfEmoteTimer = setTimeout(() => {
      const cur = get().selfEmote;
      if (cur && cur.sentAt === now) {
        set({ selfEmote: null });
      }
    }, EMOTE_DURATION_MS);

    set({
      selfEmote: active,
      lastEmoteSentAt: now,
      pendingOutgoingEmote: cmd,
    });
    return true;
  },
  clearSelfEmote: () => {
    if (selfEmoteTimer) clearTimeout(selfEmoteTimer);
    set({ selfEmote: null });
  },
  showIncomingGreeting: (fromId, fromName, emoteId) => {
    greetingToastSeq += 1;
    const toastId = greetingToastSeq;
    const toast: IncomingGreetingToast = {
      id: toastId,
      fromId: fromId.slice(0, 32),
      fromName: sanitizePeerName(fromName),
      emoteId,
      receivedAt: Date.now(),
    };
    if (greetingToastTimer) clearTimeout(greetingToastTimer);
    greetingToastTimer = setTimeout(() => {
      if (get().incomingGreeting?.id === toastId) {
        set({ incomingGreeting: null });
      }
    }, 5200);
    set({ incomingGreeting: toast });
  },
  dismissIncomingGreeting: () => {
    if (greetingToastTimer) clearTimeout(greetingToastTimer);
    set({ incomingGreeting: null });
  },
}));

/**
 * High-frequency mutable state updated inside useFrame / input events.
 * Kept outside Zustand subscriptions so 60 FPS motion never causes React re-renders.
 */
export const worldRuntime = {
  /** Player world-space position (spawns on the south entrance path facing North -Z) */
  playerX: 0,
  playerY: 0,
  playerZ: 7.9,
  playerYaw: Math.PI, // Facing -Z (into the gapura)
  playerSpeed: 0,
  /** Companion chibi avatar position (shown when guest confirms 2+ attendees) */
  companionX: 0.72,
  companionY: 0,
  companionZ: 8.55,
  companionYaw: Math.PI,
  /** Virtual joystick vector (-1..1). x: right, y: up (forward on screen) */
  joyX: 0,
  joyY: 0,
  /** Active camera horizontal azimuth angle (radians) for camera-relative movement */
  cameraAzimuth: Math.PI / 4,
  /** Smoothly interpolated day (0) -> night (1) blend factor */
  nightFactor: 0,
  /** Shared clock heartbeat for lanterns/fireflies */
  elapsed: 0,
};

export function resetWorldRuntime(initialTheme: WorldTheme): void {
  worldRuntime.playerX = 0;
  worldRuntime.playerY = 0;
  worldRuntime.playerZ = 7.9;
  worldRuntime.playerYaw = Math.PI;
  worldRuntime.playerSpeed = 0;
  worldRuntime.companionX = 0.72;
  worldRuntime.companionY = 0;
  worldRuntime.companionZ = 8.55;
  worldRuntime.companionYaw = Math.PI;
  worldRuntime.joyX = 0;
  worldRuntime.joyY = 0;
  worldRuntime.cameraAzimuth = Math.PI / 4;
  worldRuntime.nightFactor = initialTheme === 'night' ? 1 : 0;
  worldRuntime.elapsed = 0;
}
