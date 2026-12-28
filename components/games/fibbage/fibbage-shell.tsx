"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Flame, Volume2, VolumeX } from "lucide-react";
import {
  isAudioLocked,
  isSoundMuted,
  playPop,
  playTick,
  setSoundMuted,
  unlockAudio,
} from "@/lib/sound-fx";

export function FibbageStageBackdrop({
  children,
  className = "",
  stageMode = false,
}: {
  children: React.ReactNode;
  className?: string;
  stageMode?: boolean;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <div
      className={`relative min-h-dvh w-full overflow-x-hidden ${
        stageMode ? "resenha-backdrop-stage" : "resenha-backdrop"
      } text-[#fff6e5] ${className}`}
    >
      {stageMode && (
        <>
          {/* Rotating Jackbox-style TV studio sunburst beams (paused when reduced motion is enabled) */}
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={
              reduceMotion
                ? undefined
                : { duration: 90, repeat: Infinity, ease: "linear" }
            }
            className="motion-sunburst pointer-events-none fixed left-1/2 top-1/2 -ml-[120vmax] -mt-[120vmax] h-[240vmax] w-[240vmax] opacity-[0.07]"
            style={{
              backgroundImage:
                "repeating-conic-gradient(from 0deg, #ffb703 0deg 8deg, transparent 8deg 24deg)",
            }}
          />

          {/* Decorative floating studio glyphs */}
          <motion.span
            aria-hidden="true"
            animate={
              reduceMotion ? undefined : { y: [0, -14, 0], rotate: [-12, -4, -12] }
            }
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="motion-ambient pointer-events-none fixed left-8 top-28 select-none font-display font-black text-7xl text-[#ffb703]/10"
          >
            ?
          </motion.span>
          <motion.span
            aria-hidden="true"
            animate={
              reduceMotion ? undefined : { y: [0, 16, 0], rotate: [15, 6, 15] }
            }
            transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
            className="motion-ambient pointer-events-none fixed right-10 bottom-20 select-none font-display font-black text-8xl text-[#ff4d6d]/10"
          >
            !
          </motion.span>
          <motion.span
            aria-hidden="true"
            animate={
              reduceMotion
                ? undefined
                : { scale: [1, 1.2, 1], opacity: [0.12, 0.24, 0.12] }
            }
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
            className="motion-ambient pointer-events-none fixed right-24 top-32 select-none text-3xl text-[#00e5c3]"
          >
            ✦
          </motion.span>
          <motion.span
            aria-hidden="true"
            animate={
              reduceMotion
                ? undefined
                : { scale: [1, 1.25, 1], opacity: [0.1, 0.22, 0.1] }
            }
            transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
            className="motion-ambient pointer-events-none fixed left-20 bottom-28 select-none text-2xl text-[#ffb703]"
          >
            ◆
          </motion.span>
        </>
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function FibbageSoundToggle({
  scope = "mobile",
}: {
  scope?: "mobile" | "stage";
}) {
  const [muted, setMuted] = useState(() => isSoundMuted(scope));

  const toggle = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next, scope);
    if (!next) {
      unlockAudio();
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? "Ativar som" : "Silenciar som"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#fff6e5]/25 bg-[#171b3a] text-[#ffb703] shadow-[3px_3px_0_#000] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
    >
      {muted ? <VolumeX className="h-4 w-4 text-zinc-400" /> : <Volume2 className="h-4 w-4" />}
    </button>
  );
}

export function FibbageAudioUnlockBanner({
  compact: _compact = false,
}: {
  compact?: boolean;
}) {
  useEffect(() => {
    const handleUnlock = () => {
      void unlockAudio();
    };
    window.addEventListener("pointerdown", handleUnlock, { once: true });
    window.addEventListener("keydown", handleUnlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, []);

  return null;
}

export function FibbageTimerBar({
  phaseEndsAt,
  phaseDurationSec,
  onExpire,
  label,
  size = "md",
  silent = false,
}: {
  phaseEndsAt: number | null;
  phaseDurationSec: number;
  onExpire?: () => void;
  label?: string;
  size?: "md" | "lg";
  silent?: boolean;
}) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    phaseEndsAt ? Math.max(0, phaseEndsAt - Date.now()) : phaseDurationSec * 1000
  );
  const expiredRef = useRef(false);
  const lastSecRef = useRef<number | null>(null);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    expiredRef.current = false;
    lastSecRef.current = null;
    if (!phaseEndsAt) return;

    const tick = () => {
      const ms = Math.max(0, phaseEndsAt - Date.now());
      setRemainingMs(ms);
      const sec = Math.ceil(ms / 1000);
      if (sec !== lastSecRef.current) {
        lastSecRef.current = sec;
        if (!silent && sec > 0) {
          playTick(sec <= 5, sec % 2 === 1);
        }
      }
      if (ms <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current?.();
      }
    };

    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [phaseEndsAt, silent]);

  if (!phaseEndsAt || phaseDurationSec <= 0) return null;

  const totalMs = phaseDurationSec * 1000;
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const seconds = Math.ceil(remainingMs / 1000);
  const isUrgent = seconds <= 5;
  const isWarning = seconds <= 12 && !isUrgent;

  const barColor = isUrgent
    ? "#ff4d6d"
    : isWarning
      ? "#ffb703"
      : "#00e5c3";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#fff6e5]/75">
          {label ?? "TEMPO"}
        </span>
        <motion.span
          key={isUrgent ? seconds : "steady"}
          initial={isUrgent ? { scale: 1.3 } : false}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 20 }}
          className={`inline-flex items-center gap-1 rounded-lg border-2 border-[#10132a] px-2.5 py-0.5 font-mono font-black shadow-[3px_3px_0_#000] ${
            size === "lg" ? "text-2xl px-3.5 py-1" : "text-sm"
          }`}
          style={{
            backgroundColor: barColor,
            color: "#10132a",
          }}
        >
          {seconds}s
        </motion.span>
      </div>

      <div
        className={`w-full overflow-hidden rounded-full border-2 border-[#fff6e5]/30 bg-[#171b3a] shadow-[3px_3px_0_#000] ${
          size === "lg" ? "h-4" : "h-3"
        }`}
      >
        <div
          className="h-full transition-[width] duration-100 ease-linear"
          style={{
            width: `${pct}%`,
            backgroundColor: barColor,
          }}
        />
      </div>
    </div>
  );
}

export function FibbagePromptCard({
  tag,
  prompt,
  isDoubleRound,
  accent = "magenta",
  large = false,
}: {
  tag: string;
  prompt: string;
  isDoubleRound?: boolean;
  accent?: "magenta" | "yellow" | "mint";
  large?: boolean;
}) {
  const shadowColor =
    accent === "yellow" ? "#ffb703" : accent === "mint" ? "#00e5c3" : "#ff4d6d";

  // Highlight ____ blanks cleanly as visual pills
  const parts = prompt.split(/(_{2,})/g);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, rotate: -0.8 }}
      animate={{ opacity: 1, y: 0, rotate: -0.4 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      className={`relative rounded-2xl border-[3px] border-[#10132a] bg-[#fff6e5] text-[#10132a] ${
        large ? "p-7 lg:p-9" : "p-5"
      }`}
      style={{ boxShadow: `6px 6px 0 ${shadowColor}` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span
          className="inline-block -rotate-1 rounded-md border-2 border-[#10132a] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-[0.16em]"
          style={{ backgroundColor: shadowColor, color: "#10132a" }}
        >
          {tag}
        </span>

        {isDoubleRound && (
          <span className="inline-flex items-center gap-1 rotate-1 rounded-md border-2 border-[#10132a] bg-[#ffb703] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#10132a]">
            <Flame className="h-3.5 w-3.5 fill-[#ff4d6d] text-[#ff4d6d]" />
            FINAL 2X
          </span>
        )}
      </div>

      <p
        className={`font-black leading-snug tracking-tight ${
          large ? "text-3xl lg:text-4xl" : "text-xl"
        }`}
      >
        {parts.map((part, idx) =>
          /^_{2,}$/.test(part) ? (
            <span
              key={idx}
              className="mx-1 inline-block rounded-lg border-2 border-[#10132a] bg-[#ffb703] px-3 py-0.5 align-baseline text-transparent select-none"
            >
              ______
            </span>
          ) : (
            <span key={idx}>{part}</span>
          )
        )}
      </p>
    </motion.div>
  );
}
