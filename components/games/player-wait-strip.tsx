"use client";

import type { Player } from "@/lib/types";

interface PlayerWaitStripProps {
  players: Player[];
  readyIds: Set<string>;
  excludeIds?: Set<string>;
  className?: string;
}

/**
 * Ultra-compact pill strip for mobile phases showing who already submitted
 * (lit mint) and who is still pending (dimmed).
 */
export function PlayerWaitStrip({
  players,
  readyIds,
  excludeIds,
  className = "",
}: PlayerWaitStripProps) {
  const visible = excludeIds
    ? players.filter((p) => !excludeIds.has(p.id))
    : players;

  if (visible.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-1.5 pt-1 ${className}`.trim()}
    >
      {visible.map((p) => {
        const isReady = readyIds.has(p.id);
        return (
          <span
            key={p.id}
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] leading-tight transition-colors ${
              isReady
                ? "border-[#00e5c3]/60 bg-[#00e5c3]/15 font-bold text-[#00e5c3]"
                : "border-[#fff6e5]/12 bg-[#0e1026]/70 font-semibold text-[#fff6e5]/40"
            }`}
          >
            <span className="max-w-20 truncate">{p.name}</span>
          </span>
        );
      })}
    </div>
  );
}
