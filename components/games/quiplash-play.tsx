"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  RotateCcw,
  Send,
  Sparkles,
  Tv,
} from "lucide-react";
import {
  normalizeQuiplashText,
  QUIPLASH_ANSWER_DURATION_SEC,
  QUIPLASH_VOTE_DURATION_SEC,
} from "@/lib/games/quiplash";
import type { GameAction } from "@/lib/room-store";
import { returnToLobby, startGame } from "@/lib/room-store";
import {
  playError,
  playPhaseStart,
  playPop,
  playQuiplashStrike,
  playScoreDing,
  playWhoosh,
  preloadAwardSfx,
  startElevatorMusic,
  stopAwardSfx,
  stopElevatorMusic,
} from "@/lib/sound-fx";
import type { Player, RoomState } from "@/lib/types";
import { AvatarBadge } from "../avatar-badge";
import { FibbageDrinkScreen } from "./fibbage/fibbage-drink-screen";
import {
  FibbageReactionBar,
  FibbageReactionOverlay,
} from "./fibbage/fibbage-reactions";
import { FibbageScoreboard } from "./fibbage/fibbage-scoreboard";
import {
  FibbageAudioUnlockBanner,
  FibbageTimerBar,
} from "./fibbage/fibbage-shell";

interface Props {
  room: RoomState;
  player: Player;
  dispatch: (action: GameAction) => void;
}

export function QuiplashPlay({ room, player, dispatch }: Props) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [revealedVotesCount, setRevealedVotesCount] = useState(0);
  const [quiplashStage, setQuiplashStage] = useState<
    "idle" | "striking" | "centered"
  >("idle");
  const q = room.quiplash;
  const isTvMode = room.config.displayMode === "stage-tv";
  const hasBots = room.players.some((p) => p.isBot);
  const errorTimerRef = useRef<number | null>(null);
  const lastPhaseKeyRef = useRef<string | null>(null);
  const lastDuelKeyRef = useRef<string | null>(null);

  const activeDuel = q ? q.duels[q.activeDuelIndex] : undefined;
  const activeDuelId = activeDuel?.id ?? null;
  const activeUnanimousWinner = activeDuel?.pointsAwarded?.unanimousWinner;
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

  // One-by-one fast voter reveal with whoosh sound (mobile-only mode) + QUIPLASH lightning shatter
  // Uses primitive deps (activeDuelId) so room syncs never restart the reveal animation or SFX
  useEffect(() => {
    if (isTvMode || !q || q.phase !== "duel-reveal" || !activeDuelId) {
      setRevealedVotesCount(0);
      setQuiplashStage("idle");
      return;
    }

    setRevealedVotesCount(0);
    setQuiplashStage("idle");
    const total = orderedVoteSteps.length;
    const timers: number[] = [];

    if (total === 0) {
      timers.push(window.setTimeout(() => playScoreDing(), 180));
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
  }, [isTvMode, q?.phase, q?.activeDuelIndex, room.currentRound, activeDuelId, activeUnanimousWinner, orderedVoteSteps.length]);

  const triggerError = useCallback((msg: string) => {
    playError();
    setFormError(msg);
    if (errorTimerRef.current) {
      window.clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = window.setTimeout(() => {
      setFormError(null);
      errorTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        window.clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  // Clear inline error when phase, round, duel or player changes
  useEffect(() => {
    setFormError(null);
  }, [room.currentRound, q?.phase, q?.activeDuelIndex, player.id]);

  // Keep background lounge music playing continuously in mobile-only mode throughout Quiplash
  useEffect(() => {
    if (!isTvMode) {
      startElevatorMusic();
    } else {
      stopElevatorMusic();
    }
    return () => {
      stopElevatorMusic();
    };
  }, [isTvMode]);

  // Phase transition & reveal SFX (gated automatically by configureAudioChannel in stage-tv mode)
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

  const handleAnsweringTimeout = useCallback(() => {
    dispatch({
      type: "quiplash:timeout",
      expectedPhase: "answering",
      expectedRound: room.currentRound,
    });
  }, [dispatch, room.currentRound]);

  const handleVotingTimeout = useCallback(() => {
    if (!q) return;
    dispatch({
      type: "quiplash:timeout",
      expectedPhase: "voting",
      expectedRound: room.currentRound,
      expectedDuelIndex: q.activeDuelIndex,
    });
  }, [dispatch, q, room.currentRound]);

  if (!q) return null;

  // 1. ANSWERING PHASE
  if (q.phase === "answering") {
    const myDuels = q.duels.filter(
      (d) => d.playerAId === player.id || d.playerBId === player.id
    );
    const pendingDuels = myDuels.filter((d) =>
      d.playerAId === player.id ? d.answerA === null : d.answerB === null
    );
    const totalPendingAll = q.duels.reduce(
      (acc, d) =>
        acc + (d.answerA === null ? 1 : 0) + (d.answerB === null ? 1 : 0),
      0
    );

    const currentDuel = pendingDuels[0] ?? null;
    const currentStep = myDuels.length - pendingDuels.length + 1;
    const currentText = currentDuel ? (drafts[currentDuel.id] ?? "") : "";

    const submitCurrentAnswer = () => {
      if (!currentDuel) return;
      if (!currentText.trim() || !normalizeQuiplashText(currentText)) {
        triggerError("Digite pelo menos uma letra ou número!");
        return;
      }
      playPop();
      setFormError(null);
      dispatch({
        type: "quiplash:answer",
        playerId: player.id,
        duelId: currentDuel.id,
        answer: currentText,
      });
      setDrafts((prev) => ({ ...prev, [currentDuel.id]: "" }));
    };

    return (
      <div className="flex flex-col gap-4 pb-20">
        {!isTvMode && <FibbageReactionOverlay roomCode={room.code} />}
        {!isTvMode && <FibbageAudioUnlockBanner compact />}

        {q.isDoubleRound && (
          <div className="flex items-center justify-center gap-2 rounded-xl border-2 border-[#090b1a] bg-[#ffb703] px-4 py-2 text-xs font-extrabold text-[#0e1026] shadow-[3px_3px_0_#ff4d6d]">
            <Flame className="h-4 w-4 fill-[#ff4d6d] text-[#ff4d6d]" />
            Rodada Final • Pontuação 2x
          </div>
        )}

        <FibbageTimerBar
          phaseEndsAt={q.timerEndsAt ?? null}
          phaseDurationSec={q.timerDurationSec ?? QUIPLASH_ANSWER_DURATION_SEC}
          onExpire={handleAnsweringTimeout}
          label="TEMPO PARA RESPONDER"
        />

        {!currentDuel ? (
          <>
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-3 shadow-[5px_5px_0_#00e5c3]"
            >
              <CheckCircle2 className="h-10 w-10 text-[#00e5c3]" />
              <p className="font-display text-xl font-extrabold text-[#fff6e5]">
                Respostas enviadas!
              </p>
              <p className="text-sm font-medium text-[#fff6e5]/70">
                Faltam {totalPendingAll}{" "}
                {totalPendingAll === 1 ? "resposta" : "respostas"} na mesa.
              </p>
              {hasBots && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "bots:simulate" })}
                  className="box-btn mt-1 rounded-xl border-2 border-[#090b1a] bg-[#212650] px-4 py-2 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
                >
                  Simular respostas dos bots
                </button>
              )}
            </motion.div>
            <FibbageReactionBar roomCode={room.code} player={player} />
          </>
        ) : (
          <AnimatePresence mode="wait">
            <motion.form
              key={currentDuel.id}
              initial={{ opacity: 0, x: 24 }}
              animate={
                formError
                  ? { opacity: 1, x: [0, -10, 10, -8, 8, -4, 4, 0] }
                  : { opacity: 1, x: 0 }
              }
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: formError ? 0.4 : 0.22, ease: "easeOut" }}
              onSubmit={(e) => {
                e.preventDefault();
                submitCurrentAnswer();
              }}
              className="flex flex-col gap-3"
            >
              <div className="box-paper rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="inline-block rounded-md border-2 border-[#090b1a] bg-[#ffb703] px-2.5 py-0.5 text-xs font-extrabold text-[#0e1026]">
                    Pergunta {currentStep} de {myDuels.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {myDuels.map((d, i) => (
                      <span
                        key={d.id}
                        className={`h-2 w-6 rounded-full border border-[#090b1a] ${
                          i < currentStep - 1
                            ? "bg-[#00e5c3]"
                            : i === currentStep - 1
                              ? "bg-[#ff4d6d]"
                              : "bg-[#0e1026]/20"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="font-display text-xl font-extrabold leading-snug text-[#0e1026]">
                  {currentDuel.prompt}
                </p>
              </div>

              <AnimatePresence>
                {formError && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex items-center gap-2 rounded-2xl border-2 border-[#10132a] bg-[#ff4d6d] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#10132a] shadow-[4px_4px_0_#ffb703]"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {formError}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="relative">
                <textarea
                  key={`input-${currentDuel.id}`}
                  autoFocus
                  rows={3}
                  maxLength={120}
                  value={currentText}
                  onChange={(e) => {
                    setDrafts((prev) => ({
                      ...prev,
                      [currentDuel.id]: e.target.value,
                    }));
                    if (formError) setFormError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submitCurrentAnswer();
                    }
                  }}
                  placeholder="Manda sua resposta..."
                  className="w-full rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] px-4 py-3.5 pb-8 text-base font-bold text-[#fff6e5] placeholder:text-[#fff6e5]/40 shadow-[4px_4px_0_#090b1a] outline-none focus:border-[#ffb703] resize-none"
                />
                <span className="pointer-events-none absolute right-3.5 bottom-2.5 font-mono text-[11px] font-bold text-[#fff6e5]/45 tabular-nums">
                  {currentText.length}/120
                </span>
              </div>

              <button
                type="submit"
                disabled={!currentText.trim()}
                className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-4 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d] disabled:opacity-40"
              >
                <Send className="h-4 w-4 stroke-[2.6]" />
                Enviar
              </button>
            </motion.form>
          </AnimatePresence>
        )}
      </div>
    );
  }

  // 2. VOTING & DUEL REVEAL
  if (q.phase === "voting" || q.phase === "duel-reveal") {
    const duel = q.duels[q.activeDuelIndex];
    if (!duel) return null;

    const isDuelist =
      player.id === duel.playerAId || player.id === duel.playerBId;
    const myVote = duel.votes[player.id];
    const playerA = room.players.find((p) => p.id === duel.playerAId);
    const playerB = room.players.find((p) => p.id === duel.playerBId);
    const votesA = Object.values(duel.votes).filter((v) => v === "A").length;
    const votesB = Object.values(duel.votes).filter((v) => v === "B").length;
    const eligibleVoters = room.players.filter(
      (p) => p.id !== duel.playerAId && p.id !== duel.playerBId
    ).length;
    const votedCount = Object.keys(duel.votes).length;

    // In stage-tv mode during duel-reveal, keep phone clean and direct eyes to TV + reactions
    if (q.phase === "duel-reveal" && isTvMode) {
      return (
        <div className="flex flex-col gap-4 pb-20">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
            <Tv className="h-8 w-8 text-zinc-400" />
            <p className="text-lg font-bold tracking-tight text-zinc-200">
              Olhe pra TV
            </p>
          </div>

          <FibbageReactionBar roomCode={room.code} player={player} />

          {player.isHost ? (
            <button
              type="button"
              onClick={() => {
                playPop();
                dispatch({
                  type: "quiplash:advance",
                  expectedPhase: "duel-reveal",
                  expectedRound: room.currentRound,
                  expectedDuelIndex: q.activeDuelIndex,
                });
              }}
              className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#090b1a] bg-[#ffb703] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[4px_4px_0_#090b1a]"
            >
              {room.config.drinkMode && room.drinkPenalties.length > 0
                ? "Hora do Shot!"
                : q.activeDuelIndex + 1 < q.duels.length
                  ? "Próximo duelo"
                  : "Ver placar"}
              <ArrowRight className="h-5 w-5 stroke-[2.6]" />
            </button>
          ) : (
            <div className="rounded-2xl border-2 border-[#10132a] bg-[#171b3a] px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-[#fff6e5]/70">
              Aguardando o host...
            </div>
          )}
        </div>
      );
    }

    // Duelists never see voting options on their phone
    if (q.phase === "voting" && isDuelist) {
      return (
        <div className="flex flex-col gap-4 pb-20">
          {!isTvMode && <FibbageReactionOverlay roomCode={room.code} />}
          {!isTvMode && <FibbageAudioUnlockBanner compact />}

          <FibbageTimerBar
            phaseEndsAt={q.timerEndsAt ?? null}
            phaseDurationSec={q.timerDurationSec ?? QUIPLASH_VOTE_DURATION_SEC}
            onExpire={handleVotingTimeout}
            label={`VOTAÇÃO (${votedCount}/${eligibleVoters})`}
          />

          <div className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-2.5 shadow-[5px_5px_0_#ffb703]">
            <Sparkles className="h-9 w-9 text-[#ffb703]" />
            <p className="font-display text-xl font-extrabold text-[#fff6e5]">
              Você está neste duelo!
            </p>
            <p className="text-sm font-medium text-[#fff6e5]/70">
              {isTvMode
                ? "Olhe pra TV e torça pelos votos."
                : "Torça pelos votos da mesa!"}
            </p>
          </div>

          <FibbageReactionBar roomCode={room.code} player={player} />

          {hasBots && (
            <button
              type="button"
              onClick={() => dispatch({ type: "bots:simulate" })}
              className="box-btn rounded-xl border-2 border-[#090b1a] bg-[#212650] py-3 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
            >
              Simular votos dos bots
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4 pb-20">
        {!isTvMode && <FibbageReactionOverlay roomCode={room.code} />}
        {!isTvMode && <FibbageAudioUnlockBanner compact />}

        {q.phase === "voting" && (
          <FibbageTimerBar
            phaseEndsAt={q.timerEndsAt ?? null}
            phaseDurationSec={q.timerDurationSec ?? QUIPLASH_VOTE_DURATION_SEC}
            onExpire={handleVotingTimeout}
            label={`VOTAÇÃO (${votedCount}/${eligibleVoters})`}
          />
        )}

        <div
          className="box-paper rounded-2xl p-5 text-center"
          style={{ boxShadow: "6px 6px 0 #ffb703" }}
        >
          {q.phase === "voting" && (
            <span className="inline-block rounded-md border-2 border-[#090b1a] bg-[#ff4d6d] px-2.5 py-0.5 text-xs font-extrabold text-[#0e1026] mb-2.5">
              Duelo {q.activeDuelIndex + 1} de {q.duels.length}
              {q.isDoubleRound ? " • 2x" : ""}
            </span>
          )}
          <p className="font-display text-xl font-extrabold text-[#0e1026] leading-snug">
            {duel.prompt}
          </p>
        </div>

        <AnimatePresence mode="popLayout">
          {(["A", "B"] as const).map((side) => {
            const text = side === "A" ? duel.answerA : duel.answerB;
            const author = side === "A" ? playerA : playerB;
            const revealedIds = new Set(
              orderedVoteSteps.slice(0, revealedVotesCount)
            );
            const votersForSide = Object.entries(duel.votes)
              .filter(
                ([voterId, choice]) =>
                  choice === side && revealedIds.has(voterId)
              )
              .map(([voterId]) => room.players.find((p) => p.id === voterId))
              .filter((p): p is Player => Boolean(p));
            const votes = q.phase === "duel-reveal" ? votersForSide.length : 0;
            const pts =
              side === "A"
                ? duel.pointsAwarded?.playerA
                : duel.pointsAwarded?.playerB;
            const unanimousSide = duel.pointsAwarded?.unanimousWinner;
            const isUnanimous = revealFinished && unanimousSide === side;
            const isLoserStruck =
              q.phase === "duel-reveal" &&
              Boolean(unanimousSide) &&
              unanimousSide !== side &&
              quiplashStage === "striking";
            const isLoserObliterated =
              q.phase === "duel-reveal" &&
              Boolean(unanimousSide) &&
              unanimousSide !== side &&
              quiplashStage === "centered";
            const selected = myVote === side;

            if (isLoserObliterated) return null;

            if (isLoserStruck) {
              const mobileShards = [
                { clip: "polygon(0% 0%, 54% 0%, 46% 52%, 0% 56%)", x: -95, y: -65, rot: -42 },
                { clip: "polygon(54% 0%, 100% 0%, 100% 48%, 46% 52%)", x: 105, y: -70, rot: 46 },
                { clip: "polygon(0% 56%, 46% 52%, 38% 100%, 0% 100%)", x: -110, y: 95, rot: -58 },
                { clip: "polygon(46% 52%, 100% 48%, 100% 100%, 38% 100%)", x: 115, y: 105, rot: 54 },
              ];
              return (
                <div
                  key={side}
                  className="relative min-h-[120px] w-full overflow-visible select-none"
                >
                  {mobileShards.map((s, sIdx) => (
                    <motion.div
                      key={sIdx}
                      initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                      animate={{
                        x: s.x,
                        y: s.y,
                        rotate: s.rot,
                        opacity: [1, 1, 0],
                      }}
                      transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
                      style={{ clipPath: s.clip }}
                      className="absolute inset-0 rounded-2xl border-[3px] border-[#ffb703] bg-[#2a1536] p-5 text-left"
                    >
                      <p className="font-display text-lg font-extrabold leading-snug text-[#fff6e5]/85 [overflow-wrap:anywhere]">
                        &ldquo;{text}&rdquo;
                      </p>
                    </motion.div>
                  ))}
                  <motion.svg
                    viewBox="0 0 180 340"
                    initial={{ y: -80, opacity: 1 }}
                    animate={{ y: 0, opacity: [1, 1, 0] }}
                    transition={{ duration: 0.48 }}
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 z-30 h-56 w-32 drop-shadow-[0_0_24px_#ffb703]"
                  >
                    <polygon
                      points="102,0 44,148 86,148 52,336 146,126 100,126 136,0"
                      fill="#fff6e5"
                      stroke="#ffb703"
                      strokeWidth="7"
                      strokeLinejoin="round"
                    />
                  </motion.svg>
                </div>
              );
            }

            return (
              <motion.button
                key={side}
                layout
                type="button"
                disabled={
                  q.phase === "duel-reveal" || isDuelist || Boolean(myVote)
                }
                animate={{ opacity: 1, x: 0, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.35 }}
                transition={{
                  layout: { type: "spring", stiffness: 280, damping: 24 },
                }}
                onClick={() => {
                  playPop();
                  dispatch({
                    type: "quiplash:vote",
                    voterId: player.id,
                    choice: side,
                  });
                }}
                className={`relative overflow-visible box-btn w-full rounded-2xl border-[3px] border-[#090b1a] p-5 text-left ${
                  selected
                    ? "bg-[#ffb703] text-[#0e1026] shadow-[4px_4px_0_#ff4d6d]"
                    : q.phase === "duel-reveal" && isUnanimous
                      ? "bg-gradient-to-br from-[#2a1746] to-[#171b3a] border-[#ffb703] text-[#fff6e5] shadow-[0_0_24px_rgba(255,183,3,0.35),4px_4px_0_#ff4d6d]"
                      : "bg-[#171b3a] text-[#fff6e5] shadow-[4px_4px_0_#090b1a] hover:border-[#ffb703]"
                } disabled:cursor-default`}
              >
                <p className="font-display text-lg font-extrabold leading-snug [overflow-wrap:anywhere]">
                  &ldquo;{text}&rdquo;
                </p>
                {q.phase === "duel-reveal" && author && (
                  <div
                    className={`mt-3 pt-3 border-t flex flex-col gap-2.5 ${
                      selected ? "border-[#090b1a]/20" : "border-[#fff6e5]/15"
                    }`}
                  >
                    {votersForSide.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {votersForSide.map((voter) => (
                          <motion.span
                            key={voter.id}
                            initial={{ scale: 0, y: 8 }}
                            animate={{ scale: 1, y: 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 18,
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#090b1a] bg-[#fff6e5] px-2 py-0.5 text-[#0e1026]"
                          >
                            <AvatarBadge avatar={voter.avatar} size="sm" />
                            <span className="text-xs font-black max-w-24 truncate">
                              {voter.name}
                            </span>
                          </motion.span>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarBadge avatar={author.avatar} size="sm" />
                        <span className="text-sm font-extrabold truncate">
                          {author.name}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        {revealFinished && (
                          <span
                            className={`font-mono tabular-nums text-sm font-extrabold ${
                              selected ? "text-[#0e1026]" : "text-[#ffb703]"
                            }`}
                          >
                            +{pts ?? 0} pts
                          </span>
                        )}
                        <p
                          className={`text-xs font-semibold ${
                            selected ? "text-[#0e1026]/75" : "text-[#fff6e5]/65"
                          }`}
                        >
                          {votes} {votes === 1 ? "voto" : "votos"}
                          {isUnanimous && (
                            <span className="ml-1.5 inline-flex items-center gap-0.5 text-[#ff4d6d] font-extrabold">
                              <Sparkles className="h-3 w-3" /> QUIPLASH!
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </motion.button>
            );
          })}
        </AnimatePresence>

        {(q.phase === "duel-reveal" ||
          (q.phase === "voting" && Boolean(myVote))) && (
          <FibbageReactionBar roomCode={room.code} player={player} />
        )}

        {q.phase === "voting" && hasBots && (
          <button
            type="button"
            onClick={() => dispatch({ type: "bots:simulate" })}
            className="box-btn rounded-xl border-2 border-[#090b1a] bg-[#212650] py-3 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
          >
            Simular votos dos bots
          </button>
        )}

        {q.phase === "duel-reveal" &&
          (player.isHost ? (
            <button
              type="button"
              onClick={() => {
                playPop();
                dispatch({
                  type: "quiplash:advance",
                  expectedPhase: "duel-reveal",
                  expectedRound: room.currentRound,
                  expectedDuelIndex: q.activeDuelIndex,
                });
              }}
              className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#090b1a] bg-[#ffb703] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[4px_4px_0_#090b1a]"
            >
              {room.config.drinkMode && room.drinkPenalties.length > 0
                ? "Hora do Shot!"
                : q.activeDuelIndex + 1 < q.duels.length
                  ? "Próximo duelo"
                  : "Ver placar"}
              <ArrowRight className="h-5 w-5 stroke-[2.6]" />
            </button>
          ) : (
            <div className="rounded-2xl border-2 border-[#10132a] bg-[#171b3a] px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-[#fff6e5]/70">
              Aguardando o host...
            </div>
          ))}
      </div>
    );
  }

  // 3. DRINK PENALTY (MODO SHOT — HOST REGISTRA ESCOLHIDO DO QUIPLASH E LIBERA O JOGO)
  if (q.phase === "drink-penalty") {
    const bonus = q.pendingBonusShot;
    const bonusWinner = bonus
      ? room.players.find((p) => p.id === bonus.winnerId)
      : null;
    const eligibleBonusVictims = bonus
      ? room.players.filter(
          (p) => p.id !== bonus.loserId && p.id !== bonus.winnerId
        )
      : [];
    const needsBonusPick =
      Boolean(bonus) &&
      eligibleBonusVictims.length > 0 &&
      !bonus?.chosenVictimId;
    const subtitle = bonus
      ? "Zero votos. Nem umzinho por pena — vira o shot pra ver se a graça volta!"
      : "Perdeu o duelo na votação — vira o shot!";
    const isHostPickingBonus =
      Boolean(bonus) && eligibleBonusVictims.length > 0 && player.isHost;

    return (
      <div className="flex flex-col gap-4 pb-20">
        {!isTvMode && <FibbageReactionOverlay roomCode={room.code} />}
        {isTvMode ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-8 text-center flex flex-col items-center gap-2.5">
            <Tv className="h-8 w-8 text-zinc-400" />
            <p className="text-lg font-bold tracking-tight text-zinc-200">
              Olhe pra TV
            </p>
          </div>
        ) : (
          <FibbageDrinkScreen
            players={room.players}
            drinkPenalties={room.drinkPenalties}
            subtitle={subtitle}
            showReasons={Boolean(bonus)}
          />
        )}

        {/* Host player picker for QUIPLASH! bonus shot target (no dropdown, replaces reactions) */}
        {isHostPickingBonus ? (
          <div className="box-card rounded-2xl p-4 flex flex-col gap-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#ffb703]">
              Quem {bonusWinner?.name ?? "o vencedor"} escolheu pra beber?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {eligibleBonusVictims.map((p) => {
                const picked = bonus?.chosenVictimId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      playPop();
                      dispatch({
                        type: "quiplash:pick-shot-victim",
                        victimId: p.id,
                      });
                    }}
                    className={`box-btn flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition ${
                      picked
                        ? "border-[#090b1a] bg-[#ffb703] text-[#0e1026] shadow-[3px_3px_0_#ff4d6d]"
                        : "border-[#090b1a] bg-[#0e1026] text-[#fff6e5] ring-1 ring-[#fff6e5]/12 hover:border-[#ffb703]"
                    }`}
                  >
                    <AvatarBadge avatar={p.avatar} size="sm" />
                    <span className="truncate text-sm font-black">{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {bonus && !bonus.chosenVictimId && eligibleBonusVictims.length > 0 && (
              <div className="rounded-2xl border-2 border-[#ffb703]/50 bg-[#171b3a] px-4 py-3 text-center text-xs font-bold text-[#ffb703]">
                {bonusWinner?.name ?? "Vencedor"} fez QUIPLASH! e escolhe mais alguém pra beber...
              </div>
            )}
            <FibbageReactionBar roomCode={room.code} player={player} />
          </>
        )}

        {player.isHost ? (
          <button
            type="button"
            disabled={needsBonusPick}
            onClick={() => {
              playPop();
              dispatch({
                type: "quiplash:advance",
                expectedPhase: "drink-penalty",
                expectedRound: room.currentRound,
                expectedDuelIndex: q.activeDuelIndex,
              });
            }}
            className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#090b1a] bg-[#ffb703] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[4px_4px_0_#090b1a] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {needsBonusPick ? "Selecione quem vai beber" : "Continuar"}
            <ArrowRight className="h-5 w-5 stroke-[2.6]" />
          </button>
        ) : (
          <div className="rounded-2xl border-2 border-[#10132a] bg-[#171b3a] px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-[#fff6e5]/70">
            Aguardando o host liberar...
          </div>
        )}
      </div>
    );
  }

  // 4. ROUND SCOREBOARD & GAME OVER
  return (
    <div className="flex flex-col gap-4 pb-20">
      {!isTvMode && <FibbageReactionOverlay roomCode={room.code} />}
      {isTvMode ? (
        <>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
            <Tv className="h-8 w-8 text-zinc-400" />
            <p className="text-lg font-bold tracking-tight text-zinc-200">
              Olhe pra TV
            </p>
          </div>
          <FibbageReactionBar roomCode={room.code} player={player} />
        </>
      ) : (
        <>
          <FibbageScoreboard
            players={room.players}
            currentPlayerId={player.id}
            drinkMode={room.config.drinkMode}
            drinkPenalties={room.drinkPenalties}
            shotsCount={q.shotsCount}
            isFinal={q.phase === "game-over"}
          />
          <FibbageReactionBar roomCode={room.code} player={player} />
        </>
      )}

      {q.phase === "round-scoreboard" ? (
        player.isHost ? (
          <button
            type="button"
            onClick={() => {
              playPop();
              dispatch({
                type: "quiplash:advance",
                expectedPhase: "round-scoreboard",
                expectedRound: room.currentRound,
              });
            }}
            className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-[#090b1a] bg-[#ffb703] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[4px_4px_0_#090b1a]"
          >
            Ir para Rodada {room.currentRound + 1}
            <ArrowRight className="h-5 w-5 stroke-[2.6]" />
          </button>
        ) : (
          <div className="rounded-2xl border-2 border-[#10132a] bg-[#171b3a] px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-[#fff6e5]/70">
            Aguardando o host...
          </div>
        )
      ) : player.isHost ? (
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              playPop();
              startGame(room.code);
            }}
            className="box-btn box-hover-lift flex-1 flex min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-4 py-3.5 font-display text-sm font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d]"
          >
            <RotateCcw className="h-4 w-4 stroke-[2.6]" />
            Jogar de novo
          </button>
          <button
            type="button"
            onClick={() => {
              playPop();
              returnToLobby(room.code);
            }}
            className="box-btn rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] px-5 py-3.5 font-display text-sm font-extrabold text-[#fff6e5] shadow-[4px_4px_0_#090b1a]"
          >
            Lobby
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border-2 border-[#10132a] bg-[#171b3a] px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-[#fff6e5]/70">
          Aguardando o host...
        </div>
      )}
    </div>
  );
}
