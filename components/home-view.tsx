"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Bot, Trophy, Tv, Users } from "lucide-react";
import { ENABLE_LOCAL_TEST_UI } from "@/lib/dev-flags";
import {
  createFibbageAwardsPreviewRoom,
  createRoom,
  fetchRoomRemote,
  joinRoomAsync,
  loadRoom,
  pickAvailableAvatar,
  startGame,
} from "@/lib/room-store";
import { unlockAudio } from "@/lib/sound-fx";
import {
  AVATAR_OPTIONS,
  CATEGORY_META,
  GAME_META,
  getIntensityLabel,
  type AvatarId,
  type GameCategory,
  type GameId,
  type RoomState,
} from "@/lib/types";
import { AvatarBadge, resolveAvatarId } from "./avatar-badge";
import { ResenhaBoxIcon } from "./ui/resenha-box-icon";
import { ShotGlassIcon } from "./ui/shot-glass-icon";

export function HomeView() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [avatar, setAvatar] = useState<AvatarId>("fogo");
  const [error, setError] = useState<string | null>(null);
  const [showJoin, setShowJoin] = useState(false);
  const [joining, setJoining] = useState(false);
  const [targetRoom, setTargetRoom] = useState<RoomState | null>(null);

  useEffect(() => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 4) {
      setTargetRoom(null);
      return;
    }
    let cancelled = false;
    const local = loadRoom(code);
    if (local) setTargetRoom(local);

    void fetchRoomRemote(code).then((remote) => {
      if (!cancelled) setTargetRoom(remote);
    });
    return () => {
      cancelled = true;
    };
  }, [joinCode]);

  const takenAvatars = new Set(
    targetRoom ? targetRoom.players.map((p) => resolveAvatarId(p.avatar)) : []
  );
  const effectiveAvatar =
    targetRoom && takenAvatars.has(avatar)
      ? pickAvailableAvatar(targetRoom.players, avatar)
      : avatar;

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 4) {
      setError("Digite o código de 4 letras da sala.");
      return;
    }
    setJoining(true);
    const res = await joinRoomAsync(
      code,
      playerName || "Convidado",
      effectiveAvatar
    );
    setJoining(false);
    if (!res.ok) {
      setError(
        res.reason === "not-found"
          ? "Sala não encontrada. Confira o código de 4 letras."
          : res.reason === "started"
            ? "Esta partida já começou."
            : "Sala lotada (máximo 10 jogadores)."
      );
      return;
    }
    router.push(`/room/${code}/play`);
  };

  const handleOpenStage = () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 4) {
      setError("Digite o código de 4 letras para abrir o Palco.");
      return;
    }
    router.push(`/room/${code}/stage`);
  };

  const handleQuickSoloTest = (
    gameId: GameId,
    category: GameCategory = "o-tema-e-voce",
    displayMode: "mobile-only" | "stage-tv" = "mobile-only"
  ) => {
    const { room } = createRoom({
      hostName: "Você",
      hostAvatar: "fogo",
      seedMockBots: true,
      seedBotCount: 7,
      config: {
        gameId,
        rounds: 1,
        intensity: "acido",
        category,
        drinkMode: true,
        displayMode,
      },
    });
    startGame(room.code);
    if (displayMode === "stage-tv") {
      window.open(`/room/${room.code}/stage`, "_blank", "noopener,noreferrer");
    }
    router.push(`/room/${room.code}/play`);
  };

  if (showJoin) {
    return (
      <main className="resenha-backdrop min-h-dvh px-4 py-6 pb-12 safe-pt safe-pb">
        <div className="mx-auto max-w-md flex flex-col gap-5">
          <header className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setShowJoin(false);
                setError(null);
              }}
              aria-label="Voltar"
              className="box-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#090b1a] bg-[#171b3a] text-[#fff6e5] shadow-[3px_3px_0_#090b1a]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#fff6e5]">
              Entrar com Código
            </h1>
          </header>

          <form
            onSubmit={handleJoin}
            className="box-card rounded-2xl p-5 flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="room-code"
                className="text-xs font-bold text-[#fff6e5]/70"
              >
                Código da sala
              </label>
              <input
                id="room-code"
                type="text"
                maxLength={4}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="FOGO"
                autoFocus
                className="w-full rounded-xl bg-[#0e1026] border-2 border-[#090b1a] ring-1 ring-[#fff6e5]/12 px-4 py-3.5 text-center font-mono tabular-nums text-2xl font-extrabold tracking-[0.35em] text-[#ffb703] placeholder:text-[#fff6e5]/20 uppercase outline-none focus:border-[#ffb703] shadow-[3px_3px_0_#090b1a]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="join-name"
                className="text-xs font-bold text-[#fff6e5]/70"
              >
                Seu nome
              </label>
              <input
                id="join-name"
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full rounded-xl bg-[#0e1026] border-2 border-[#090b1a] ring-1 ring-[#fff6e5]/12 px-4 py-3 text-base font-bold text-[#fff6e5] outline-none focus:border-[#ffb703] shadow-[3px_3px_0_#090b1a]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#fff6e5]/70">
                  Avatar
                </span>
                <span className="text-xs font-bold text-[#ffb703]">
                  {AVATAR_OPTIONS.find((a) => a.id === effectiveAvatar)?.label}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {AVATAR_OPTIONS.map((opt) => {
                  const isTaken = takenAvatars.has(opt.id);
                  const isSelected = effectiveAvatar === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isTaken}
                      onClick={() => setAvatar(opt.id)}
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

            {targetRoom && (
              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-2.5 py-1 text-[#fff6e5]">
                  {GAME_META[targetRoom.config.gameId].name}
                </span>
                <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-2.5 py-1 text-[#fff6e5]/80">
                  {targetRoom.config.rounds} rodadas
                </span>
                {GAME_META[targetRoom.config.gameId].supportsIntensity && (
                  <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-2.5 py-1 text-[#fff6e5]/80">
                    {getIntensityLabel(
                      targetRoom.config.gameId,
                      targetRoom.config.intensity
                    )}
                  </span>
                )}
                {GAME_META[targetRoom.config.gameId].supportsCategory && (
                  <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-2.5 py-1 text-[#fff6e5]/80">
                    {CATEGORY_META[targetRoom.config.category].label}
                  </span>
                )}
                {targetRoom.config.drinkMode && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#ff4d6d]/15 border border-[#ff4d6d]/50 px-2.5 py-1 text-[#ff4d6d]">
                    <ShotGlassIcon className="h-3 w-3" />
                    Modo Shot
                  </span>
                )}
              </div>
            )}

            {error && (
              <p className="rounded-xl border-2 border-[#090b1a] bg-[#ff4d6d] px-3.5 py-2.5 text-xs font-extrabold text-[#0e1026] shadow-[3px_3px_0_#090b1a]">
                {error}
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="submit"
                disabled={joining}
                className="box-btn box-hover-lift flex-1 flex min-h-13 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-4 py-3 font-display text-base font-extrabold text-[#0e1026] shadow-[4px_4px_0_#ff4d6d] disabled:opacity-50"
              >
                {joining ? "Entrando..." : "Entrar"}
                <ArrowRight className="h-4 w-4 stroke-[2.6]" />
              </button>
              <button
                type="button"
                onClick={handleOpenStage}
                title="Abrir como Tela Principal / TV"
                className="box-btn flex min-h-13 items-center justify-center gap-1.5 rounded-2xl border-2 border-[#090b1a] bg-[#212650] px-4 py-3 text-xs font-extrabold text-[#fff6e5] shadow-[4px_4px_0_#090b1a]"
              >
                <Tv className="h-4 w-4 text-[#ffb703]" />
                TV
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="resenha-backdrop min-h-dvh flex flex-col items-center justify-center px-5 py-10 safe-pt safe-pb">
      <div className="w-full max-w-md flex flex-col gap-7">
        {/* Studio Marquee Brand */}
        <header className="flex flex-col items-center text-center gap-1.5">
          <ResenhaBoxIcon
            withBackground={false}
            size={144}
            className="h-32 w-32 sm:h-36 sm:w-36 -mb-1 drop-shadow-[0_10px_24px_rgba(255,183,3,0.18)]"
          />
          <div>
            <h1 className="font-display text-5xl font-extrabold tracking-tight text-[#fff6e5] leading-none">
              Resenha Box
            </h1>
            <p className="mt-2.5 text-sm font-semibold text-[#fff6e5]/70 max-w-xs mx-auto">
              Party games pra jogar e encher a cara com a galera.
            </p>
          </div>
        </header>

        {/* Primary Actions */}
        <section className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => router.push("/setup")}
            className="box-btn box-hover-lift flex w-full min-h-15 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-6 py-4 font-display text-xl font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d]"
          >
            Criar Sala
          </button>

          <button
            type="button"
            onClick={() => {
              setShowJoin(true);
              setError(null);
            }}
            className="box-btn box-hover-lift flex w-full min-h-14 items-center justify-center gap-2.5 rounded-2xl border-2 border-[#090b1a] bg-[#171b3a] ring-1 ring-[#fff6e5]/14 px-6 py-3.5 font-display text-base font-bold text-[#fff6e5] shadow-[4px_4px_0_#090b1a]"
          >
            <Users className="h-5 w-5 text-[#ffb703]" />
            Entrar com Código
          </button>
        </section>

        {/* Temporary Solo Test Launcher */}
        {ENABLE_LOCAL_TEST_UI && (
        <section className="box-card rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#ffb703]">
              <Bot className="h-3.5 w-3.5" />
              Teste Solo Local (8 jogadores)
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                gameId: "fibbage" as GameId,
                category: "o-tema-e-voce" as GameCategory,
                mode: "stage-tv" as const,
                name: "Fibbage TV",
                desc: "Palco + Celular",
              },
              {
                gameId: "fibbage" as GameId,
                category: "o-tema-e-voce" as GameCategory,
                mode: "mobile-only" as const,
                name: "Fibbage",
                desc: "Só Celular",
              },
              {
                gameId: "fibbage" as GameId,
                category: "classico" as GameCategory,
                mode: "mobile-only" as const,
                name: "Fibbage",
                desc: "Clássico",
              },
              {
                gameId: "quiplash" as GameId,
                category: "o-tema-e-voce" as GameCategory,
                mode: "mobile-only" as const,
                name: "Quiplash",
                desc: "Duelos 1v1",
              },
              {
                gameId: "drawful" as GameId,
                category: "classico" as GameCategory,
                mode: "stage-tv" as const,
                name: "Drawful TV",
                desc: "Palco + Celular",
              },
              {
                gameId: "drawful" as GameId,
                category: "classico" as GameCategory,
                mode: "mobile-only" as const,
                name: "Drawful",
                desc: "Só Celular",
              },
              {
                gameId: "pictionary" as GameId,
                category: "classico" as GameCategory,
                mode: "mobile-only" as const,
                name: "Pictionary",
                desc: "Desenho 60s",
              },
            ].map((g) => (
              <button
                key={`${g.gameId}-${g.category}-${g.mode}`}
                type="button"
                onClick={() => handleQuickSoloTest(g.gameId, g.category, g.mode)}
                className={`box-btn-subtle rounded-xl border-2 px-3 py-2.5 text-left ${
                  g.mode === "stage-tv"
                    ? "bg-[#ffb703]/15 border-[#ffb703]/60 hover:border-[#ffb703]"
                    : "bg-[#0e1026] border-[#090b1a] ring-1 ring-[#fff6e5]/10 hover:ring-[#ffb703]/50"
                }`}
              >
                <p className="text-sm font-extrabold text-[#fff6e5]">{g.name}</p>
                <p className="text-xs font-medium text-[#fff6e5]/60">{g.desc}</p>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                const preview = createFibbageAwardsPreviewRoom();
                router.push(`/room/${preview.code}/stage`);
              }}
              className="box-btn-subtle col-span-2 flex items-center justify-center gap-2 rounded-xl border-2 border-[#00e5c3]/50 bg-[#00e5c3]/12 px-3.5 py-2.5 text-center hover:border-[#00e5c3]"
            >
              <Trophy className="h-4 w-4 text-[#00e5c3]" />
              <span className="text-sm font-extrabold text-[#00e5c3]">
                Premiação Fibbage na TV (5 prêmios)
              </span>
            </button>
          </div>
        </section>
        )}
      </div>
    </main>
  );
}
