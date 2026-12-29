"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FastForward, Palette, Skull, Sparkles } from "lucide-react";
import {
  playBluffCaught,
  playPop,
  playScoreDing,
  playTruthFanfare,
  playTruthSuspense,
  playVictimSlam,
} from "@/lib/sound-fx";
import type { DrawfulDrawing, FibbageOption, Player } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";

type RevealBeat =
  | { kind: "bluff"; option: FibbageOption; voters: Player[]; authors: Player[] }
  | {
      kind: "truth";
      option: FibbageOption;
      voters: Player[];
      artist: Player | null;
    };

interface DrawfulRevealShowProps {
  drawing: DrawfulDrawing;
  players: Player[];
  onFinish?: () => void;
  stageMode?: boolean;
  canSkip?: boolean;
}

const CONFETTI_DOTS = [
  { x: -110, y: -70, color: "#ffb703", rot: -25 },
  { x: -65, y: -95, color: "#ff4d6d", rot: 35 },
  { x: 0, y: -110, color: "#fff6e5", rot: 12 },
  { x: 70, y: -90, color: "#ffb703", rot: -40 },
  { x: 115, y: -65, color: "#ff4d6d", rot: 20 },
  { x: -95, y: 40, color: "#fff6e5", rot: 55 },
  { x: 100, y: 45, color: "#ffb703", rot: -18 },
];

function buildBeats(drawing: DrawfulDrawing, players: Player[]): RevealBeat[] {
  const list: RevealBeat[] = [];
  const byId = new Map(players.map((p) => [p.id, p]));

  const getVoters = (optId: string) =>
    Object.entries(drawing.votes)
      .filter(([, chosen]) => chosen === optId)
      .map(([voterId]) => byId.get(voterId))
      .filter((p): p is Player => Boolean(p));

  const votedBluffs = drawing.options
    .filter((opt) => !opt.isTruth)
    .map((opt) => ({
      option: opt,
      voters: getVoters(opt.id),
      authors: opt.authorIds
        .map((id) => byId.get(id))
        .filter((p): p is Player => Boolean(p)),
    }))
    .filter((entry) => entry.voters.length > 0)
    .sort((a, b) => a.voters.length - b.voters.length);

  for (const b of votedBluffs) {
    list.push({ kind: "bluff", ...b });
  }

  const truthOpt = drawing.options.find((o) => o.isTruth);
  if (truthOpt) {
    list.push({
      kind: "truth",
      option: truthOpt,
      voters: getVoters(truthOpt.id),
      artist: byId.get(drawing.artistId) ?? null,
    });
  }

  return list;
}

export function DrawfulRevealShow({
  drawing,
  players,
  onFinish,
  stageMode = false,
  canSkip = false,
}: DrawfulRevealShowProps) {
  const [beats] = useState<RevealBeat[]>(() => buildBeats(drawing, players));
  const [beatIndex, setBeatIndex] = useState(0);
  const [subStage, setSubStage] = useState(0);
  const [shownVictims, setShownVictims] = useState(0);

  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const currentBeat = beats[Math.min(beatIndex, Math.max(0, beats.length - 1))];

  useEffect(() => {
    const beat = beats[beatIndex];
    if (!beat) {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinishRef.current?.();
      }
      return;
    }

    setSubStage(0);
    setShownVictims(0);
    const timers: number[] = [];

    if (beat.kind === "bluff") {
      playPop();

      const victimStart = 700;
      const victimGap = 320;
      beat.voters.forEach((_, idx) => {
        timers.push(
          window.setTimeout(() => {
            setSubStage(1);
            setShownVictims(idx + 1);
            playVictimSlam(idx);
          }, victimStart + idx * victimGap)
        );
      });

      const authorTime =
        victimStart + Math.max(1, beat.voters.length) * victimGap + 450;
      timers.push(
        window.setTimeout(() => {
          setSubStage(2);
          playBluffCaught();
        }, authorTime)
      );

      timers.push(
        window.setTimeout(() => {
          if (beatIndex + 1 < beats.length) {
            setBeatIndex((i) => i + 1);
          } else if (!finishedRef.current) {
            finishedRef.current = true;
            onFinishRef.current?.();
          }
        }, authorTime + 1900)
      );
    } else {
      playTruthSuspense();

      timers.push(
        window.setTimeout(() => {
          setSubStage(1);
          playTruthFanfare();
        }, 850)
      );

      timers.push(
        window.setTimeout(() => {
          setSubStage(2);
          if (beat.voters.length > 0) {
            playScoreDing();
          }
        }, 1650)
      );

      timers.push(
        window.setTimeout(() => {
          if (!finishedRef.current) {
            finishedRef.current = true;
            onFinishRef.current?.();
          }
        }, 4000)
      );
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [beatIndex, beats]);

  if (!currentBeat) return null;

  return (
    <div className="flex flex-col gap-4">
      {/* Segmented Progress & Skip Bar (matches Fibbage) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-1 gap-1.5">
          {beats.map((_, idx) => (
            <div
              key={idx}
              className={`h-2 flex-1 rounded-full border border-[#090b1a] transition-colors ${
                idx < beatIndex
                  ? "bg-[#00e5c3]"
                  : idx === beatIndex
                    ? "bg-[#ffb703]"
                    : "bg-[#171b3a]"
              }`}
            />
          ))}
        </div>
        {!stageMode && canSkip && onFinish && (
          <button
            type="button"
            onClick={() => {
              if (!finishedRef.current) {
                finishedRef.current = true;
                onFinishRef.current?.();
              }
            }}
            className="box-btn-subtle inline-flex items-center gap-1 rounded-lg border-2 border-[#fff6e5]/25 bg-[#171b3a] px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-[#fff6e5]/80 hover:text-white"
          >
            Pular
            <FastForward className="h-3 w-3" />
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {/* BLUFF REVEAL CARD */}
        {currentBeat.kind === "bluff" && (
          <motion.div
            key={`bluff-${currentBeat.option.id}`}
            initial={{ opacity: 0, scale: 0.85, rotate: -2.5, y: 18 }}
            animate={{
              opacity: 1,
              scale: 1,
              rotate: -0.4,
              y: 0,
              x: shownVictims > 0 ? [0, -5, 5, -3, 3, 0] : 0,
            }}
            exit={{ opacity: 0, scale: 0.92, x: -36 }}
            transition={{ type: "spring", stiffness: 340, damping: 22 }}
            className={`relative overflow-hidden rounded-3xl border-[3px] border-[#ff4d6d] bg-[#171b3a] ${
              stageMode ? "p-9" : "p-5"
            }`}
            style={{ boxShadow: "8px 8px 0 #ff4d6d" }}
          >
            <p
              className={`font-display font-extrabold text-[#fff6e5] leading-tight text-center [overflow-wrap:anywhere] ${
                stageMode ? "text-5xl mb-7" : "text-2xl mb-5"
              }`}
            >
              &ldquo;{currentBeat.option.text}&rdquo;
            </p>

            {/* Victims Polaroid-Stamp Grid */}
            <div className="flex flex-wrap items-center justify-center gap-3 min-h-24">
              {currentBeat.voters.slice(0, shownVictims).map((voter, idx) => (
                <motion.div
                  key={voter.id}
                  initial={{
                    scale: 2.1,
                    rotate: idx % 2 === 0 ? -18 : 18,
                    opacity: 0,
                  }}
                  animate={{
                    scale: 1,
                    rotate: idx % 2 === 0 ? -3 : 3,
                    opacity: 1,
                  }}
                  transition={{ type: "spring", stiffness: 460, damping: 18 }}
                  className="relative flex flex-col items-center gap-1 rounded-2xl border-[3px] border-[#090b1a] bg-[#fff6e5] px-4 py-2.5 text-[#0e1026] shadow-[4px_4px_0_#ff4d6d]"
                >
                  <AvatarBadge
                    avatar={voter.avatar}
                    size={stageMode ? "lg" : "md"}
                  />
                  <span
                    className={`font-extrabold tracking-tight ${
                      stageMode ? "text-xl" : "text-xs"
                    }`}
                  >
                    {voter.name}
                  </span>
                  <span className="absolute -top-2.5 -right-2 rotate-6 rounded-md border-2 border-[#090b1a] bg-[#ff4d6d] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#fff6e5]">
                    CAIU!
                  </span>
                </motion.div>
              ))}
            </div>

            {/* Author Ribbon + Points */}
            <div className="mt-5 min-h-16 border-t-2 border-dashed border-[#fff6e5]/15 pt-4">
              <AnimatePresence>
                {subStage >= 2 && (
                  <motion.div
                    initial={{ opacity: 0, y: 16, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 360, damping: 20 }}
                    className="flex items-center justify-between gap-3"
                  >
                    {currentBeat.authors.length > 0 ? (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex -space-x-2 shrink-0">
                            {currentBeat.authors.map((a) => (
                              <AvatarBadge
                                key={a.id}
                                avatar={a.avatar}
                                size={stageMode ? "lg" : "md"}
                              />
                            ))}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-widest text-[#ff4d6d]">
                              Título falso de
                            </p>
                            <p
                              className={`truncate font-display font-extrabold text-white ${
                                stageMode ? "text-3xl" : "text-lg"
                              }`}
                            >
                              {currentBeat.authors.map((a) => a.name).join(" & ")}
                            </p>
                          </div>
                        </div>

                        <motion.div
                          initial={{ scale: 0.4, rotate: -14 }}
                          animate={{ scale: 1, rotate: -3 }}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 16,
                          }}
                          className={`shrink-0 rounded-xl border-2 border-[#090b1a] bg-[#ffb703] font-mono tabular-nums font-extrabold text-[#0e1026] shadow-[4px_4px_0_#090b1a] ${
                            stageMode
                              ? "px-5 py-2 text-3xl"
                              : "px-3 py-1.5 text-base"
                          }`}
                        >
                          +{500 * currentBeat.voters.length}
                          {currentBeat.authors.length > 1 ? " CADA" : ""}
                        </motion.div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center w-full gap-2 text-[#ff4d6d]">
                        <Skull className="h-5 w-5" />
                        <span className="text-sm font-black uppercase tracking-wider">
                          TÍTULO DA CASA
                        </span>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* THE ORIGINAL TITLE REVEAL CARD */}
        {currentBeat.kind === "truth" && (
          <motion.div
            key="truth-card"
            initial={{ opacity: 0, scale: 0.82, rotate: 2 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 320, damping: 20 }}
            className={`relative overflow-hidden rounded-3xl border-[3px] bg-[#171b3a] text-[#fff6e5] text-center transition-[border-color,box-shadow] duration-300 ${
              subStage >= 1 ? "border-[#00e5c3]" : "border-[#fff6e5]/25"
            } ${stageMode ? "p-9" : "p-5"}`}
            style={{
              boxShadow:
                subStage >= 1 ? "8px 8px 0 #00e5c3" : "8px 8px 0 #090b1a",
            }}
          >
            {subStage >= 1 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                {CONFETTI_DOTS.map((dot, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 0.2, opacity: 1 }}
                    animate={{
                      x: dot.x,
                      y: dot.y,
                      scale: [0.2, 1.3, 0.8],
                      rotate: dot.rot,
                      opacity: [1, 1, 0],
                    }}
                    transition={{ duration: 0.95, ease: "easeOut" }}
                    className="absolute h-3 w-3 rounded-sm border border-[#090b1a]"
                    style={{ backgroundColor: dot.color }}
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
              {subStage >= 1 ? (
                <motion.span
                  initial={{ scale: 2.1, rotate: -14, opacity: 0 }}
                  animate={{ scale: 1, rotate: -2, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 460, damping: 16 }}
                  className="inline-flex items-center gap-1.5 rounded-lg border-[3px] border-[#090b1a] bg-[#00e5c3] px-3.5 py-1 text-xs font-black uppercase tracking-[0.18em] text-[#0e1026] shadow-[4px_4px_0_#090b1a]"
                >
                  <Check className="h-4 w-4 stroke-[3]" />
                  ORIGINAL
                </motion.span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#090b1a] bg-[#ffb703] px-3.5 py-1 text-xs font-black uppercase tracking-[0.18em] text-[#0e1026]">
                  <Sparkles className="h-3.5 w-3.5" />
                  REVELANDO...
                </span>
              )}

              {subStage >= 1 && currentBeat.artist && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#090b1a] bg-[#0e1026] px-2.5 py-1 text-xs font-extrabold text-[#ffb703]">
                  <Palette className="h-3.5 w-3.5" />
                  {currentBeat.artist.name}
                  {currentBeat.voters.length > 0 && (
                    <span className="ml-0.5 font-mono text-[#00e5c3]">
                      +1000
                    </span>
                  )}
                </span>
              )}
            </div>

            {subStage >= 1 ? (
              <motion.p
                initial={{ scale: 0.72, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 18 }}
                className={`font-display font-extrabold leading-tight text-[#fff6e5] [overflow-wrap:anywhere] ${
                  stageMode ? "text-5xl my-5" : "text-3xl my-3"
                }`}
              >
                &ldquo;{currentBeat.option.text}&rdquo;
              </motion.p>
            ) : (
              <p
                className={`font-black tracking-widest opacity-60 animate-pulse ${
                  stageMode ? "text-5xl my-5" : "text-2xl my-3"
                }`}
              >
                • • •
              </p>
            )}

            <div className="mt-5 min-h-20 border-t-2 border-dashed border-[#fff6e5]/15 pt-4">
              <AnimatePresence>
                {subStage >= 2 && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center gap-3"
                  >
                    {currentBeat.voters.length > 0 ? (
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {currentBeat.voters.map((voter, idx) => (
                          <motion.div
                            key={voter.id}
                            initial={{ scale: 0.5, opacity: 0, y: 10 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            transition={{
                              delay: idx * 0.09,
                              type: "spring",
                              stiffness: 420,
                              damping: 18,
                            }}
                            className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#090b1a] bg-[#fff6e5] px-3 py-1.5 text-[#0e1026] shadow-[3px_3px_0_#090b1a]"
                          >
                            <AvatarBadge avatar={voter.avatar} size="sm" />
                            <span
                              className={`font-extrabold ${
                                stageMode ? "text-lg" : "text-xs"
                              }`}
                            >
                              {voter.name}
                            </span>
                            <span className="rounded-md bg-[#ffb703] px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-black text-[#0e1026]">
                              +1000
                            </span>
                          </motion.div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 font-black uppercase tracking-wider text-sm text-[#ff4d6d]">
                        <Skull className="h-5 w-5" />
                        NINGUÉM ACERTOU!
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
