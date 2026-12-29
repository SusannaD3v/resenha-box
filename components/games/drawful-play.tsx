"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  FastForward,
  Palette,
  RotateCcw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Tv,
} from "lucide-react";
import {
  isDrawfulDuplicateLie,
  isDrawfulMatchingTruth,
} from "@/lib/games/drawful";
import { normalizeText } from "@/lib/prompt-engine";
import type { GameAction } from "@/lib/room-store";
import { returnToLobby, startGame } from "@/lib/room-store";
import {
  playError,
  playPhaseStart,
  playPop,
  playVictoryFanfare,
  startElevatorMusic,
  stopElevatorMusic,
} from "@/lib/sound-fx";
import type { DrawfulDrawing, Player, RoomState } from "@/lib/types";
import { DrawingCanvas } from "../drawing-canvas";
import { ScoreboardView } from "../scoreboard-view";
import { ShotGlassIcon } from "../ui/shot-glass-icon";
import { FibbageDrinkScreen } from "./fibbage/fibbage-drink-screen";
import { FibbageReactionBar } from "./fibbage/fibbage-reactions";
import { FibbageTimerBar } from "./fibbage/fibbage-shell";
import { DrawfulAwardsShow } from "./drawful/drawful-awards-show";
import { DrawfulRevealShow } from "./drawful/drawful-reveal-show";
import { PlayerWaitStrip } from "./player-wait-strip";

interface Props {
  room: RoomState;
  player: Player;
  dispatch: (action: GameAction) => void;
}

function DrawingRatingButtons({
  drawing,
  playerId,
  onRate,
  showCounts = false,
}: {
  drawing: DrawfulDrawing;
  playerId: string;
  onRate: (rating: "like" | "dislike") => void;
  showCounts?: boolean;
}) {
  const ratings = drawing.ratings ?? {};
  const myRating = ratings[playerId];
  const likes = Object.values(ratings).filter((r) => r === "like").length;
  const dislikes = Object.values(ratings).filter((r) => r === "dislike").length;

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => {
          playPop();
          onRate("like");
        }}
        aria-label="Curtir desenho"
        aria-pressed={myRating === "like"}
        className={`box-btn-subtle inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold transition-colors ${
          myRating === "like"
            ? "border-[#090b1a] bg-[#00e5c3] text-[#0e1026] shadow-[2px_2px_0_#090b1a]"
            : "border-[#fff6e5]/15 bg-[#0e1026] text-[#fff6e5]/55 hover:text-[#fff6e5]/85"
        }`}
      >
        <ThumbsUp className="h-3.5 w-3.5" />
        {showCounts && <span className="font-mono tabular-nums">{likes}</span>}
      </button>

      <button
        type="button"
        onClick={() => {
          playPop();
          onRate("dislike");
        }}
        aria-label="Não curtir desenho"
        aria-pressed={myRating === "dislike"}
        className={`box-btn-subtle inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold transition-colors ${
          myRating === "dislike"
            ? "border-[#090b1a] bg-[#ff4d6d] text-[#0e1026] shadow-[2px_2px_0_#090b1a]"
            : "border-[#fff6e5]/15 bg-[#0e1026] text-[#fff6e5]/55 hover:text-[#fff6e5]/85"
        }`}
      >
        <ThumbsDown className="h-3.5 w-3.5" />
        {showCounts && (
          <span className="font-mono tabular-nums">{dislikes}</span>
        )}
      </button>
    </div>
  );
}

export function DrawfulPlay({ room, player, dispatch }: Props) {
  const [title, setTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const dr = room.drawful;
  const lastPhaseRef = useRef<string | null>(null);
  const errorTimerRef = useRef<number | null>(null);

  const isTvMode = room.config.displayMode === "stage-tv";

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

  useEffect(() => {
    setTitle("");
    setFormError(null);
  }, [room.currentRound, dr?.activeDrawingIndex, dr?.phase, player.id]);

  // Elevator lounge music in mobile-only mode during drawing/titling/voting
  useEffect(() => {
    const shouldPlay =
      !isTvMode &&
      (dr?.phase === "drawing" ||
        dr?.phase === "titling" ||
        dr?.phase === "voting");
    if (shouldPlay) {
      startElevatorMusic();
    } else {
      stopElevatorMusic();
    }
    return () => {
      stopElevatorMusic();
    };
  }, [isTvMode, dr?.phase]);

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
      } else if (dr.phase === "game-over" && !isTvMode) {
        playVictoryFanfare();
      }
    }
    lastPhaseRef.current = key;
  }, [dr, room.currentRound, isTvMode]);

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

  // 1. DRAWING PHASE
  if (dr.phase === "drawing") {
    const myDrawing = dr.drawings.find((d) => d.artistId === player.id);

    return (
      <div className="flex flex-col gap-2.5 pb-4">
        <FibbageTimerBar
          phaseEndsAt={dr.phaseEndsAt}
          phaseDurationSec={dr.phaseDurationSec}
          onExpire={handleTimeout}
          label="DESENHE AGORA"
        />

        <PlayerWaitStrip
          players={room.players}
          readyIds={
            new Set(
              dr.drawings
                .filter((d) => Boolean(d.imageDataUrl))
                .map((d) => d.artistId)
            )
          }
        />

        {myDrawing && !myDrawing.imageDataUrl ? (
          <div className="flex flex-col gap-2.5">
            <div
              className="box-paper rounded-2xl px-3.5 py-2.5"
              style={{ boxShadow: "4px 4px 0 #00e5c3" }}
            >
              <span className="inline-block rounded-md border-2 border-[#090b1a] bg-[#00e5c3] px-2 py-0.5 text-[10px] font-extrabold text-[#0e1026]">
                Seu prompt secreto
              </span>
              <p className="mt-1 font-display text-base font-extrabold leading-snug text-[#0e1026]">
                {myDrawing.realPrompt}
              </p>
            </div>
            <DrawingCanvas
              mode="drawful"
              submitLabel="Enviar obra de arte"
              onSubmit={(dataUrl) => {
                playPop();
                dispatch({
                  type: "drawful:draw",
                  artistId: player.id,
                  imageDataUrl: dataUrl,
                });
              }}
            />
          </div>
        ) : (
          <div className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-3 shadow-[5px_5px_0_#00e5c3]">
            <CheckCircle2 className="h-10 w-10 text-[#00e5c3]" />
            <p className="font-display text-xl font-extrabold text-[#fff6e5]">
              Desenho enviado!
            </p>
          </div>
        )}
      </div>
    );
  }

  const active = dr.drawings[dr.activeDrawingIndex];

  // 2. TITLING PHASE
  if (active && dr.phase === "titling") {
    const isArtist = active.artistId === player.id;
    const totalTitles = room.players.length - 1;
    const submittedCount = Object.keys(active.lies).length;

    const handleSubmitLie = (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim()) return;
      if (!normalizeText(title)) {
        triggerError("Digite pelo menos uma letra ou número!");
        return;
      }
      if (isDrawfulMatchingTruth(title, active.realPrompt)) {
        triggerError("Ops! Você acertou o título ORIGINAL — invente uma mentira!");
        return;
      }
      if (isDrawfulDuplicateLie(title, active.lies)) {
        triggerError("Alguém já mandou esse título — inventa outro!");
        return;
      }
      playPop();
      setFormError(null);
      dispatch({
        type: "drawful:lie",
        playerId: player.id,
        title,
      });
      setTitle("");
    };

    return (
      <div className="flex flex-col gap-4 pb-20">
        <FibbageTimerBar
          phaseEndsAt={dr.phaseEndsAt}
          phaseDurationSec={dr.phaseDurationSec}
          onExpire={handleTimeout}
          label={`TÍTULOS FALSOS (${submittedCount}/${totalTitles})`}
        />

        <PlayerWaitStrip
          players={room.players}
          readyIds={new Set(Object.keys(active.lies))}
          excludeIds={new Set([active.artistId])}
        />

        {/* Only show drawing image on phone in mobile-only mode */}
        {!isTvMode && active.imageDataUrl && (
          <div className="box-card rounded-2xl p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#00e5c3]">
                Desenho {dr.activeDrawingIndex + 1} de {dr.drawings.length}
              </span>
              {!isArtist && (
                <DrawingRatingButtons
                  drawing={active}
                  playerId={player.id}
                  onRate={(rating) =>
                    dispatch({
                      type: "drawful:rate",
                      playerId: player.id,
                      drawingId: active.id,
                      rating,
                    })
                  }
                />
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.imageDataUrl}
              alt="Desenho da rodada"
              className="w-full max-h-[44dvh] rounded-xl border-2 border-[#090b1a] bg-[#0c0f24] object-contain"
            />
          </div>
        )}

        {isArtist ? (
          <div className="flex flex-col gap-3">
            <div className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-2.5 shadow-[5px_5px_0_#ffb703]">
              <Palette className="h-9 w-9 text-[#ffb703]" />
              <p className="font-display text-xl font-extrabold text-[#fff6e5]">
                Esse desenho é seu!
              </p>
              <p className="text-xs font-semibold text-[#fff6e5]/70">
                Você não escreve nem vota nesta rodada — só acompanha a galera inventando títulos falsos.
              </p>
            </div>
            {isTvMode && (
              <FibbageReactionBar roomCode={room.code} player={player} />
            )}
          </div>
        ) : active.lies[player.id] ? (
          <div className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-2.5 shadow-[5px_5px_0_#00e5c3]">
            <CheckCircle2 className="h-9 w-9 text-[#00e5c3]" />
            <p className="font-display text-lg font-extrabold text-[#fff6e5]">
              Título falso enviado!
            </p>
          </div>
        ) : (
          <motion.form
            onSubmit={handleSubmitLie}
            animate={
              formError ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : { x: 0 }
            }
            transition={{ duration: 0.4 }}
            className="flex flex-col gap-3"
          >
            {isTvMode && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                <p className="text-xs font-bold text-[#fff6e5]/75">
                  Olhe na TV e invente um título falso!
                </p>
                <DrawingRatingButtons
                  drawing={active}
                  playerId={player.id}
                  onRate={(rating) =>
                    dispatch({
                      type: "drawful:rate",
                      playerId: player.id,
                      drawingId: active.id,
                      rating,
                    })
                  }
                />
              </div>
            )}

            <AnimatePresence>
              {formError && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="flex items-center gap-2 rounded-2xl border-2 border-[#090b1a] bg-[#ff4d6d] px-4 py-2.5 text-xs font-extrabold text-[#0e1026] shadow-[4px_4px_0_#ffb703]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {formError}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="relative">
              <input
                type="text"
                maxLength={55}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Invente um título que cole..."
                className="w-full rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] px-4 py-4 pr-14 text-base font-bold text-[#fff6e5] placeholder:text-[#fff6e5]/40 shadow-[4px_4px_0_#090b1a] outline-none focus:border-[#ff4d6d]"
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-[#fff6e5]/45">
                {title.length}/55
              </span>
            </div>

            <button
              type="submit"
              disabled={!title.trim()}
              className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ff4d6d] px-4 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ffb703] disabled:opacity-40"
            >
              <Send className="h-4 w-4 stroke-[2.6]" />
              Enviar título falso
            </button>
          </motion.form>
        )}
      </div>
    );
  }

  // 3. VOTING PHASE
  if (active && dr.phase === "voting") {
    const isArtist = active.artistId === player.id;
    const myVote = active.votes[player.id];
    const totalVoters = room.players.length - 1;
    const votedCount = Object.keys(active.votes).length;
    const visibleOptions = isArtist
      ? active.options
      : active.options.filter((opt) => !opt.authorIds.includes(player.id));

    return (
      <div className="flex flex-col gap-3.5 pb-20">
        <FibbageTimerBar
          phaseEndsAt={dr.phaseEndsAt}
          phaseDurationSec={dr.phaseDurationSec}
          onExpire={handleTimeout}
          label={`ACHE O TÍTULO ORIGINAL (${votedCount}/${totalVoters})`}
        />

        {/* Only show drawing image on phone in mobile-only mode */}
        {!isTvMode && active.imageDataUrl && (
          <div className="box-card rounded-2xl p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#00e5c3]">
                Desenho {dr.activeDrawingIndex + 1} de {dr.drawings.length}
              </span>
              {!isArtist && (
                <DrawingRatingButtons
                  drawing={active}
                  playerId={player.id}
                  onRate={(rating) =>
                    dispatch({
                      type: "drawful:rate",
                      playerId: player.id,
                      drawingId: active.id,
                      rating,
                    })
                  }
                />
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.imageDataUrl}
              alt="Desenho da rodada"
              className="w-full max-h-[38dvh] rounded-xl border-2 border-[#090b1a] bg-[#0c0f24] object-contain"
            />
          </div>
        )}

        {isArtist ? (
          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-4 py-3.5 text-center text-[#0e1026] shadow-[4px_4px_0_#ff4d6d] flex flex-col items-center gap-1">
              <div className="inline-flex items-center gap-1.5 font-display text-base font-extrabold">
                <Eye className="h-5 w-5" />
                Esse desenho é seu!
              </div>
              <p className="text-xs font-extrabold text-[#0e1026]/80">
                Você não vota nesta rodada — só acompanha a galera votando.
              </p>
            </div>

            {isTvMode ? (
              <FibbageReactionBar roomCode={room.code} player={player} />
            ) : (
              <div className="flex flex-col gap-2 opacity-80">
                {visibleOptions.map((opt) => (
                  <div
                    key={opt.id}
                    className="rounded-xl border-2 border-[#090b1a] bg-[#171b3a] px-4 py-3 text-center font-display text-sm font-extrabold text-[#fff6e5]/85"
                  >
                    {opt.text}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {isTvMode && (
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#fff6e5]/75">
                  Qual é o título original na TV?
                </p>
                <DrawingRatingButtons
                  drawing={active}
                  playerId={player.id}
                  onRate={(rating) =>
                    dispatch({
                      type: "drawful:rate",
                      playerId: player.id,
                      drawingId: active.id,
                      rating,
                    })
                  }
                />
              </div>
            )}
            {visibleOptions.map((opt, idx) => {
              const selected = myVote === opt.id;
              return (
                <motion.button
                  key={opt.id}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  disabled={Boolean(myVote)}
                  onClick={() => {
                    playPop();
                    dispatch({
                      type: "drawful:vote",
                      voterId: player.id,
                      optionId: opt.id,
                    });
                  }}
                  className={`box-btn w-full min-h-14 rounded-2xl border-[3px] border-[#090b1a] px-4 py-3.5 text-center font-display text-base font-extrabold ${
                    selected
                      ? "bg-[#ffb703] text-[#0e1026] shadow-[4px_4px_0_#ff4d6d]"
                      : "bg-[#171b3a] text-[#fff6e5] shadow-[4px_4px_0_#090b1a] hover:border-[#00e5c3]"
                  } disabled:cursor-default`}
                >
                  {opt.text}
                </motion.button>
              );
            })}
          </div>
        )}

        <PlayerWaitStrip
          players={room.players}
          readyIds={new Set(Object.keys(active.votes))}
          excludeIds={new Set([active.artistId])}
          className="mt-10"
        />
      </div>
    );
  }

  // 4. CHOREOGRAPHED ANIMATED REVEAL
  if (active && dr.phase === "reveal") {
    const isArtist = active.artistId === player.id;

    if (isTvMode) {
      return (
        <div className="flex flex-col gap-4 pb-20">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-7 text-center flex flex-col items-center gap-3">
            <Tv className="h-8 w-8 text-[#fff6e5]/60" />
            <p className="font-display text-lg font-extrabold text-[#fff6e5]">
              Olhe pra TV
            </p>
            {!isArtist && (
              <DrawingRatingButtons
                drawing={active}
                playerId={player.id}
                onRate={(rating) =>
                  dispatch({
                    type: "drawful:rate",
                    playerId: player.id,
                    drawingId: active.id,
                    rating,
                  })
                }
              />
            )}
          </div>

          <FibbageReactionBar roomCode={room.code} player={player} />

          {player.isHost && (
            <button
              type="button"
              onClick={() => {
                playPop();
                handleRevealFinish();
              }}
              className="box-btn-subtle flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-[#fff6e5]/80 hover:text-[#fff6e5]"
            >
              Pular apuração
              <FastForward className="h-4 w-4" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4 pb-20">
        {active.imageDataUrl && (
          <div className="box-card rounded-2xl p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#00e5c3]">
                Desenho {dr.activeDrawingIndex + 1} de {dr.drawings.length}
              </span>
              {!isArtist && (
                <DrawingRatingButtons
                  drawing={active}
                  playerId={player.id}
                  onRate={(rating) =>
                    dispatch({
                      type: "drawful:rate",
                      playerId: player.id,
                      drawingId: active.id,
                      rating,
                    })
                  }
                />
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.imageDataUrl}
              alt="Desenho revelado"
              className="w-full max-h-[34dvh] rounded-xl border-2 border-[#090b1a] bg-[#0c0f24] object-contain"
            />
          </div>
        )}

        <DrawfulRevealShow
          key={`reveal-${room.currentRound}-${dr.activeDrawingIndex}`}
          drawing={active}
          players={room.players}
          onFinish={handleRevealFinish}
          canSkip={player.isHost}
        />
      </div>
    );
  }

  // 5. DRINK PENALTY (MODO SHOT)
  if (dr.phase === "drink-penalty") {
    const iMustDrink = room.drinkPenalties.some((p) => p.playerId === player.id);

    return (
      <div className="flex flex-col gap-5 pb-20">
        {isTvMode ? (
          <>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
              {iMustDrink ? (
                <ShotGlassIcon className="h-9 w-9 text-[#ff4d6d]" />
              ) : (
                <Tv className="h-8 w-8 text-[#fff6e5]/60" />
              )}
              <p className="font-display text-lg font-extrabold text-[#fff6e5]">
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
                type: "drawful:advance",
                expectedPhase: "drink-penalty",
                expectedRound: room.currentRound,
                expectedDrawingIndex: dr.activeDrawingIndex,
              });
            }}
            className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#00e5c3] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ffb703]"
          >
            Continuar
            <ArrowRight className="h-5 w-5 stroke-[2.6]" />
          </button>
        ) : (
          <div className="box-card rounded-2xl px-4 py-3 text-center text-xs font-extrabold text-[#fff6e5]/70">
            Aguardando o host...
          </div>
        )}
      </div>
    );
  }

  // 6. AWARDS CEREMONY
  if (dr.phase === "awards") {
    if (isTvMode) {
      return (
        <div className="flex flex-col gap-4 pb-20">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
            <Tv className="h-8 w-8 text-[#fff6e5]/60" />
            <p className="font-display text-lg font-extrabold text-[#fff6e5]">
              Olhe pra TV
            </p>
          </div>
          <FibbageReactionBar roomCode={room.code} player={player} />
          {player.isHost && (
            <button
              type="button"
              onClick={() => {
                playPop();
                handleAwardsFinish();
              }}
              className="box-btn-subtle flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-[#fff6e5]/80 hover:text-[#fff6e5]"
            >
              Pular premiação
              <FastForward className="h-4 w-4" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4 pb-20">
        <DrawfulAwardsShow
          key={`awards-${room.currentRound}`}
          drawful={dr}
          players={room.players}
          drinkMode={room.config.drinkMode}
          onFinish={handleAwardsFinish}
          canSkip={player.isHost}
        />
      </div>
    );
  }

  // 7. ROUND SCOREBOARD & GAME OVER
  return (
    <div className="flex flex-col gap-4 pb-20">
      {isTvMode ? (
        <>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center flex flex-col items-center gap-2.5">
            <Tv className="h-8 w-8 text-[#fff6e5]/60" />
            <p className="font-display text-lg font-extrabold text-[#fff6e5]">
              Olhe pra TV
            </p>
          </div>
          <FibbageReactionBar roomCode={room.code} player={player} />
        </>
      ) : (
        <>
          {dr.phase === "round-scoreboard" && (
            <FibbageTimerBar
              phaseEndsAt={dr.phaseEndsAt}
              phaseDurationSec={dr.phaseDurationSec}
              onExpire={handleTimeout}
              label="PRÓXIMA ETAPA"
              silent
            />
          )}
          <ScoreboardView
            players={room.players}
            drinkMode={room.config.drinkMode}
            drinkPenalties={room.drinkPenalties}
            isFinal={dr.phase === "game-over"}
          />
        </>
      )}

      {dr.phase === "round-scoreboard" ? (
        player.isHost ? (
          <button
            type="button"
            onClick={() => {
              playPop();
              dispatch({
                type: "drawful:advance",
                expectedPhase: "round-scoreboard",
                expectedRound: room.currentRound,
                expectedDrawingIndex: dr.activeDrawingIndex,
              });
            }}
            className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#00e5c3] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ffb703]"
          >
            Continuar
            <ArrowRight className="h-5 w-5 stroke-[2.6]" />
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
            className="box-btn box-hover-lift flex-1 flex min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-4 py-3.5 font-display text-sm font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d]"
          >
            <RotateCcw className="h-4 w-4 stroke-[2.6]" />
            Jogar de novo
          </button>
          <button
            type="button"
            onClick={() => returnToLobby(room.code)}
            className="box-btn rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] px-5 py-3.5 font-display text-sm font-extrabold text-[#fff6e5] shadow-[4px_4px_0_#090b1a]"
          >
            Lobby
          </button>
        </div>
      ) : (
        <div className="box-card rounded-2xl px-4 py-3 text-center text-xs font-extrabold text-[#fff6e5]/70">
          Aguardando o host...
        </div>
      )}
    </div>
  );
}
