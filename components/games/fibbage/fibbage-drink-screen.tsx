"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { playDrinkCallout, stopAwardSfx } from "@/lib/sound-fx";
import type { DrinkPenalty, Player } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";
import { ShotGlassIcon } from "../../ui/shot-glass-icon";

interface FibbageDrinkScreenProps {
  players: Player[];
  drinkPenalties: DrinkPenalty[];
  stageMode?: boolean;
  subtitle?: string;
  showReasons?: boolean;
  footer?: React.ReactNode;
}

const SHOT_RAIN = [
  { left: "4%", size: 28, duration: 4.8, delay: 0.0, rot: -18, color: "#ffb703" },
  { left: "12%", size: 38, duration: 5.6, delay: 1.4, rot: 22, color: "#ff4d6d" },
  { left: "21%", size: 24, duration: 4.2, delay: 0.7, rot: -12, color: "#00e5c3" },
  { left: "30%", size: 42, duration: 6.1, delay: 2.1, rot: 16, color: "#ffb703" },
  { left: "40%", size: 30, duration: 4.9, delay: 0.3, rot: -24, color: "#ff4d6d" },
  { left: "50%", size: 36, duration: 5.4, delay: 1.8, rot: 14, color: "#ffb703" },
  { left: "60%", size: 26, duration: 4.4, delay: 0.9, rot: -16, color: "#00e5c3" },
  { left: "69%", size: 40, duration: 5.9, delay: 2.5, rot: 20, color: "#ffb703" },
  { left: "78%", size: 32, duration: 4.7, delay: 0.5, rot: -20, color: "#ff4d6d" },
  { left: "86%", size: 36, duration: 5.3, delay: 1.6, rot: 18, color: "#00e5c3" },
  { left: "93%", size: 28, duration: 4.5, delay: 1.1, rot: -14, color: "#ffb703" },
];

export function FibbageDrinkScreen({
  players,
  drinkPenalties,
  stageMode = false,
  subtitle = "Não acertou nem enganou ninguém",
  showReasons = false,
  footer,
}: FibbageDrinkScreenProps) {
  const drinkers = drinkPenalties
    .map((pen) => ({
      player: players.find((p) => p.id === pen.playerId),
      reason: pen.reason,
    }))
    .filter((entry): entry is { player: Player; reason: string } =>
      Boolean(entry.player)
    );

  useEffect(() => {
    playDrinkCallout();
    return () => {
      stopAwardSfx();
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={`relative overflow-hidden rounded-3xl border-[3px] border-[#ffb703] bg-[#171b3a]/95 text-[#fff6e5] shadow-[8px_8px_0_#ff4d6d] flex flex-col items-center text-center gap-6 ${
        stageMode ? "px-10 py-12" : "px-5 py-8"
      }`}
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 20%, rgba(255, 183, 3, 0.24), transparent 58%), radial-gradient(circle at 50% 95%, rgba(255, 77, 109, 0.22), transparent 55%)",
      }}
    >
      {/* Animated rain of shot glasses in the background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {SHOT_RAIN.map((drop, idx) => (
          <motion.div
            key={idx}
            initial={{ y: -60, rotate: drop.rot, opacity: 0 }}
            animate={{
              y: stageMode ? 540 : 420,
              rotate: drop.rot + 35,
              opacity: [0, 0.26, 0.24, 0],
            }}
            transition={{
              duration: drop.duration,
              delay: drop.delay,
              repeat: Infinity,
              ease: "linear",
            }}
            className="absolute top-0"
            style={{ left: drop.left, color: drop.color }}
          >
            <ShotGlassIcon
              style={{
                width: stageMode ? drop.size * 1.25 : drop.size,
                height: stageMode ? drop.size * 1.25 : drop.size,
              }}
            />
          </motion.div>
        ))}
      </div>

      {/* Large corner shot watermark */}
      <motion.div
        aria-hidden="true"
        animate={{ rotate: [-12, -5, -12] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -right-8 -top-6 text-[#ffb703]/15"
      >
        <ShotGlassIcon className={stageMode ? "h-60 w-60" : "h-36 w-36"} />
      </motion.div>

      {/* Clean bold title (no icon right before text) */}
      <div className="relative z-10 flex flex-col items-center gap-2">
        <h2
          className={`font-black uppercase tracking-tight leading-none text-[#ffb703] drop-shadow-[4px_4px_0_#10132a] ${
            stageMode ? "text-6xl lg:text-7xl" : "text-3xl"
          }`}
        >
          HORA DO SHOT!
        </h2>
        <p
          className={`font-bold text-[#fff6e5]/85 max-w-2xl ${
            stageMode ? "text-xl" : "text-xs"
          }`}
        >
          {subtitle}
        </p>
      </div>

      {/* Drinkers Spotlight Grid */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 w-full">
        {drinkers.map(({ player, reason }, idx) => (
          <motion.div
            key={player.id}
            initial={{ scale: 0, y: 20, rotate: idx % 2 === 0 ? -10 : 10 }}
            animate={{ scale: 1, y: 0, rotate: idx % 2 === 0 ? -1.5 : 1.5 }}
            transition={{
              delay: 0.1 + idx * 0.09,
              type: "spring",
              stiffness: 400,
              damping: 18,
            }}
            className={`flex flex-col items-center gap-2 rounded-2xl border-[3px] border-[#10132a] bg-[#fff6e5] text-[#10132a] shadow-[5px_5px_0_#00e5c3] ${
              stageMode ? "px-6 py-4 min-w-36" : "px-4 py-3 min-w-24"
            }`}
          >
            <AvatarBadge avatar={player.avatar} size={stageMode ? "xl" : "md"} />
            <span
              className={`font-black tracking-tight ${
                stageMode ? "text-2xl" : "text-sm"
              }`}
            >
              {player.name}
            </span>
            {showReasons && reason && (
              <span className="rounded-md bg-[#10132a] px-2 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#ffb703]">
                {reason}
              </span>
            )}
          </motion.div>
        ))}
      </div>

      {footer && <div className="relative z-10 w-full">{footer}</div>}
    </motion.div>
  );
}
