"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, FlaskConical, Minus, Plus } from "lucide-react";
import { createRoom } from "@/lib/room-store";
import {
  AVATAR_OPTIONS,
  CATEGORY_META,
  GAME_META,
  getIntensityOptions,
  mergesSpicyIntensity,
  type AvatarId,
  type DisplayMode,
  type GameCategory,
  type GameId,
  type IntensityLevel,
} from "@/lib/types";
import { AvatarBadge } from "./avatar-badge";
import { AppSelect } from "./ui/app-select";
import { ShotGlassIcon } from "./ui/shot-glass-icon";

const GAME_LIST: GameId[] = ["quiplash", "fibbage", "drawful", "pictionary"];

const GAME_SHADOW: Record<GameId, string> = {
  quiplash: "#ffb703",
  fibbage: "#ff4d6d",
  drawful: "#00e5c3",
  pictionary: "#38bdf8",
};

export function RoomSetupView() {
  const router = useRouter();
  const [step, setStep] = useState<"game" | "config">("game");
  const [hostName, setHostName] = useState("");
  const [hostAvatar, setHostAvatar] = useState<AvatarId>("fogo");
  const [gameId, setGameId] = useState<GameId>("fibbage");
  const [rounds, setRounds] = useState(2);
  const [intensity, setIntensity] = useState<IntensityLevel>("acido");
  const [category, setCategory] = useState<GameCategory>("o-tema-e-voce");
  const [drinkMode, setDrinkMode] = useState(false);
  const [displayMode, setDisplayMode] = useState<DisplayMode>("mobile-only");
  const [fibbageTruthSec, setFibbageTruthSec] = useState(65);
  const [fibbageBluffSec, setFibbageBluffSec] = useState(45);
  const [testMode, setTestMode] = useState(false);

  const selectedGame = GAME_META[gameId];

  const handleToggleTestMode = () => {
    setTestMode((prev) => {
      const next = !prev;
      setRounds((r) => (next ? 1 : Math.max(2, r)));
      return next;
    });
  };

  const handleSelectGame = (id: GameId) => {
    setGameId(id);
    if (mergesSpicyIntensity(id) && intensity === "sem-filtro") {
      setIntensity("acido");
    }
    setStep("config");
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const { room } = createRoom({
      hostName,
      hostAvatar,
      seedMockBots: testMode,
      seedBotCount: testMode ? 9 : undefined,
      config: {
        gameId,
        rounds: testMode ? 1 : Math.max(2, rounds),
        intensity,
        category: selectedGame.supportsCategory ? category : "classico",
        drinkMode,
        displayMode,
        ...(gameId === "fibbage"
          ? { fibbageTruthSec, fibbageBluffSec }
          : {}),
      },
    });
    router.push(`/room/${room.code}/play`);
  };

  if (step === "game") {
    return (
      <main className="resenha-backdrop min-h-dvh px-4 py-6 pb-12 safe-pt safe-pb">
        <div className="mx-auto max-w-md flex flex-col gap-5">
          <header className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/")}
              aria-label="Voltar"
              className="box-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#090b1a] bg-[#171b3a] text-[#fff6e5] shadow-[3px_3px_0_#090b1a]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#fff6e5]">
              Escolha o Jogo
            </h1>
          </header>

          <section className="flex flex-col gap-3">
            {GAME_LIST.map((id) => {
              const meta = GAME_META[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectGame(id)}
                  style={{ boxShadow: `5px 5px 0 ${GAME_SHADOW[id]}` }}
                  className="box-btn box-hover-lift flex items-center justify-between rounded-2xl border-[3px] border-[#090b1a] bg-[#171b3a] px-5 py-5 text-left"
                >
                  <span className="font-display text-2xl font-extrabold text-[#fff6e5]">
                    {meta.name}
                  </span>
                  <ChevronRight className="h-5 w-5 text-[#fff6e5]/50" />
                </button>
              );
            })}
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="resenha-backdrop min-h-dvh px-4 py-6 pb-12 safe-pt safe-pb">
      <div className="mx-auto max-w-md flex flex-col gap-5">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setStep("game")}
            aria-label="Voltar para jogos"
            className="box-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#090b1a] bg-[#171b3a] text-[#fff6e5] shadow-[3px_3px_0_#090b1a]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#fff6e5]">
            {selectedGame.name}
          </h1>
        </header>

        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <section className="box-card rounded-2xl p-4 flex flex-col gap-4">
            {/* Rodadas */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#fff6e5]">Rodadas</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRounds((r) => Math.max(2, r - 1))}
                  disabled={testMode || rounds <= 2}
                  aria-label="Diminuir rodadas"
                  className="box-btn flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#090b1a] bg-[#0e1026] text-[#fff6e5] shadow-[3px_3px_0_#090b1a] disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center font-mono tabular-nums text-2xl font-extrabold text-[#ffb703]">
                  {testMode ? 1 : rounds}
                </span>
                <button
                  type="button"
                  onClick={() => setRounds((r) => Math.min(10, r + 1))}
                  disabled={testMode || rounds >= 10}
                  aria-label="Aumentar rodadas"
                  className="box-btn flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#090b1a] bg-[#0e1026] text-[#fff6e5] shadow-[3px_3px_0_#090b1a] disabled:opacity-35"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Nível + Categoria */}
            {(selectedGame.supportsIntensity || selectedGame.supportsCategory) && (
              <div
                className={`grid gap-2.5 ${
                  selectedGame.supportsIntensity && selectedGame.supportsCategory
                    ? "grid-cols-2"
                    : "grid-cols-1"
                }`}
              >
                {selectedGame.supportsIntensity && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-[#fff6e5]/70">
                      Nível
                    </span>
                    <AppSelect
                      ariaLabel="Nível"
                      value={
                        mergesSpicyIntensity(gameId) && intensity === "sem-filtro"
                          ? "acido"
                          : intensity
                      }
                      onChange={setIntensity}
                      options={getIntensityOptions(gameId)}
                    />
                  </div>
                )}

                {selectedGame.supportsCategory && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-[#fff6e5]/70">
                      Categoria
                    </span>
                    <AppSelect
                      ariaLabel="Categoria"
                      value={category}
                      onChange={setCategory}
                      options={(Object.keys(CATEGORY_META) as GameCategory[]).map(
                        (cat) => ({
                          value: cat,
                          label: CATEGORY_META[cat].label,
                        })
                      )}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Fibbage Timers */}
            {gameId === "fibbage" && (
              <div className="grid grid-cols-2 gap-2.5">
                {category === "o-tema-e-voce" && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-[#fff6e5]/70">
                      Tempo Verdades
                    </span>
                    <AppSelect
                      ariaLabel="Tempo Verdades"
                      value={fibbageTruthSec}
                      onChange={setFibbageTruthSec}
                      options={[
                        { value: 65, label: "65s" },
                        { value: 80, label: "80s" },
                        { value: 95, label: "95s" },
                        { value: 120, label: "120s" },
                      ]}
                    />
                  </div>
                )}

                <div
                  className={`flex flex-col gap-1.5 ${
                    category !== "o-tema-e-voce" ? "col-span-2" : ""
                  }`}
                >
                  <span className="text-xs font-bold text-[#fff6e5]/70">
                    Tempo Mentiras
                  </span>
                  <AppSelect
                    ariaLabel="Tempo Mentiras"
                    value={fibbageBluffSec}
                    onChange={setFibbageBluffSec}
                    options={[
                      { value: 45, label: "45s" },
                      { value: 60, label: "60s" },
                      { value: 75, label: "75s" },
                      { value: 90, label: "90s" },
                    ]}
                  />
                </div>
              </div>
            )}

            {/* Modo de exibição */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#fff6e5]/70">
                Modo de exibição
              </span>
              <AppSelect
                ariaLabel="Modo de exibição"
                value={displayMode}
                onChange={setDisplayMode}
                options={[
                  { value: "mobile-only", label: "Só Celular" },
                  { value: "stage-tv", label: "TV / Notebook" },
                ]}
              />
            </div>

            {/* Modo Shot */}
            <button
              type="button"
              role="switch"
              aria-checked={drinkMode}
              onClick={() => setDrinkMode((v) => !v)}
              className="box-btn-subtle flex items-center justify-between rounded-xl border-2 border-[#090b1a] bg-[#0e1026] ring-1 ring-[#fff6e5]/12 px-4 py-3.5 text-left"
            >
              <div className="flex items-center gap-2.5">
                <ShotGlassIcon
                  className={`h-5 w-5 transition-colors duration-150 ${
                    drinkMode ? "text-[#fff6e5]" : "text-[#fff6e5]/45"
                  }`}
                />
                <span className="text-sm font-bold text-[#fff6e5]">
                  Modo Shot
                </span>
              </div>
              <span
                className={`h-6 w-11 rounded-full p-0.5 transition-colors duration-150 ${
                  drinkMode ? "bg-[#ff4d6d]" : "bg-[#2c3266]"
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-[#fff6e5] transition-transform duration-150 ease-[var(--ease-out)] ${
                    drinkMode ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </span>
            </button>

            {/* Modo Teste */}
            <button
              type="button"
              role="switch"
              aria-checked={testMode}
              onClick={handleToggleTestMode}
              className="box-btn-subtle flex items-center justify-between rounded-xl border-2 border-[#090b1a] bg-[#0e1026] ring-1 ring-[#fff6e5]/12 px-4 py-3.5 text-left"
            >
              <div className="flex items-center gap-2.5">
                <FlaskConical
                  className={`h-5 w-5 transition-colors duration-150 ${
                    testMode ? "text-[#00e5c3]" : "text-[#fff6e5]/45"
                  }`}
                />
                <span className="text-sm font-bold text-[#fff6e5]">
                  Modo Teste
                </span>
              </div>
              <span
                className={`h-6 w-11 rounded-full p-0.5 transition-colors duration-150 ${
                  testMode ? "bg-[#00e5c3]" : "bg-[#2c3266]"
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-[#fff6e5] transition-transform duration-150 ease-[var(--ease-out)] ${
                    testMode ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </span>
            </button>
          </section>

          {/* Seu nome + Avatar */}
          <section className="box-card rounded-2xl p-4 flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#fff6e5]/70">
                Seu nome
              </span>
              <input
                type="text"
                maxLength={16}
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                className="w-full rounded-xl bg-[#0e1026] border-2 border-[#090b1a] ring-1 ring-[#fff6e5]/12 px-4 py-3 text-base font-bold text-[#fff6e5] outline-none focus:border-[#ffb703] shadow-[3px_3px_0_#090b1a]"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#fff6e5]/70">
                  Avatar
                </span>
                <span className="text-xs font-bold text-[#ffb703]">
                  {AVATAR_OPTIONS.find((a) => a.id === hostAvatar)?.label}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {AVATAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHostAvatar(opt.id)}
                    title={opt.label}
                    className={`box-btn-subtle flex aspect-square w-full items-center justify-center rounded-xl p-1 ${
                      hostAvatar === opt.id
                        ? "bg-[#ffb703]/20 border-2 border-[#ffb703] shadow-[2px_2px_0_#ff4d6d]"
                        : "bg-[#0e1026] border border-[#fff6e5]/12 hover:border-[#fff6e5]/40"
                    }`}
                  >
                    <AvatarBadge avatar={opt.id} size="full" />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <button
            type="submit"
            className="box-btn box-hover-lift flex w-full min-h-15 items-center justify-center rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-6 py-4 font-display text-lg font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d]"
          >
            Criar Sala
          </button>
        </form>
      </div>
    </main>
  );
}
