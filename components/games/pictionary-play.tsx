"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clock, RotateCcw, Send, Trophy } from "lucide-react";
import { ENABLE_LOCAL_TEST_UI } from "@/lib/dev-flags";
import type { GameAction } from "@/lib/room-store";
import { returnToLobby, startGame } from "@/lib/room-store";
import type { PictionaryDifficulty, Player, RoomState } from "@/lib/types";
import { DrawingCanvas } from "../drawing-canvas";
import { ScoreboardView } from "../scoreboard-view";

const DIFF_META: Record<
  PictionaryDifficulty,
  { label: string; accent: string }
> = {
  facil: { label: "Fácil", accent: "#00e5c3" },
  media: { label: "Média", accent: "#ffb703" },
  dificil: { label: "Difícil", accent: "#ff4d6d" },
};

interface Props {
  room: RoomState;
  player: Player;
  dispatch: (action: GameAction) => void;
}

export function PictionaryPlay({ room, player, dispatch }: Props) {
  const [guess, setGuess] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(60);
  const pic = room.pictionary;

  useEffect(() => {
    if (!pic || pic.phase !== "drawing" || !pic.timerEndsAt) return;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((pic.timerEndsAt! - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining === 0) {
        dispatch({ type: "pictionary:timeout" });
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [pic, dispatch]);

  if (!pic) return null;

  const isDrawer = pic.drawerId === player.id;
  const drawer = room.players.find((p) => p.id === pic.drawerId);

  if (pic.phase === "choosing") {
    return (
      <div className="flex flex-col gap-4 pb-20">
        {isDrawer ? (
          <div className="flex flex-col gap-3">
            <div
              className="box-paper rounded-2xl p-5 text-center"
              style={{ boxShadow: "5px 5px 0 #ffb703" }}
            >
              <span className="inline-block rounded-md border-2 border-[#090b1a] bg-[#ffb703] px-2.5 py-0.5 text-xs font-extrabold text-[#0e1026]">
                Sua vez de desenhar
              </span>
              <p className="mt-2 font-display text-xl font-extrabold text-[#0e1026]">
                Escolha o nível de risco
              </p>
              <p className="mt-1 text-xs font-semibold text-[#0e1026]/65">
                O cronômetro de 60s só começa depois que você escolher.
              </p>
            </div>

            {pic.wordOptions.map((opt) => {
              const meta = DIFF_META[opt.difficulty];
              return (
                <button
                  key={opt.difficulty}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: "pictionary:choose",
                      drawerId: player.id,
                      difficulty: opt.difficulty,
                    })
                  }
                  style={{ boxShadow: `4px 4px 0 ${meta.accent}` }}
                  className="box-btn box-hover-lift flex items-center justify-between rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] p-5 text-left"
                >
                  <div>
                    <span
                      className="text-xs font-extrabold"
                      style={{ color: meta.accent }}
                    >
                      {meta.label}
                    </span>
                    <p className="mt-0.5 font-display text-2xl font-extrabold text-[#fff6e5]">
                      {opt.word}
                    </p>
                  </div>
                  <span
                    className="rounded-xl border-2 border-[#090b1a] px-3 py-1.5 font-mono tabular-nums text-sm font-extrabold text-[#0e1026]"
                    style={{ backgroundColor: meta.accent }}
                  >
                    +{opt.points} pt{opt.points > 1 ? "s" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-3">
            <p className="font-display text-lg font-extrabold text-[#fff6e5]">
              {drawer?.name} está escolhendo a palavra...
            </p>
            <p className="text-xs font-medium text-[#fff6e5]/65">
              Prepare os dedos: apenas quem acertar primeiro pontua!
            </p>
            {ENABLE_LOCAL_TEST_UI && drawer?.isBot && (
              <button
                type="button"
                onClick={() => dispatch({ type: "bots:simulate" })}
                className="box-btn rounded-xl border-2 border-[#090b1a] bg-[#212650] px-4 py-2 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
              >
                Simular escolha do bot
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (pic.phase === "drawing" && pic.chosenOption) {
    const isUrgent = secondsLeft <= 10;
    return (
      <div className="flex flex-col gap-4 pb-20">
        <div className="box-card flex items-center justify-between rounded-2xl px-4 py-3">
          <div>
            <span className="text-xs font-bold text-[#fff6e5]/65">
              {isDrawer ? "Desenhe agora" : `Desenhando: ${drawer?.name}`}
            </span>
            <p className="font-display text-lg font-extrabold text-[#ffb703]">
              {isDrawer
                ? pic.chosenOption.word
                : `${DIFF_META[pic.chosenOption.difficulty].label} (+${pic.chosenOption.points} pt${pic.chosenOption.points > 1 ? "s" : ""})`}
            </p>
          </div>
          <div
            className={`flex items-center gap-1.5 rounded-xl border-2 border-[#090b1a] px-3 py-1.5 font-mono tabular-nums text-base font-extrabold shadow-[3px_3px_0_#090b1a] ${
              isUrgent
                ? "bg-[#ff4d6d] text-[#0e1026]"
                : "bg-[#0e1026] text-[#ffb703]"
            }`}
          >
            <Clock className="h-4 w-4" />
            {secondsLeft}s
          </div>
        </div>

        {isDrawer ? (
          <DrawingCanvas
            mode="pictionary"
            onLiveChange={(dataUrl) =>
              dispatch({
                type: "pictionary:canvas",
                drawerId: player.id,
                canvasDataUrl: dataUrl,
              })
            }
          />
        ) : (
          <>
            <div className="overflow-hidden rounded-2xl border-[3px] border-[#090b1a] bg-[#0c0f24] shadow-[4px_4px_0_#090b1a] aspect-[4/3] flex items-center justify-center">
              {pic.canvasDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pic.canvasDataUrl}
                  alt="Desenho ao vivo"
                  className="w-full h-full object-contain"
                />
              ) : (
                <p className="text-xs font-semibold text-[#fff6e5]/45">
                  Aguardando primeiros traços...
                </p>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!guess.trim()) return;
                dispatch({
                  type: "pictionary:guess",
                  playerId: player.id,
                  text: guess,
                });
                setGuess("");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                placeholder="Digite seu chute rápido..."
                className="flex-1 rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] px-4 py-3.5 text-base font-bold text-[#fff6e5] placeholder:text-[#fff6e5]/40 shadow-[4px_4px_0_#090b1a] outline-none focus:border-[#ffb703]"
              />
              <button
                type="submit"
                disabled={!guess.trim()}
                aria-label="Enviar chute"
                className="box-btn flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] text-[#0e1026] shadow-[4px_4px_0_#ff4d6d] disabled:opacity-40"
              >
                <Send className="h-5 w-5 stroke-[2.6]" />
              </button>
            </form>
          </>
        )}

        {/* Recent guesses feed */}
        {pic.guesses.length > 0 && (
          <div className="box-card rounded-2xl p-3.5 flex flex-col gap-1.5 max-h-36 overflow-y-auto">
            {pic.guesses.slice(-5).map((g) => {
              const p = room.players.find((pl) => pl.id === g.playerId);
              return (
                <p key={g.id} className="text-xs font-medium text-[#fff6e5]/85">
                  <span className="font-extrabold text-[#ffb703]">
                    {p?.name}:
                  </span>{" "}
                  {g.text}
                </p>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (pic.phase === "turn-reveal") {
    const winner = room.players.find((p) => p.id === pic.winnerId);
    return (
      <div className="flex flex-col gap-4 pb-20">
        <div
          className="box-paper rounded-2xl p-6 text-center flex flex-col items-center gap-3"
          style={{ boxShadow: "6px 6px 0 #ffb703" }}
        >
          <Trophy
            className={`h-10 w-10 ${
              winner ? "text-[#ffb703] fill-[#ffb703] stroke-[#090b1a]" : "text-[#0e1026]/35"
            }`}
          />
          <span className="text-xs font-extrabold text-[#0e1026]/65">
            A palavra era
          </span>
          <p className="font-display text-3xl font-extrabold text-[#0e1026]">
            {pic.chosenOption?.word}
          </p>
          {winner ? (
            <p className="text-sm font-semibold text-[#0e1026]/80">
              <strong className="font-extrabold text-[#0e1026]">
                {winner.name}
              </strong>{" "}
              acertou primeiro!{" "}
              <span className="inline-block rounded-md border border-[#090b1a] bg-[#00e5c3] px-2 py-0.5 font-mono tabular-nums font-extrabold text-[#0e1026]">
                +{pic.pointsAwarded} pt{pic.pointsAwarded > 1 ? "s" : ""}
              </span>{" "}
              para {winner.name} e {drawer?.name}.
            </p>
          ) : (
            <p className="text-sm font-semibold text-[#0e1026]/65">
              Tempo esgotado! Ninguém acertou desta vez.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => dispatch({ type: "pictionary:advance" })}
          className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#00e5c3] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ffb703]"
        >
          {pic.activeTurnIndex + 1 < pic.turnOrder.length
            ? "Próximo desenhista"
            : "Ver placar da rodada"}
          <ArrowRight className="h-5 w-5 stroke-[2.6]" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-20">
      <ScoreboardView
        players={room.players}
        drinkMode={room.config.drinkMode}
        drinkPenalties={room.drinkPenalties}
        isFinal={pic.phase === "game-over"}
        pointsUnit="pts"
      />
      {pic.phase === "round-scoreboard" ? (
        <button
          type="button"
          onClick={() => dispatch({ type: "pictionary:advance" })}
          className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#00e5c3] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ffb703]"
        >
          Ir para Rodada {room.currentRound + 1}
          <ArrowRight className="h-5 w-5 stroke-[2.6]" />
        </button>
      ) : (
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => startGame(room.code)}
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
      )}
    </div>
  );
}
