"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Eye,
  FastForward,
  Flame,
  Palette,
  Skull,
  ThumbsDown,
  ThumbsUp,
  Trophy,
} from "lucide-react";
import {
  playDetectiveDing,
  playDrinkCallout,
  playEvilLaugh,
  playLoserSound,
  playMasterLiarAward,
  playTruthFanfare,
  preloadAwardSfx,
  stopAwardSfx,
} from "@/lib/sound-fx";
import type { DrawfulGalleryEntry, DrawfulState, Player } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";

type DrawfulAwardKind =
  | "pintor-renascentista"
  | "leitor-letra-medico"
  | "picasso-da-shopee"
  | "curador-enganacao"
  | "melhor-desenho"
  | "pior-desenho"
  | "rei-do-shot";

interface DrawfulAwardSlide {
  kind: DrawfulAwardKind;
  title: string;
  subtitle: string;
  statLabel: string;
  winners: Player[];
  accent: string;
  artwork?: DrawfulGalleryEntry;
}

interface DrawfulAwardsShowProps {
  drawful: DrawfulState;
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

function buildDrawfulAwards(
  drawful: DrawfulState,
  players: Player[],
  drinkMode: boolean
): DrawfulAwardSlide[] {
  const stats = drawful.stats;
  if (!stats) return [];

  const slides: DrawfulAwardSlide[] = [];

  // 1. Pintor Renascentista (quem mais teve desenhos acertados)
  const topArtist = pickTopPlayers(stats.artistGuessedCount, players);
  if (topArtist.winners.length > 0) {
    slides.push({
      kind: "pintor-renascentista",
      title: "Pintor Renascentista",
      subtitle: "Desenhou tão bem que todo mundo entendeu",
      statLabel: `${topArtist.max} ${topArtist.max === 1 ? "acerto" : "acertos"} nos seus desenhos`,
      winners: topArtist.winners,
      accent: "#ffb703",
    });
  }

  // 2. Leitor de Letra de Médico (quem mais acertou desenhos alheios)
  const topReader = pickTopPlayers(stats.correctGuessCount, players);
  if (topReader.winners.length > 0) {
    slides.push({
      kind: "leitor-letra-medico",
      title: "Leitor de Letra de Médico",
      subtitle: "Decifrou até os piores rabiscos da mesa",
      statLabel: `Acertou ${topReader.max} ${topReader.max === 1 ? "desenho" : "desenhos"} alheios`,
      winners: topReader.winners,
      accent: "#00e5c3",
    });
  }

  // 3. Picasso da Shopee (pior desenhista — mais pessoas erraram seus desenhos)
  const worstArtist = pickTopPlayers(stats.artistMissedCount, players);
  if (worstArtist.winners.length > 0) {
    slides.push({
      kind: "picasso-da-shopee",
      title: "Picasso da Shopee",
      subtitle: "Arte abstrata demais pra compreensão humana",
      statLabel: `${worstArtist.max} ${worstArtist.max === 1 ? "pessoa errou" : "pessoas erraram"} seus desenhos`,
      winners: worstArtist.winners,
      accent: "#ff4d6d",
    });
  }

  // 4. Rei do Caô (quem mais enganou com títulos falsos)
  const topFooler = pickTopPlayers(stats.fooledCount, players);
  if (topFooler.winners.length > 0) {
    slides.push({
      kind: "curador-enganacao",
      title: "Rei do Caô",
      subtitle: "Os títulos falsos mais convincentes da noite",
      statLabel: `Enganou ${topFooler.max} ${topFooler.max === 1 ? "pessoa" : "pessoas"}`,
      winners: topFooler.winners,
      accent: "#ff4d6d",
    });
  }

  // 5. Melhor Desenho (mais likes)
  const gallery = stats.gallery ?? [];
  const bestArtwork = [...gallery]
    .filter((g) => g.likes > 0)
    .sort((a, b) => b.likes - a.likes || a.dislikes - b.dislikes)[0];
  if (bestArtwork) {
    const artist = players.find((p) => p.id === bestArtwork.artistId);
    if (artist) {
      slides.push({
        kind: "melhor-desenho",
        title: "Obra-Prima do Museu",
        subtitle: "Melhor desenho eleito pela galera",
        statLabel: `${bestArtwork.likes} ${bestArtwork.likes === 1 ? "like" : "likes"}`,
        winners: [artist],
        accent: "#00e5c3",
        artwork: bestArtwork,
      });
    }
  }

  // 6. Pior Desenho (mais dislikes)
  const worstArtwork = [...gallery]
    .filter((g) => g.dislikes > 0)
    .sort((a, b) => b.dislikes - a.dislikes || a.likes - b.likes)[0];
  if (worstArtwork) {
    const artist = players.find((p) => p.id === worstArtwork.artistId);
    if (artist) {
      slides.push({
        kind: "pior-desenho",
        title: "Crime Artístico",
        subtitle: "Pior desenho eleito pela galera",
        statLabel: `${worstArtwork.dislikes} ${worstArtwork.dislikes === 1 ? "dislike" : "dislikes"}`,
        winners: [artist],
        accent: "#ff4d6d",
        artwork: worstArtwork,
      });
    }
  }

  // 7. Rei do Shot (só no Modo Shot)
  if (drinkMode) {
    const topDrinker = pickTopPlayers(stats.shotsCount, players);
    if (topDrinker.winners.length > 0) {
      slides.push({
        kind: "rei-do-shot",
        title: "Rei do Shot",
        subtitle: "Honrou o Modo Shot até o fim",
        statLabel: `Mandou ${topDrinker.max} ${topDrinker.max === 1 ? "shot" : "shots"}`,
        winners: topDrinker.winners,
        accent: "#ffb703",
      });
    }
  }

  return slides;
}

function playDrawfulAwardSfx(kind: DrawfulAwardKind) {
  stopAwardSfx();
  switch (kind) {
    case "pintor-renascentista":
      playTruthFanfare();
      break;
    case "leitor-letra-medico":
      playDetectiveDing();
      break;
    case "picasso-da-shopee":
      playLoserSound();
      break;
    case "curador-enganacao":
      playEvilLaugh();
      break;
    case "melhor-desenho":
      playMasterLiarAward();
      break;
    case "pior-desenho":
      playLoserSound();
      break;
    case "rei-do-shot":
      playDrinkCallout();
      break;
  }
}

function AwardIcon({ kind }: { kind: DrawfulAwardKind }) {
  const cls = "h-10 w-10 text-[#0e1026]";
  switch (kind) {
    case "pintor-renascentista":
      return <Palette className={cls} />;
    case "leitor-letra-medico":
      return <Eye className={cls} />;
    case "picasso-da-shopee":
      return <Skull className={cls} />;
    case "curador-enganacao":
      return <Award className={cls} />;
    case "melhor-desenho":
      return <ThumbsUp className={cls} />;
    case "pior-desenho":
      return <ThumbsDown className={cls} />;
    case "rei-do-shot":
      return <Flame className={cls} />;
  }
}

export function DrawfulAwardsShow({
  drawful,
  players,
  drinkMode,
  onFinish,
  stageMode = false,
  canSkip = false,
}: DrawfulAwardsShowProps) {
  const [slides] = useState<DrawfulAwardSlide[]>(() =>
    buildDrawfulAwards(drawful, players, drinkMode)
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
    if (slides.length === 0) {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinishRef.current?.();
      }
      return;
    }

    const current = slides[index];
    if (!current) return;

    playDrawfulAwardSfx(current.kind);

    const timer = window.setTimeout(() => {
      if (index + 1 < slides.length) {
        setIndex((i) => i + 1);
      } else if (!finishedRef.current) {
        finishedRef.current = true;
        onFinishRef.current?.();
      }
    }, 5200);

    return () => window.clearTimeout(timer);
  }, [index, slides]);

  const current = slides[index];
  if (!current) return null;

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 text-[#ffb703]" />
        <span className="font-display text-sm font-extrabold uppercase tracking-[0.2em] text-[#ffb703]">
          Premiação Drawful • {index + 1}/{slides.length}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.kind}
          initial={{ opacity: 0, scale: 0.94, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: -14 }}
          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
          style={{
            borderColor: current.accent,
            boxShadow: `7px 7px 0 ${current.accent}`,
          }}
          className={`w-full rounded-2xl border-[3px] bg-gradient-to-br from-[#272d62] via-[#1c214a] to-[#131634] text-[#fff6e5] text-center flex flex-col items-center gap-4 ${
            stageMode ? "max-w-3xl p-8" : "p-6"
          }`}
        >
          <div
            className="flex h-16 w-16 -rotate-3 items-center justify-center rounded-2xl border-[3px] border-[#090b1a] shadow-[4px_4px_0_#090b1a]"
            style={{ backgroundColor: current.accent }}
          >
            <AwardIcon kind={current.kind} />
          </div>

          <div>
            <h2
              className={`font-display font-extrabold leading-tight text-[#fff6e5] ${
                stageMode ? "text-4xl lg:text-5xl" : "text-2xl"
              }`}
            >
              {current.title}
            </h2>
            <p className="mt-1 text-sm font-bold text-[#fff6e5]/70">
              {current.subtitle}
            </p>
          </div>

          {current.artwork && (
            <div className="w-full max-w-xs rounded-2xl border-[3px] border-[#090b1a] bg-[#0c0f24] p-2 shadow-[4px_4px_0_#090b1a]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={current.artwork.imageDataUrl}
                alt={current.artwork.realPrompt}
                className="w-full aspect-square rounded-xl object-contain"
              />
              <p className="mt-2 px-2 pb-1 font-display text-sm font-extrabold text-[#fff6e5]">
                &ldquo;{current.artwork.realPrompt}&rdquo;
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            {current.winners.map((w) => (
              <div
                key={w.id}
                className="inline-flex items-center gap-2.5 rounded-2xl border-2 border-[#fff6e5]/15 bg-[#0e1026] px-4 py-2.5 text-[#fff6e5] shadow-[4px_4px_0_#090b1a]"
              >
                <AvatarBadge
                  avatar={w.avatar}
                  size={stageMode ? "lg" : "md"}
                />
                <span
                  className={`font-display font-extrabold ${
                    stageMode ? "text-2xl" : "text-lg"
                  }`}
                >
                  {w.name}
                </span>
              </div>
            ))}
          </div>

          <span
            className="rounded-lg border-2 border-[#090b1a] px-3.5 py-1 font-mono text-sm font-extrabold text-[#0e1026]"
            style={{ backgroundColor: current.accent }}
          >
            {current.statLabel}
          </span>
        </motion.div>
      </AnimatePresence>

      {canSkip && (
        <button
          type="button"
          onClick={() => {
            stopAwardSfx();
            if (!finishedRef.current) {
              finishedRef.current = true;
              onFinishRef.current?.();
            }
          }}
          className="box-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-[#090b1a] bg-[#171b3a] px-4 py-2 text-xs font-extrabold text-[#fff6e5]/85 shadow-[3px_3px_0_#090b1a]"
        >
          Pular premiação
          <FastForward className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
