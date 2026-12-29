"use client";

import { useEffect, useState } from "react";
import { Clock, Crown, Tv } from "lucide-react";
import { useRoom } from "@/hooks/use-room";
import { configureAudioChannel } from "@/lib/sound-fx";
import { GAME_META, getIntensityLabel } from "@/lib/types";
import { AvatarBadge } from "./avatar-badge";
import { DrawfulStageTV } from "./games/drawful/drawful-stage-tv";
import { FibbageStageBackdrop } from "./games/fibbage/fibbage-shell";
import { FibbageStageTV } from "./games/fibbage/fibbage-stage-tv";
import { QuiplashStageTV } from "./games/quiplash/quiplash-stage-tv";
import { ScoreboardView } from "./scoreboard-view";
import { ResenhaBoxIcon } from "./ui/resenha-box-icon";
import { ShotGlassIcon } from "./ui/shot-glass-icon";

export function StageView({ code }: { code: string }) {
  const { room, loaded, dispatch } = useRoom(code);
  const [secondsLeft, setSecondsLeft] = useState(60);

  // Configure audio channel synchronously before child effects mount
  if (typeof window !== "undefined") {
    configureAudioChannel({ enabled: true, scope: "stage" });
  }

  useEffect(() => {
    configureAudioChannel({ enabled: true, scope: "stage" });
  }, []);

  useEffect(() => {
    const endsAt = room?.pictionary?.timerEndsAt;
    if (!endsAt) return;
    const tick = () =>
      setSecondsLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [room?.pictionary?.timerEndsAt]);

  if (!loaded) {
    return (
      <main className="resenha-backdrop-stage min-h-dvh flex items-center justify-center text-[#fff6e5]/70 font-display text-xl font-bold">
        Conectando ao Palco...
      </main>
    );
  }

  if (!room) {
    return (
      <main className="resenha-backdrop-stage min-h-dvh flex flex-col items-center justify-center text-center gap-4 p-8">
        <div className="flex h-16 w-16 -rotate-3 items-center justify-center rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] shadow-[5px_5px_0_#ff4d6d]">
          <Tv className="h-9 w-9 text-[#0e1026]" />
        </div>
        <h1 className="font-display text-4xl font-extrabold text-[#fff6e5]">
          Sala {code.toUpperCase()} não encontrada
        </h1>
        <p className="text-lg font-medium text-[#fff6e5]/70">
          Crie uma sala pelo celular neste navegador para espelhar aqui.
        </p>
      </main>
    );
  }

  const gameMeta = GAME_META[room.config.gameId];
  const isFibbageActive =
    room.status !== "lobby" && room.config.gameId === "fibbage";
  const isQuiplashActive =
    room.status !== "lobby" && room.config.gameId === "quiplash";
  const isDrawfulActive =
    room.status !== "lobby" && room.config.gameId === "drawful";

  if (isFibbageActive) {
    return (
      <FibbageStageBackdrop stageMode>
        <FibbageStageTV room={room} dispatch={dispatch} />
      </FibbageStageBackdrop>
    );
  }

  if (isQuiplashActive) {
    return (
      <FibbageStageBackdrop stageMode>
        <QuiplashStageTV room={room} dispatch={dispatch} />
      </FibbageStageBackdrop>
    );
  }

  if (isDrawfulActive) {
    return (
      <FibbageStageBackdrop stageMode>
        <DrawfulStageTV room={room} dispatch={dispatch} />
      </FibbageStageBackdrop>
    );
  }

  return (
    <main className="resenha-backdrop-stage min-h-dvh text-[#fff6e5] flex flex-col justify-between p-6 lg:p-10">
      <div className="mx-auto w-full max-w-6xl flex-1 flex flex-col gap-6">
        {/* Stage Top Header (16:9 TV layout, zero controls) */}
        <header className="flex items-center justify-between gap-4 border-b-2 border-[#fff6e5]/12 pb-5">
          <div className="flex items-center gap-4">
            <ResenhaBoxIcon
              withBackground={false}
              size={76}
              className="h-[72px] w-[72px] shrink-0"
            />
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#fff6e5]">
                {gameMeta.name}
              </h1>
              <div className="flex items-center gap-3 text-sm font-bold text-[#fff6e5]/70">
                {gameMeta.supportsIntensity && (
                  <>
                    <span>
                      {getIntensityLabel(room.config.gameId, room.config.intensity)}
                    </span>
                    <span>•</span>
                  </>
                )}
                <span className="tabular-nums">
                  Rodada {room.currentRound} / {room.config.rounds}
                </span>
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

        </header>

        {/* Stage Content */}
        <div className="flex-1 flex flex-col justify-center">
          {room.status === "lobby" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 box-card rounded-2xl p-8 text-center flex flex-col items-center gap-4">
                <span className="text-sm font-bold text-[#fff6e5]/65">
                  Entre pelo celular
                </span>
                <div className="rounded-2xl border-[3px] border-[#090b1a] bg-[#0e1026] px-8 py-4 shadow-[5px_5px_0_#ffb703]">
                  <p className="font-mono tabular-nums text-7xl font-extrabold tracking-[0.22em] text-[#ffb703] pl-3">
                    {room.code}
                  </p>
                </div>
                <p className="inline-flex items-center gap-2 text-base font-extrabold text-[#00e5c3] animate-pulse">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#00e5c3]" />
                  Aguardando o host iniciar o jogo
                </p>
              </div>

              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`box-card relative rounded-2xl p-5 flex flex-col items-center gap-3 text-center ${
                      p.isHost ? "ring-2 ring-[#ffb703]/60" : ""
                    }`}
                  >
                    {p.isHost && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md border-2 border-[#090b1a] bg-[#ffb703] px-2 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#0e1026] shadow-[2px_2px_0_#090b1a]">
                        <Crown className="h-3 w-3 stroke-[2.6]" />
                        Host
                      </span>
                    )}
                    <AvatarBadge avatar={p.avatar} size="xl" />
                    <p className="font-display text-xl font-extrabold text-[#fff6e5] truncate w-full">
                      {p.name}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DRAWFUL STAGE */}
          {room.status !== "lobby" && room.drawful && (
            <div className="flex flex-col gap-6">
              {room.drawful.phase === "drawing" && (
                <div className="box-card rounded-2xl p-12 text-center">
                  <span className="inline-block rounded-lg border-2 border-[#090b1a] bg-[#00e5c3] px-3 py-1 text-sm font-extrabold text-[#0e1026]">
                    Sem borracha
                  </span>
                  <h2 className="mt-4 font-display text-5xl font-extrabold">
                    Desenhem seus prompts no celular
                  </h2>
                </div>
              )}

              {(room.drawful.phase === "titling" ||
                room.drawful.phase === "voting" ||
                room.drawful.phase === "reveal") &&
                (() => {
                  const active =
                    room.drawful!.drawings[room.drawful!.activeDrawingIndex];
                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                      <div className="lg:col-span-6 box-card rounded-2xl p-4">
                        {active.imageDataUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={active.imageDataUrl}
                            alt="Desenho no palco"
                            className="w-full aspect-[4/3] rounded-xl border-2 border-[#090b1a] bg-[#0c0f24] object-contain"
                          />
                        )}
                      </div>
                      <div className="lg:col-span-6 flex flex-col gap-3">
                        <span className="inline-block self-start rounded-lg border-2 border-[#090b1a] bg-[#ffb703] px-3 py-1 text-sm font-extrabold text-[#0e1026]">
                          {room.drawful!.phase === "titling"
                            ? "Inventem títulos falsos no celular!"
                            : room.drawful!.phase === "voting"
                              ? "Qual é o título original?"
                              : "Resultado"}
                        </span>
                        {room.drawful!.phase !== "titling" &&
                          active.options.map((opt) => (
                            <div
                              key={opt.id}
                              className={`rounded-2xl border-[3px] border-[#090b1a] p-5 ${
                                room.drawful!.phase === "reveal" && opt.isTruth
                                  ? "bg-[#00e5c3] text-[#0e1026] shadow-[5px_5px_0_#ffb703]"
                                  : "box-card text-[#fff6e5]"
                              }`}
                            >
                              <p className="font-display text-2xl font-extrabold">
                                {opt.text}
                              </p>
                            </div>
                          ))}
                      </div>
                    </div>
                  );
                })()}

              {(room.drawful.phase === "round-scoreboard" ||
                room.drawful.phase === "game-over") && (
                <ScoreboardView
                  players={room.players}
                  drinkMode={room.config.drinkMode}
                  drinkPenalties={room.drinkPenalties}
                  isFinal={room.drawful.phase === "game-over"}
                  stageMode
                />
              )}
            </div>
          )}

          {/* PICTIONARY STAGE */}
          {room.status !== "lobby" && room.pictionary && (
            <div className="flex flex-col gap-6">
              {room.pictionary.phase === "choosing" && (
                <div className="box-card rounded-2xl p-12 text-center">
                  <span className="inline-block rounded-lg border-2 border-[#090b1a] bg-[#ffb703] px-3 py-1 text-sm font-extrabold text-[#0e1026]">
                    Escolha de Risco (+1 / +2 / +3)
                  </span>
                  <h2 className="mt-4 font-display text-5xl font-extrabold">
                    {
                      room.players.find(
                        (p) => p.id === room.pictionary?.drawerId
                      )?.name
                    }{" "}
                    está escolhendo a palavra...
                  </h2>
                </div>
              )}

              {room.pictionary.phase === "drawing" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-8 box-card rounded-2xl p-4">
                    <div className="aspect-[4/3] rounded-xl border-2 border-[#090b1a] bg-[#0c0f24] flex items-center justify-center overflow-hidden">
                      {room.pictionary.canvasDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={room.pictionary.canvasDataUrl}
                          alt="Desenho ao vivo"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <p className="text-xl font-bold text-[#fff6e5]/40">
                          Aguardando traços...
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="lg:col-span-4 flex flex-col gap-4">
                    <div className="box-card rounded-2xl p-6 text-center">
                      <div
                        className={`inline-flex items-center gap-2 rounded-xl border-2 border-[#090b1a] px-4 py-2 font-mono tabular-nums text-5xl font-extrabold shadow-[4px_4px_0_#090b1a] ${
                          secondsLeft <= 10
                            ? "bg-[#ff4d6d] text-[#0e1026]"
                            : "bg-[#0e1026] text-[#ffb703]"
                        }`}
                      >
                        <Clock className="h-9 w-9" />
                        {secondsLeft}s
                      </div>
                      <p className="mt-3 text-lg font-extrabold text-[#fff6e5]">
                        Valendo +{room.pictionary.chosenOption?.points} pt(s)
                      </p>
                    </div>

                    <div className="box-card rounded-2xl p-5 flex flex-col gap-2 min-h-40">
                      <span className="text-xs font-extrabold text-[#fff6e5]/65">
                        Chutes ao vivo
                      </span>
                      {room.pictionary.guesses.slice(-5).map((g) => (
                        <p key={g.id} className="text-lg font-bold">
                          <span className="text-[#ffb703]">
                            {
                              room.players.find((p) => p.id === g.playerId)
                                ?.name
                            }
                            :
                          </span>{" "}
                          {g.text}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {room.pictionary.phase === "turn-reveal" && (
                <div
                  className="box-paper rounded-2xl p-12 text-center flex flex-col gap-3"
                  style={{ boxShadow: "8px 8px 0 #ffb703" }}
                >
                  <span className="text-sm font-extrabold text-[#0e1026]/65">
                    A palavra era
                  </span>
                  <h2 className="font-display text-6xl font-extrabold text-[#0e1026]">
                    {room.pictionary.chosenOption?.word}
                  </h2>
                  <p className="text-2xl font-bold text-[#0e1026]/80 mt-2">
                    {room.pictionary.winnerId
                      ? `${
                          room.players.find(
                            (p) => p.id === room.pictionary?.winnerId
                          )?.name
                        } acertou primeiro! (+${room.pictionary.pointsAwarded} pts)`
                      : "Tempo esgotado! Ninguém acertou."}
                  </p>
                </div>
              )}

              {(room.pictionary.phase === "round-scoreboard" ||
                room.pictionary.phase === "game-over") && (
                <ScoreboardView
                  players={room.players}
                  drinkMode={room.config.drinkMode}
                  drinkPenalties={room.drinkPenalties}
                  isFinal={room.pictionary.phase === "game-over"}
                  stageMode
                />
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
