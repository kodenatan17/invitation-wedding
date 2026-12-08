'use client';

import { useEffect, useRef } from 'react';
import {
  DEFAULT_WEDDING_CHANNEL,
  EMOTE_DURATION_MS,
  evaluateLobbySlot,
  generateSessionId,
  getAdaptiveBroadcastIntervalMs,
  hashColorIndex,
  isValidEmoteId,
  MAX_ONLINE_PLAYERS,
  PRESENCE_HEARTBEAT_MS,
  resolveTransport,
  remotePlayersMap,
  sanitizePeerName,
  type BroadcastEmotePayload,
  type BroadcastPosePayload,
  type LobbyPresenceEntry,
  type LocalTabMessage,
} from '../multiplayer';
import { getCompanionOutfit, getOutfit } from '../outfits';
import type { WorldRoomId } from '../palette';
import { useWorldStore, worldRuntime } from '../store';
import { encodeLocalFishing, fishingMetaKey, fishingSyncKey, parseFishingSnapshot } from '../fishing/remote';

const VALID_ROOMS: Set<string> = new Set([
  'pelataran-pambagya',
  'galeri-tresna',
  'pendopo-agung',
  'taman-rembug',
]);

function isValidRoom(v: unknown): v is WorldRoomId {
  return typeof v === 'string' && VALID_ROOMS.has(v);
}

/**
 * Headless realtime multiplayer coordinator with strict MAX_ONLINE_PLAYERS (15) cap:
 * - When NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY are configured,
 *   connects directly from browser to Supabase Realtime (Presence lobby + per-room Broadcast)
 *   so Vercel Serverless functions incur ZERO multiplayer traffic.
 * - Otherwise runs cleanly over browser `BroadcastChannel` so multi-tab testing works locally.
 * - Applies adaptive movement-only broadcast throttling to respect Supabase Free message quotas.
 */
export function MultiplayerSync() {
  const currentRoom = useWorldStore((s) => s.currentRoom);
  const preferSoloMode = useWorldStore((s) => s.preferSoloMode);
  const simulatedPlayers = useWorldStore((s) => s.simulatedPlayers);
  const retrySeq = useWorldStore((s) => s.retryMultiplayerSeq);
  const pendingOutgoingEmote = useWorldStore((s) => s.pendingOutgoingEmote);

  const sessionIdRef = useRef<string>('');
  const joinedAtRef = useRef<number>(0);
  const sendEmoteRef = useRef<((payload: BroadcastEmotePayload) => void) | null>(null);
  const lastDispatchedEmoteSeqRef = useRef<number>(0);
  if (!sessionIdRef.current) {
    sessionIdRef.current = generateSessionId();
    joinedAtRef.current = Date.now();
  }

  const refreshVisibleIds = (room: WorldRoomId, admittedIds?: Set<string>) => {
    const ids: string[] = [];
    for (const [id, peer] of remotePlayersMap.entries()) {
      if (id === sessionIdRef.current) continue;
      if (peer.room !== room) continue;
      if (admittedIds && !admittedIds.has(id)) continue;
      ids.push(id);
    }
    ids.sort();
    useWorldStore.getState().setVisibleRemoteIds(ids);
  };

  // Re-filter visible peers immediately when local player switches rooms
  useEffect(() => {
    refreshVisibleIds(currentRoom);
  }, [currentRoom]);

  // Dispatch outgoing emote immediately (1 tiny broadcast packet per user click)
  useEffect(() => {
    if (!pendingOutgoingEmote) return;
    if (pendingOutgoingEmote.seq <= lastDispatchedEmoteSeqRef.current) return;
    lastDispatchedEmoteSeqRef.current = pendingOutgoingEmote.seq;

    const s = useWorldStore.getState();
    if (s.multiplayerStatus !== 'connected' || !sendEmoteRef.current) return;
    sendEmoteRef.current({
      id: sessionIdRef.current,
      name: sanitizePeerName(s.guestInvite?.primaryName ?? 'Tamu'),
      room: s.currentRoom,
      emoteId: pendingOutgoingEmote.emoteId,
      targetId: pendingOutgoingEmote.targetId,
      targetName: pendingOutgoingEmote.targetName,
      sentAt: pendingOutgoingEmote.sentAt,
    });
  }, [pendingOutgoingEmote]);

  useEffect(() => {
    const store = useWorldStore.getState();
    sendEmoteRef.current = null;
    if (preferSoloMode) {
      remotePlayersMap.clear();
      store.setVisibleRemoteIds([]);
      store.setMultiplayerSnapshot({
        status: 'solo',
        onlineCount: 1,
        totalPresent: 1,
        queuePosition: 0,
      });
      return;
    }

    const selfId = sessionIdRef.current;
    const joinedAt = joinedAtRef.current;
    const colorIndex = hashColorIndex(selfId);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const weddingSlug = process.env.NEXT_PUBLIC_WEDDING_SLUG ?? DEFAULT_WEDDING_CHANNEL;

    const buildSelfPayload = (): BroadcastPosePayload => {
      const s = useWorldStore.getState();
      return {
        id: selfId,
        name: sanitizePeerName(s.guestInvite?.primaryName ?? 'Tamu'),
        room: s.currentRoom,
        x: Math.round(worldRuntime.playerX * 100) / 100,
        y: Math.round(worldRuntime.playerY * 100) / 100,
        z: Math.round(worldRuntime.playerZ * 100) / 100,
        yaw: Math.round(worldRuntime.playerYaw * 100) / 100,
        speed: Math.round(worldRuntime.playerSpeed * 100) / 100,
        hasCompanion:
          s.guestConfirmation?.attendance === 'hadir' && s.guestConfirmation.guestCount >= 2,
        outfitId: s.outfitId,
        companionOutfitId: s.companionOutfitId,
        colorIndex,
        joinedAt,
        fishing: encodeLocalFishing(),
      };
    };

    const upsertRemotePose = (p: Partial<BroadcastPosePayload> & { id: string; room: WorldRoomId }) => {
      const now = Date.now();
      const prev = remotePlayersMap.get(p.id);
      const nextName = sanitizePeerName(p.name);
      const nextHasComp = Boolean(p.hasCompanion);
      const nextOutfit = getOutfit(p.outfitId).id;
      const nextCompOutfit = getCompanionOutfit(p.companionOutfitId).id;
      const existingEmote =
        prev?.activeEmote && prev.activeEmote.expiresAt > now ? prev.activeEmote : null;
      const nextFishing = parseFishingSnapshot(p.fishing);

      const metaChanged =
        !prev ||
        prev.name !== nextName ||
        prev.hasCompanion !== nextHasComp ||
        prev.outfitId !== nextOutfit ||
        prev.companionOutfitId !== nextCompOutfit ||
        fishingMetaKey(prev.fishing) !== fishingMetaKey(nextFishing);

      remotePlayersMap.set(p.id, {
        id: p.id,
        name: nextName,
        room: p.room,
        x: Number(p.x) || 0,
        y: Number(p.y) || 0,
        z: Number(p.z) || 0,
        yaw: Number(p.yaw) || 0,
        speed: Number(p.speed) || 0,
        hasCompanion: nextHasComp,
        outfitId: nextOutfit,
        companionOutfitId: nextCompOutfit,
        colorIndex: Number(p.colorIndex) || 0,
        lastSeen: now,
        activeEmote: existingEmote,
        fishing: nextFishing,
      });

      if (metaChanged) {
        useWorldStore.getState().bumpRemoteMetaVersion();
      }
    };

    const applyRemoteEmote = (
      raw: Partial<BroadcastEmotePayload> | undefined,
      admittedIds?: Set<string>,
    ) => {
      if (!raw || !raw.id || raw.id === selfId || !isValidRoom(raw.room)) return;
      if (!isValidEmoteId(raw.emoteId)) return;
      if (admittedIds && !admittedIds.has(raw.id)) return;

      const now = Date.now();
      const peer = remotePlayersMap.get(raw.id);
      const senderName = sanitizePeerName(raw.name ?? peer?.name ?? 'Tamu');
      const targetId = typeof raw.targetId === 'string' ? raw.targetId.slice(0, 32) : undefined;
      const targetName =
        typeof raw.targetName === 'string' ? sanitizePeerName(raw.targetName) : undefined;

      if (peer) {
        peer.activeEmote = {
          emoteId: raw.emoteId,
          targetId,
          targetName,
          sentAt: Number(raw.sentAt) || now,
          expiresAt: now + EMOTE_DURATION_MS,
        };
        peer.lastSeen = now;
        useWorldStore.getState().bumpRemoteMetaVersion();
      }

      if (targetId === selfId && raw.room === useWorldStore.getState().currentRoom) {
        useWorldStore.getState().showIncomingGreeting(raw.id, senderName, raw.emoteId);
      }
    };

    const sweepExpiredEmotes = () => {
      const now = Date.now();
      let changed = false;
      for (const peer of remotePlayersMap.values()) {
        if (peer.activeEmote && now >= peer.activeEmote.expiresAt) {
          peer.activeEmote = null;
          changed = true;
        }
      }
      if (changed) {
        useWorldStore.getState().bumpRemoteMetaVersion();
      }
    };

    // ======================================================================
    // PATH A: Supabase Realtime (when public env vars are configured)
    // ======================================================================
    const transport = resolveTransport({ supabaseUrl, supabaseAnonKey }, simulatedPlayers);
    if (transport === 'local-tabs' && process.env.NODE_ENV === 'production') {
      console.warn(
        '[multiplayer] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing at build time: ' +
          'guests only meet other tabs of the same browser.',
      );
    }

    if (transport === 'supabase' && supabaseUrl && supabaseAnonKey) {
      let cancelled = false;
      let cleanupSupabase: (() => void) | null = null;

      void import('@supabase/supabase-js')
        .then(({ createClient }) => {
          if (cancelled) return;
          const client = createClient(supabaseUrl, supabaseAnonKey, {
            auth: { persistSession: false, autoRefreshToken: false },
            realtime: { params: { eventsPerSecond: 6 } },
          });

          const lobby = client.channel(`wedding:lobby:${weddingSlug}`, {
            config: { presence: { key: selfId } },
          });

          let roomChannel: ReturnType<typeof client.channel> | null = null;
          let activeRoomName: WorldRoomId | null = null;
          let admitted = new Set<string>([selfId]);
          let lastSent = {
            x: NaN,
            z: NaN,
            room: '' as string,
            ts: 0,
            comp: false,
            outfit: '',
            compOutfit: '',
            name: '',
            fishKey: 'off',
            fishMeta: 'off',
          };

          const attachRoomChannel = (room: WorldRoomId) => {
            if (activeRoomName === room && roomChannel) return;
            if (roomChannel) {
              void client.removeChannel(roomChannel);
              roomChannel = null;
            }
            activeRoomName = room;
            roomChannel = client.channel(`wedding:room:${weddingSlug}:${room}`, {
              config: { broadcast: { self: false, ack: false } },
            });
            roomChannel.on('broadcast', { event: 'pose' }, ({ payload }) => {
              const p = payload as Partial<BroadcastPosePayload> | undefined;
              if (!p || !p.id || p.id === selfId || !isValidRoom(p.room)) return;
              if (!admitted.has(p.id)) return;
              upsertRemotePose({ ...p, id: p.id, room: p.room });
              refreshVisibleIds(useWorldStore.getState().currentRoom, admitted);
            });
            roomChannel.on('broadcast', { event: 'emote' }, ({ payload }) => {
              applyRemoteEmote(payload as Partial<BroadcastEmotePayload> | undefined, admitted);
            });
            roomChannel.subscribe();
          };

          sendEmoteRef.current = (payload) => {
            if (!roomChannel) return;
            void roomChannel.send({ type: 'broadcast', event: 'emote', payload });
          };

          const syncPresence = () => {
            const raw = lobby.presenceState<LobbyPresenceEntry>();
            const list: LobbyPresenceEntry[] = [];
            for (const presences of Object.values(raw)) {
              for (const item of presences) {
                if (!item?.id) continue;
                list.push({
                  id: item.id,
                  name: sanitizePeerName(item.name),
                  room: isValidRoom(item.room) ? item.room : 'pelataran-pambagya',
                  joinedAt: Number(item.joinedAt) || Date.now(),
                  hasCompanion: Boolean(item.hasCompanion),
                  colorIndex: Number(item.colorIndex) || 0,
                });
              }
            }
            const decision = evaluateLobbySlot(list, selfId, MAX_ONLINE_PLAYERS, 0);
            admitted = decision.admittedIds;

            for (const id of Array.from(remotePlayersMap.keys())) {
              if (!admitted.has(id)) remotePlayersMap.delete(id);
            }

            useWorldStore.getState().setMultiplayerSnapshot({
              status: decision.status,
              transport: 'supabase',
              onlineCount: decision.activeCount,
              totalPresent: decision.totalPresent,
              queuePosition: decision.queuePosition,
            });

            if (decision.status === 'connected') {
              attachRoomChannel(useWorldStore.getState().currentRoom);
              refreshVisibleIds(useWorldStore.getState().currentRoom, admitted);
            } else {
              useWorldStore.getState().setVisibleRemoteIds([]);
            }
          };

          lobby
            .on('presence', { event: 'sync' }, syncPresence)
            .subscribe((status) => {
              if (status === 'SUBSCRIBED') {
                const self = buildSelfPayload();
                void lobby.track({
                  id: self.id,
                  name: self.name,
                  room: self.room,
                  joinedAt: self.joinedAt,
                  hasCompanion: self.hasCompanion,
                  colorIndex: self.colorIndex,
                });
              } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                useWorldStore.getState().setMultiplayerSnapshot({
                  status: 'offline',
                  transport: 'supabase',
                });
              }
            });

          const trackSelf = () => {
            const self = buildSelfPayload();
            void lobby.track({
              id: self.id,
              name: self.name,
              room: self.room,
              joinedAt: self.joinedAt,
              hasCompanion: self.hasCompanion,
              colorIndex: self.colorIndex,
            });
          };
          // Safari throttles timers & sockets in background tabs; re-announce on return and periodically
          const onVisible = () => {
            if (document.visibilityState === 'visible') trackSelf();
          };
          document.addEventListener('visibilitychange', onVisible);
          const heartbeat = window.setInterval(trackSelf, PRESENCE_HEARTBEAT_MS);

          const timer = window.setInterval(() => {
            const s = useWorldStore.getState();
            if (s.multiplayerStatus !== 'connected') return;
            if (activeRoomName !== s.currentRoom) {
              attachRoomChannel(s.currentRoom);
              const self = buildSelfPayload();
              void lobby.track({
                id: self.id,
                name: self.name,
                room: self.room,
                joinedAt: self.joinedAt,
                hasCompanion: self.hasCompanion,
                colorIndex: self.colorIndex,
              });
            }
            sweepExpiredEmotes();
            const now = Date.now();
            const p = buildSelfPayload();
            const metaChanged =
              p.room !== lastSent.room ||
              p.hasCompanion !== lastSent.comp ||
              (p.outfitId ?? '') !== lastSent.outfit ||
              (p.companionOutfitId ?? '') !== lastSent.compOutfit ||
              p.name !== lastSent.name ||
              fishingMetaKey(p.fishing ?? null) !== lastSent.fishMeta;
            const fishKey = fishingSyncKey(p.fishing ?? null);

            const interval = getAdaptiveBroadcastIntervalMs(s.visibleRemoteIds.length + 1);
            if (!metaChanged && now - lastSent.ts < interval) return;

            const moved =
              Math.hypot(p.x - lastSent.x, p.z - lastSent.z) > 0.04 ||
              metaChanged ||
              fishKey !== lastSent.fishKey ||
              now - lastSent.ts > 4000;
            if (!moved || !roomChannel) return;

            lastSent = {
              x: p.x,
              z: p.z,
              room: p.room,
              ts: now,
              comp: p.hasCompanion,
              outfit: p.outfitId ?? '',
              compOutfit: p.companionOutfitId ?? '',
              name: p.name,
              fishKey,
              fishMeta: fishingMetaKey(p.fishing ?? null),
            };
            void roomChannel.send({ type: 'broadcast', event: 'pose', payload: p });
          }, 120);

          cleanupSupabase = () => {
            sendEmoteRef.current = null;
            window.clearInterval(timer);
            window.clearInterval(heartbeat);
            document.removeEventListener('visibilitychange', onVisible);
            if (roomChannel) void client.removeChannel(roomChannel);
            void client.removeChannel(lobby);
            remotePlayersMap.clear();
          };
        })
        .catch(() => {
          useWorldStore.getState().setMultiplayerSnapshot({
            status: 'offline',
            transport: 'supabase',
          });
        });

      return () => {
        cancelled = true;
        cleanupSupabase?.();
      };
    }

    // ======================================================================
    // PATH B: Local Browser BroadcastChannel fallback (multi-tab live preview!)
    // ======================================================================
    const peersPresence = new Map<string, LobbyPresenceEntry & { lastSeen: number }>();
    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(`ferry-nurul-world-3d:${weddingSlug}`)
        : null;

    const recomputeLocal = () => {
      const now = Date.now();
      for (const [id, entry] of peersPresence.entries()) {
        if (now - entry.lastSeen > 4500) {
          peersPresence.delete(id);
          remotePlayersMap.delete(id);
        }
      }
      const self = buildSelfPayload();
      const entries: LobbyPresenceEntry[] = [
        {
          id: self.id,
          name: self.name,
          room: self.room,
          joinedAt: self.joinedAt,
          hasCompanion: self.hasCompanion,
          colorIndex: self.colorIndex,
        },
        ...Array.from(peersPresence.values()),
      ];
      const decision = evaluateLobbySlot(entries, selfId, MAX_ONLINE_PLAYERS, simulatedPlayers);
      useWorldStore.getState().setMultiplayerSnapshot({
        status: decision.status,
        transport: simulatedPlayers > 0 ? 'simulated' : 'local-tabs',
        onlineCount: decision.activeCount,
        totalPresent: decision.totalPresent,
        queuePosition: decision.queuePosition,
      });
      if (decision.status === 'connected') {
        refreshVisibleIds(useWorldStore.getState().currentRoom, decision.admittedIds);
      } else {
        useWorldStore.getState().setVisibleRemoteIds([]);
      }
    };

    const onMessage = (ev: MessageEvent<LocalTabMessage>) => {
      const msg = ev.data;
      if (!msg?.payload || msg.payload.id === selfId) return;
      if (msg.type === 'emote') {
        applyRemoteEmote(msg.payload);
        return;
      }
      const p = msg.payload;
      if (msg.type === 'leave') {
        peersPresence.delete(p.id);
        remotePlayersMap.delete(p.id);
        recomputeLocal();
        return;
      }
      if (!isValidRoom(p.room)) return;
      const now = Date.now();
      peersPresence.set(p.id, {
        id: p.id,
        name: sanitizePeerName(p.name),
        room: p.room,
        joinedAt: Number(p.joinedAt) || now,
        hasCompanion: Boolean(p.hasCompanion),
        colorIndex: Number(p.colorIndex) || 0,
        lastSeen: now,
      });
      upsertRemotePose({ ...p, id: p.id, room: p.room });
      recomputeLocal();
    };

    sendEmoteRef.current = (payload) => {
      channel?.postMessage({ type: 'emote', payload } satisfies LocalTabMessage);
    };

    channel?.addEventListener('message', onMessage);
    channel?.postMessage({ type: 'presence', payload: buildSelfPayload() } satisfies LocalTabMessage);
    recomputeLocal();

    let lastSent = {
      x: NaN,
      z: NaN,
      room: '' as string,
      ts: 0,
      comp: false,
      outfit: '',
      compOutfit: '',
      name: '',
      fishKey: 'off',
      fishMeta: 'off',
    };
    const poseTimer = window.setInterval(() => {
      sweepExpiredEmotes();
      const s = useWorldStore.getState();
      const now = Date.now();
      const p = buildSelfPayload();
      const metaChanged =
        p.room !== lastSent.room ||
        p.hasCompanion !== lastSent.comp ||
        (p.outfitId ?? '') !== lastSent.outfit ||
        (p.companionOutfitId ?? '') !== lastSent.compOutfit ||
        p.name !== lastSent.name ||
        fishingMetaKey(p.fishing ?? null) !== lastSent.fishMeta;
      const fishKey = fishingSyncKey(p.fishing ?? null);
      const interval = getAdaptiveBroadcastIntervalMs(s.visibleRemoteIds.length + 1);
      if (!metaChanged && now - lastSent.ts < interval) return;
      const moved =
        Math.hypot(p.x - lastSent.x, p.z - lastSent.z) > 0.04 ||
        metaChanged ||
        fishKey !== lastSent.fishKey ||
        now - lastSent.ts > 1800;
      if (!moved) return;
      lastSent = {
        x: p.x,
        z: p.z,
        room: p.room,
        ts: now,
        comp: p.hasCompanion,
        outfit: p.outfitId ?? '',
        compOutfit: p.companionOutfitId ?? '',
        name: p.name,
        fishKey,
        fishMeta: fishingMetaKey(p.fishing ?? null),
      };
      channel?.postMessage({ type: 'pose', payload: p } satisfies LocalTabMessage);
    }, 120);

    const pruneTimer = window.setInterval(recomputeLocal, 1800);

    const onUnload = () => {
      channel?.postMessage({ type: 'leave', payload: buildSelfPayload() } satisfies LocalTabMessage);
    };
    window.addEventListener('beforeunload', onUnload);

    return () => {
      sendEmoteRef.current = null;
      window.removeEventListener('beforeunload', onUnload);
      window.clearInterval(poseTimer);
      window.clearInterval(pruneTimer);
      onUnload();
      channel?.removeEventListener('message', onMessage);
      channel?.close();
      remotePlayersMap.clear();
    };
  }, [preferSoloMode, simulatedPlayers, retrySeq]);

  return null;
}
