"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Palette, Volume2 } from "lucide-react";
import type { GameAction } from "@/lib/room-store";
import {
  isAudioLocked,
  playPhaseStart,
  playVictoryFanfare,
  startElevatorMusic,
  stopElevatorMusic,
  unlockAudio,
} from "@/lib/sound-fx";
import { INTENSITY_META, type RoomState } from "@/lib/types";
import { AvatarBadge } from "../../avatar-badge";
import { ScoreboardView } from "../../scoreboard-view";
import { ShotGlassIcon } from "../../ui/shot-glass-icon";
import { FibbageDrinkScreen } from "../fibbage/fibbage-drink-screen";
import { FibbageReactionOverlay } from "../fibbage/fibbage-reactions";
import { FibbageSoundToggle, FibbageTimerBar } from "../fibbage/fibbage-shell";
import { DrawfulAwardsShow } from "./drawful-awards-show";
import { DrawfulRevealShow } from "./drawful-reveal-show";

interface Props {
  room: RoomState;
  dispatch: (action: GameAction) => void;
}

export function DrawfulStageTV({ room, dispatch }: Props) {
  const dr = room.drawful;
  const lastPhaseRef = useRef<string | null>(null);
  const [audioLocked, setAudioLocked] = useState(false);

  useEffect(() => {
    setAudioLocked(isAudioLocked());
    const handleUnlock = async () => {
      const ok = await unlockAudio();
      if (ok) {
        setAudioLocked(false);
        if (
          room.drawful?.phase === "drawing" ||
          room.drawful?.phase === "titling" ||
          room.drawful?.phase === "voting"
        ) {
          startElevatorMusic();
        }
      }
    };
    window.addEventListener("pointerdown", handleUnlock);
    window.addEventListener("keydown", handleUnlock);
    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, [room.drawful?.phase]);

  useEffect(() => {
    const shouldPlay =
      dr?.phase === "drawing" ||
      dr?.phase === "titling" ||
      dr?.phase === "voting";
    if (shouldPlay) {
      startElevatorMusic();
    } else {
      stopElevatorMusic();
    }
    return () => {
      stopElevatorMusic();
    };
  }, [dr?.phase]);

  useEffect(() => {
    if (!dr) return;
    const key = `${room.currentRound}-${dr.activeDrawingIndex}-${dr.phase}`;
    if (lastPhaseRef.current && lastPhaseRef.current !== key) {
      if (
        dr.phase === "drawing" ||
        dr.phase === "titling" ||
        dr.phase === "voting"
      ) {
        playPhaseStart();
      } else if (dr.phase === "game-over") {
        playVictoryFanfare();
      }
    }
    lastPhaseRef.current = key;
  }, [dr, room.currentRound]);

  const handleTimeout = useCallback(() => {
    if (!dr) return;
    dispatch({
      type: "drawful:timeout",
      expectedPhase: dr.phase,
      expectedRound: room.currentRound,
      expectedDrawingIndex: dr.activeDrawingIndex,
    });
  }, [dispatch, dr, room.currentRound]);

  const handleRevealFinish = useCallback(() => {
    if (!dr) return;
    dispatch({
      type: "drawful:advance",
      expectedPhase: "reveal",
      expectedRound: room.currentRound,
      expectedDrawingIndex: dr.activeDrawingIndex,
    });
  }, [dispatch, dr, room.currentRound]);

  const handleAwardsFinish = useCallback(() => {
    if (!dr) return;
    dispatch({
      type: "drawful:advance",
      expectedPhase: "awards",
      expectedRound: room.currentRound,
      expectedDrawingIndex: dr.activeDrawingIndex,
    });
  }, [dispatch, dr, room.currentRound]);

  if (!dr) return null;

  const active = dr.drawings[dr.activeDrawingIndex];

  return (
    <main className="min-h-dvh flex flex-col justify-between p-6 lg:p-10">
      <FibbageReactionOverlay roomCode={room.code} />

      {audioLocked && (
        <button
          type="button"
          onClick={async () => {
            const ok = await unlockAudio();
            if (ok) setAudioLocked(false);
          }}
          className="fixed bottom-6 right-6 z-50 inline-flex items-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-4 py-2.5 text-sm font-extrabold text-[#0e1026] shadow-[4px_4px_0_#ff4d6d]"
        >
          <Volume2 className="h-4 w-4" />
          Ativar som da TV
        </button>
      )}

      <div className="mx-auto w-full max-w-6xl flex-1 flex flex-col gap-6">
        {/* Studio Header */}
        <header className="flex items-center justify-between gap-4 border-b-2 border-[#fff6e5]/12 pb-4">
          <div className="flex items-center gap-4">
            <div className="flex h-13 w-13 -rotate-3 items-center justify-center rounded-2xl border-[3px] border-[#090b1a] bg-[#00e5c3] shadow-[4px_4px_0_#ffb703]">
              <Palette className="h-7 w-7 text-[#0e1026]" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#fff6e5]">
                Drawful
              </h1>
              <div className="flex items-center gap-3 text-sm font-bold text-[#fff6e5]/70">
                <span>{INTENSITY_META[room.config.intensity].label}</span>
                <span>•</span>
                <span className="tabular-nums">
                  Rodada {room.currentRound} / {room.config.rounds}
                </span>
                {dr.phase !== "drawing" &&
                  dr.phase !== "round-scoreboard" &&
                  dr.phase !== "drink-penalty" &&
                  dr.phase !== "awards" &&
                  dr.phase !== "game-over" && (
                    <>
                      <span>•</span>
                      <span className="tabular-nums text-[#00e5c3]">
                        Desenho {dr.activeDrawingIndex + 1}/{dr.drawings.length}
                      </span>
                    </>
                  )}
                {room.config.drinkMode && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 text-[#ff4d6d]">
                      <ShotGlassIcon className="h-4 w-4" /> Modo Shot
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <FibbageSoundToggle scope="stage" />
        </header>

        {/* Main Stage */}
        <div className="flex-1 flex flex-col justify-center">
          {/* 1. DRAWING PHASE */}
          {dr.phase === "drawing" && (
            <div className="flex flex-col gap-6 max-w-3xl mx-auto w-full">
              <FibbageTimerBar
                phaseEndsAt={dr.phaseEndsAt}
                phaseDurationSec={dr.phaseDurationSec}
                onExpire={handleTimeout}
                label="HORA DE DESENHAR"
                size="lg"
              />
              <div className="box-card rounded-2xl p-10 text-center flex flex-col items-center gap-5">
                <span className="rounded-lg border-2 border-[#090b1a] bg-[#00e5c3] px-3 py-1 text-sm font-extrabold text-[#0e1026]">
                  Sem borracha!
                </span>
                <h2 className="font-display text-5xl font-extrabold text-[#fff6e5]">
                  Desenhem seus prompts no celular!
                </h2>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  {room.players.map((p) => {
                    const done = Boolean(
                      dr.drawings.find((d) => d.artistId === p.id)?.imageDataUrl
                    );
                    return (
                      <div
                        key={p.id}
                        className={`inline-flex items-center gap-2 rounded-xl border-2 border-[#090b1a] px-3.5 py-2 transition-opacity ${
                          done
                            ? "bg-[#00e5c3] text-[#0e1026] shadow-[3px_3px_0_#090b1a]"
                            : "bg-[#0e1026] text-[#fff6e5]/55 opacity-60"
                        }`}
                      >
                        <AvatarBadge avatar={p.avatar} size="xs" />
                        <span className="text-sm font-extrabold">{p.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. TITLING / VOTING / REVEAL */}
          {active &&
            (dr.phase === "titling" ||
              dr.phase === "voting" ||
              dr.phase === "reveal") && (
              <div className="flex flex-col gap-5">
                {dr.phase !== "reveal" && (
                  <FibbageTimerBar
                    phaseEndsAt={dr.phaseEndsAt}
                    phaseDurationSec={dr.phaseDurationSec}
                    onExpire={handleTimeout}
                    label={
                      dr.phase === "titling"
                        ? `TÍTULOS FALSOS (${Object.keys(active.lies).length}/${room.players.length - 1})`
                        : `VOTOS NA MESA (${Object.keys(active.votes).length}/${room.players.length - 1})`
                    }
                    size="lg"
                  />
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  {/* Giant Drawing Frame */}
                  <div className="lg:col-span-6">
                    <div className="box-card rounded-2xl p-4 shadow-[6px_6px_0_#00e5c3]">
                      {active.imageDataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={active.imageDataUrl}
                          alt="Desenho no palco"
                          className="w-full max-h-[58dvh] rounded-xl border-2 border-[#090b1a] bg-[#0c0f24] object-contain"
                        />
                      )}
                    </div>
                  </div>

                  {/* Right Column: Prompt / Options / Choreographed Reveal */}
                  <div className="lg:col-span-6 flex flex-col gap-3">
                    {dr.phase === "titling" && (
                      <div className="box-card rounded-2xl p-8 text-center flex flex-col items-center gap-4">
                        <span className="rounded-lg border-2 border-[#090b1a] bg-[#ff4d6d] px-3 py-1 text-sm font-extrabold text-[#0e1026]">
                          O que diabos é isso?
                        </span>
                        <h2 className="font-display text-4xl font-extrabold text-[#fff6e5]">
                          Inventem um título falso no celular!
                        </h2>
                        <p className="text-base font-semibold text-[#fff6e5]/65">
                          Quem desenhou só assiste e segura o riso.
                        </p>
                      </div>
                    )}

                    {dr.phase === "voting" && (
                      <div className="flex flex-col gap-3">
                        <span className="inline-block self-start rounded-lg border-2 border-[#090b1a] bg-[#ffb703] px-3 py-1 text-sm font-extrabold text-[#0e1026]">
                          Qual é o título original?
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {active.options.map((opt, idx) => (
                            <motion.div
                              key={opt.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.05 }}
                              className="box-card rounded-2xl p-5 flex items-center justify-center text-center min-h-20"
                            >
                              <p className="font-display text-2xl font-extrabold text-[#fff6e5] leading-snug">
                                {opt.text}
                              </p>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    )}

                    {dr.phase === "reveal" && (
                      <DrawfulRevealShow
                        key={`tv-reveal-${room.currentRound}-${dr.activeDrawingIndex}`}
                        drawing={active}
                        players={room.players}
                        onFinish={handleRevealFinish}
                        stageMode
                      />
                    )}
                  </div>
                </div>
              </div>
            )}

          {/* 3. ROUND SCOREBOARD */}
          {dr.phase === "round-scoreboard" && (
            <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full">
              <FibbageTimerBar
                phaseEndsAt={dr.phaseEndsAt}
                phaseDurationSec={dr.phaseDurationSec}
                onExpire={handleTimeout}
                label="PRÓXIMA ETAPA"
                size="lg"
                silent
              />
              <ScoreboardView
                players={room.players}
                drinkMode={room.config.drinkMode}
                drinkPenalties={room.drinkPenalties}
                stageMode
              />
            </div>
          )}

          {/* 4. DRINK PENALTY (MODO SHOT) */}
          {dr.phase === "drink-penalty" && (
            <div className="max-w-3xl mx-auto w-full">
              <FibbageDrinkScreen
                players={room.players}
                drinkPenalties={room.drinkPenalties}
                stageMode
              />
            </div>
          )}

          {/* 5. AWARDS CEREMONY */}
          {dr.phase === "awards" && (
            <div className="max-w-4xl mx-auto w-full">
              <DrawfulAwardsShow
                key={`tv-awards-${room.currentRound}`}
                drawful={dr}
                players={room.players}
                drinkMode={room.config.drinkMode}
                onFinish={handleAwardsFinish}
                stageMode
              />
            </div>
          )}

          {/* 6. GAME OVER */}
          {dr.phase === "game-over" && (
            <div className="max-w-4xl mx-auto w-full">
              <ScoreboardView
                players={room.players}
                drinkMode={room.config.drinkMode}
                drinkPenalties={room.drinkPenalties}
                isFinal
                stageMode
              />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
