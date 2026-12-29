"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  MessageCircle,
  Play,
  Trash2,
  Tv,
  UserPlus,
} from "lucide-react";
import { ENABLE_LOCAL_TEST_UI } from "@/lib/dev-flags";
import {
  addMockBot,
  removePlayer,
  startGame,
  updatePlayerProfile,
} from "@/lib/room-store";
import {
  AVATAR_OPTIONS,
  CATEGORY_META,
  GAME_META,
  getIntensityLabel,
  type Player,
  type RoomState,
} from "@/lib/types";
import { AvatarBadge, resolveAvatarId } from "./avatar-badge";
import { ShotGlassIcon } from "./ui/shot-glass-icon";

interface LobbyViewProps {
  room: RoomState;
  activePlayer: Player;
}

export function LobbyView({ room, activePlayer }: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const gameMeta = GAME_META[room.config.gameId];
  const canStart = room.players.length >= 4;
  const stagePath = `/room/${room.code}/stage`;

  const getInviteUrl = () =>
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${room.code}`
      : `/room/${room.code}`;

  const copyRoomCode = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareWhatsApp = () => {
    const url = getInviteUrl();
    const text = `Bora jogar ${gameMeta.name} no Resenha Box! Entra na sala: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="flex flex-col gap-4 pb-20">
      {/* Room Code Ticket Hero */}
      <section className="box-card rounded-2xl p-5 text-center flex flex-col items-center gap-3">
        <span className="text-xs font-bold text-[#fff6e5]/65">
          Código da Sala
        </span>
        <div className="rounded-2xl border-[3px] border-[#090b1a] bg-[#0e1026] px-6 py-2.5 shadow-[4px_4px_0_#ffb703]">
          <span className="font-mono tabular-nums text-5xl font-extrabold tracking-[0.26em] text-[#ffb703] pl-3">
            {room.code}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 w-full pt-1">
          <button
            type="button"
            onClick={shareWhatsApp}
            className="box-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-[#090b1a] bg-[#00e5c3]/15 px-3.5 py-2.5 text-xs font-extrabold text-[#00e5c3] shadow-[3px_3px_0_#090b1a]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </button>

          <button
            type="button"
            onClick={copyRoomCode}
            className="box-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-[#090b1a] bg-[#0e1026] px-3.5 py-2.5 text-xs font-extrabold text-[#fff6e5] shadow-[3px_3px_0_#090b1a]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#00e5c3]" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#ffb703]" />
                Copiar
              </>
            )}
          </button>

          <a
            href={stagePath}
            target="_blank"
            rel="noopener noreferrer"
            className="box-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-[#090b1a] bg-[#0e1026] px-3.5 py-2.5 text-xs font-extrabold text-[#fff6e5] shadow-[3px_3px_0_#090b1a]"
          >
            <Tv className="h-3.5 w-3.5 text-[#ffb703]" />
            Abrir TV
          </a>
        </div>
      </section>

      {/* Avatar Quick Picker */}
      <section className="box-card rounded-2xl p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#fff6e5]/70">
            Seu Avatar ({activePlayer.name})
          </span>
          <span className="text-xs font-bold text-[#ffb703]">
            {
              AVATAR_OPTIONS.find(
                (a) => a.id === resolveAvatarId(activePlayer.avatar)
              )?.label
            }
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {AVATAR_OPTIONS.map((opt) => {
            const isSelected = resolveAvatarId(activePlayer.avatar) === opt.id;
            const takenByOther = room.players.some(
              (p) =>
                p.id !== activePlayer.id && resolveAvatarId(p.avatar) === opt.id
            );
            return (
              <button
                key={opt.id}
                type="button"
                disabled={takenByOther}
                title={takenByOther ? `${opt.label} (em uso)` : opt.label}
                onClick={() =>
                  updatePlayerProfile(room.code, activePlayer.id, {
                    avatar: opt.id,
                  })
                }
                className={`box-btn-subtle flex aspect-square w-full items-center justify-center rounded-xl p-1 ${
                  isSelected
                    ? "bg-[#ffb703]/20 border-2 border-[#ffb703] shadow-[2px_2px_0_#ff4d6d]"
                    : takenByOther
                      ? "bg-[#0e1026] border border-[#fff6e5]/10 opacity-25 grayscale cursor-not-allowed"
                      : "bg-[#0e1026] border border-[#fff6e5]/12 hover:border-[#fff6e5]/40"
                }`}
              >
                <AvatarBadge avatar={opt.id} size="full" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Players List */}
      <section className="box-card rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#fff6e5]/70">
            Jogadores ({room.players.length}/10)
          </span>
          {ENABLE_LOCAL_TEST_UI && activePlayer.isHost && (
            <button
              type="button"
              onClick={() => addMockBot(room.code)}
              className="box-btn inline-flex items-center gap-1 rounded-xl border-2 border-[#090b1a] bg-[#212650] px-2.5 py-1.5 text-xs font-extrabold text-[#ffb703] shadow-[2px_2px_0_#090b1a]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              + Bot
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {room.players.map((p) => (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 ${
                p.id === activePlayer.id
                  ? "bg-[#ffb703]/15 border-[#ffb703]"
                  : "bg-[#0e1026] border-[#090b1a] ring-1 ring-[#fff6e5]/10"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <AvatarBadge avatar={p.avatar} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#fff6e5]">
                    {p.name}
                  </p>
                  <p className="text-[11px] font-semibold text-[#fff6e5]/50">
                    {p.isHost ? "Host" : p.isBot ? "Bot" : "Online"}
                  </p>
                </div>
              </div>
              {!p.isHost && activePlayer.isHost && (
                <button
                  type="button"
                  aria-label={`Remover ${p.name}`}
                  onClick={() => removePlayer(room.code, p.id)}
                  className="p-1 text-[#fff6e5]/40 hover:text-[#ff4d6d] transition-colors duration-150"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Read-only Rules for Guests only */}
      {!activePlayer.isHost && (
        <section className="box-card rounded-2xl p-4 flex flex-col gap-2.5">
          <span className="text-xs font-bold text-[#fff6e5]/70">
            Regras da Sala
          </span>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-3 py-1.5 text-[#fff6e5]">
              {gameMeta.name}
            </span>
            <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-3 py-1.5 text-[#fff6e5]/85">
              {room.config.rounds} rodadas
            </span>
            {gameMeta.supportsIntensity && (
              <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-3 py-1.5 text-[#fff6e5]/85">
                {getIntensityLabel(room.config.gameId, room.config.intensity)}
              </span>
            )}
            {gameMeta.supportsCategory && (
              <span className="rounded-lg bg-[#0e1026] border border-[#fff6e5]/15 px-3 py-1.5 text-[#fff6e5]/85">
                {CATEGORY_META[room.config.category].label}
              </span>
            )}
            {room.config.drinkMode && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#ff4d6d]/15 border border-[#ff4d6d]/50 px-3 py-1.5 text-[#ff4d6d]">
                <ShotGlassIcon className="h-3.5 w-3.5" />
                Modo Shot
              </span>
            )}
          </div>
        </section>
      )}

      {/* Start Button (Host only) */}
      {activePlayer.isHost ? (
        <button
          type="button"
          disabled={!canStart}
          onClick={() => startGame(room.code)}
          className="box-btn box-hover-lift flex w-full min-h-15 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-6 py-4 font-display text-lg font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d] disabled:opacity-40"
        >
          <Play className="h-5 w-5 fill-[#0e1026]" />
          {canStart
            ? "Iniciar Jogo"
            : `Faltam ${4 - room.players.length} jogador(es) (mín. 4)`}
        </button>
      ) : (
        <div className="box-card rounded-2xl px-5 py-4 text-center text-sm font-bold text-[#fff6e5]/70">
          Aguardando o host iniciar...
        </div>
      )}
    </div>
  );
}
