import type {
  DrinkPenalty,
  IntensityLevel,
  Player,
} from "./types";

export function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[-_/]/g, " ")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Replaces {{jogador}}, {{jogador1}} and {{jogador2}} with distinct player names.
 * Avoids picking players listed in `excludePlayerIds` whenever other players exist.
 */
export function interpolatePrompt(
  template: string,
  players: Player[],
  excludePlayerIds: string[] = []
): string {
  if (!template.includes("{{")) return template;

  const eligible = players.filter((p) => !excludePlayerIds.includes(p.id));
  const pool = shuffle(eligible.length >= 2 ? eligible : players);

  const pick = (index: number): string => {
    if (pool.length === 0) return "Alguém da roda";
    return pool[index % pool.length].name;
  };

  let result = template;
  if (result.includes("{{jogador1}}") || result.includes("{{jogador2}}")) {
    result = result.replace(/\{\{jogador1\}\}/g, pick(0));
    result = result.replace(/\{\{jogador2\}\}/g, pick(1));
  }
  if (result.includes("{{jogador}}")) {
    result = result.replace(/\{\{jogador\}\}/g, pick(0));
  }
  return result;
}

/**
 * Allows selecting prompts matching the chosen intensity level.
 * Falls back to lower/all levels only if the filtered pool is empty.
 */
export function filterByIntensity<T extends { level: IntensityLevel }>(
  deck: T[],
  intensity: IntensityLevel,
  opts?: { mergeSpicy?: boolean }
): T[] {
  const exact =
    opts?.mergeSpicy && (intensity === "acido" || intensity === "sem-filtro")
      ? deck.filter(
          (item) => item.level === "acido" || item.level === "sem-filtro"
        )
      : deck.filter((item) => item.level === intensity);
  if (exact.length > 0) return exact;
  return deck;
}

export function pickUnusedItems<T extends { id: string }>(
  pool: T[],
  count: number,
  usedIds: string[]
): { picked: T[]; nextUsedIds: string[] } {
  const usedSet = new Set(usedIds);
  const fresh = shuffle(pool.filter((item) => !usedSet.has(item.id)));

  let selected = fresh.slice(0, count);
  if (selected.length < count) {
    const remaining = shuffle(
      pool.filter((item) => !selected.some((s) => s.id === item.id))
    );
    selected = [...selected, ...remaining.slice(0, count - selected.length)];
  }

  // If still fewer than requested (tiny custom deck), cycle items safely
  while (selected.length < count && pool.length > 0) {
    selected.push(pool[selected.length % pool.length]);
  }

  const nextUsedIds = Array.from(
    new Set([...usedIds, ...selected.map((s) => s.id)])
  );
  return { picked: selected, nextUsedIds };
}

export function computeDrinkPenalties(
  players: Player[],
  drinkMode: boolean,
  excludeZeroPlayerIds: string[] = [],
  onlyZeroed = false
): DrinkPenalty[] {
  if (!drinkMode || players.length === 0) return [];

  const excludeSet = new Set(excludeZeroPlayerIds);
  const penalties: DrinkPenalty[] = [];
  const minDelta = Math.min(...players.map((p) => p.lastRoundDelta));
  const minScore = Math.min(...players.map((p) => p.score));

  const zeroed = players.filter(
    (p) => p.lastRoundDelta === 0 && !excludeSet.has(p.id)
  );
  for (const p of zeroed) {
    penalties.push({
      playerId: p.id,
      reason: onlyZeroed
        ? "Não acertou nem enganou — manda 1 gole!"
        : "Zerou na rodada — manda 1 gole!",
    });
  }

  if (onlyZeroed) {
    return penalties;
  }

  const lastInScore = players.filter(
    (p) =>
      p.score === minScore && !penalties.some((pen) => pen.playerId === p.id)
  );
  for (const p of lastInScore) {
    penalties.push({
      playerId: p.id,
      reason:
        p.lastRoundDelta === minDelta
          ? "Lanterna da mesa — vira 1 dose!"
          : "Em último no placar — toma 1 gole!",
    });
  }

  return penalties;
}

export function generateBotDoodleDataUrl(label: string, seedIndex: number): string {
  const colors = ["#f59e0b", "#ff6b00", "#38bdf8", "#f43f5e", "#a3e635"];
  const stroke = colors[seedIndex % colors.length];
  const stroke2 = colors[(seedIndex + 2) % colors.length];
  const safeLabel = label.slice(0, 18).replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
    <rect width="400" height="300" fill="#121216"/>
    <circle cx="${120 + (seedIndex * 37) % 140}" cy="${95 + (seedIndex * 23) % 80}" r="42" fill="none" stroke="${stroke}" stroke-width="6" stroke-linecap="round"/>
    <path d="M 70 210 Q 190 ${110 + (seedIndex * 19) % 80} 330 195" fill="none" stroke="${stroke2}" stroke-width="6" stroke-linecap="round"/>
    <path d="M 135 160 L 175 230 M 220 155 L 265 225" stroke="${stroke}" stroke-width="5" stroke-linecap="round"/>
    <text x="200" y="278" text-anchor="middle" fill="#3f3f46" font-family="sans-serif" font-size="13">rabisco caótico (${safeLabel.length} letras)</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
