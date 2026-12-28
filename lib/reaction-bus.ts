import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "./supabase";
import type { AvatarId } from "./types";

export type ReactionId =
  | "laugh"
  | "angry"
  | "cry"
  | "wtf"
  | "middle-finger"
  | "clown";

export interface ReactionOption {
  id: ReactionId;
  emoji: string;
  label: string;
}

export const REACTION_OPTIONS: ReactionOption[] = [
  { id: "laugh", emoji: "😂", label: "Risada" },
  { id: "angry", emoji: "😡", label: "Raiva" },
  { id: "cry", emoji: "😭", label: "Choro" },
  { id: "wtf", emoji: "❓", label: "Não entendi" },
  { id: "middle-finger", emoji: "🖕", label: "Xingamento" },
  { id: "clown", emoji: "🤡", label: "Palhaço" },
];

export interface LiveReactionEvent {
  id: string;
  roomCode: string;
  reactionId: ReactionId;
  emoji: string;
  playerName: string;
  playerAvatar: AvatarId;
  at: number;
}

const CHANNEL_NAME = "resenha-box-reactions";
const STORAGE_KEY_PREFIX = "resenha-box:reaction:";

type ReactionListener = (event: LiveReactionEvent) => void;

const listeners = new Map<string, Set<ReactionListener>>();
const remoteReactionChannels = new Map<string, RealtimeChannel>();
const seenReactionIds = new Set<string>();
let channel: BroadcastChannel | null = null;
let storageBound = false;

function dispatchToLocal(event: LiveReactionEvent) {
  if (seenReactionIds.has(event.id)) return;
  seenReactionIds.add(event.id);
  if (seenReactionIds.size > 200) {
    const first = seenReactionIds.values().next().value;
    if (first) seenReactionIds.delete(first);
  }

  const code = event.roomCode.toUpperCase();
  const set = listeners.get(code);
  if (!set) return;
  set.forEach((fn) => fn(event));
}

function ensureLocalTransport() {
  if (typeof window === "undefined") return;
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (msg: MessageEvent<LiveReactionEvent>) => {
      if (msg.data?.roomCode && msg.data?.id) {
        dispatchToLocal(msg.data);
      }
    };
  }
  if (!storageBound) {
    storageBound = true;
    window.addEventListener("storage", (ev) => {
      if (!ev.key || !ev.key.startsWith(STORAGE_KEY_PREFIX) || !ev.newValue) {
        return;
      }
      try {
        const parsed = JSON.parse(ev.newValue) as LiveReactionEvent;
        if (parsed?.roomCode && parsed?.id) {
          dispatchToLocal(parsed);
        }
      } catch {
        // ignore malformed storage events
      }
    });
  }
}

function ensureRemoteReactionChannel(code: string): RealtimeChannel | null {
  const normalized = code.toUpperCase();
  const existing = remoteReactionChannels.get(normalized);
  if (existing) return existing;

  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const ch = supabase
    .channel(`reactions:${normalized}`, {
      config: { broadcast: { self: false } },
    })
    .on("broadcast", { event: "reaction" }, ({ payload }) => {
      const ev = payload as LiveReactionEvent | undefined;
      if (ev?.roomCode && ev?.id) {
        dispatchToLocal(ev);
      }
    })
    .subscribe();

  remoteReactionChannels.set(normalized, ch);
  return ch;
}

export function sendLiveReaction(params: {
  roomCode: string;
  reactionId: ReactionId;
  playerName: string;
  playerAvatar: AvatarId;
}): void {
  if (typeof window === "undefined") return;
  ensureLocalTransport();

  const option = REACTION_OPTIONS.find((r) => r.id === params.reactionId);
  if (!option) return;

  const code = params.roomCode.toUpperCase();
  const event: LiveReactionEvent = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    roomCode: code,
    reactionId: option.id,
    emoji: option.emoji,
    playerName: params.playerName,
    playerAvatar: params.playerAvatar,
    at: Date.now(),
  };

  dispatchToLocal(event);
  channel?.postMessage(event);

  const remoteCh = ensureRemoteReactionChannel(code);
  if (remoteCh) {
    void remoteCh.send({
      type: "broadcast",
      event: "reaction",
      payload: event,
    });
  }

  try {
    window.localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${event.roomCode}`,
      JSON.stringify(event)
    );
  } catch {
    // ignore quota errors
  }
}

export function subscribeLiveReactions(
  roomCode: string,
  listener: ReactionListener
): () => void {
  const code = roomCode.toUpperCase();
  ensureLocalTransport();
  ensureRemoteReactionChannel(code);

  let set = listeners.get(code);
  if (!set) {
    set = new Set();
    listeners.set(code, set);
  }
  set.add(listener);

  return () => {
    set?.delete(listener);
    if (!set || set.size === 0) {
      const ch = remoteReactionChannels.get(code);
      if (ch) {
        getSupabaseClient()?.removeChannel(ch);
        remoteReactionChannels.delete(code);
      }
    }
  };
}
