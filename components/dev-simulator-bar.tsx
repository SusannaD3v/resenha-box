"use client";

import { Bot, ChevronDown, ChevronUp, Tv } from "lucide-react";
import { useState } from "react";
import type { Player } from "@/lib/types";
import { AppSelect } from "./ui/app-select";

interface DevSimulatorBarProps {
  roomCode: string;
  players: Player[];
  activePlayerId: string;
  onSelectPlayer: (playerId: string) => void;
  onSimulateBots: () => void;
  showSimulateBots?: boolean;
  autoBots?: boolean;
  onToggleAutoBots?: () => void;
}

export function DevSimulatorBar({
  roomCode,
  players,
  activePlayerId,
  onSelectPlayer,
  onSimulateBots,
  showSimulateBots = true,
  autoBots = true,
  onToggleAutoBots,
}: DevSimulatorBarProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 border-t-2 border-[#090b1a] bg-[#0e1026]/95 backdrop-blur-md safe-pb">
      <div className="mx-auto max-w-md px-4 pt-2 pb-1">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-[#fff6e5]/70 hover:text-[#fff6e5] transition-colors duration-150"
          >
            <Bot className="h-3.5 w-3.5 text-[#ffb703]" />
            Simulador MVP
            {open ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>

          <div className="flex items-center gap-1.5">
            {showSimulateBots && onToggleAutoBots && (
              <button
                type="button"
                onClick={onToggleAutoBots}
                className={`box-btn-subtle rounded-lg border px-2.5 py-1 text-xs font-bold ${
                  autoBots
                    ? "bg-[#00e5c3]/15 border-[#00e5c3]/45 text-[#00e5c3]"
                    : "bg-[#171b3a] border-[#fff6e5]/15 text-[#fff6e5]/60"
                }`}
              >
                Auto-Bots: {autoBots ? "ON" : "OFF"}
              </button>
            )}
            {showSimulateBots && (
              <button
                type="button"
                onClick={onSimulateBots}
                className="box-btn-subtle rounded-lg bg-[#ffb703]/15 border border-[#ffb703]/45 px-2.5 py-1 text-xs font-bold text-[#ffb703]"
              >
                Simular Bots
              </button>
            )}
            <a
              href={`/room/${roomCode}/stage`}
              target="_blank"
              rel="noopener noreferrer"
              className="box-btn-subtle inline-flex items-center gap-1 rounded-lg bg-[#171b3a] border border-[#fff6e5]/15 px-2.5 py-1 text-xs font-bold text-[#fff6e5]/80 hover:text-[#fff6e5]"
            >
              <Tv className="h-3.5 w-3.5 text-[#ffb703]" />
              Palco
            </a>
          </div>
        </div>

        {open && (
          <div className="mt-2.5 pb-1 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#fff6e5]/70">
              <span className="shrink-0">Ver tela como:</span>
              <div className="w-48">
                <AppSelect
                  compact
                  direction="up"
                  ariaLabel="Ver tela como"
                  value={activePlayerId}
                  onChange={onSelectPlayer}
                  options={players.map((p) => ({
                    value: p.id,
                    label: `${p.name}${
                      p.isHost ? " (Host)" : p.isBot ? " (Bot)" : ""
                    }`,
                  }))}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
