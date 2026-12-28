"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Palette,
  RotateCcw,
  Send,
} from "lucide-react";
import type { GameAction } from "@/lib/room-store";
import { returnToLobby, startGame } from "@/lib/room-store";
import type { Player, RoomState } from "@/lib/types";
import { DrawingCanvas } from "../drawing-canvas";
import { ScoreboardView } from "../scoreboard-view";

interface Props {
  room: RoomState;
  player: Player;
  dispatch: (action: GameAction) => void;
}

export function DrawfulPlay({ room, player, dispatch }: Props) {
  const [title, setTitle] = useState("");
  const dr = room.drawful;
  if (!dr) return null;

  if (dr.phase === "drawing") {
    const myDrawing = dr.drawings.find((d) => d.artistId === player.id);
    const pendingCount = dr.drawings.filter((d) => !d.imageDataUrl).length;

    return (
      <div className="flex flex-col gap-4 pb-20">
        {myDrawing && !myDrawing.imageDataUrl ? (
          <div className="flex flex-col gap-3">
            <div
              className="box-paper rounded-2xl p-4"
              style={{ boxShadow: "5px 5px 0 #00e5c3" }}
            >
              <span className="inline-block rounded-md border-2 border-[#090b1a] bg-[#00e5c3] px-2 py-0.5 text-xs font-extrabold text-[#0e1026]">
                Seu prompt secreto
              </span>
              <p className="mt-2 font-display text-xl font-extrabold text-[#0e1026]">
                {myDrawing.realPrompt}
              </p>
            </div>
            <DrawingCanvas
              mode="drawful"
              submitLabel="Enviar obra de arte"
              onSubmit={(dataUrl) =>
                dispatch({
                  type: "drawful:draw",
                  artistId: player.id,
                  imageDataUrl: dataUrl,
                })
              }
            />
          </div>
        ) : (
          <div className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-3 shadow-[5px_5px_0_#00e5c3]">
            <CheckCircle2 className="h-10 w-10 text-[#00e5c3]" />
            <p className="font-display text-xl font-extrabold text-[#fff6e5]">
              Desenho enviado!
            </p>
            <p className="text-sm font-medium text-[#fff6e5]/70">
              Aguardando {pendingCount} desenhista(s) terminar(em).
            </p>
            <button
              type="button"
              onClick={() => dispatch({ type: "bots:simulate" })}
              className="box-btn rounded-xl border-2 border-[#090b1a] bg-[#212650] px-4 py-2 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
            >
              Simular desenhos dos bots
            </button>
          </div>
        )}
      </div>
    );
  }

  const active = dr.drawings[dr.activeDrawingIndex];
  if (
    active &&
    (dr.phase === "titling" || dr.phase === "voting" || dr.phase === "reveal")
  ) {
    const isArtist = active.artistId === player.id;
    const artist = room.players.find((p) => p.id === active.artistId);

    return (
      <div className="flex flex-col gap-4 pb-20">
        <div className="box-card rounded-2xl p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#00e5c3]">
              Desenho {dr.activeDrawingIndex + 1} de {dr.drawings.length}
            </span>
            {dr.phase === "reveal" && artist && (
              <span className="text-[#fff6e5]/80">Artista: {artist.name}</span>
            )}
          </div>
          {active.imageDataUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={active.imageDataUrl}
              alt="Desenho da rodada"
              className="w-full aspect-[4/3] rounded-xl border-2 border-[#090b1a] bg-[#0c0f24] object-contain"
            />
          )}
        </div>

        {dr.phase === "titling" && (
          <>
            {isArtist ? (
              <div className="box-card rounded-2xl p-5 text-center flex flex-col items-center gap-2.5 shadow-[5px_5px_0_#ffb703]">
                <Palette className="h-8 w-8 text-[#ffb703]" />
                <p className="font-display text-lg font-extrabold text-[#fff6e5]">
                  Esse desenho é seu!
                </p>
                <p className="text-xs font-medium text-[#fff6e5]/70">
                  A galera está inventando títulos falsos pro seu rabisco.
                </p>
                <button
                  type="button"
                  onClick={() => dispatch({ type: "bots:simulate" })}
                  className="box-btn mt-1 rounded-xl border-2 border-[#090b1a] bg-[#212650] px-4 py-2 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
                >
                  Simular títulos dos bots
                </button>
              </div>
            ) : active.lies[player.id] ? (
              <div className="box-card rounded-2xl p-5 text-center flex flex-col items-center gap-2.5 shadow-[5px_5px_0_#00e5c3]">
                <CheckCircle2 className="h-8 w-8 text-[#00e5c3]" />
                <p className="font-display text-lg font-extrabold text-[#fff6e5]">
                  Título enviado!
                </p>
                <button
                  type="button"
                  onClick={() => dispatch({ type: "bots:simulate" })}
                  className="box-btn mt-1 rounded-xl border-2 border-[#090b1a] bg-[#212650] px-4 py-2 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
                >
                  Simular títulos dos bots
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!title.trim()) return;
                  dispatch({
                    type: "drawful:lie",
                    playerId: player.id,
                    title,
                  });
                  setTitle("");
                }}
                className="flex flex-col gap-3"
              >
                <input
                  type="text"
                  maxLength={70}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Invente um título falso pra esse desenho..."
                  className="w-full rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] px-4 py-3.5 text-base font-bold text-[#fff6e5] placeholder:text-[#fff6e5]/40 shadow-[4px_4px_0_#090b1a] outline-none focus:border-[#ff4d6d]"
                />
                <button
                  type="submit"
                  disabled={!title.trim()}
                  className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ff4d6d] px-4 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ffb703] disabled:opacity-40"
                >
                  <Send className="h-4 w-4 stroke-[2.6]" />
                  Enviar título falso
                </button>
              </form>
            )}
          </>
        )}

        {(dr.phase === "voting" || dr.phase === "reveal") && (
          <div className="flex flex-col gap-2.5">
            {active.options.map((opt) => {
              const isMine = opt.authorIds.includes(player.id);
              const myVote = active.votes[player.id];
              const selected = myVote === opt.id;
              const voters = Object.entries(active.votes)
                .filter(([, optId]) => optId === opt.id)
                .map(([vId]) => room.players.find((p) => p.id === vId)?.name)
                .filter(Boolean);
              const authors = opt.authorIds
                .map((id) => room.players.find((p) => p.id === id)?.name)
                .filter(Boolean);

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={
                    dr.phase === "reveal" ||
                    isArtist ||
                    isMine ||
                    Boolean(myVote)
                  }
                  onClick={() =>
                    dispatch({
                      type: "drawful:vote",
                      voterId: player.id,
                      optionId: opt.id,
                    })
                  }
                  className={`box-btn w-full rounded-2xl border-[3px] border-[#090b1a] p-4 text-left ${
                    dr.phase === "reveal" && opt.isTruth
                      ? "bg-[#00e5c3] text-[#0e1026] shadow-[4px_4px_0_#ffb703]"
                      : selected
                        ? "bg-[#ffb703] text-[#0e1026] shadow-[4px_4px_0_#ff4d6d]"
                        : "bg-[#171b3a] text-[#fff6e5] shadow-[4px_4px_0_#090b1a] hover:border-[#00e5c3]"
                  } disabled:cursor-default`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-extrabold">
                      {opt.text}
                    </span>
                    {dr.phase === "reveal" && (
                      <span
                        className={`rounded-md border border-[#090b1a] px-2 py-0.5 text-[11px] font-extrabold ${
                          opt.isTruth
                            ? "bg-[#0e1026] text-[#00e5c3]"
                            : "bg-[#ff4d6d] text-[#0e1026]"
                        }`}
                      >
                        {opt.isTruth ? "Original" : authors.join(", ")}
                      </span>
                    )}
                  </div>
                  {dr.phase === "reveal" && voters.length > 0 && (
                    <p
                      className={`mt-1 text-xs font-semibold ${
                        opt.isTruth || selected
                          ? "text-[#0e1026]/75"
                          : "text-[#fff6e5]/65"
                      }`}
                    >
                      Votos: {voters.join(", ")}
                    </p>
                  )}
                </button>
              );
            })}

            {dr.phase === "voting" && (
              <button
                type="button"
                onClick={() => dispatch({ type: "bots:simulate" })}
                className="box-btn rounded-xl border-2 border-[#090b1a] bg-[#212650] py-3 text-xs font-extrabold text-[#ffb703] shadow-[3px_3px_0_#090b1a]"
              >
                Simular votos dos bots
              </button>
            )}

            {dr.phase === "reveal" && (
              <button
                type="button"
                onClick={() => dispatch({ type: "drawful:advance" })}
                className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#00e5c3] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ffb703]"
              >
                {dr.activeDrawingIndex + 1 < dr.drawings.length
                  ? "Próximo desenho"
                  : "Ver placar da rodada"}
                <ArrowRight className="h-5 w-5 stroke-[2.6]" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-20">
      <ScoreboardView
        players={room.players}
        drinkMode={room.config.drinkMode}
        drinkPenalties={room.drinkPenalties}
        isFinal={dr.phase === "game-over"}
      />
      {dr.phase === "round-scoreboard" ? (
        <button
          type="button"
          onClick={() => dispatch({ type: "drawful:advance" })}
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
