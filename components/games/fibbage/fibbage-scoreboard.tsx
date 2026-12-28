"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Crown, Trophy } from "lucide-react";
import {
  playRankUp,
  playScoreDing,
  playScoreRollTick,
  playVictoryFanfare,
} from "@/lib/sound-fx";
import type { DrinkPenalty, FibbageState, Player } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";
import { ShotGlassIcon } from "../../ui/shot-glass-icon";

interface FibbageScoreboardProps {
  players: Player[];
  currentPlayerId?: string;
  drinkMode: boolean;
  drinkPenalties: DrinkPenalty[];
  fibbage?: FibbageState;
  shotsCount?: Record<string, number>;
  isFinal?: boolean;
  stageMode?: boolean;
}

function buildCompetitionRanks(
  sorted: Player[],
  scoreOf: (p: Player) => number,
  shotsOf: (p: Player) => number,
  useShotTiebreaker: boolean
): Map<string, number> {
  const ranks = new Map<string, number>();
  let currentRank = 0;
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (i > 0) {
      const prev = sorted[i - 1];
      const sameScore = scoreOf(p) === scoreOf(prev);
      const sameShots = !useShotTiebreaker || shotsOf(p) === shotsOf(prev);
      if (!sameScore || !sameShots) {
        currentRank = i;
      }
    }
    ranks.set(p.id, currentRank);
  }
  return ranks;
}

export function FibbageScoreboard({
  players,
  currentPlayerId,
  drinkMode,
  drinkPenalties,
  fibbage,
  shotsCount,
  isFinal = false,
  stageMode = false,
}: FibbageScoreboardProps) {
  const [animPhase, setAnimPhase] = useState<0 | 1 | 2>(isFinal ? 2 : 0);
  const [rollProgress, setRollProgress] = useState(isFinal ? 1 : 0);
  const [showDelta, setShowDelta] = useState(false);
  const [meVisibleInScroll, setMeVisibleInScroll] = useState(true);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const myRowRef = useRef<HTMLDivElement | null>(null);

  const shotsMap = shotsCount ?? fibbage?.stats?.shotsCount;
  const shotsOf = (p: Player) => shotsMap?.[p.id] ?? 0;

  // Primitive key so parent re-renders NEVER restart the horse-race animation or SFX
  const scoreSignature = players
    .map((p) => `${p.id}:${p.score}:${p.lastRoundDelta}:${shotsMap?.[p.id] ?? 0}`)
    .join("|");

  const prevRankMap = useMemo(() => {
    const prevScore = (p: Player) => p.score - p.lastRoundDelta;
    const prevSorted = [...players].sort((a, b) => {
      const diff = prevScore(b) - prevScore(a);
      if (diff !== 0) return diff;
      return drinkMode ? (shotsMap?.[a.id] ?? 0) - (shotsMap?.[b.id] ?? 0) : 0;
    });
    return buildCompetitionRanks(
      prevSorted,
      prevScore,
      (p) => shotsMap?.[p.id] ?? 0,
      drinkMode
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoreSignature, drinkMode]);

  const newRankMap = useMemo(() => {
    const newScore = (p: Player) => p.score;
    const newSorted = [...players].sort((a, b) => {
      const diff = newScore(b) - newScore(a);
      if (diff !== 0) return diff;
      return drinkMode ? (shotsMap?.[a.id] ?? 0) - (shotsMap?.[b.id] ?? 0) : 0;
    });
    return buildCompetitionRanks(
      newSorted,
      newScore,
      (p) => shotsMap?.[p.id] ?? 0,
      drinkMode
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoreSignature, drinkMode]);

  const hasAnyDelta = useMemo(
    () => players.some((p) => p.lastRoundDelta > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoreSignature]
  );

  useEffect(() => {
    if (isFinal || !hasAnyDelta) {
      setAnimPhase(2);
      setRollProgress(1);
      setShowDelta(false);
      if (isFinal) playVictoryFanfare();
      return;
    }

    setAnimPhase(0);
    setRollProgress(0);
    setShowDelta(false);

    const timers: number[] = [];
    let rafId = 0;

    timers.push(
      window.setTimeout(() => {
        setAnimPhase(1);
        setShowDelta(true);
        playScoreDing();

        const duration = 950;
        const start = performance.now();
        let lastTickStep = -1;

        const frame = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setRollProgress(eased);

          const step = Math.floor(t * 10);
          if (step > lastTickStep && step < 10) {
            lastTickStep = step;
            playScoreRollTick(step);
          }

          if (t < 1) {
            rafId = window.requestAnimationFrame(frame);
          }
        };
        rafId = window.requestAnimationFrame(frame);
      }, 450)
    );

    timers.push(
      window.setTimeout(() => {
        setAnimPhase(2);
        const someoneClimbed = Array.from(newRankMap.entries()).some(
          ([id, newIdx]) => newIdx < (prevRankMap.get(id) ?? 0)
        );
        if (isFinal) {
          playVictoryFanfare();
        } else if (someoneClimbed) {
          playRankUp();
        } else {
          playScoreDing();
        }
      }, 1150)
    );

    timers.push(
      window.setTimeout(() => {
        setShowDelta(false);
      }, 2150)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [scoreSignature, hasAnyDelta, isFinal, prevRankMap, newRankMap]);

  // Track if current player's card is visible inside the mobile scroll viewport
  useEffect(() => {
    if (stageMode || !currentPlayerId) return;
    const root = scrollContainerRef.current;
    const target = myRowRef.current;
    if (!root || !target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const obs = new IntersectionObserver(
      ([entry]) => {
        setMeVisibleInScroll(entry.isIntersecting);
      },
      { root, threshold: 0.45 }
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, [stageMode, currentPlayerId, animPhase, scoreSignature]);

  const displayedPlayers = useMemo(() => {
    const arr = [...players];
    if (animPhase < 2) {
      arr.sort((a, b) => {
        const diff = b.score - b.lastRoundDelta - (a.score - a.lastRoundDelta);
        if (diff !== 0) return diff;
        return drinkMode ? (shotsMap?.[a.id] ?? 0) - (shotsMap?.[b.id] ?? 0) : 0;
      });
    } else {
      arr.sort((a, b) => {
        const diff = b.score - a.score;
        if (diff !== 0) return diff;
        return drinkMode ? (shotsMap?.[a.id] ?? 0) - (shotsMap?.[b.id] ?? 0) : 0;
      });
    }
    return arr;
  }, [players, animPhase, drinkMode, shotsMap]);

  const maxScore = Math.max(1000, ...players.map((p) => p.score));
  const myIndex = currentPlayerId
    ? displayedPlayers.findIndex((p) => p.id === currentPlayerId)
    : -1;
  const myPlayer = myIndex >= 0 ? displayedPlayers[myIndex] : null;
  const tvCount = displayedPlayers.length;
  const tvCompact = stageMode && tvCount >= 9;

  // Separate Champion(s) from runner-ups on Final Scoreboard for clear visual hierarchy
  const champions = isFinal
    ? displayedPlayers.filter(
        (p) => (newRankMap.get(p.id) ?? 99) === 0 && p.score > 0
      )
    : [];
  const runnerUps = isFinal
    ? displayedPlayers.filter((p) => !champions.some((c) => c.id === p.id))
    : displayedPlayers;

  const tvGridClass = isFinal
    ? stageMode
      ? runnerUps.length <= 3
        ? "grid grid-cols-1 md:grid-cols-3 gap-4"
        : "grid grid-cols-2 lg:grid-cols-3 gap-4"
      : "grid grid-cols-1 sm:grid-cols-2 gap-3"
    : !stageMode
      ? "flex flex-col gap-3 max-h-[58dvh] overflow-y-auto pr-1.5 pb-2 [scrollbar-width:thin] [scrollbar-color:#ff4d6d_#171b3a]"
      : tvCount <= 4
        ? "grid grid-cols-1 md:grid-cols-2 gap-4"
        : tvCount <= 8
          ? "grid grid-cols-2 gap-4"
          : "grid grid-cols-2 lg:grid-cols-3 gap-3";

  const renderCard = (p: Player, idx: number, isPinnedFooter = false) => {
    const prevScore = p.score - p.lastRoundDelta;
    const liveScore = isFinal
      ? p.score
      : Math.round(prevScore + p.lastRoundDelta * rollProgress);
    const activeRank =
      animPhase < 2
        ? (prevRankMap.get(p.id) ?? idx)
        : (newRankMap.get(p.id) ?? idx);
    const isLeader = animPhase === 2 && activeRank === 0 && p.score > 0;
    const isMe = Boolean(currentPlayerId && p.id === currentPlayerId);
    const climbed =
      animPhase === 2 &&
      (newRankMap.get(p.id) ?? 0) < (prevRankMap.get(p.id) ?? 0);
    const playerShots = shotsOf(p);

    const barPct =
      liveScore <= 0 ? 0 : Math.max(6, Math.round((liveScore / maxScore) * 100));

    const isTruthOwner = fibbage?.subjectPlayerId === p.id;
    const answerText = isTruthOwner
      ? fibbage?.currentTruth
      : fibbage?.lies[p.id] ?? null;

    const cardClasses = `rounded-2xl border-2 transition-colors duration-300 ${
      tvCompact ? "p-3" : stageMode ? "p-4" : "p-3.5"
    } ${
      isLeader
        ? "border-[#ffb703] bg-gradient-to-br from-[#272d62] to-[#171b3a] text-[#fff6e5] shadow-[0_0_24px_rgba(255,183,3,0.22),5px_5px_0_#ffb703]"
        : isMe
          ? "border-[#ffb703]/80 bg-[#222854] text-[#fff6e5] shadow-[4px_4px_0_#ffb703]"
          : stageMode
            ? "border-[#fff6e5]/25 bg-[#1d2247] text-[#fff6e5] shadow-[5px_5px_0_#000]"
            : "border-[#10132a] bg-[#171b3a] text-[#fff6e5] shadow-[4px_4px_0_#000]"
    }`;

    const body = (
      <>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex shrink-0 items-center justify-center rounded-xl border-2 font-mono font-black ${
                stageMode
                  ? tvCompact
                    ? "h-10 w-10 text-lg"
                    : "h-12 w-12 text-xl"
                  : "h-9 w-9 text-sm"
              } ${
                isLeader
                  ? "border-[#10132a] bg-[#ffb703] text-[#10132a] shadow-[2px_2px_0_#10132a]"
                  : "border-[#fff6e5]/35 bg-[#10132a] text-[#fff6e5]"
              }`}
            >
              {isLeader ? (
                <Crown className={stageMode ? "h-6 w-6" : "h-4 w-4"} />
              ) : (
                `${activeRank + 1}º`
              )}
            </span>
            <AvatarBadge avatar={p.avatar} size={stageMode ? "md" : "sm"} />
            <span
              className={`truncate font-black ${
                stageMode ? "text-xl" : "text-base"
              }`}
            >
              {p.name}
            </span>
            {!isFinal && climbed && (
              <motion.span
                initial={{ scale: 0, y: 6 }}
                animate={{ scale: 1, y: 0 }}
                className="inline-flex items-center rounded-md bg-[#00e5c3] px-1 py-0.5 text-[#10132a]"
                title="Subiu no ranking!"
              >
                <ArrowUp className="h-3 w-3 stroke-[3]" />
              </motion.span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {drinkMode && (
              <span
                title={`${playerShots} ${playerShots === 1 ? "shot bebido" : "shots bebidos"}`}
                className="inline-flex items-center gap-1 rounded-md border-2 border-[#10132a] bg-[#ffb703] px-2 py-0.5 font-mono text-xs font-black tabular-nums text-[#10132a]"
              >
                <ShotGlassIcon className="h-3.5 w-3.5 shrink-0" />
                {playerShots}
              </span>
            )}
            <AnimatePresence>
              {!isFinal && p.lastRoundDelta > 0 && showDelta && (
                <motion.span
                  key={`delta-${p.id}`}
                  initial={{ scale: 0, rotate: -14, opacity: 0 }}
                  animate={{ scale: 1, rotate: -2, opacity: 1 }}
                  exit={{ scale: 0.6, y: -8, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 460, damping: 18 }}
                  className="rounded-md border-2 border-[#10132a] bg-[#00e5c3] px-2 py-0.5 font-mono text-xs font-black text-[#10132a]"
                >
                  +{p.lastRoundDelta}
                </motion.span>
              )}
            </AnimatePresence>
            <span
              className={`font-mono font-black tabular-nums ${
                stageMode ? "text-2xl" : "text-lg"
              }`}
            >
              {liveScore}
            </span>
          </div>
        </div>

        {fibbage && !isFinal && (
          <p
            className={`mt-1.5 leading-snug [overflow-wrap:anywhere] ${
              stageMode ? (tvCompact ? "text-sm" : "text-base") : "text-xs"
            } text-[#fff6e5]`}
          >
            {isTruthOwner && (
              <span className="mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-black uppercase bg-[#00e5c3] text-[#10132a]">
                VERDADE
              </span>
            )}
            {answerText ? (
              <span className="font-bold">&ldquo;{answerText}&rdquo;</span>
            ) : (
              <span className="italic opacity-65">sem resposta</span>
            )}
          </p>
        )}

        <div
          className={`mt-2.5 w-full overflow-hidden rounded-full border ${
            stageMode ? "h-3" : "h-2.5"
          } ${
            isLeader
              ? "border-[#ffb703]/50 bg-[#0e1026]/80"
              : "border-[#fff6e5]/25 bg-[#10132a]/60"
          }`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-150 ease-out"
            style={{
              width: `${barPct}%`,
              backgroundColor: isLeader ? "#ffb703" : "#00e5c3",
            }}
          />
        </div>
      </>
    );

    if (isPinnedFooter) {
      return (
        <div key={`pinned-${p.id}`} className={cardClasses}>
          {body}
        </div>
      );
    }

    return (
      <motion.div
        key={p.id}
        ref={isMe ? myRowRef : undefined}
        layout
        transition={{
          layout: { type: "spring", stiffness: 210, damping: 22 },
        }}
        className={cardClasses}
      >
        {body}
      </motion.div>
    );
  };

  return (
    <div className={`flex flex-col ${isFinal ? "gap-6" : "gap-4"}`}>
      <div className="flex justify-center">
        {isFinal ? (
          <motion.div
            initial={{ scale: 0.72, y: 12, opacity: 0 }}
            animate={{
              scale: 1,
              opacity: 1,
              y: [0, -5, 0],
            }}
            transition={{
              scale: { type: "spring", stiffness: 300, damping: 18 },
              opacity: { duration: 0.25 },
              y: { duration: 2.8, repeat: Infinity, ease: "easeInOut" },
            }}
            className="inline-flex items-center justify-center select-none"
          >
            {/* Classic arched victory ribbon banner (laço) */}
            <svg
              viewBox="0 0 640 172"
              className={
                stageMode
                  ? "w-[480px] lg:w-[580px] h-auto overflow-visible"
                  : "w-[320px] sm:w-[400px] max-w-[90vw] h-auto overflow-visible"
              }
              role="img"
              aria-label="Placar Final"
            >
              <defs>
                <path
                  id="final-scoreboard-ribbon"
                  d="M 96 58 Q 320 6 544 58 L 536 124 Q 320 74 104 124 Z"
                />
                <path
                  id="final-scoreboard-arc"
                  d="M 106 106 Q 320 54 534 106"
                  fill="none"
                />
              </defs>

              {/* Left ribbon swallowtail (behind) */}
              <polygon
                points="14,82 118,68 118,134 14,148 44,115"
                transform="translate(6 6)"
                fill="#ff4d6d"
              />
              <polygon
                points="14,82 118,68 118,134 14,148 44,115"
                fill="#f59e0b"
                stroke="#10132a"
                strokeWidth="6.5"
                strokeLinejoin="round"
              />
              {/* Left 3D fold */}
              <polygon
                points="104,124 128,136 128,108"
                fill="#c26a00"
                stroke="#10132a"
                strokeWidth="5"
                strokeLinejoin="round"
              />

              {/* Right ribbon swallowtail (behind) */}
              <polygon
                points="626,82 522,68 522,134 626,148 596,115"
                transform="translate(6 6)"
                fill="#ff4d6d"
              />
              <polygon
                points="626,82 522,68 522,134 626,148 596,115"
                fill="#f59e0b"
                stroke="#10132a"
                strokeWidth="6.5"
                strokeLinejoin="round"
              />
              {/* Right 3D fold */}
              <polygon
                points="536,124 512,136 512,108"
                fill="#c26a00"
                stroke="#10132a"
                strokeWidth="5"
                strokeLinejoin="round"
              />

              {/* Hard pop coral shadow for front arch */}
              <use
                href="#final-scoreboard-ribbon"
                transform="translate(7 7)"
                fill="#ff4d6d"
              />
              {/* Main arched golden front ribbon */}
              <use
                href="#final-scoreboard-ribbon"
                fill="#ffb703"
                stroke="#10132a"
                strokeWidth="7"
                strokeLinejoin="round"
              />
              {/* Subtle top specular highlight line */}
              <path
                d="M 112 66 Q 320 20 528 66"
                fill="none"
                stroke="#fff6e5"
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.55"
              />
              {/* Big bold arched dark-ink title */}
              <text
                className="font-display font-black uppercase"
                fontSize="50"
                letterSpacing="3"
                fill="#10132a"
              >
                <textPath
                  href="#final-scoreboard-arc"
                  startOffset="50%"
                  textAnchor="middle"
                >
                  PLACAR FINAL
                </textPath>
              </text>
            </svg>
          </motion.div>
        ) : (
          <span
            className={`inline-flex items-center gap-1.5 -rotate-1 rounded-md border-2 border-[#10132a] bg-[#ffb703] font-black uppercase tracking-[0.18em] text-[#10132a] shadow-[3px_3px_0_#ff4d6d] ${
              stageMode ? "px-4 py-1.5 text-base" : "px-3 py-1 text-xs"
            }`}
          >
            <Trophy className={stageMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            PLACAR DA RODADA
          </span>
        )}
      </div>

      {/* Dedicated Champion Spotlight Hero on Final Scoreboard */}
      {isFinal && champions.length > 0 && (
        <div
          className={`grid gap-4 ${
            champions.length > 1
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1"
          }`}
        >
          {champions.map((champ) => {
            const champShots = shotsOf(champ);
            return (
              <motion.div
                key={champ.id}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 280, damping: 22 }}
                className={`relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-4 rounded-3xl border-[3px] border-[#ffb703] bg-gradient-to-br from-[#272d62] via-[#1c214a] to-[#131634] text-[#fff6e5] shadow-[0_0_36px_rgba(255,183,3,0.22),7px_7px_0_#ffb703] ${
                  stageMode ? "px-10 py-7" : "px-6 py-5"
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative shrink-0">
                    <AvatarBadge
                      avatar={champ.avatar}
                      size={stageMode ? "xl" : "lg"}
                    />
                    <span className="absolute -top-2.5 -right-2.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#10132a] bg-[#ffb703] text-[#10132a] shadow-[2px_2px_0_#10132a]">
                      <Crown className="h-4 w-4 stroke-[2.8]" />
                    </span>
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="text-xs font-black uppercase tracking-widest text-[#ffb703]">
                      {champions.length > 1 ? "Campeões" : "Campeão da Noite"}
                    </p>
                    <p
                      className={`truncate font-display font-black leading-tight text-[#fff6e5] ${
                        stageMode ? "text-4xl lg:text-5xl" : "text-2xl sm:text-3xl"
                      }`}
                    >
                      {champ.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {drinkMode && (
                    <span
                      title={`${champShots} ${champShots === 1 ? "shot bebido" : "shots bebidos"}`}
                      className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#10132a] bg-[#ffb703] font-mono font-black tabular-nums text-[#10132a] ${
                        stageMode ? "px-3.5 py-2 text-lg" : "px-3 py-1.5 text-sm"
                      }`}
                    >
                      <ShotGlassIcon className={stageMode ? "h-5 w-5" : "h-4 w-4"} />
                      {champShots}
                    </span>
                  )}
                  <div className="text-right">
                    <p
                      className={`font-mono font-black tabular-nums leading-none text-[#ffb703] ${
                        stageMode ? "text-4xl lg:text-5xl" : "text-3xl"
                      }`}
                    >
                      {champ.score.toLocaleString("pt-BR")}
                    </p>
                    <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-[#fff6e5]/65">
                      pontos
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Remaining players grid (or all players on round scoreboard) */}
      <div ref={scrollContainerRef} className={tvGridClass}>
        {runnerUps.map((p, idx) => renderCard(p, idx, false))}
      </div>

      {/* Pinned self-card outside Framer Motion layout list when scrolled out of view */}
      {!stageMode && !isFinal && myPlayer && !meVisibleInScroll && (
        <div className="border-t-2 border-dashed border-[#ffb703]/40 pt-2.5">
          {renderCard(myPlayer, myIndex, true)}
        </div>
      )}
    </div>
  );
}
