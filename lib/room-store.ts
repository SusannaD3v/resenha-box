import {
  advanceDrawful,
  expireDrawfulPhase,
  rateDrawfulDrawing,
  simulateDrawfulBots,
  startDrawfulRound,
  submitDrawfulDrawing,
  submitDrawfulLie,
  submitDrawfulVote,
} from "./games/drawful";
import {
  advanceFibbage,
  expireFibbagePhase,
  initFibbageGame,
  simulateFibbageBots,
  submitFibbageLie,
  submitFibbageSecret,
  submitFibbageVote,
} from "./games/fibbage";
import {
  advancePictionary,
  choosePictionaryWord,
  expirePictionaryTurn,
  simulatePictionaryBotAction,
  startPictionaryRound,
  submitPictionaryGuess,
  updatePictionaryCanvas,
} from "./games/pictionary";
import {
  advanceQuiplash,
  expireQuiplashPhase,
  pickQuiplashBonusShotVictim,
  simulateQuiplashBots,
  startQuiplashRound,
  submitQuiplashAnswer,
  submitQuiplashVote,
} from "./games/quiplash";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { syncRemotePromptHistory } from "./prompt-engine";
import {
  compareRoomProgress,
  mergeConcurrentRoomState,
} from "./room-merge";
import { getSupabaseClient } from "./supabase";
import {
  AVATAR_OPTIONS,
  type AvatarId,
  type PictionaryDifficulty,
  type Player,
  type RoomConfig,
  type RoomState,
} from "./types";
import { resolveAvatarId } from "@/components/avatar-badge";

const STORAGE_PREFIX = "resenha-box:room:";
const ACTIVE_PLAYER_PREFIX = "resenha-box:player:";
const CHANNEL_NAME = "resenha-box-sync";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // avoids O and I

const MOCK_BOT_ROSTER: Array<{ name: string; avatar: AvatarId }> = [
  { name: "Bia", avatar: "martini" },
  { name: "Léo", avatar: "fogo" },
  { name: "Gabi", avatar: "hello-kitty" },
  { name: "Rafa", avatar: "latao-skol" },
  { name: "Duda", avatar: "caveira-oculos" },
  { name: "Caio", avatar: "bola-8" },
  { name: "Vini", avatar: "pica-pau" },
  { name: "Mari", avatar: "sonic" },
  { name: "Téo", avatar: "alien" },
];

type RoomListener = (state: RoomState | null) => void;

const listeners = new Map<string, Set<RoomListener>>();
const remoteChannels = new Map<string, RealtimeChannel>();
const inFlightPushes = new Set<string>();
const dirtyPushes = new Set<string>();
let broadcastChannel: BroadcastChannel | null = null;

function persistLocalRoom(state: RoomState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${state.code}`,
      JSON.stringify(state)
    );
  } catch {
    // ignore storage quota errors
  }
}

function applyRemoteRoom(remote: RoomState): RoomState {
  const code = remote.code.toUpperCase();
  const normalized: RoomState = { ...remote, code };
  const local = loadRoom(code);

  if (local) {
    // Always reconcile concurrent submissions & phase progress so:
    // 1) Two players submitting at the same time never overwrite each other
    // 2) Delayed/out-of-order realtime events NEVER regress a phase (e.g. reveal -> voting)
    const { state: merged, needsRePush, changedLocal } =
      mergeConcurrentRoomState(local, normalized);

    if (changedLocal) {
      persistLocalRoom(merged);
      notifyListeners(code, merged);
    }

    if (needsRePush) {
      schedulePushToSupabase(code);
    }

    return merged;
  }

  persistLocalRoom(normalized);
  notifyListeners(code, normalized);
  return normalized;
}

function schedulePushToSupabase(code: string): void {
  const normalized = code.toUpperCase();
  if (!getSupabaseClient()) return;

  dirtyPushes.add(normalized);
  if (inFlightPushes.has(normalized)) {
    // Current in-flight loop will automatically pick up the latest local state
    // on its next iteration, coalescing intermediate snapshots and avoiding stale writes.
    return;
  }

  void flushPushToSupabase(normalized);
}

async function flushPushToSupabase(code: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  inFlightPushes.add(code);
  try {
    while (dirtyPushes.has(code)) {
      dirtyPushes.delete(code);

      const snapshot = loadRoom(code);
      if (!snapshot) break;

      try {
        // Read-Merge-Write: fetch latest remote state before upserting so we never
        // overwrite another player's answer/lie/vote or a phase transition.
        const { data } = await supabase
          .from("rooms")
          .select("state")
          .eq("code", code)
          .maybeSingle();

        // Re-read local state AFTER the async SELECT so any action dispatched
        // while the SELECT was in-flight is never reverted by a stale snapshot!
        const latestLocal = loadRoom(code) ?? snapshot;

        let toWrite = latestLocal;
        let shouldUpsert = true;

        if (data?.state) {
          const remoteState = { ...(data.state as RoomState), code };
          const { state: merged, needsRePush, changedLocal } =
            mergeConcurrentRoomState(latestLocal, remoteState);

          if (changedLocal) {
            persistLocalRoom(merged);
            notifyListeners(code, merged);
          }
          toWrite = merged;

          // Skip redundant upsert if remote already contains everything local has
          if (!needsRePush) {
            const prog = compareRoomProgress(latestLocal, remoteState);
            if (prog < 0) {
              shouldUpsert = false;
            } else if (
              prog === 0 &&
              remoteState.updatedAt >= latestLocal.updatedAt
            ) {
              shouldUpsert = false;
            }
          }
        }

        if (shouldUpsert) {
          const finalStamped: RoomState = {
            ...toWrite,
            code,
            updatedAt: Math.max(toWrite.updatedAt, Date.now()),
          };

          await supabase.from("rooms").upsert(
            {
              code: finalStamped.code,
              state: finalStamped,
              updated_at: new Date(finalStamped.updatedAt).toISOString(),
            },
            { onConflict: "code" }
          );

          // Only update stored timestamp if local state did NOT advance while
          // the upsert was in-flight (never overwrite a newer local phase!).
          const afterUpsertLocal = loadRoom(code);
          if (
            !dirtyPushes.has(code) &&
            (!afterUpsertLocal ||
              compareRoomProgress(afterUpsertLocal, finalStamped) <= 0)
          ) {
            persistLocalRoom(finalStamped);
          }
        }
      } catch {
        // Keep local state resilient if offline
      }
    }
  } finally {
    inFlightPushes.delete(code);
  }
}

export async function fetchRoomRemote(code: string): Promise<RoomState | null> {
  const normalized = code.toUpperCase();
  if (normalized === "0000") return null;
  const supabase = getSupabaseClient();
  if (!supabase) return loadRoom(normalized);

  try {
    const { data, error } = await supabase
      .from("rooms")
      .select("state")
      .eq("code", normalized)
      .maybeSingle();

    if (error || !data?.state) {
      return loadRoom(normalized);
    }
    return applyRemoteRoom(data.state as RoomState);
  } catch {
    return loadRoom(normalized);
  }
}

function ensureRemoteChannel(code: string) {
  const normalized = code.toUpperCase();
  if (remoteChannels.has(normalized)) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const channel = supabase
    .channel(`room:${normalized}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "rooms",
        filter: `code=eq.${normalized}`,
      },
      (payload) => {
        const nextRow = payload.new as { state?: RoomState } | null;
        if (nextRow?.state) {
          applyRemoteRoom(nextRow.state);
        }
      }
    )
    .subscribe();

  remoteChannels.set(normalized, channel);
}

function cleanupRemoteChannelIfUnused(code: string) {
  const normalized = code.toUpperCase();
  const set = listeners.get(normalized);
  if (set && set.size > 0) return;

  const channel = remoteChannels.get(normalized);
  if (channel) {
    const supabase = getSupabaseClient();
    supabase?.removeChannel(channel);
    remoteChannels.delete(normalized);
  }
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    broadcastChannel.onmessage = (event: MessageEvent<{ code?: string }>) => {
      const code = event.data?.code?.toUpperCase();
      if (code) {
        notifyListeners(code, loadRoom(code));
      }
    };
  }
  return broadcastChannel;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key && event.key.startsWith(STORAGE_PREFIX)) {
      const code = event.key.slice(STORAGE_PREFIX.length).toUpperCase();
      notifyListeners(code, loadRoom(code));
    }
  });
}

function notifyListeners(code: string, state: RoomState | null) {
  const set = listeners.get(code.toUpperCase());
  if (!set) return;
  set.forEach((fn) => fn(state));
}

export function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function loadRoom(code: string): RoomState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      `${STORAGE_PREFIX}${code.toUpperCase()}`
    );
    if (!raw) return null;
    return JSON.parse(raw) as RoomState;
  } catch {
    return null;
  }
}

export function saveRoom(state: RoomState): RoomState {
  const code = state.code.toUpperCase();
  const prev = loadRoom(code);
  const stamped: RoomState = {
    ...state,
    code,
    updatedAt: Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1),
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        `${STORAGE_PREFIX}${stamped.code}`,
        JSON.stringify(stamped)
      );
    } catch {
      // ignore storage quota errors
    }
    getChannel()?.postMessage({ code: stamped.code });
  }
  notifyListeners(stamped.code, stamped);
  schedulePushToSupabase(stamped.code);
  return stamped;
}

export function subscribeRoom(code: string, listener: RoomListener): () => void {
  const normalized = code.toUpperCase();
  getChannel();
  let set = listeners.get(normalized);
  if (!set) {
    set = new Set();
    listeners.set(normalized, set);
  }
  set.add(listener);
  ensureRemoteChannel(normalized);
  void syncRemotePromptHistory();

  return () => {
    set?.delete(listener);
    cleanupRemoteChannelIfUnused(normalized);
  };
}

export function getSavedPlayerId(code: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(
    `${ACTIVE_PLAYER_PREFIX}${code.toUpperCase()}`
  );
}

export function setSavedPlayerId(code: string, playerId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    `${ACTIVE_PLAYER_PREFIX}${code.toUpperCase()}`,
    playerId
  );
}

export function getTakenAvatars(
  players: Player[],
  excludePlayerId?: string
): Set<AvatarId> {
  return new Set(
    players
      .filter((p) => p.id !== excludePlayerId)
      .map((p) => resolveAvatarId(p.avatar))
  );
}

export function pickAvailableAvatar(
  players: Player[],
  preferred: AvatarId,
  excludePlayerId?: string
): AvatarId {
  const taken = getTakenAvatars(players, excludePlayerId);
  const resolvedPreferred = resolveAvatarId(preferred);
  if (!taken.has(resolvedPreferred)) return resolvedPreferred;
  const free = AVATAR_OPTIONS.find((opt) => !taken.has(opt.id));
  return free ? free.id : resolvedPreferred;
}

export function createRoom(params: {
  hostName: string;
  hostAvatar: AvatarId;
  config: RoomConfig;
  seedMockBots?: boolean;
  seedBotCount?: number;
}): { room: RoomState; hostId: string } {
  const code = generateRoomCode();
  const hostId = `p-host-${Date.now().toString(36)}`;
  const host: Player = {
    id: hostId,
    name: params.hostName.trim() || "Host",
    avatar: resolveAvatarId(params.hostAvatar),
    isHost: true,
    isBot: false,
    score: 0,
    lastRoundDelta: 0,
    connected: true,
  };

  const players: Player[] = [host];

  // Seed mock bots so the MVP has players ready to test immediately
  if (params.seedMockBots !== false) {
    const count = Math.min(
      MOCK_BOT_ROSTER.length,
      Math.max(1, params.seedBotCount ?? 3)
    );
    for (let i = 0; i < count; i++) {
      const bot = MOCK_BOT_ROSTER[i];
      players.push({
        id: `p-bot-${i + 1}`,
        name: bot.name,
        avatar: pickAvailableAvatar(players, bot.avatar),
        isHost: false,
        isBot: true,
        score: 0,
        lastRoundDelta: 0,
        connected: true,
      });
    }
  }

  const room: RoomState = {
    code,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    matchGeneration: 0,
    status: "lobby",
    config: {
      ...params.config,
      rounds: Math.max(1, params.config.rounds),
    },
    players,
    currentRound: 1,
    usedPromptIds: [],
    drinkPenalties: [],
  };

  saveRoom(room);
  setSavedPlayerId(code, hostId);
  void syncRemotePromptHistory();
  return { room, hostId };
}

export function joinRoom(
  code: string,
  name: string,
  avatar: AvatarId
): { room: RoomState; playerId: string } | null {
  const existing = loadRoom(code);
  if (!existing) return null;
  if (existing.status !== "lobby" || existing.players.length >= 10) return null;

  const trimmed = name.trim() || `Jogador ${existing.players.length + 1}`;
  const playerId = `p-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;

  const newPlayer: Player = {
    id: playerId,
    name: trimmed,
    avatar: pickAvailableAvatar(existing.players, avatar),
    isHost: false,
    isBot: false,
    score: 0,
    lastRoundDelta: 0,
    connected: true,
  };

  const updated = saveRoom({
    ...existing,
    players: [...existing.players, newPlayer],
  });
  setSavedPlayerId(code, playerId);
  return { room: updated, playerId };
}

export async function joinRoomAsync(
  code: string,
  name: string,
  avatar: AvatarId
): Promise<
  | { ok: true; room: RoomState; playerId: string }
  | { ok: false; reason: "not-found" | "started" | "full" }
> {
  const existing = await fetchRoomRemote(code);
  if (!existing) return { ok: false, reason: "not-found" };
  if (existing.status !== "lobby") return { ok: false, reason: "started" };
  if (existing.players.length >= 10) return { ok: false, reason: "full" };

  const joined = joinRoom(existing.code, name, avatar);
  if (!joined) return { ok: false, reason: "not-found" };
  return { ok: true, room: joined.room, playerId: joined.playerId };
}

export function addMockBot(code: string): RoomState | null {
  const room = loadRoom(code);
  if (!room || room.status !== "lobby" || room.players.length >= 10) return room;

  const usedNames = new Set(room.players.map((p) => p.name));
  const candidate =
    MOCK_BOT_ROSTER.find((b) => !usedNames.has(b.name)) ?? {
      name: `Bot ${room.players.length + 1}`,
      avatar: "cifrao" as AvatarId,
    };

  const bot: Player = {
    id: `p-bot-${Date.now().toString(36)}`,
    name: candidate.name,
    avatar: pickAvailableAvatar(room.players, candidate.avatar),
    isHost: false,
    isBot: true,
    score: 0,
    lastRoundDelta: 0,
    connected: true,
  };

  return saveRoom({
    ...room,
    players: [...room.players, bot],
  });
}

export function removePlayer(code: string, playerId: string): RoomState | null {
  const room = loadRoom(code);
  if (!room || room.status !== "lobby") return room;
  const target = room.players.find((p) => p.id === playerId);
  if (!target || target.isHost) return room;

  return saveRoom({
    ...room,
    players: room.players.filter((p) => p.id !== playerId),
  });
}

export function updateRoomConfig(
  code: string,
  partial: Partial<RoomConfig>
): RoomState | null {
  const room = loadRoom(code);
  if (!room) return null;

  const nextConfig: RoomConfig = {
    ...room.config,
    ...partial,
  };
  if (nextConfig.rounds < 2) nextConfig.rounds = 2;

  return saveRoom({
    ...room,
    config: nextConfig,
  });
}

export function updatePlayerProfile(
  code: string,
  playerId: string,
  updates: { name?: string; avatar?: AvatarId }
): RoomState | null {
  const room = loadRoom(code);
  if (!room) return null;

  const taken = getTakenAvatars(room.players, playerId);
  const nextAvatar =
    updates.avatar && !taken.has(resolveAvatarId(updates.avatar))
      ? resolveAvatarId(updates.avatar)
      : undefined;

  return saveRoom({
    ...room,
    players: room.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            name:
              updates.name !== undefined
                ? updates.name.trim() || p.name
                : p.name,
            avatar: nextAvatar ?? p.avatar,
          }
        : p
    ),
  });
}

export function startGame(code: string): RoomState | null {
  const room = loadRoom(code);
  if (!room || room.players.length < 4) return room;

  const base: RoomState = {
    ...room,
    matchGeneration: (room.matchGeneration ?? 0) + 1,
    status: "playing",
    currentRound: 1,
    usedPromptIds: room.usedPromptIds ?? [],
    drinkPenalties: [],
    players: room.players.map((p) => ({ ...p, score: 0, lastRoundDelta: 0 })),
    quiplash: undefined,
    fibbage: undefined,
    drawful: undefined,
    pictionary: undefined,
  };

  let started: RoomState;
  switch (base.config.gameId) {
    case "quiplash":
      started = startQuiplashRound(base);
      break;
    case "fibbage":
      started = initFibbageGame(base);
      break;
    case "drawful":
      started = startDrawfulRound(base);
      break;
    case "pictionary":
      started = startPictionaryRound(base);
      break;
  }

  return saveRoom(started);
}

/**
 * Temporary dev helper: spawns a Fibbage room directly in the "awards" ceremony
 * with realistic sample stats so you can preview all 5 illustrated awards on TV immediately.
 */
export function createFibbageAwardsPreviewRoom(): RoomState {
  const { room } = createRoom({
    hostName: "Você",
    hostAvatar: "fogo",
    seedMockBots: true,
    seedBotCount: 7,
    config: {
      gameId: "fibbage",
      rounds: 2,
      intensity: "acido",
      category: "o-tema-e-voce",
      drinkMode: true,
      displayMode: "stage-tv",
    },
  });

  const [p0, p1, p2, p3, p4] = room.players;
  const scoredPlayers = room.players.map((p, idx) => ({
    ...p,
    score: [5500, 4500, 3500, 3000, 2500, 2000, 1500, 1000][idx] ?? 1000,
    lastRoundDelta: idx === 0 ? 1500 : idx === 1 ? 1000 : 0,
  }));

  return saveRoom({
    ...room,
    status: "playing",
    currentRound: 2,
    players: scoredPlayers,
    fibbage: {
      phase: "awards",
      secrets: [],
      turnIndex: 7,
      totalTurnsInRound: 8,
      currentPrompt: "A maior mentira que Bia contou pra fugir de um date:",
      currentTruth: "Fingi que meu cachorro comeu meu carregador",
      subjectPlayerId: p1?.id ?? null,
      lies: {},
      options: [],
      votes: {},
      turnPoints: {},
      stats: {
        fooledCount: { [p0.id]: 6, [p1.id]: 3, [p2.id]: 2 },
        gotFooledCount: { [p2.id]: 5, [p3.id]: 3 },
        truthCount: { [p1.id]: 5, [p0.id]: 4 },
        shotsCount: { [p4.id]: 4, [p3.id]: 2 },
        bestBluff: {
          text: "Fingi que era testemunha de Jeová no date",
          authorIds: [p0.id],
          victimsCount: 4,
        },
      },
      isDoubleRound: true,
      phaseEndsAt: null,
      phaseDurationSec: 0,
    },
  });
}

export function returnToLobby(code: string): RoomState | null {
  const room = loadRoom(code);
  if (!room) return null;

  return saveRoom({
    ...room,
    matchGeneration: (room.matchGeneration ?? 0) + 1,
    status: "lobby",
    currentRound: 1,
    usedPromptIds: room.usedPromptIds ?? [],
    drinkPenalties: [],
    players: room.players.map((p) => ({ ...p, score: 0, lastRoundDelta: 0 })),
    quiplash: undefined,
    fibbage: undefined,
    drawful: undefined,
    pictionary: undefined,
  });
}

export type GameAction =
  | { type: "quiplash:answer"; playerId: string; duelId: string; answer: string }
  | { type: "quiplash:vote"; voterId: string; choice: "A" | "B" }
  | {
      type: "quiplash:advance";
      expectedPhase?: string;
      expectedRound?: number;
      expectedDuelIndex?: number;
    }
  | {
      type: "quiplash:timeout";
      expectedPhase?: string;
      expectedRound?: number;
      expectedDuelIndex?: number;
    }
  | { type: "quiplash:pick-shot-victim"; victimId: string }
  | { type: "fibbage:secret"; playerId: string; answer: string }
  | { type: "fibbage:lie"; playerId: string; lie: string }
  | { type: "fibbage:vote"; voterId: string; optionId: string }
  | {
      type: "fibbage:timeout";
      expectedPhase?: string;
      expectedRound?: number;
      expectedTurnIndex?: number;
    }
  | {
      type: "fibbage:advance";
      expectedPhase?: string;
      expectedRound?: number;
      expectedTurnIndex?: number;
    }
  | { type: "drawful:draw"; artistId: string; imageDataUrl: string }
  | { type: "drawful:lie"; playerId: string; title: string }
  | { type: "drawful:vote"; voterId: string; optionId: string }
  | {
      type: "drawful:rate";
      playerId: string;
      drawingId: string;
      rating: "like" | "dislike";
    }
  | {
      type: "drawful:timeout";
      expectedPhase?: string;
      expectedRound?: number;
      expectedDrawingIndex?: number;
    }
  | {
      type: "drawful:advance";
      expectedPhase?: string;
      expectedRound?: number;
      expectedDrawingIndex?: number;
    }
  | { type: "pictionary:choose"; drawerId: string; difficulty: PictionaryDifficulty }
  | { type: "pictionary:canvas"; drawerId: string; canvasDataUrl: string }
  | { type: "pictionary:guess"; playerId: string; text: string }
  | { type: "pictionary:timeout" }
  | { type: "pictionary:advance" }
  | { type: "bots:simulate"; excludePlayerId?: string };

export function dispatchGameAction(code: string, action: GameAction): RoomState | null {
  const room = loadRoom(code);
  if (!room) return null;

  let next = room;
  switch (action.type) {
    case "quiplash:answer":
      next = submitQuiplashAnswer(room, action.playerId, action.duelId, action.answer);
      break;
    case "quiplash:vote":
      next = submitQuiplashVote(room, action.voterId, action.choice);
      break;
    case "quiplash:advance":
      next = advanceQuiplash(room, {
        expectedPhase: action.expectedPhase,
        expectedRound: action.expectedRound,
        expectedDuelIndex: action.expectedDuelIndex,
      });
      break;
    case "quiplash:timeout":
      next = expireQuiplashPhase(room, {
        expectedPhase: action.expectedPhase,
        expectedRound: action.expectedRound,
        expectedDuelIndex: action.expectedDuelIndex,
      });
      break;
    case "quiplash:pick-shot-victim":
      next = pickQuiplashBonusShotVictim(room, action.victimId);
      break;
    case "fibbage:secret":
      next = submitFibbageSecret(room, action.playerId, action.answer);
      break;
    case "fibbage:lie":
      next = submitFibbageLie(room, action.playerId, action.lie);
      break;
    case "fibbage:vote":
      next = submitFibbageVote(room, action.voterId, action.optionId);
      break;
    case "fibbage:timeout":
      next = expireFibbagePhase(room, {
        expectedPhase: action.expectedPhase,
        expectedRound: action.expectedRound,
        expectedTurnIndex: action.expectedTurnIndex,
      });
      break;
    case "fibbage:advance":
      next = advanceFibbage(room, {
        expectedPhase: action.expectedPhase,
        expectedRound: action.expectedRound,
        expectedTurnIndex: action.expectedTurnIndex,
      });
      break;
    case "drawful:draw":
      next = submitDrawfulDrawing(room, action.artistId, action.imageDataUrl);
      break;
    case "drawful:lie":
      next = submitDrawfulLie(room, action.playerId, action.title);
      break;
    case "drawful:vote":
      next = submitDrawfulVote(room, action.voterId, action.optionId);
      break;
    case "drawful:rate":
      next = rateDrawfulDrawing(
        room,
        action.playerId,
        action.drawingId,
        action.rating
      );
      break;
    case "drawful:timeout":
      next = expireDrawfulPhase(room, {
        expectedPhase: action.expectedPhase,
        expectedRound: action.expectedRound,
        expectedDrawingIndex: action.expectedDrawingIndex,
      });
      break;
    case "drawful:advance":
      next = advanceDrawful(room, {
        expectedPhase: action.expectedPhase,
        expectedRound: action.expectedRound,
        expectedDrawingIndex: action.expectedDrawingIndex,
      });
      break;
    case "pictionary:choose":
      next = choosePictionaryWord(room, action.drawerId, action.difficulty);
      break;
    case "pictionary:canvas":
      next = updatePictionaryCanvas(room, action.drawerId, action.canvasDataUrl);
      break;
    case "pictionary:guess":
      next = submitPictionaryGuess(room, action.playerId, action.text);
      break;
    case "pictionary:timeout":
      next = expirePictionaryTurn(room);
      break;
    case "pictionary:advance":
      next = advancePictionary(room);
      break;
    case "bots:simulate":
      if (room.config.gameId === "quiplash")
        next = simulateQuiplashBots(room, action.excludePlayerId);
      else if (room.config.gameId === "fibbage")
        next = simulateFibbageBots(room, action.excludePlayerId);
      else if (room.config.gameId === "drawful")
        next = simulateDrawfulBots(room, action.excludePlayerId);
      else if (room.config.gameId === "pictionary")
        next = simulatePictionaryBotAction(room);
      break;
  }

  if (next === room) return room;
  return saveRoom(next);
}
