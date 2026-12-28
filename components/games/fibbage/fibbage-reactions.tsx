"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  REACTION_OPTIONS,
  sendLiveReaction,
  subscribeLiveReactions,
  type LiveReactionEvent,
  type ReactionId,
} from "@/lib/reaction-bus";
import { playPop } from "@/lib/sound-fx";
import type { Player } from "@/lib/types";

interface FloatingReaction extends LiveReactionEvent {
  leftPct: number;
  driftX: number;
}

export function FibbageReactionOverlay({
  roomCode,
  stageMode = false,
}: {
  roomCode: string;
  stageMode?: boolean;
}) {
  const [items, setItems] = useState<FloatingReaction[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timers = new Set<number>();
    const unsubscribe = subscribeLiveReactions(roomCode, (event) => {
      if (seenIdsRef.current.has(event.id)) return;
      seenIdsRef.current.add(event.id);
      if (seenIdsRef.current.size > 100) {
        const first = seenIdsRef.current.values().next().value;
        if (first) seenIdsRef.current.delete(first);
      }

      const floating: FloatingReaction = {
        ...event,
        leftPct: 12 + Math.random() * 76,
        driftX: (Math.random() - 0.5) * (stageMode ? 90 : 48),
      };

      setItems((prev) => [...prev.slice(-18), floating]);

      const tid = window.setTimeout(() => {
        timers.delete(tid);
        setItems((prev) => prev.filter((it) => it.id !== event.id));
      }, 2700);
      timers.add(tid);
    });

    return () => {
      unsubscribe();
      for (const tid of timers) window.clearTimeout(tid);
      timers.clear();
    };
  }, [roomCode, stageMode]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <AnimatePresence>
        {items.map((item) => (
          <motion.div
            key={item.id}
            initial={{ y: 40, x: 0, scale: 0.4, opacity: 0 }}
            animate={{
              y: stageMode ? -460 : -320,
              x: [0, item.driftX * 0.5, item.driftX],
              scale: [0.4, 1.25, 1],
              opacity: [0, 1, 1, 0],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.5, ease: "easeOut" }}
            className="absolute bottom-8 flex flex-col items-center gap-1"
            style={{ left: `${item.leftPct}%` }}
          >
            <span
              className={`leading-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)] ${
                stageMode ? "text-6xl" : "text-4xl"
              }`}
            >
              {item.emoji}
            </span>
            <span
              className={`rounded-full border border-[#10132a] bg-[#171b3a]/90 px-2.5 py-0.5 font-black text-[#fff6e5] shadow-md ${
                stageMode ? "text-sm" : "text-[10px]"
              }`}
            >
              {item.playerName}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function FibbageReactionBar({
  roomCode,
  player,
}: {
  roomCode: string;
  player: Player;
}) {
  const lastSentRef = useRef(0);
  const pulseTimerRef = useRef<number | null>(null);
  const [pulseId, setPulseId] = useState<ReactionId | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const handleReact = (reactionId: ReactionId) => {
    const now = Date.now();
    if (now - lastSentRef.current < 320) return;
    lastSentRef.current = now;

    playPop();
    setPulseId(reactionId);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setPulseId(null);
      pulseTimerRef.current = null;
    }, 180);

    sendLiveReaction({
      roomCode,
      reactionId,
      playerName: player.name,
      playerAvatar: player.avatar,
    });
  };

  return (
    <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
      {REACTION_OPTIONS.map((opt) => {
        const active = pulseId === opt.id;
        return (
          <motion.button
            key={opt.id}
            type="button"
            aria-label={opt.label}
            title={opt.label}
            animate={active ? { scale: [1, 1.25, 1] } : undefined}
            transition={{ duration: 0.18 }}
            onClick={() => handleReact(opt.id)}
            className="flex h-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-3xl transition hover:bg-white/[0.12] active:scale-90"
          >
            {opt.emoji}
          </motion.button>
        );
      })}
    </div>
  );
}
