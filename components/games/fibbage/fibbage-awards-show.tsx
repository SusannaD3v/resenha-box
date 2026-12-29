"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FastForward } from "lucide-react";
import {
  playDetectiveDing,
  playDrinkCallout,
  playEvilLaugh,
  playLoserSound,
  playMasterLiarAward,
  preloadAwardSfx,
  stopAwardSfx,
} from "@/lib/sound-fx";
import type { FibbageState, Player } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";
import { FibbageAwardArt } from "./fibbage-award-art";

type AwardKind =
  | "maior-mentiroso"
  | "trouxa-da-mesa"
  | "detector-de-mentiras"
  | "conto-do-pescador"
  | "rei-do-shot";

interface AwardSlide {
  kind: AwardKind;
  title: string;
  statLabel: string;
  quote?: string;
  winners: Player[];
  accent: string;
}

interface FibbageAwardsShowProps {
  fibbage: FibbageState;
  players: Player[];
  drinkMode: boolean;
  onFinish?: () => void;
  stageMode?: boolean;
  canSkip?: boolean;
}

function pickTopPlayers(
  counts: Record<string, number>,
  players: Player[]
): { winners: Player[]; max: number } {
  let max = 0;
  for (const p of players) {
    const val = counts[p.id] ?? 0;
    if (val > max) max = val;
  }
  if (max <= 0) return { winners: [], max: 0 };
  return {
    winners: players.filter((p) => (counts[p.id] ?? 0) === max),
    max,
  };
}

function buildAwardSlides(
  fibbage: FibbageState,
  players: Player[],
  drinkMode: boolean
): AwardSlide[] {
  const stats = fibbage.stats;
  if (!stats) return [];

  const slides: AwardSlide[] = [];

  // 1. Maior Mentiroso da Noite (jogador que enganou mais pessoas no total)
  const topLiar = pickTopPlayers(stats.fooledCount, players);
  if (topLiar.winners.length > 0) {
    slides.push({
      kind: "maior-mentiroso",
      title: "Maior Mentiroso da Noite",
      statLabel: `Enganou ${topLiar.max} ${topLiar.max === 1 ? "pessoa" : "pessoas"} no total`,
      winners: topLiar.winners,
      accent: "#ff4d6d",
    });
  }

  // 2. Trouxa da Mesa (caiu em mais blefes)
  const topVictim = pickTopPlayers(stats.gotFooledCount, players);
  if (topVictim.winners.length > 0) {
    slides.push({
      kind: "trouxa-da-mesa",
      title: "Trouxa da Mesa",
      statLabel: `Caiu em ${topVictim.max} ${topVictim.max === 1 ? "blefe" : "blefes"}`,
      winners: topVictim.winners,
      accent: "#ffb703",
    });
  }

  // 3. Detector de Mentiras (acertou mais verdades)
  const topTruth = pickTopPlayers(stats.truthCount, players);
  if (topTruth.winners.length > 0) {
    slides.push({
      kind: "detector-de-mentiras",
      title: "Detector de Mentiras",
      statLabel: `Acertou ${topTruth.max} ${topTruth.max === 1 ? "verdade" : "verdades"}`,
      winners: topTruth.winners,
      accent: "#00e5c3",
    });
  }

  // 4. Prêmio Conto do Pescador (blefe único que mais enganou de uma vez)
  if (stats.bestBluff && stats.bestBluff.victimsCount > 0) {
    const authors = stats.bestBluff.authorIds
      .map((id) => players.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));
    if (authors.length > 0) {
      slides.push({
        kind: "conto-do-pescador",
        title: "Prêmio Conto do Pescador",
        quote: stats.bestBluff.text,
        statLabel: `Enganou ${stats.bestBluff.victimsCount} ${
          stats.bestBluff.victimsCount === 1 ? "pessoa" : "pessoas"
        } de uma vez`,
        winners: authors,
        accent: "#ff4d6d",
      });
    }
  }

  // 5. Rei do Shot (só no Modo Copo)
  if (drinkMode) {
    const topDrinker = pickTopPlayers(stats.shotsCount, players);
    if (topDrinker.winners.length > 0) {
      slides.push({
        kind: "rei-do-shot",
        title: "Rei do Shot",
        statLabel: `Mandou ${topDrinker.max} ${topDrinker.max === 1 ? "shot" : "shots"}`,
        winners: topDrinker.winners,
        accent: "#ffb703",
      });
    }
  }

  return slides;
}

function playAwardSfx(kind: AwardKind) {
  stopAwardSfx();
  switch (kind) {
    case "maior-mentiroso":
      playEvilLaugh();
      break;
    case "trouxa-da-mesa":
      playLoserSound();
      break;
    case "detector-de-mentiras":
      playDetectiveDing();
      break;
    case "conto-do-pescador":
      playMasterLiarAward();
      break;
    case "rei-do-shot":
      playDrinkCallout();
      break;
  }
}

export function FibbageAwardsShow({
  fibbage,
  players,
  drinkMode,
  onFinish,
  stageMode = false,
  canSkip = false,
}: FibbageAwardsShowProps) {
  const [slides] = useState<AwardSlide[]>(() =>
    buildAwardSlides(fibbage, players, drinkMode)
  );
  const [index, setIndex] = useState(0);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    preloadAwardSfx();
    return () => {
      stopAwardSfx();
    };
  }, []);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const slide = slides[index];
    if (!slide) {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinishRef.current?.();
      }
      return;
    }

    playAwardSfx(slide.kind);

    const delay =
      slide.kind === "conto-do-pescador" || slide.kind === "maior-mentiroso"
        ? 5200
        : 4500;
    const timer = window.setTimeout(() => {
      if (index + 1 < slides.length) {
        setIndex((i) => i + 1);
      } else if (!finishedRef.current) {
        finishedRef.current = true;
        onFinishRef.current?.();
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [index, slides]);

  const current = slides[index];
  if (!current) return null;

  return (
    <div className="flex flex-col gap-5">
      {/* Progress bar & optional Host skip */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-1 gap-1.5">
          {slides.map((s, idx) => (
            <div
              key={s.kind}
              className={`h-2 flex-1 rounded-full border border-[#10132a] transition-colors ${
                idx < index
                  ? "bg-[#00e5c3]"
                  : idx === index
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
                stopAwardSfx();
                onFinishRef.current?.();
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border-2 border-[#fff6e5]/25 bg-[#171b3a] px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-[#fff6e5]/80 hover:text-white active:scale-95"
          >
            Pular
            <FastForward className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Dedicated Award Screen */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.kind}
          initial={{ opacity: 0, scale: 0.85, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: -20 }}
          transition={{ type: "spring", stiffness: 300, damping: 22 }}
          className={`relative overflow-hidden rounded-3xl border-[3px] bg-[#171b3a] text-[#fff6e5] text-center flex flex-col items-center gap-6 ${
            stageMode ? "px-12 py-12" : "px-6 py-8"
          }`}
          style={{
            borderColor: current.accent,
            boxShadow: `8px 8px 0 ${current.accent}`,
          }}
        >
          {/* Illustrated Award Trophy */}
          <FibbageAwardArt kind={current.kind} large={stageMode} />

          {/* Award Title */}
          <div className="flex flex-col items-center gap-2">
            <h2
              className={`font-black uppercase tracking-tight leading-none ${
                stageMode ? "text-5xl lg:text-6xl" : "text-2xl"
              }`}
              style={{ color: current.accent }}
            >
              {current.title}
            </h2>
            <p
              className={`font-extrabold text-[#fff6e5]/80 ${
                stageMode ? "text-2xl" : "text-sm"
              }`}
            >
              {current.statLabel}
            </p>
          </div>

          {/* Winning Bluff Quote (only for Maior Mentira da Noite) */}
          {current.quote && (
            <motion.p
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className={`max-w-3xl rounded-2xl border-2 border-[#ffb703] bg-[#0e1026] px-6 py-4 font-black text-[#fff6e5] shadow-[5px_5px_0_#ffb703] [overflow-wrap:anywhere] ${
                stageMode ? "text-3xl lg:text-4xl" : "text-lg"
              }`}
            >
              &ldquo;{current.quote}&rdquo;
            </motion.p>
          )}

          {/* Winner(s) */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
            {current.winners.map((winner, idx) => (
              <motion.div
                key={winner.id}
                initial={{ scale: 0, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                transition={{
                  delay: 0.25 + idx * 0.1,
                  type: "spring",
                  stiffness: 380,
                  damping: 18,
                }}
                className={`flex flex-col items-center gap-2 rounded-2xl border-[3px] border-[#fff6e5]/20 bg-[#171b3a] text-[#fff6e5] shadow-[5px_5px_0_#090b1a] ${
                  stageMode ? "px-7 py-5 min-w-44" : "px-5 py-3.5 min-w-28"
                }`}
              >
                <AvatarBadge
                  avatar={winner.avatar}
                  size={stageMode ? "xl" : "lg"}
                />
                <span
                  className={`font-black tracking-tight ${
                    stageMode ? "text-3xl" : "text-base"
                  }`}
                >
                  {winner.name}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
