"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Sparkles, Volume2 } from "lucide-react";
import type { GameAction } from "@/lib/room-store";
import {
  isAudioLocked,
  playPop,
  playWhoosh,
  startElevatorMusic,
  stopElevatorMusic,
  unlockAudio,
} from "@/lib/sound-fx";
import { getIntensityLabel, type Player, type RoomState } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";
import { ShotGlassIcon } from "../../ui/shot-glass-icon";
import { FibbageAwardsShow } from "./fibbage-awards-show";
import { FibbageDrinkScreen } from "./fibbage-drink-screen";
import { FibbageReactionOverlay } from "./fibbage-reactions";
import { FibbageRevealShow } from "./fibbage-reveal-show";
import { FibbageScoreboard } from "./fibbage-scoreboard";
import {
  FibbagePromptCard,
  FibbageSoundToggle,
  FibbageTimerBar,
} from "./fibbage-shell";

interface FibbageStageTVProps {
  room: RoomState;
  dispatch: (action: GameAction) => void;
}

const BULB_COUNT = 14;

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

function LivePlayerStatusStrip({
  players,
  readyIds,
  subjectPlayerId,
}: {
  players: Player[];
  readyIds: Set<string>;
  subjectPlayerId?: string | null;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
      {players.map((p) => {
        const isSubject = subjectPlayerId === p.id;
        const isReady = readyIds.has(p.id);

        return (
          <motion.div
            key={p.id}
            animate={isReady ? { y: [0, -6, 0] } : undefined}
            transition={{ duration: 0.35 }}
            className={`relative flex items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2 transition-all ${
              isSubject
                ? "border-[#ffb703] bg-[#ffb703]/20 text-[#ffb703]"
                : isReady
                  ? "border-[#00e5c3] bg-[#00e5c3]/20 text-[#fff6e5] shadow-[0_0_16px_rgba(0,229,195,0.28)]"
                  : "border-[#fff6e5]/15 bg-[#14172b]/80 text-zinc-400 opacity-45 grayscale"
            }`}
          >
            <AvatarBadge avatar={p.avatar} size="sm" />
            <span className="text-base font-black tracking-tight max-w-28 truncate">
              {p.name}
            </span>
            {isSubject ? (
              <span className="rounded-md bg-[#ffb703] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#10132a]">
                TEMA
              </span>
            ) : isReady ? (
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

export function FibbageStageTV({ room, dispatch }: FibbageStageTVProps) {
  const fb = room.fibbage;
  const [audioLocked, setAudioLocked] = useState(false);

  // Detect browser autoplay lock on fresh TV tabs & unlock on first click/keypress
  useEffect(() => {
    setAudioLocked(isAudioLocked());
    const handleUnlock = async () => {
      const ok = await unlockAudio();
      if (ok) {
        setAudioLocked(false);
        playPop();
      }
    };
    window.addEventListener("pointerdown", handleUnlock, { once: true });
    window.addEventListener("keydown", handleUnlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, []);

  // Play cozy elevator lounge music during writing/voting; stop for reveal/scoreboard/shot SFX
  useEffect(() => {
    const isThinkingPhase =
      fb?.phase === "secret-setup" ||
      fb?.phase === "bluffing" ||
      fb?.phase === "voting";
    if (isThinkingPhase) {
      startElevatorMusic();
    } else {
      stopElevatorMusic();
    }
    return () => {
      stopElevatorMusic();
    };
  }, [fb?.phase]);

  // Play whoosh when a question card swoops onto the TV
  useEffect(() => {
    if (
      fb?.currentPrompt &&
      (fb.phase === "bluffing" || fb.phase === "voting")
    ) {
      playWhoosh();
    }
  }, [fb?.phase, fb?.currentPrompt]);

  if (!fb) return null;

  const readySecretIds = new Set(
    room.players
      .filter((p) => {
        const batch = fb.secrets.filter(
          (s) => s.roundNumber >= room.currentRound && s.playerId === p.id
        );
        return batch.length > 0 && batch.every((s) => s.realAnswer !== null);
      })
      .map((p) => p.id)
  );

  const readyBluffIds = new Set(Object.keys(fb.lies));
  const readyVoteIds = new Set(Object.keys(fb.votes));

  return (
    <main className="min-h-dvh w-full flex flex-col justify-between px-6 py-4 lg:px-12 lg:py-6">
      <FibbageReactionOverlay roomCode={room.code} stageMode />
      <div className="mx-auto w-full max-w-[1440px] flex-1 flex flex-col gap-5">
        {/* Ornate Jackbox Studio Top Bar */}
        <header className="flex items-center justify-between gap-4 rounded-2xl border-2 border-[#fff6e5]/20 bg-[#171b3a]/90 px-5 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-3.5">
            <div className="inline-flex items-center gap-2 -rotate-1 rounded-xl border-[3px] border-[#10132a] bg-gradient-to-r from-[#ffb703] to-[#ffd166] px-4 py-1.5 text-2xl font-black uppercase tracking-tight text-[#10132a] shadow-[4px_4px_0_#ff4d6d]">
              <Sparkles className="h-5 w-5" />
              FIBBAGE
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
              <span className="rounded-lg border border-[#fff6e5]/20 bg-[#10132a]/80 px-3 py-1 text-[#fff6e5]">
                {getIntensityLabel(room.config.gameId, room.config.intensity)}
              </span>
              <span className="rounded-lg border border-[#fff6e5]/20 bg-[#10132a]/80 px-3 py-1 text-[#fff6e5]">
                Rodada {room.currentRound}/{room.config.rounds}
              </span>
              {fb.totalTurnsInRound > 1 && fb.phase !== "secret-setup" && (
                <span className="rounded-lg border-2 border-[#10132a] bg-[#ff4d6d] px-3 py-1 font-black text-[#fff6e5] shadow-[2px_2px_0_#10132a]">
                  Pergunta {fb.turnIndex + 1}/{fb.totalTurnsInRound}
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
            <FibbageSoundToggle scope="stage" />
          </div>
        </header>

        {/* Main Studio Viewport */}
        <div className="flex-1 flex flex-col justify-center gap-5">
          {/* 1. SECRET SETUP */}
          {fb.phase === "secret-setup" && (
            <div className="flex flex-col gap-6">
              <FibbageTimerBar
                phaseEndsAt={fb.phaseEndsAt}
                phaseDurationSec={fb.phaseDurationSec}
                onExpire={() =>
                  dispatch({
                    type: "fibbage:timeout",
                    expectedPhase: "secret-setup",
                    expectedRound: room.currentRound,
                    expectedTurnIndex: fb.turnIndex,
                  })
                }
                label={`VERDADES ENVIADAS (${readySecretIds.size}/${room.players.length})`}
                size="lg"
              />

              <div className="rounded-3xl border-[3px] border-[#ffb703] bg-[#1a1f44]/95 shadow-[0_14px_40px_rgba(0,0,0,0.5)] overflow-hidden">
                <MarqueeBulbs />
                <div className="px-8 py-6 text-center flex flex-col items-center gap-2">
                  <span className="inline-block -rotate-1 rounded-lg border-2 border-[#10132a] bg-[#00e5c3] px-3.5 py-0.5 text-xs font-black uppercase tracking-[0.2em] text-[#10132a]">
                    O TEMA É VOCÊ
                  </span>
                  <h2 className="text-4xl lg:text-5xl font-black tracking-tight text-[#fff6e5]">
                    Respondam em segredo no celular!
                  </h2>
                </div>
                <MarqueeBulbs />
              </div>

              {/* Big TV Player Status Grid */}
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
                {room.players.map((p) => {
                  const isReady = readySecretIds.has(p.id);
                  return (
                    <motion.div
                      key={p.id}
                      animate={isReady ? { scale: [1, 1.05, 1] } : undefined}
                      transition={{ duration: 0.35 }}
                      className={`relative flex flex-col items-center justify-center gap-3 rounded-3xl border-[3px] p-5 text-center transition-all duration-300 ${
                        isReady
                          ? "border-[#00e5c3] bg-[#1d2247] text-[#fff6e5] shadow-[0_0_24px_rgba(0,229,195,0.28)]"
                          : "border-[#fff6e5]/15 bg-[#14172b]/80 text-zinc-400 opacity-45 grayscale"
                      }`}
                    >
                      <AvatarBadge avatar={p.avatar} size="xl" />
                      <p className="text-xl lg:text-2xl font-black tracking-tight truncate w-full">
                        {p.name}
                      </p>
                      {isReady ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#10132a] bg-[#00e5c3] px-3 py-0.5 text-xs font-black uppercase tracking-wider text-[#10132a]">
                          <Check className="h-3.5 w-3.5 stroke-[3.2]" />
                          Pronto
                        </span>
                      ) : (
                        <span className="text-xs font-black uppercase tracking-widest text-zinc-400 animate-pulse">
                          Escrevendo...
                        </span>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. BLUFFING */}
          {fb.phase === "bluffing" && (
            <div className="flex flex-col gap-6">
              <FibbageTimerBar
                phaseEndsAt={fb.phaseEndsAt}
                phaseDurationSec={fb.phaseDurationSec}
                onExpire={() =>
                  dispatch({
                    type: "fibbage:timeout",
                    expectedPhase: "bluffing",
                    expectedRound: room.currentRound,
                    expectedTurnIndex: fb.turnIndex,
                  })
                }
                label="INVENTANDO MENTIRAS"
                size="lg"
              />

              <div className="rounded-3xl border-[3px] border-[#ff4d6d] bg-[#1a1f44]/90 p-3 shadow-[0_14px_40px_rgba(0,0,0,0.5)]">
                <MarqueeBulbs />
                <div className="p-3">
                  <FibbagePromptCard
                    tag="HORA DO BLEFE • OLHEM PRO CELULAR"
                    prompt={fb.currentPrompt}
                    isDoubleRound={fb.isDoubleRound}
                    accent="magenta"
                    large
                  />
                </div>
                <MarqueeBulbs />
              </div>

              <LivePlayerStatusStrip
                players={room.players}
                readyIds={readyBluffIds}
                subjectPlayerId={fb.subjectPlayerId}
              />
            </div>
          )}

          {/* 3. VOTING */}
          {fb.phase === "voting" && (
            <div className="flex flex-col gap-5">
              <FibbageTimerBar
                phaseEndsAt={fb.phaseEndsAt}
                phaseDurationSec={fb.phaseDurationSec}
                onExpire={() =>
                  dispatch({
                    type: "fibbage:timeout",
                    expectedPhase: "voting",
                    expectedRound: room.currentRound,
                    expectedTurnIndex: fb.turnIndex,
                  })
                }
                label="QUAL É A VERDADE?"
                size="lg"
              />

              <FibbagePromptCard
                tag="ACHE A VERDADE NO CELULAR"
                prompt={fb.currentPrompt}
                isDoubleRound={fb.isDoubleRound}
                accent="mint"
                large
              />

              <div
                className={`grid gap-4 ${
                  fb.options.length <= 4
                    ? "grid-cols-2"
                    : fb.options.length <= 6
                      ? "grid-cols-3"
                      : "grid-cols-2 lg:grid-cols-4"
                }`}
              >
                {fb.options.map((opt, idx) => (
                  <motion.div
                    key={opt.id}
                    initial={{ opacity: 0, scale: 0.9, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ delay: idx * 0.05, type: "spring" }}
                    className="flex min-h-28 items-center justify-center rounded-2xl border-[3px] border-[#10132a] bg-[#171b3a] px-5 py-6 text-center text-[#fff6e5] shadow-[5px_5px_0_#000]"
                  >
                    <p className="text-2xl lg:text-3xl font-black leading-tight [overflow-wrap:anywhere]">
                      {opt.text}
                    </p>
                  </motion.div>
                ))}
              </div>

              <LivePlayerStatusStrip
                players={room.players}
                readyIds={readyVoteIds}
                subjectPlayerId={fb.subjectPlayerId}
              />
            </div>
          )}

          {/* 4. CHOREOGRAPHED REVEAL */}
          {fb.phase === "reveal" && (
            <div className="flex flex-col gap-6">
              <FibbagePromptCard
                tag="HORA DA VERDADE"
                prompt={fb.currentPrompt}
                isDoubleRound={fb.isDoubleRound}
                accent="yellow"
                large
              />
              <FibbageRevealShow
                key={`stage-reveal-${room.currentRound}-${fb.turnIndex}`}
                fibbage={fb}
                players={room.players}
                onFinish={() =>
                  dispatch({
                    type: "fibbage:advance",
                    expectedPhase: "reveal",
                    expectedRound: room.currentRound,
                    expectedTurnIndex: fb.turnIndex,
                  })
                }
                stageMode
              />
            </div>
          )}

          {/* 5. HORA DO SHOT */}
          {fb.phase === "drink-penalty" && (
            <FibbageDrinkScreen
              players={room.players}
              drinkPenalties={room.drinkPenalties}
              stageMode
            />
          )}

          {/* 6. END-OF-GAME AWARDS CEREMONY */}
          {fb.phase === "awards" && (
            <FibbageAwardsShow
              key={`stage-awards-${room.currentRound}`}
              fibbage={fb}
              players={room.players}
              drinkMode={room.config.drinkMode}
              onFinish={() =>
                dispatch({
                  type: "fibbage:advance",
                  expectedPhase: "awards",
                  expectedRound: room.currentRound,
                  expectedTurnIndex: fb.turnIndex,
                })
              }
              stageMode
            />
          )}

          {/* 7. SCOREBOARD / GAME OVER */}
          {(fb.phase === "round-scoreboard" || fb.phase === "game-over") && (
            <div className="flex flex-col gap-5">
              {fb.phase === "round-scoreboard" && (
                <FibbageTimerBar
                  phaseEndsAt={fb.phaseEndsAt}
                  phaseDurationSec={fb.phaseDurationSec}
                  onExpire={() =>
                    dispatch({
                      type: "fibbage:timeout",
                      expectedPhase: "round-scoreboard",
                      expectedRound: room.currentRound,
                      expectedTurnIndex: fb.turnIndex,
                    })
                  }
                  label={
                    room.config.drinkMode && room.drinkPenalties.length > 0
                      ? "HORA DO SHOT!"
                      : fb.turnIndex + 1 < fb.totalTurnsInRound
                        ? "PRÓXIMA PERGUNTA"
                        : "NOVA RODADA"
                  }
                  size="lg"
                  silent
                />
              )}
              <FibbageScoreboard
                players={room.players}
                drinkMode={room.config.drinkMode}
                drinkPenalties={room.drinkPenalties}
                fibbage={fb}
                isFinal={fb.phase === "game-over"}
                stageMode
              />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
