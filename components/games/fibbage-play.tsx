"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  FastForward,
  RotateCcw,
  Send,
  Tv,
} from "lucide-react";
import { ShotGlassIcon } from "../ui/shot-glass-icon";
import { isDuplicateLie, isMatchingTruth } from "@/lib/games/fibbage";
import { normalizeText } from "@/lib/prompt-engine";
import type { GameAction } from "@/lib/room-store";
import { returnToLobby, startGame } from "@/lib/room-store";
import {
  playError,
  playPhaseStart,
  playPop,
  startElevatorMusic,
  stopElevatorMusic,
} from "@/lib/sound-fx";
import type { Player, RoomState } from "@/lib/types";
import { FibbageAwardsShow } from "./fibbage/fibbage-awards-show";
import { FibbageDrinkScreen } from "./fibbage/fibbage-drink-screen";
import { FibbageReactionBar } from "./fibbage/fibbage-reactions";
import { FibbageRevealShow } from "./fibbage/fibbage-reveal-show";
import { PlayerWaitStrip } from "./player-wait-strip";
import { FibbageScoreboard } from "./fibbage/fibbage-scoreboard";
import { FibbagePromptCard, FibbageTimerBar } from "./fibbage/fibbage-shell";

interface Props {
  room: RoomState;
  player: Player;
  dispatch: (action: GameAction) => void;
  onSwitchPlayer?: (playerId: string) => void;
}

export function FibbagePlay({
  room,
  player,
  dispatch,
  onSwitchPlayer,
}: Props) {
  const [text, setText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const fb = room.fibbage;
  const lastPhaseRef = useRef<string | null>(null);
  const errorTimerRef = useRef<number | null>(null);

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

  // Clear input & error whenever phase, turn, round or active player changes
  useEffect(() => {
    setText("");
    setFormError(null);
  }, [room.currentRound, fb?.turnIndex, fb?.phase, player.id]);

  // Play elevator lounge music in mobile-only mode during writing/voting; stop for reveal/scoreboard/shot SFX
  useEffect(() => {
    const shouldPlay =
      room.config.displayMode !== "stage-tv" &&
      (fb?.phase === "secret-setup" ||
        fb?.phase === "bluffing" ||
        fb?.phase === "voting");
    if (shouldPlay) {
      startElevatorMusic();
    } else {
      stopElevatorMusic();
    }
    return () => {
      stopElevatorMusic();
    };
  }, [room.config.displayMode, fb?.phase]);

  useEffect(() => {
    if (!fb) return;
    const key = `${room.currentRound}-${fb.turnIndex}-${fb.phase}`;
    if (lastPhaseRef.current && lastPhaseRef.current !== key) {
      if (
        fb.phase === "secret-setup" ||
        fb.phase === "bluffing" ||
        fb.phase === "voting"
      ) {
        playPhaseStart();
      }
    }
    lastPhaseRef.current = key;
  }, [fb, room.currentRound]);

  const handleTimeout = useCallback(() => {
    if (!fb) return;
    dispatch({
      type: "fibbage:timeout",
      expectedPhase: fb.phase,
      expectedRound: room.currentRound,
      expectedTurnIndex: fb.turnIndex,
    });
  }, [dispatch, fb, room.currentRound]);

  const handleRevealFinish = useCallback(() => {
    if (!fb) return;
    dispatch({
      type: "fibbage:advance",
      expectedPhase: "reveal",
      expectedRound: room.currentRound,
      expectedTurnIndex: fb.turnIndex,
    });
  }, [dispatch, fb, room.currentRound]);

  if (!fb) return null;

  // 1. SECRET SETUP (O Tema é Você — 2 em 2 rodadas)
  if (fb.phase === "secret-setup") {
    const batchSecrets = fb.secrets.filter(
      (s) => s.roundNumber >= room.currentRound
    );
    const myBatch = batchSecrets.filter((s) => s.playerId === player.id);
    const answeredByMe = myBatch.filter((s) => s.realAnswer !== null).length;
    const nextSecret = myBatch.find((s) => s.realAnswer === null);

    return (
      <div className="flex flex-col gap-5 pb-20">
        <FibbageTimerBar
          phaseEndsAt={fb.phaseEndsAt}
          phaseDurationSec={fb.phaseDurationSec}
          onExpire={handleTimeout}
          label={
            myBatch.length > 1
              ? `SUAS VERDADES (${Math.min(answeredByMe + 1, myBatch.length)}/${myBatch.length})`
              : "SUA VERDADE"
          }
        />

        <PlayerWaitStrip
          players={room.players}
          readyIds={
            new Set(
              room.players
                .filter((p) =>
                  batchSecrets
                    .filter((s) => s.playerId === p.id)
                    .every((s) => s.realAnswer !== null)
                )
                .map((p) => p.id)
            )
          }
        />

        {nextSecret ? (
          <>
            <FibbagePromptCard
              key={nextSecret.questionId}
              tag={
                myBatch.length > 1
                  ? `PERGUNTA ${answeredByMe + 1} DE ${myBatch.length} • SÓ VOCÊ VÊ`
                  : "PERGUNTA • SÓ VOCÊ VÊ"
              }
              prompt={nextSecret.secretQuestion}
              accent="yellow"
            />

            <motion.form
              animate={
                formError ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : { x: 0 }
              }
              transition={{ duration: 0.4 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!text.trim()) return;
                if (!normalizeText(text)) {
                  triggerError("Digite pelo menos uma letra ou número!");
                  return;
                }
                playPop();
                setFormError(null);
                dispatch({
                  type: "fibbage:secret",
                  playerId: player.id,
                  answer: text,
                });
                setText("");
              }}
              className="flex flex-col gap-3"
            >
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
                <input
                  type="text"
                  maxLength={45}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Manda a verdade curta e direta..."
                  className="w-full rounded-2xl border-[3px] border-[#10132a] bg-[#171b3a] px-4 py-4 pr-14 text-base font-bold text-[#fff6e5] placeholder:text-[#fff6e5]/40 shadow-[4px_4px_0_#000] outline-none focus:border-[#ffb703]"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-[#fff6e5]/45">
                  {text.length}/45
                </span>
              </div>
              <button
                type="submit"
                disabled={!text.trim()}
                className="flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#10132a] bg-[#ffb703] px-5 py-3.5 text-base font-black uppercase tracking-wider text-[#10132a] shadow-[5px_5px_0_#ff4d6d] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:opacity-40"
              >
                <Send className="h-4 w-4 stroke-[2.8]" />
                Enviar
              </button>
            </motion.form>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl border-[3px] border-[#10132a] bg-[#171b3a] p-6 text-center shadow-[6px_6px_0_#00e5c3] flex flex-col items-center gap-3"
          >
            <CheckCircle2 className="h-11 w-11 text-[#00e5c3]" />
            <p className="text-xl font-black uppercase tracking-tight text-[#fff6e5]">
              Enviado!
            </p>
          </motion.div>
        )}
      </div>
    );
  }

  const isSubject = fb.subjectPlayerId === player.id;
  const switchCandidate = room.players.find(
    (p) => p.isBot && p.id !== player.id && p.id !== fb.subjectPlayerId
  );

  // 2. BLUFFING PHASE
  if (fb.phase === "bluffing") {
    const alreadyBluffed = Boolean(fb.lies[player.id]);
    const totalBluffers = room.players.filter(
      (p) => p.id !== fb.subjectPlayerId
    ).length;
    const submittedCount = Object.keys(fb.lies).length;

    const handleSubmitLie = (e: React.FormEvent) => {
      e.preventDefault();
      if (!text.trim()) return;
      if (!normalizeText(text)) {
        triggerError("Digite pelo menos uma letra ou número!");
        return;
      }
      if (isMatchingTruth(text, fb.currentTruth)) {
        triggerError("Ops! Você digitou a VERDADE — escreva uma mentira!");
        return;
      }
      if (isDuplicateLie(text, fb.lies)) {
        triggerError("Alguém já mandou essa mentira — inventa outra!");
        return;
      }
      playPop();
      setFormError(null);
      dispatch({ type: "fibbage:lie", playerId: player.id, lie: text });
      setText("");
    };

    return (
      <div className="flex flex-col gap-5 pb-20">
        <FibbageTimerBar
          phaseEndsAt={fb.phaseEndsAt}
          phaseDurationSec={fb.phaseDurationSec}
          onExpire={handleTimeout}
          label={`BLEFES NA MESA (${submittedCount}/${totalBluffers})`}
        />

        <PlayerWaitStrip
          players={room.players}
          readyIds={new Set(Object.keys(fb.lies))}
          excludeIds={fb.subjectPlayerId ? new Set([fb.subjectPlayerId]) : undefined}
        />

        <FibbagePromptCard
          tag="INVENTE UMA MENTIRA"
          prompt={fb.currentPrompt}
          isDoubleRound={fb.isDoubleRound}
          accent="magenta"
        />

        {isSubject ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border-[3px] border-[#10132a] bg-[#171b3a] p-6 text-center shadow-[6px_6px_0_#ffb703] flex flex-col items-center gap-3"
          >
            <Eye className="h-10 w-10 text-[#ffb703]" />
            <p className="text-lg font-black uppercase text-[#fff6e5]">
              A rodada é sobre você!
            </p>
            <p className="text-xs font-semibold text-[#fff6e5]/70">
              Faz cara de paisagem enquanto a galera tenta inventar mentiras sobre sua resposta.
            </p>
            {onSwitchPlayer && switchCandidate && (
              <button
                type="button"
                onClick={() => onSwitchPlayer(switchCandidate.id)}
                className="mt-1 rounded-xl border-2 border-[#10132a] bg-[#ffb703] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#10132a] shadow-[3px_3px_0_#ff4d6d] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Testar blefe como {switchCandidate.name}
              </button>
            )}
          </motion.div>
        ) : alreadyBluffed ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl border-[3px] border-[#10132a] bg-[#171b3a] p-6 text-center shadow-[6px_6px_0_#00e5c3] flex flex-col items-center gap-3"
          >
            <CheckCircle2 className="h-10 w-10 text-[#00e5c3]" />
            <p className="text-lg font-black uppercase text-[#fff6e5]">
              Blefe lançado!
            </p>
          </motion.div>
        ) : (
          <motion.form
            onSubmit={handleSubmitLie}
            animate={
              formError ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : { x: 0 }
            }
            transition={{ duration: 0.4 }}
            className="flex flex-col gap-3"
          >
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
              <input
                type="text"
                maxLength={45}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Escreva uma mentira que cole..."
                className="w-full rounded-2xl border-[3px] border-[#10132a] bg-[#171b3a] px-4 py-4 pr-14 text-base font-bold text-[#fff6e5] placeholder:text-[#fff6e5]/40 shadow-[4px_4px_0_#000] outline-none focus:border-[#ff4d6d]"
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-[#fff6e5]/45">
                {text.length}/45
              </span>
            </div>

            <button
              type="submit"
              disabled={!text.trim()}
              className="flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#10132a] bg-[#ff4d6d] px-4 py-3.5 text-sm font-black uppercase tracking-wider text-[#10132a] shadow-[5px_5px_0_#ffb703] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:opacity-40"
            >
              <Send className="h-4 w-4 stroke-[2.8]" />
              Enviar blefe
            </button>
          </motion.form>
        )}
      </div>
    );
  }

  // 3. VOTING PHASE
  if (fb.phase === "voting") {
    const myVote = fb.votes[player.id];
    const totalVoters = room.players.filter(
      (p) => p.id !== fb.subjectPlayerId
    ).length;
    const votedCount = Object.keys(fb.votes).length;
    const visibleOptions = fb.options.filter(
      (opt) => !opt.authorIds.includes(player.id)
    );
    const useCompactGrid = visibleOptions.length >= 5;

    return (
      <div className="flex flex-col gap-3.5 pb-16">
        <FibbageTimerBar
          phaseEndsAt={fb.phaseEndsAt}
          phaseDurationSec={fb.phaseDurationSec}
          onExpire={handleTimeout}
          label={`ACHE A VERDADE (${votedCount}/${totalVoters})`}
        />

        <FibbagePromptCard
          tag="QUAL É A VERDADE?"
          prompt={fb.currentPrompt}
          isDoubleRound={fb.isDoubleRound}
          accent="mint"
        />

        {isSubject && (
          <div className="rounded-2xl border-2 border-[#10132a] bg-[#ffb703] px-4 py-2.5 text-center text-xs font-black uppercase tracking-wider text-[#10132a] shadow-[4px_4px_0_#000] flex flex-col items-center gap-2">
            <span>
              Você já sabe a verdade — só assiste a galera cair nos blefes!
            </span>
            {onSwitchPlayer && switchCandidate && (
              <button
                type="button"
                onClick={() => onSwitchPlayer(switchCandidate.id)}
                className="rounded-xl border-2 border-[#10132a] bg-[#ff4d6d] px-3.5 py-1.5 text-[11px] font-black uppercase text-[#10132a] shadow-[3px_3px_0_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Assumir {switchCandidate.name} pra votar agora
              </button>
            )}
          </div>
        )}

        <div
          className={
            useCompactGrid ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2.5"
          }
        >
          {visibleOptions.map((opt, idx) => {
            const selected = myVote === opt.id;
            const disabled = isSubject || Boolean(myVote);

            return (
              <motion.button
                key={opt.id}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                disabled={disabled}
                onClick={() => {
                  playPop();
                  dispatch({
                    type: "fibbage:vote",
                    voterId: player.id,
                    optionId: opt.id,
                  });
                }}
                className={`flex w-full items-center justify-center rounded-2xl border-[3px] border-[#10132a] text-center transition ${
                  useCompactGrid
                    ? "min-h-16 px-3 py-2.5"
                    : "min-h-14 px-4 py-3.5"
                } ${
                  selected
                    ? "bg-[#ffb703] text-[#10132a] shadow-[4px_4px_0_#ff4d6d]"
                    : "bg-[#171b3a] text-[#fff6e5] shadow-[4px_4px_0_#000] hover:border-[#00e5c3] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                } disabled:cursor-default`}
              >
                <span
                  className={`font-black leading-tight [overflow-wrap:anywhere] ${
                    useCompactGrid ? "text-sm" : "text-base"
                  }`}
                >
                  {opt.text}
                </span>
              </motion.button>
            );
          })}
        </div>

        <PlayerWaitStrip
          players={room.players}
          readyIds={new Set(Object.keys(fb.votes))}
          excludeIds={fb.subjectPlayerId ? new Set([fb.subjectPlayerId]) : undefined}
          className="mt-10"
        />
      </div>
    );
  }

  const isTvMode = room.config.displayMode === "stage-tv";

  // 4. CHOREOGRAPHED ANIMATED REVEAL
  if (fb.phase === "reveal") {
    if (isTvMode) {
      return (
        <div className="flex flex-col gap-4 pb-20">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
            <Tv className="h-8 w-8 text-zinc-400" />
            <p className="text-lg font-bold tracking-tight text-zinc-200">
              Olhe pra TV
            </p>
          </div>

          <FibbageReactionBar roomCode={room.code} player={player} />

          {player.isHost && (
            <button
              type="button"
              onClick={() => {
                playPop();
                handleRevealFinish();
              }}
              className="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-300 hover:text-white active:scale-[0.98]"
            >
              Pular apuração
              <FastForward className="h-4 w-4" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-5 pb-20">
        <FibbagePromptCard
          tag="HORA DA VERDADE"
          prompt={fb.currentPrompt}
          isDoubleRound={fb.isDoubleRound}
          accent="yellow"
        />

        <FibbageRevealShow
          key={`reveal-${room.currentRound}-${fb.turnIndex}`}
          fibbage={fb}
          players={room.players}
          onFinish={handleRevealFinish}
          canSkip={player.isHost}
        />
      </div>
    );
  }

  // 5. DEDICATED DRINK PENALTY SCREEN (Modo Copo, after Scoreboard — manual Host skip)
  if (fb.phase === "drink-penalty") {
    const iMustDrink = room.drinkPenalties.some((p) => p.playerId === player.id);

    return (
      <div className="flex flex-col gap-5 pb-20">
        {isTvMode ? (
          <>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
              {iMustDrink ? (
                <ShotGlassIcon className="h-9 w-9 text-zinc-200" />
              ) : (
                <Tv className="h-8 w-8 text-zinc-400" />
              )}
              <p className="text-lg font-bold tracking-tight text-zinc-200">
                {iMustDrink ? "Hora do shot!" : "Olhe pra TV"}
              </p>
            </div>
            <FibbageReactionBar roomCode={room.code} player={player} />
          </>
        ) : (
          <FibbageDrinkScreen
            players={room.players}
            drinkPenalties={room.drinkPenalties}
          />
        )}

        {player.isHost ? (
          <button
            type="button"
            onClick={() => {
              playPop();
              dispatch({
                type: "fibbage:advance",
                expectedPhase: "drink-penalty",
                expectedRound: room.currentRound,
                expectedTurnIndex: fb.turnIndex,
              });
            }}
            className="flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#10132a] bg-[#00e5c3] px-5 py-3.5 text-base font-black uppercase tracking-wider text-[#10132a] shadow-[5px_5px_0_#ffb703] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
          >
            Continuar
            <ArrowRight className="h-5 w-5 stroke-[2.8]" />
          </button>
        ) : (
          <div className="rounded-2xl border-2 border-[#10132a] bg-[#171b3a] px-4 py-3 text-center text-xs font-black uppercase tracking-wider text-[#fff6e5]/70">
            Aguardando o host...
          </div>
        )}
      </div>
    );
  }

  // 6. END-OF-GAME AWARDS CEREMONY
  if (fb.phase === "awards") {
    const finishAwards = () =>
      dispatch({
        type: "fibbage:advance",
        expectedPhase: "awards",
        expectedRound: room.currentRound,
        expectedTurnIndex: fb.turnIndex,
      });

    if (isTvMode) {
      return (
        <div className="flex flex-col gap-4 pb-20">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
            <Tv className="h-8 w-8 text-zinc-400" />
            <p className="text-lg font-bold tracking-tight text-zinc-200">
              Olhe pra TV
            </p>
          </div>

          <FibbageReactionBar roomCode={room.code} player={player} />

          {player.isHost && (
            <button
              type="button"
              onClick={() => {
                playPop();
                finishAwards();
              }}
              className="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-300 hover:text-white active:scale-[0.98]"
            >
              Pular premiação
              <FastForward className="h-4 w-4" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-5 pb-20">
        <FibbageAwardsShow
          key={`awards-${room.currentRound}`}
          fibbage={fb}
          players={room.players}
          drinkMode={room.config.drinkMode}
          onFinish={finishAwards}
          canSkip={player.isHost}
        />
      </div>
    );
  }

  // 7. ROUND SCOREBOARD & GAME OVER
  return (
    <div className="flex flex-col gap-5 pb-20">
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
          {fb.phase === "round-scoreboard" && (
            <FibbageTimerBar
              phaseEndsAt={fb.phaseEndsAt}
              phaseDurationSec={fb.phaseDurationSec}
              onExpire={handleTimeout}
              label={
                room.config.drinkMode && room.drinkPenalties.length > 0
                  ? "HORA DO SHOT!"
                  : fb.turnIndex + 1 < fb.totalTurnsInRound
                    ? "PRÓXIMA PERGUNTA"
                    : "NOVA RODADA"
              }
              silent
            />
          )}

          <FibbageScoreboard
            players={room.players}
            currentPlayerId={player.id}
            drinkMode={room.config.drinkMode}
            drinkPenalties={room.drinkPenalties}
            fibbage={fb}
            isFinal={fb.phase === "game-over"}
          />
        </>
      )}

      {fb.phase === "round-scoreboard" ? (
        player.isHost ? (
          <button
            type="button"
            onClick={() => {
              playPop();
              dispatch({
                type: "fibbage:advance",
                expectedPhase: "round-scoreboard",
                expectedRound: room.currentRound,
                expectedTurnIndex: fb.turnIndex,
              });
            }}
            className="flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#10132a] bg-[#00e5c3] px-5 py-3.5 text-base font-black uppercase tracking-wider text-[#10132a] shadow-[5px_5px_0_#ffb703] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
          >
            {room.config.drinkMode && room.drinkPenalties.length > 0
              ? "Ir para Hora do Shot!"
              : fb.turnIndex + 1 < fb.totalTurnsInRound
                ? `Próxima pergunta (${fb.turnIndex + 2}/${fb.totalTurnsInRound})`
                : room.config.category === "o-tema-e-voce" &&
                    !fb.secrets.some((s) => s.roundNumber === room.currentRound + 1)
                  ? `Novas verdades • Rodada ${room.currentRound + 1}`
                  : `Ir para Rodada ${room.currentRound + 1}`}
            <ArrowRight className="h-5 w-5 stroke-[2.8]" />
          </button>
        ) : null
      ) : player.isHost ? (
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              playPop();
              startGame(room.code);
            }}
            className="flex-1 flex min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#10132a] bg-[#ffb703] px-4 py-3.5 text-sm font-black uppercase tracking-wider text-[#10132a] shadow-[5px_5px_0_#ff4d6d] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
          >
            <RotateCcw className="h-4 w-4 stroke-[2.8]" />
            Jogar de novo
          </button>
          <button
            type="button"
            onClick={() => returnToLobby(room.code)}
            className="rounded-2xl border-[3px] border-[#10132a] bg-[#171b3a] px-5 py-3.5 text-sm font-black uppercase text-[#fff6e5] shadow-[4px_4px_0_#000]"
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
