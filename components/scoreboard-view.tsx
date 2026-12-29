import { Crown, Trophy } from "lucide-react";
import { AvatarBadge } from "./avatar-badge";
import { ShotGlassIcon } from "./ui/shot-glass-icon";
import type { DrinkPenalty, Player } from "@/lib/types";

interface ScoreboardViewProps {
  players: Player[];
  drinkMode: boolean;
  drinkPenalties: DrinkPenalty[];
  isFinal?: boolean;
  stageMode?: boolean;
  pointsUnit?: string;
}

export function ScoreboardView({
  players,
  drinkMode,
  drinkPenalties,
  isFinal = false,
  stageMode = false,
  pointsUnit = "pts",
}: ScoreboardViewProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const leaderScore = sorted[0]?.score ?? 0;

  return (
    <div className={`flex flex-col ${stageMode ? "gap-4" : "gap-3"}`}>
      {isFinal && sorted[0] && (
        <div
          className={`flex flex-col items-center justify-center rounded-2xl border-[3px] border-[#ffb703] bg-gradient-to-br from-[#272d62] via-[#1c214a] to-[#131634] text-[#fff6e5] text-center shadow-[0_0_32px_rgba(255,183,3,0.2),6px_6px_0_#ffb703] ${
            stageMode ? "p-8 gap-3" : "p-5 gap-2"
          }`}
        >
          <Crown
            className={`${
              stageMode ? "h-12 w-12" : "h-8 w-8"
            } text-[#ffb703] fill-[#ffb703] stroke-[#090b1a] stroke-[2]`}
          />
          <span className="rounded-md border-2 border-[#090b1a] bg-[#ffb703] px-2.5 py-0.5 text-xs font-extrabold text-[#0e1026]">
            Campeão da Resenha
          </span>
          <div className="flex items-center gap-3 pt-1">
            <AvatarBadge
              avatar={sorted[0].avatar}
              size={stageMode ? "xl" : "lg"}
            />
            <div className="text-left">
              <p
                className={`font-display font-extrabold text-[#fff6e5] leading-tight ${
                  stageMode ? "text-4xl" : "text-2xl"
                }`}
              >
                {sorted[0].name}
              </p>
              <p
                className={`font-mono tabular-nums font-extrabold text-[#ffb703] ${
                  stageMode ? "text-2xl" : "text-base"
                }`}
              >
                {sorted[0].score.toLocaleString("pt-BR")} {pointsUnit}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {(isFinal ? sorted.slice(1) : sorted).map((player, idx) => {
          const index = isFinal ? idx + 1 : idx;
          const penalty = drinkPenalties.find(
            (pen) => pen.playerId === player.id
          );
          const isLeader = index === 0 && leaderScore > 0;

          return (
            <div
              key={player.id}
              className={`flex items-center justify-between rounded-2xl border-2 px-4 ${
                stageMode ? "py-4" : "py-3"
              } ${
                isLeader
                  ? "border-[#ffb703] bg-[#171b3a] shadow-[4px_4px_0_#ffb703]"
                  : "border-[#090b1a] bg-[#171b3a] ring-1 ring-[#fff6e5]/10 shadow-[3px_3px_0_#090b1a]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`font-mono tabular-nums font-extrabold w-7 text-center ${
                    stageMode ? "text-xl" : "text-sm"
                  } ${isLeader ? "text-[#ffb703]" : "text-[#fff6e5]/45"}`}
                >
                  #{index + 1}
                </span>
                <AvatarBadge
                  avatar={player.avatar}
                  size={stageMode ? "lg" : "sm"}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p
                      className={`truncate font-display font-extrabold text-[#fff6e5] ${
                        stageMode ? "text-2xl" : "text-base"
                      }`}
                    >
                      {player.name}
                    </p>
                    {isLeader && (
                      <Trophy className="h-4 w-4 shrink-0 text-[#ffb703]" />
                    )}
                  </div>
                  {drinkMode && penalty && (
                    <p
                      className={`mt-0.5 flex items-center gap-1.5 font-bold text-[#ff4d6d] ${
                        stageMode ? "text-base" : "text-xs"
                      }`}
                    >
                      <ShotGlassIcon className="h-3.5 w-3.5 shrink-0" />
                      {penalty.reason}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0 ml-3">
                <p
                  className={`font-mono tabular-nums font-extrabold text-[#fff6e5] ${
                    stageMode ? "text-2xl" : "text-base"
                  }`}
                >
                  {player.score.toLocaleString("pt-BR")}
                  <span className="ml-1 text-xs font-semibold text-[#fff6e5]/55">
                    {pointsUnit}
                  </span>
                </p>
                {!isFinal && player.lastRoundDelta > 0 && (
                  <p className="font-mono tabular-nums text-xs font-extrabold text-[#00e5c3]">
                    +{player.lastRoundDelta.toLocaleString("pt-BR")}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
