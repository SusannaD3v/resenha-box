"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Flame, Sparkles, Trophy, Zap } from "lucide-react";
import {
  QUIPLASH_ANSWER_DURATION_SEC,
  QUIPLASH_VOTE_DURATION_SEC,
} from "@/lib/games/quiplash";
import type { GameAction } from "@/lib/room-store";
import {
  playPhaseStart,
  playQuiplashStrike,
  playScoreDing,
  playWhoosh,
  preloadAwardSfx,
  startElevatorMusic,
  stopAwardSfx,
  stopElevatorMusic,
} from "@/lib/sound-fx";
import { getIntensityLabel, type Player, type RoomState } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";
import { ShotGlassIcon } from "../../ui/shot-glass-icon";
import { FibbageDrinkScreen } from "../fibbage/fibbage-drink-screen";
import { FibbageReactionOverlay } from "../fibbage/fibbage-reactions";
import { FibbageScoreboard } from "../fibbage/fibbage-scoreboard";
import {
  FibbageAudioUnlockBanner,
  FibbageSoundToggle,
  FibbageTimerBar,
} from "../fibbage/fibbage-shell";

interface QuiplashStageTVProps {
  room: RoomState;
  dispatch: (action: GameAction) => void;
}

const BULB_COUNT = 14;

// 6 jagged polygon shards that literally slice the losing card into exploding pieces on QUIPLASH!
const SHATTER_SHARDS = [
  {
    clip: "polygon(0% 0%, 54% 0%, 46% 48%, 0% 54%)",
    x: -170,
    y: -115,
    rot: -44,
    delay: 0.04,
  },
  {
    clip: "polygon(54% 0%, 100% 0%, 100% 46%, 46% 48%)",
    x: 185,
    y: -120,
    rot: 48,
    delay: 0.03,
  },
  {
    clip: "polygon(0% 54%, 46% 48%, 34% 100%, 0% 100%)",
    x: -195,
    y: 165,
    rot: -62,
    delay: 0.06,
  },
  {
    clip: "polygon(46% 48%, 100% 46%, 100% 100%, 66% 100%)",
    x: 200,
    y: 175,
    rot: 58,
    delay: 0.05,
  },
  {
    clip: "polygon(46% 48%, 66% 100%, 34% 100%)",
    x: -15,
    y: 230,
    rot: -26,
    delay: 0.07,
  },
  {
    clip: "polygon(36% 18%, 68% 22%, 58% 66%, 28% 60%)",
    x: 45,
    y: -165,
    rot: 74,
    delay: 0.02,
  },
] as const;

function MarqueeBulbs() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-between px-4 py-1.5"
    >
      {Array.from({ length: BULB_COUNT }).map((_, i) => (
        <motion.span
          key={i}
          animate={{ opacity: [0.35, 1, 0.35] }}
          transition={{
            duration: 1.6,
            repeat: Infinity,
            delay: (i % 2) * 0.8,
            ease: "easeInOut",
          }}
          className="h-2.5 w-2.5 rounded-full bg-[#ffb703] shadow-[0_0_10px_#ffb703]"
        />
      ))}
    </div>
  );
}

function LiveVoterStrip({
  players,
  votedIds,
  duelistIds,
}: {
  players: Player[];
  votedIds: Set<string>;
  duelistIds: Set<string>;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
      {players.map((p) => {
        const isDuelist = duelistIds.has(p.id);
        const hasVoted = votedIds.has(p.id);

        return (
          <motion.div
            key={p.id}
            animate={hasVoted ? { y: [0, -6, 0] } : undefined}
            transition={{ duration: 0.35 }}
            className={`relative flex items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2 transition-all ${
              isDuelist
                ? "border-[#ffb703] bg-[#ffb703]/20 text-[#ffb703]"
                : hasVoted
                  ? "border-[#00e5c3] bg-[#00e5c3]/20 text-[#fff6e5] shadow-[0_0_16px_rgba(0,229,195,0.28)]"
                  : "border-[#fff6e5]/15 bg-[#14172b]/80 text-zinc-400 opacity-45 grayscale"
            }`}
          >
            <AvatarBadge avatar={p.avatar} size="sm" />
            <span className="text-base font-black tracking-tight max-w-28 truncate">
              {p.name}
            </span>
            {isDuelist ? (
              <span className="rounded-md bg-[#ffb703] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#10132a]">
                DUELO
              </span>
            ) : hasVoted ? (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00e5c3] text-[#10132a]">
                <Check className="h-3.5 w-3.5 stroke-[3.2]" />
              </span>
            ) : (
              <span className="text-xs font-black tracking-widest opacity-60 animate-pulse">
                •••
              </span>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

export function QuiplashStageTV({ room, dispatch }: QuiplashStageTVProps) {
  const q = room.quiplash;
  const lastPhaseKeyRef = useRef<string | null>(null);
  const lastDuelKeyRef = useRef<string | null>(null);
  const [revealedVotesCount, setRevealedVotesCount] = useState(0);
  const [quiplashStage, setQuiplashStage] = useState<
    "idle" | "striking" | "centered"
  >("idle");

  const activeDuel = q ? q.duels[q.activeDuelIndex] : undefined;
  const activeDuelId = activeDuel?.id ?? null;
  const activeUnanimousWinner = activeDuel?.pointsAwarded?.unanimousWinner;

  // Ordered list of voter reveals (Side A voters then Side B voters) for snappy one-by-one reveal
  const orderedVoteSteps = useMemo(() => {
    if (!activeDuel) return [];
    const entries = Object.entries(activeDuel.votes);
    const sideA = entries.filter(([, c]) => c === "A").map(([id]) => id);
    const sideB = entries.filter(([, c]) => c === "B").map(([id]) => id);
    return [...sideA, ...sideB];
  }, [activeDuel]);

  const revealFinished =
    q?.phase === "duel-reveal" &&
    revealedVotesCount >= orderedVoteSteps.length;

  useEffect(() => {
    preloadAwardSfx();
    return () => {
      stopAwardSfx();
    };
  }, []);

  // One-by-one fast voter reveal with whoosh sound on each vote + QUIPLASH lightning shatter
  // Uses primitive deps (activeDuelId) so room syncs never restart the reveal animation or SFX
  useEffect(() => {
    if (!q || q.phase !== "duel-reveal" || !activeDuelId) {
      setRevealedVotesCount(0);
      setQuiplashStage("idle");
      return;
    }

    setRevealedVotesCount(0);
    setQuiplashStage("idle");
    const total = orderedVoteSteps.length;
    const timers: number[] = [];

    if (total === 0) {
      timers.push(
        window.setTimeout(() => {
          playScoreDing();
        }, 180)
      );
      return () => {
        timers.forEach((t) => window.clearTimeout(t));
        stopAwardSfx();
      };
    }

    const STEP_MS = 270;
    for (let i = 0; i < total; i++) {
      timers.push(
        window.setTimeout(() => {
          playWhoosh();
          setRevealedVotesCount(i + 1);
        }, 220 + i * STEP_MS)
      );
    }

    const finishAt = 220 + total * STEP_MS + 140;
    timers.push(
      window.setTimeout(() => {
        if (activeUnanimousWinner) {
          playQuiplashStrike();
          setQuiplashStage("striking");
        } else {
          playScoreDing();
        }
      }, finishAt)
    );

    if (activeUnanimousWinner) {
      timers.push(
        window.setTimeout(() => {
          setQuiplashStage("centered");
        }, finishAt + 680)
      );
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      stopAwardSfx();
    };
  }, [q?.phase, q?.activeDuelIndex, room.currentRound, activeDuelId, activeUnanimousWinner, orderedVoteSteps.length]);

  // Keep background lounge music playing continuously throughout the Quiplash match
  useEffect(() => {
    startElevatorMusic();
    return () => {
      stopElevatorMusic();
    };
  }, []);

  // Phase transition SFX (duel-reveal SFX is timed with the one-by-one vote sequence above)
  useEffect(() => {
    if (!q) return;
    const phaseKey = `${room.currentRound}-${q.activeDuelIndex}-${q.phase}`;
    if (lastPhaseKeyRef.current === phaseKey) return;
    const hadPrevious = lastPhaseKeyRef.current !== null;
    lastPhaseKeyRef.current = phaseKey;

    if (q.phase === "answering") {
      if (hadPrevious) playPhaseStart();
    } else if (q.phase === "voting") {
      const duelKey = `${room.currentRound}-${q.activeDuelIndex}`;
      if (lastDuelKeyRef.current !== duelKey) {
        lastDuelKeyRef.current = duelKey;
        playWhoosh();
      }
    } else if (q.phase === "round-scoreboard") {
      playPhaseStart();
    }
  }, [q, room.currentRound]);

  if (!q) return null;

  // Player answering completion map
  const playerAnswerStats = room.players.map((p) => {
    const myDuels = q.duels.filter(
      (d) => d.playerAId === p.id || d.playerBId === p.id
    );
    const done = myDuels.filter((d) =>
      d.playerAId === p.id ? d.answerA !== null : d.answerB !== null
    ).length;
    return {
      player: p,
      done,
      total: myDuels.length,
      ready: myDuels.length > 0 && done >= myDuels.length,
    };
  });
  const readyPlayersCount = playerAnswerStats.filter((s) => s.ready).length;

  return (
    <main className="min-h-dvh w-full flex flex-col justify-between px-6 py-4 lg:px-12 lg:py-6">
      <FibbageReactionOverlay roomCode={room.code} stageMode />
      <div className="mx-auto w-full max-w-[1440px] flex-1 flex flex-col gap-5">
        {/* Studio Top Bar */}
        <header className="flex items-center justify-between gap-4 rounded-2xl border-2 border-[#fff6e5]/20 bg-[#171b3a]/90 px-5 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-3.5">
            <div className="inline-flex items-center gap-2 -rotate-1 rounded-xl border-[3px] border-[#10132a] bg-gradient-to-r from-[#ffb703] to-[#ffd166] px-4 py-1.5 text-2xl font-black uppercase tracking-tight text-[#10132a] shadow-[4px_4px_0_#ff4d6d]">
              <Zap className="h-5 w-5 fill-[#10132a]" />
              QUIPLASH
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
              <span className="rounded-lg border border-[#fff6e5]/20 bg-[#10132a]/80 px-3 py-1 text-[#fff6e5]">
                {getIntensityLabel(room.config.gameId, room.config.intensity)}
              </span>
              <span className="rounded-lg border border-[#fff6e5]/20 bg-[#10132a]/80 px-3 py-1 text-[#fff6e5] tabular-nums">
                Rodada {room.currentRound}/{room.config.rounds}
              </span>
              {(q.phase === "voting" || q.phase === "duel-reveal") && (
                <span className="rounded-lg border-2 border-[#10132a] bg-[#ff4d6d] px-3 py-1 font-black text-[#fff6e5] shadow-[2px_2px_0_#10132a] tabular-nums">
                  Duelo {q.activeDuelIndex + 1}/{q.duels.length}
                </span>
              )}
              {q.isDoubleRound && (
                <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#10132a] bg-[#ffb703] px-3 py-1 font-black text-[#10132a]">
                  <Flame className="h-3.5 w-3.5 fill-[#ff4d6d] text-[#ff4d6d]" />
                  2x
                </span>
              )}
              {room.config.drinkMode && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#ffb703]/50 bg-[#ffb703]/15 px-3 py-1 text-[#ffb703]">
                  <ShotGlassIcon className="h-4 w-4" /> Modo Shot
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <FibbageAudioUnlockBanner />
            <FibbageSoundToggle scope="stage" />
          </div>
        </header>

        {/* Main Studio Viewport */}
        <div className="flex-1 flex flex-col justify-center gap-5">
          {/* 1. ANSWERING */}
          {q.phase === "answering" && (
            <div className="flex flex-col gap-6">
              <FibbageTimerBar
                phaseEndsAt={q.timerEndsAt ?? null}
                phaseDurationSec={
                  q.timerDurationSec ?? QUIPLASH_ANSWER_DURATION_SEC
                }
                onExpire={() =>
                  dispatch({
                    type: "quiplash:timeout",
                    expectedPhase: "answering",
                    expectedRound: room.currentRound,
                  })
                }
                label={`PRONTOS (${readyPlayersCount}/${room.players.length})`}
                size="lg"
              />

              <div className="rounded-3xl border-[3px] border-[#ffb703] bg-[#1a1f44]/95 shadow-[0_14px_40px_rgba(0,0,0,0.5)] overflow-hidden">
                <MarqueeBulbs />
                <div className="px-8 py-6 text-center flex flex-col items-center gap-2.5">
                  <span className="inline-block -rotate-1 rounded-lg border-2 border-[#10132a] bg-[#00e5c3] px-3.5 py-0.5 text-xs font-black uppercase tracking-[0.2em] text-[#10132a]">
                    OLHEM PRO CELULAR
                  </span>
                  <h2 className="font-display text-4xl lg:text-5xl font-black tracking-tight text-[#fff6e5]">
                    Mandem suas melhores respostas!
                  </h2>
                </div>
                <MarqueeBulbs />
              </div>

              <div
                className={`grid gap-4 ${
                  room.players.length <= 4
                    ? "grid-cols-2 lg:grid-cols-4"
                    : room.players.length <= 6
                      ? "grid-cols-3"
                      : room.players.length <= 8
                        ? "grid-cols-4"
                        : "grid-cols-5"
                }`}
              >
                {playerAnswerStats.map(({ player: p, done, total, ready }) => (
                  <motion.div
                    key={p.id}
                    animate={ready ? { scale: [1, 1.05, 1] } : undefined}
                    transition={{ duration: 0.35 }}
                    className={`relative flex flex-col items-center justify-center gap-3 rounded-3xl border-[3px] p-5 text-center transition-all duration-300 ${
                      ready
                        ? "border-[#00e5c3] bg-[#1d2247] text-[#fff6e5] shadow-[0_0_24px_rgba(0,229,195,0.28)]"
                        : "border-[#fff6e5]/15 bg-[#14172b]/80 text-zinc-400 opacity-50 grayscale"
                    }`}
                  >
                    <AvatarBadge avatar={p.avatar} size="xl" />
                    <p className="text-xl lg:text-2xl font-black tracking-tight truncate w-full">
                      {p.name}
                    </p>
                    {ready ? (
                      <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#10132a] bg-[#00e5c3] px-3 py-0.5 text-xs font-black uppercase tracking-wider text-[#10132a]">
                        <Check className="h-3.5 w-3.5 stroke-[3.2]" />
                        Pronto!
                      </span>
                    ) : (
                      <span className="text-xs font-black uppercase tracking-widest text-zinc-400 animate-pulse tabular-nums">
                        {done > 0 ? `${done}/${total}` : "Escrevendo..."}
                      </span>
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* 2. VOTING & DUEL REVEAL */}
          {(q.phase === "voting" || q.phase === "duel-reveal") &&
            activeDuel &&
            (() => {
              const playerA = room.players.find(
                (p) => p.id === activeDuel.playerAId
              );
              const playerB = room.players.find(
                (p) => p.id === activeDuel.playerBId
              );
              const votesA = Object.values(activeDuel.votes).filter(
                (v) => v === "A"
              ).length;
              const votesB = Object.values(activeDuel.votes).filter(
                (v) => v === "B"
              ).length;
              const eligibleVoters = room.players.filter(
                (p) =>
                  p.id !== activeDuel.playerAId && p.id !== activeDuel.playerBId
              );
              const votedIds = new Set(Object.keys(activeDuel.votes));
              const duelistIds = new Set([
                activeDuel.playerAId,
                activeDuel.playerBId,
              ]);
              const isReveal = q.phase === "duel-reveal";
              const ptsA = activeDuel.pointsAwarded?.playerA ?? 0;
              const ptsB = activeDuel.pointsAwarded?.playerB ?? 0;
              const winnerSide: "A" | "B" | "tie" | null = !isReveal
                ? null
                : ptsA > ptsB
                  ? "A"
                  : ptsB > ptsA
                    ? "B"
                    : "tie";

              return (
                <div className="flex flex-col gap-5">
                  {q.phase === "voting" && (
                    <FibbageTimerBar
                      phaseEndsAt={q.timerEndsAt ?? null}
                      phaseDurationSec={
                        q.timerDurationSec ?? QUIPLASH_VOTE_DURATION_SEC
                      }
                      onExpire={() =>
                        dispatch({
                          type: "quiplash:timeout",
                          expectedPhase: "voting",
                          expectedRound: room.currentRound,
                          expectedDuelIndex: q.activeDuelIndex,
                        })
                      }
                      label={`VOTAÇÃO (${votedIds.size} DE ${eligibleVoters.length} VOTARAM)`}
                      size="lg"
                    />
                  )}

                  {/* Dramatic Prompt Header */}
                  <motion.div
                    key={activeDuel.id}
                    initial={{ opacity: 0, y: 12, rotate: -0.6 }}
                    animate={{ opacity: 1, y: 0, rotate: -0.3 }}
                    transition={{ type: "spring", stiffness: 320, damping: 24 }}
                    className="rounded-3xl border-[3px] border-[#10132a] bg-[#fff6e5] px-8 py-6 text-center text-[#10132a]"
                    style={{
                      boxShadow: isReveal
                        ? "7px 7px 0 #00e5c3"
                        : "7px 7px 0 #ffb703",
                    }}
                  >
                    <h2 className="font-display text-3xl lg:text-4xl font-black leading-tight tracking-tight">
                      {activeDuel.prompt}
                    </h2>
                  </motion.div>

                  {/* 1v1 Answer Cards (losing card is struck by lightning & obliterated on QUIPLASH!) */}
                  <div
                    className={`grid gap-6 items-stretch ${
                      quiplashStage === "centered"
                        ? "grid-cols-1 max-w-3xl mx-auto w-full"
                        : "grid-cols-1 md:grid-cols-2"
                    }`}
                  >
                    <AnimatePresence mode="popLayout">
                      {(["A", "B"] as const).map((side, idx) => {
                        const text =
                          side === "A" ? activeDuel.answerA : activeDuel.answerB;
                        const author = side === "A" ? playerA : playerB;
                        const revealedIds = new Set(
                          orderedVoteSteps.slice(0, revealedVotesCount)
                        );
                        const votersForSide = Object.entries(activeDuel.votes)
                          .filter(
                            ([voterId, choice]) =>
                              choice === side && revealedIds.has(voterId)
                          )
                          .map(([voterId]) =>
                            room.players.find((p) => p.id === voterId)
                          )
                          .filter((p): p is Player => Boolean(p));
                        const votes = isReveal ? votersForSide.length : 0;
                        const pts = side === "A" ? ptsA : ptsB;
                        const isUnanimous =
                          revealFinished &&
                          activeDuel.pointsAwarded?.unanimousWinner === side;
                        const isWinner = revealFinished && winnerSide === side;
                        const isLoser =
                          revealFinished &&
                          winnerSide !== null &&
                          winnerSide !== "tie" &&
                          !isWinner;
                        const isBeingStruck =
                          isLoser &&
                          Boolean(activeDuel.pointsAwarded?.unanimousWinner) &&
                          quiplashStage === "striking";
                        const isObliterated =
                          isLoser &&
                          Boolean(activeDuel.pointsAwarded?.unanimousWinner) &&
                          quiplashStage === "centered";

                        if (isObliterated) return null;

                        if (isBeingStruck) {
                          return (
                            <motion.div
                              key={`${activeDuel.id}-${side}`}
                              className="relative min-h-[260px] overflow-visible select-none"
                              animate={{ x: [0, -14, 14, -10, 10, 0] }}
                              transition={{ duration: 0.22 }}
                            >
                              {/* 6 jagged fractured pieces of the actual losing card exploding outward! */}
                              {SHATTER_SHARDS.map((shard, sIdx) => (
                                <motion.div
                                  key={sIdx}
                                  initial={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                                  animate={{
                                    x: shard.x,
                                    y: shard.y,
                                    rotate: shard.rot,
                                    scale: 0.72,
                                    opacity: [1, 1, 0.85, 0],
                                  }}
                                  transition={{
                                    duration: 0.64,
                                    delay: shard.delay,
                                    ease: [0.22, 1, 0.36, 1],
                                  }}
                                  style={{ clipPath: shard.clip }}
                                  className="absolute inset-0 flex flex-col justify-between gap-6 rounded-3xl border-[3px] border-[#ffb703] bg-[#2a1536] p-8 shadow-[0_0_24px_rgba(255,183,3,0.45)]"
                                >
                                  <p className="font-display text-3xl lg:text-4xl font-black leading-snug text-[#fff6e5]/85 [overflow-wrap:anywhere] py-2">
                                    &ldquo;{text}&rdquo;
                                  </p>
                                  {author && (
                                    <div className="flex items-center gap-3 border-t-2 border-[#ffb703]/30 pt-5 opacity-75">
                                      <AvatarBadge avatar={author.avatar} size="lg" />
                                      <span className="font-display text-2xl font-black text-[#fff6e5] truncate">
                                        {author.name}
                                      </span>
                                    </div>
                                  )}
                                </motion.div>
                              ))}

                              {/* Blinding impact shockwave + branched lightning bolt from the sky */}
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible"
                              >
                                <motion.div
                                  initial={{ scale: 0.2, opacity: 0.95 }}
                                  animate={{ scale: 2.2, opacity: 0 }}
                                  transition={{ duration: 0.5, ease: "easeOut" }}
                                  className="absolute h-44 w-44 rounded-full border-[6px] border-[#ffb703] bg-[#fff6e5]/45 shadow-[0_0_60px_#ffb703]"
                                />
                                <motion.svg
                                  viewBox="0 0 180 340"
                                  initial={{ y: -140, opacity: 1, scaleY: 1.25 }}
                                  animate={{ y: 0, opacity: [1, 1, 0.9, 0], scaleY: 1 }}
                                  transition={{ duration: 0.52 }}
                                  className="absolute -top-44 h-[420px] w-56 drop-shadow-[0_0_32px_#ffb703]"
                                >
                                  {/* Main jagged lightning bolt */}
                                  <polygon
                                    points="102,0 44,148 86,148 52,336 146,126 100,126 136,0"
                                    fill="#fff6e5"
                                    stroke="#ffb703"
                                    strokeWidth="7"
                                    strokeLinejoin="round"
                                  />
                                  {/* Side electric branch */}
                                  <polyline
                                    points="86,148 18,210 42,248"
                                    fill="none"
                                    stroke="#00e5c3"
                                    strokeWidth="6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <polyline
                                    points="100,126 164,194 148,236"
                                    fill="none"
                                    stroke="#ffb703"
                                    strokeWidth="5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </motion.svg>
                              </div>
                            </motion.div>
                          );
                        }

                        return (
                          <motion.div
                            key={`${activeDuel.id}-${side}`}
                            layout
                            initial={{
                              opacity: 0,
                              x: idx === 0 ? -36 : 36,
                              scale: 0.94,
                            }}
                            animate={{
                              opacity: isLoser ? 0.58 : 1,
                              x: 0,
                              scale:
                                isUnanimous && quiplashStage === "centered"
                                  ? 1.03
                                  : isWinner
                                    ? 1.02
                                    : 1,
                              rotate: 0,
                            }}
                            exit={{
                              opacity: 0,
                              scale: 0.3,
                              transition: { duration: 0.2 },
                            }}
                            transition={{
                              layout: {
                                type: "spring",
                                stiffness: 250,
                                damping: 21,
                              },
                              delay: idx * 0.08,
                              type: "spring",
                              stiffness: 280,
                              damping: 22,
                            }}
                            className={`relative overflow-visible flex flex-col justify-between gap-6 rounded-3xl border-[3px] p-8 transition-colors ${
                              isUnanimous
                                ? "border-[#ffb703] bg-gradient-to-br from-[#2a1746] to-[#171b3a] shadow-[0_0_48px_rgba(255,183,3,0.5),7px_7px_0_#ff4d6d]"
                                : isWinner
                                  ? "border-[#00e5c3] bg-[#1d2247] shadow-[0_0_28px_rgba(0,229,195,0.28),6px_6px_0_#00e5c3]"
                                  : "border-[#10132a] bg-[#171b3a] shadow-[6px_6px_0_#000]"
                            }`}
                          >

                            {/* Winner / QUIPLASH Stamp (no A/B badges) */}
                            {(isUnanimous || isWinner) && (
                              <div className="flex items-center justify-end">
                                {isUnanimous ? (
                                  <motion.span
                                    initial={{ scale: 0, rotate: -12 }}
                                    animate={{ scale: 1, rotate: 2 }}
                                    transition={{
                                      type: "spring",
                                      stiffness: 420,
                                      damping: 16,
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#10132a] bg-gradient-to-r from-[#ffb703] to-[#ff4d6d] px-4 py-1.5 text-base font-black uppercase tracking-wider text-[#10132a] shadow-[0_0_24px_rgba(255,183,3,0.7),3px_3px_0_#10132a]"
                                  >
                                    <Sparkles className="h-4 w-4" />
                                    QUIPLASH!
                                  </motion.span>
                                ) : (
                                  <motion.span
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ delay: 0.1, type: "spring" }}
                                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#10132a] bg-[#00e5c3] px-3 py-1 text-xs font-black uppercase tracking-wider text-[#10132a]"
                                  >
                                    <Trophy className="h-3.5 w-3.5" />
                                    Venceu o duelo
                                  </motion.span>
                                )}
                              </div>
                            )}

                            {/* Answer Quote */}
                            <p className="font-display text-3xl lg:text-4xl font-black leading-snug text-[#fff6e5] [overflow-wrap:anywhere] py-2">
                              &ldquo;{text}&rdquo;
                            </p>

                            {/* Reveal Voters + Author + Points */}
                            {isReveal && author ? (
                              <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.12 }}
                                className="flex flex-col gap-4 border-t-2 border-[#fff6e5]/15 pt-5"
                              >
                                {votersForSide.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-2">
                                    {votersForSide.map((voter) => (
                                      <motion.div
                                        key={voter.id}
                                        initial={{ scale: 0, y: 12 }}
                                        animate={{ scale: 1, y: 0 }}
                                        transition={{
                                          type: "spring",
                                          stiffness: 420,
                                          damping: 18,
                                        }}
                                        className="inline-flex items-center gap-2 rounded-xl border-2 border-[#10132a] bg-[#fff6e5] px-2.5 py-1 text-[#10132a] shadow-[3px_3px_0_#10132a]"
                                      >
                                        <AvatarBadge avatar={voter.avatar} size="sm" />
                                        <span className="text-sm font-black max-w-28 truncate">
                                          {voter.name}
                                        </span>
                                      </motion.div>
                                    ))}
                                  </div>
                                )}

                                <div className="flex items-center justify-between gap-4">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <AvatarBadge avatar={author.avatar} size="lg" />
                                    <span className="font-display text-2xl font-black text-[#fff6e5] truncate">
                                      {author.name}
                                    </span>
                                  </div>

                                  <div className="text-right shrink-0">
                                    {revealFinished && (
                                      <motion.p
                                        initial={{ scale: 0.7, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        className="font-mono tabular-nums text-3xl font-black text-[#ffb703]"
                                      >
                                        +{pts.toLocaleString("pt-BR")} pts
                                      </motion.p>
                                    )}
                                    <p className="text-sm font-bold text-[#fff6e5]/75 tabular-nums">
                                      {votes}{" "}
                                      {votes === 1 ? "voto" : "votos"}
                                    </p>
                                  </div>
                                </div>
                              </motion.div>
                            ) : (
                              <div className="border-t border-[#fff6e5]/10 pt-3 text-xs font-black uppercase tracking-[0.2em] text-[#fff6e5]/40">
                                Vote no celular
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>

                  {q.phase === "voting" && (
                    <LiveVoterStrip
                      players={room.players}
                      votedIds={votedIds}
                      duelistIds={duelistIds}
                    />
                  )}
                </div>
              );
            })()}

          {/* 3. DRINK PENALTY (MODO SHOT — QUEM PERDEU O DUELO + BÔNUS QUIPLASH!) */}
          {q.phase === "drink-penalty" && (() => {
            const bonus = q.pendingBonusShot;
            const bonusWinner = bonus
              ? room.players.find((p) => p.id === bonus.winnerId)
              : null;
            const subtitle = bonus
              ? "Zero votos. Nem umzinho por pena — vira o shot pra ver se a graça volta!"
              : "Perdeu o duelo na votação — vira o shot!";

            return (
              <FibbageDrinkScreen
                players={room.players}
                drinkPenalties={room.drinkPenalties}
                stageMode
                subtitle={subtitle}
                showReasons={Boolean(bonus)}
                footer={
                  bonus && !bonus.chosenVictimId && bonusWinner ? (
                    <div className="mx-auto max-w-2xl rounded-2xl border-2 border-[#ffb703] bg-[#0e1026]/85 px-6 py-4 text-center shadow-[4px_4px_0_#ff4d6d]">
                      <p className="font-display text-2xl font-black text-[#ffb703]">
                        QUIPLASH! {bonusWinner.name} escolhe mais alguém pra beber
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#fff6e5]/75">
                        Só não vale escolher quem já perdeu o duelo — o host registra no celular.
                      </p>
                    </div>
                  ) : null
                }
              />
            );
          })()}

          {/* 4. ROUND SCOREBOARD & GAME OVER */}
          {(q.phase === "round-scoreboard" || q.phase === "game-over") && (
            <FibbageScoreboard
              players={room.players}
              drinkMode={room.config.drinkMode}
              drinkPenalties={room.drinkPenalties}
              shotsCount={q.shotsCount}
              isFinal={q.phase === "game-over"}
              stageMode
            />
          )}
        </div>
      </div>
    </main>
  );
}
