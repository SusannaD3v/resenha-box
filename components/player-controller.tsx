"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ENABLE_LOCAL_TEST_UI } from "@/lib/dev-flags";
import { useRoom } from "@/hooks/use-room";
import { joinRoomAsync, pickAvailableAvatar } from "@/lib/room-store";
import { configureAudioChannel } from "@/lib/sound-fx";
import {
  AVATAR_OPTIONS,
  GAME_META,
  type AvatarId,
  type RoomState,
} from "@/lib/types";
import { AvatarBadge, resolveAvatarId } from "./avatar-badge";
import { ResenhaBoxIcon } from "./ui/resenha-box-icon";
import { DevSimulatorBar } from "./dev-simulator-bar";
import { DrawfulPlay } from "./games/drawful-play";
import {
  FibbageSoundToggle,
  FibbageStageBackdrop,
} from "./games/fibbage/fibbage-shell";
import { FibbagePlay } from "./games/fibbage-play";
import { PictionaryPlay } from "./games/pictionary-play";
import { QuiplashPlay } from "./games/quiplash-play";
import { LobbyView } from "./lobby-view";

function hasPendingBotAction(
  room: RoomState | null,
  excludePlayerId?: string | null
): boolean {
  if (!room || room.status !== "playing") return false;
  const bots = room.players.filter(
    (p) => p.isBot && p.id !== excludePlayerId
  );
  if (bots.length === 0) return false;

  if (room.config.gameId === "quiplash" && room.quiplash) {
    const q = room.quiplash;
    if (q.phase === "answering") {
      return bots.some((b) =>
        q.duels.some(
          (d) =>
            (d.playerAId === b.id && d.answerA === null) ||
            (d.playerBId === b.id && d.answerB === null)
        )
      );
    }
    if (q.phase === "voting") {
      const duel = q.duels[q.activeDuelIndex];
      return Boolean(
        duel &&
          bots.some(
            (b) =>
              b.id !== duel.playerAId &&
              b.id !== duel.playerBId &&
              !duel.votes[b.id]
          )
      );
    }
  }

  if (room.config.gameId === "fibbage" && room.fibbage) {
    const fb = room.fibbage;
    if (fb.phase === "secret-setup") {
      return bots.some((b) =>
        fb.secrets.some((s) => s.playerId === b.id && s.realAnswer === null)
      );
    }
    if (fb.phase === "bluffing") {
      return bots.some(
        (b) => b.id !== fb.subjectPlayerId && !fb.lies[b.id]
      );
    }
    if (fb.phase === "voting") {
      return bots.some(
        (b) => b.id !== fb.subjectPlayerId && !fb.votes[b.id]
      );
    }
  }

  if (room.config.gameId === "drawful" && room.drawful) {
    const dr = room.drawful;
    if (dr.phase === "drawing") {
      return bots.some((b) =>
        dr.drawings.some((d) => d.artistId === b.id && !d.imageDataUrl)
      );
    }
    const drawing = dr.drawings[dr.activeDrawingIndex];
    if (dr.phase === "titling" && drawing) {
      return bots.some((b) => b.id !== drawing.artistId && !drawing.lies[b.id]);
    }
    if (dr.phase === "voting" && drawing) {
      return bots.some((b) => b.id !== drawing.artistId && !drawing.votes[b.id]);
    }
  }

  if (room.config.gameId === "pictionary" && room.pictionary) {
    const pic = room.pictionary;
    const drawer = room.players.find((p) => p.id === pic.drawerId);
    if (pic.phase === "choosing" && drawer?.isBot) return true;
    if (pic.phase === "drawing" && !drawer?.isBot && pic.chosenOption) return true;
  }

  return false;
}

export function PlayerController({ code }: { code: string }) {
  const {
    room,
    loaded,
    activePlayer,
    activePlayerId,
    setActivePlayerId,
    dispatch,
  } = useRoom(code);
  const [autoBots, setAutoBots] = useState(true);
  const [guestName, setGuestName] = useState("");
  const [guestAvatar, setGuestAvatar] = useState<AvatarId>("martini");
  const [joinError, setJoinError] = useState<string | null>(null);

  // Route SFX synchronously before child effects mount: in stage-tv mode, sound plays ONLY on the TV/notebook stage
  if (typeof window !== "undefined" && room) {
    configureAudioChannel({
      enabled: room.config.displayMode !== "stage-tv",
      scope: "mobile",
    });
  }

  useEffect(() => {
    if (!room) return;
    configureAudioChannel({
      enabled: room.config.displayMode !== "stage-tv",
      scope: "mobile",
    });
  }, [room?.config.displayMode]);

  useEffect(() => {
    if (!autoBots || !hasPendingBotAction(room, activePlayerId)) return;
    const isPictionaryHumanDrawing =
      room?.config.gameId === "pictionary" &&
      room.pictionary?.phase === "drawing";
    const delay = isPictionaryHumanDrawing ? 3500 : 600;
    const timer = window.setTimeout(() => {
      dispatch({
        type: "bots:simulate",
        excludePlayerId: activePlayerId ?? undefined,
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [autoBots, room, activePlayerId, dispatch]);

  if (!loaded) {
    return (
      <main className="resenha-backdrop min-h-dvh flex items-center justify-center text-[#fff6e5]/70 text-sm font-bold">
        Carregando sala...
      </main>
    );
  }

  if (!room) {
    return (
      <main className="resenha-backdrop min-h-dvh flex flex-col items-center justify-center px-6 text-center gap-4">
        <ResenhaBoxIcon
          withBackground={false}
          size={104}
          className="h-24 w-24 -mb-1"
        />
        <h1 className="font-display text-2xl font-extrabold text-[#fff6e5]">
          Sala não encontrada
        </h1>
        <p className="text-sm font-medium text-[#fff6e5]/70 max-w-xs">
          A sala{" "}
          <span className="font-mono font-extrabold text-[#ffb703]">
            {code.toUpperCase()}
          </span>{" "}
          não existe neste navegador.
        </p>
        <Link
          href="/setup"
          className="box-btn box-hover-lift rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-5 py-3 font-display text-sm font-extrabold text-[#0e1026] shadow-[4px_4px_0_#ff4d6d]"
        >
          Criar nova sala
        </Link>
      </main>
    );
  }

  // Guest arriving via invite link (/room/XXXX) -> direct name & avatar entry
  if (!activePlayer) {
    const canJoin = room.status === "lobby" && room.players.length < 10;
    const meta = GAME_META[room.config.gameId];
    const takenAvatars = new Set(
      room.players.map((p) => resolveAvatarId(p.avatar))
    );
    const effectiveGuestAvatar = takenAvatars.has(guestAvatar)
      ? pickAvailableAvatar(room.players, guestAvatar)
      : guestAvatar;

    const handleGuestJoin = async (e: React.FormEvent) => {
      e.preventDefault();
      setJoinError(null);
      if (!guestName.trim()) {
        setJoinError("Digite seu nome.");
        return;
      }
      const joined = await joinRoomAsync(
        room.code,
        guestName,
        effectiveGuestAvatar
      );
      if (!joined.ok) {
        setJoinError(
          joined.reason === "started"
            ? "Esta partida já começou."
            : joined.reason === "full"
              ? "Sala lotada (máximo 10 jogadores)."
              : "Sala não encontrada."
        );
        return;
      }
      setActivePlayerId(joined.playerId);
    };

    return (
      <main className="resenha-backdrop min-h-dvh flex flex-col items-center justify-center px-5 py-10 safe-pt safe-pb">
        <div className="w-full max-w-md flex flex-col gap-5">
          <header className="text-center flex flex-col items-center gap-2">
            <span className="rounded-lg border-2 border-[#090b1a] bg-[#ffb703] px-3 py-1 font-mono text-xs font-extrabold tracking-[0.2em] text-[#0e1026] shadow-[3px_3px_0_#ff4d6d]">
              SALA {room.code}
            </span>
            <h1 className="font-display text-3xl font-extrabold text-[#fff6e5]">
              {meta.name}
            </h1>
          </header>

          {canJoin ? (
            <form
              onSubmit={handleGuestJoin}
              className="box-card rounded-2xl p-5 flex flex-col gap-4"
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#fff6e5]/70">
                  Seu nome
                </span>
                <input
                  type="text"
                  maxLength={16}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  autoFocus
                  className="w-full rounded-xl bg-[#0e1026] border-2 border-[#090b1a] ring-1 ring-[#fff6e5]/12 px-4 py-3 text-base font-bold text-[#fff6e5] outline-none focus:border-[#ffb703] shadow-[3px_3px_0_#090b1a]"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#fff6e5]/70">
                    Avatar
                  </span>
                  <span className="text-xs font-bold text-[#ffb703]">
                    {
                      AVATAR_OPTIONS.find((a) => a.id === effectiveGuestAvatar)
                        ?.label
                    }
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {AVATAR_OPTIONS.map((opt) => {
                    const isTaken = takenAvatars.has(opt.id);
                    const isSelected = effectiveGuestAvatar === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isTaken}
                        onClick={() => setGuestAvatar(opt.id)}
                        title={isTaken ? `${opt.label} (em uso)` : opt.label}
                        className={`box-btn-subtle flex aspect-square w-full items-center justify-center rounded-xl p-1 ${
                          isSelected
                            ? "bg-[#ffb703]/20 border-2 border-[#ffb703] shadow-[2px_2px_0_#ff4d6d]"
                            : isTaken
                              ? "bg-[#0e1026] border border-[#fff6e5]/10 opacity-25 grayscale cursor-not-allowed"
                              : "bg-[#0e1026] border border-[#fff6e5]/12 hover:border-[#fff6e5]/40"
                        }`}
                      >
                        <AvatarBadge avatar={opt.id} size="full" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {joinError && (
                <p className="rounded-xl border-2 border-[#090b1a] bg-[#ff4d6d] px-3.5 py-2.5 text-xs font-extrabold text-[#0e1026] shadow-[3px_3px_0_#090b1a]">
                  {joinError}
                </p>
              )}

              <button
                type="submit"
                className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-5 py-3.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d]"
              >
                Entrar na Sala
                <ArrowRight className="h-5 w-5 stroke-[2.6]" />
              </button>
            </form>
          ) : (
            <div className="box-card rounded-2xl p-6 text-center flex flex-col items-center gap-3">
              <p className="text-base font-extrabold text-[#fff6e5]">
                {room.status !== "lobby"
                  ? "Esta partida já começou."
                  : "Sala lotada (10/10)."}
              </p>
              <Link
                href="/"
                className="box-btn rounded-xl border-2 border-[#090b1a] bg-[#ffb703] px-5 py-2.5 text-sm font-extrabold text-[#0e1026] shadow-[3px_3px_0_#ff4d6d]"
              >
                Voltar ao início
              </Link>
            </div>
          )}
        </div>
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

  const isWidePhase =
    room.status !== "lobby" &&
    ((room.config.gameId === "fibbage" &&
      (room.fibbage?.phase === "game-over" ||
        room.fibbage?.phase === "awards" ||
        room.fibbage?.phase === "round-scoreboard" ||
        room.fibbage?.phase === "reveal")) ||
      (room.config.gameId === "quiplash" &&
        (room.quiplash?.phase === "game-over" ||
          room.quiplash?.phase === "round-scoreboard" ||
          room.quiplash?.phase === "drink-penalty" ||
          room.quiplash?.phase === "duel-reveal")) ||
      (room.config.gameId === "drawful" &&
        (room.drawful?.phase === "game-over" ||
          room.drawful?.phase === "awards" ||
          room.drawful?.phase === "round-scoreboard" ||
          room.drawful?.phase === "drink-penalty" ||
          room.drawful?.phase === "reveal")));

  const content = (
    <main
      className={`min-h-dvh px-4 sm:px-6 pt-4 pb-20 safe-pt ${
        isFibbageActive ? "" : "resenha-backdrop"
      }`}
    >
      <div
        className={`mx-auto flex flex-col gap-5 transition-[max-width] duration-200 ${
          isWidePhase ? "max-w-2xl" : "max-w-lg"
        }`}
      >
        {/* Compact Mobile Top Bar */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              aria-label="Início"
              className="box-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#090b1a] bg-[#171b3a] text-[#fff6e5] shadow-[3px_3px_0_#090b1a]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <span className="block font-display text-sm font-extrabold text-[#ffb703] truncate">
                {gameMeta.name}
              </span>
              {room.status !== "lobby" && (
                <p className="text-[11px] font-bold text-[#fff6e5]/65">
                  Rodada {room.currentRound} de {room.config.rounds}
                  {isFibbageActive &&
                  room.fibbage &&
                  room.fibbage.totalTurnsInRound > 1 &&
                  room.fibbage.phase !== "secret-setup"
                    ? ` • Pergunta ${room.fibbage.turnIndex + 1}/${room.fibbage.totalTurnsInRound}`
                    : ""}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(isFibbageActive || isQuiplashActive || isDrawfulActive) &&
              room.config.displayMode !== "stage-tv" && (
                <FibbageSoundToggle scope="mobile" />
              )}
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#090b1a] bg-[#171b3a] px-2.5 py-1.5 shadow-[3px_3px_0_#ff4d6d]">
              <AvatarBadge avatar={activePlayer.avatar} size="sm" />
              <p className="pr-1 text-xs font-extrabold text-[#fff6e5] leading-tight max-w-24 truncate">
                {activePlayer.name}
              </p>
            </div>
          </div>
        </header>

        {/* Body */}
        {room.status === "lobby" ? (
          <LobbyView room={room} activePlayer={activePlayer} />
        ) : room.config.gameId === "quiplash" ? (
          <QuiplashPlay room={room} player={activePlayer} dispatch={dispatch} />
        ) : room.config.gameId === "fibbage" ? (
          <FibbagePlay
            room={room}
            player={activePlayer}
            dispatch={dispatch}
            onSwitchPlayer={ENABLE_LOCAL_TEST_UI ? setActivePlayerId : undefined}
          />
        ) : room.config.gameId === "drawful" ? (
          <DrawfulPlay room={room} player={activePlayer} dispatch={dispatch} />
        ) : (
          <PictionaryPlay
            room={room}
            player={activePlayer}
            dispatch={dispatch}
          />
        )}
      </div>

      {ENABLE_LOCAL_TEST_UI && activePlayerId && (
        <DevSimulatorBar
          roomCode={room.code}
          players={room.players}
          activePlayerId={activePlayerId}
          onSelectPlayer={setActivePlayerId}
          onSimulateBots={() =>
            dispatch({
              type: "bots:simulate",
              excludePlayerId: activePlayerId ?? undefined,
            })
          }
          showSimulateBots={room.status === "playing"}
          autoBots={autoBots}
          onToggleAutoBots={() => setAutoBots((v) => !v)}
        />
      )}
    </main>
  );

  return isFibbageActive ? (
    <FibbageStageBackdrop>{content}</FibbageStageBackdrop>
  ) : (
    content
  );
}
