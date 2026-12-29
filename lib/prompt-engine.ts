import { getSupabaseClient } from "./supabase";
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

const GLOBAL_HISTORY_KEY = "resenha-box:prompt-history:v1";
const REMOTE_HISTORY_CODE = "0000"; // Reserved 4-char non-letter code in Supabase `rooms`
const MAX_GLOBAL_HISTORY = 2500;

let memoryHistory: string[] | null = null;
let remoteSyncPromise: Promise<string[]> | null = null;

function mergeLru(older: string[], newer: string[]): string[] {
  const newerSet = new Set(newer);
  const dedupedNewer: string[] = [];
  const seenNewer = new Set<string>();
  for (const id of newer) {
    if (!seenNewer.has(id)) {
      seenNewer.add(id);
      dedupedNewer.push(id);
    }
  }
  return [
    ...older.filter((id) => !newerSet.has(id)),
    ...dedupedNewer,
  ].slice(-MAX_GLOBAL_HISTORY);
}

export function loadGlobalPromptHistory(): string[] {
  if (memoryHistory) return memoryHistory;
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GLOBAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    memoryHistory = Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
    return memoryHistory;
  } catch {
    return [];
  }
}

function saveLocalHistory(ids: string[]): void {
  memoryHistory = ids;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GLOBAL_HISTORY_KEY, JSON.stringify(ids));
  } catch {
    // ignore quota errors
  }
}

/**
 * Fetches the shared online prompt history from Supabase (reserved row `0000` in `rooms`)
 * and merges it into the local cache so all devices/hosts share the same cooldown queue.
 */
export async function syncRemotePromptHistory(): Promise<string[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return loadGlobalPromptHistory();

  if (remoteSyncPromise) return remoteSyncPromise;

  remoteSyncPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from("rooms")
        .select("state")
        .eq("code", REMOTE_HISTORY_CODE)
        .maybeSingle();

      const local = loadGlobalPromptHistory();
      if (error || !data?.state) return local;

      const remoteState = data.state as { ids?: unknown };
      const remoteIds = Array.isArray(remoteState?.ids)
        ? remoteState.ids.filter((id): id is string => typeof id === "string")
        : [];

      const merged = mergeLru(remoteIds, local);
      saveLocalHistory(merged);
      return merged;
    } catch {
      return loadGlobalPromptHistory();
    } finally {
      remoteSyncPromise = null;
    }
  })();

  return remoteSyncPromise;
}

async function pushRemotePromptHistory(newlyPickedIds: string[]): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || newlyPickedIds.length === 0) return;

  try {
    // Fetch latest remote first so concurrent rooms don't overwrite each other's history
    const { data } = await supabase
      .from("rooms")
      .select("state")
      .eq("code", REMOTE_HISTORY_CODE)
      .maybeSingle();

    const remoteIds = Array.isArray((data?.state as { ids?: unknown } | null)?.ids)
      ? ((data?.state as { ids: unknown[] }).ids.filter(
          (id): id is string => typeof id === "string"
        ))
      : [];

    const merged = mergeLru(
      mergeLru(remoteIds, loadGlobalPromptHistory()),
      newlyPickedIds
    );
    saveLocalHistory(merged);

    await supabase.from("rooms").upsert(
      {
        code: REMOTE_HISTORY_CODE,
        state: {
          type: "prompt-history",
          ids: merged,
          updatedAt: Date.now(),
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "code" }
    );
  } catch {
    // Keep local history resilient if offline
  }
}

export function recordGlobalPromptHistory(pickedIds: string[]): void {
  if (pickedIds.length === 0) return;
  const updated = mergeLru(loadGlobalPromptHistory(), pickedIds);
  saveLocalHistory(updated);
  void pushRemotePromptHistory(pickedIds);
}

export function clearGlobalPromptHistory(): void {
  memoryHistory = [];
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(GLOBAL_HISTORY_KEY);
    } catch {
      // ignore
    }
  }
  const supabase = getSupabaseClient();
  if (supabase) {
    void supabase.from("rooms").upsert(
      {
        code: REMOTE_HISTORY_CODE,
        state: { type: "prompt-history", ids: [], updatedAt: Date.now() },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "code" }
    );
  }
}

export function pickUnusedItems<T extends { id: string }>(
  pool: T[],
  count: number,
  usedIds: string[]
): { picked: T[]; nextUsedIds: string[] } {
  const globalHistory = loadGlobalPromptHistory();
  // Merge global history (oldest -> newest) with room-level usedIds
  const historyOrder: string[] = [];
  const seen = new Set<string>();
  for (const id of [...globalHistory, ...usedIds]) {
    if (!seen.has(id)) {
      seen.add(id);
      historyOrder.push(id);
    } else {
      // Refresh recency if also in room usedIds
      const idx = historyOrder.indexOf(id);
      if (idx !== -1) {
        historyOrder.splice(idx, 1);
        historyOrder.push(id);
      }
    }
  }

  const fresh = shuffle(pool.filter((item) => !seen.has(item.id)));
  let selected = fresh.slice(0, count);

  // Only recycle if EVERY item in the pool has already been played.
  // Recycle oldest-used items first (LRU) so recently played prompts stay on cooldown as long as possible.
  if (selected.length < count) {
    const selectedIds = new Set(selected.map((s) => s.id));
    const recencyRank = new Map<string, number>();
    historyOrder.forEach((id, index) => recencyRank.set(id, index));

    const recycleCandidates = pool
      .filter((item) => !selectedIds.has(item.id))
      .sort(
        (a, b) =>
          (recencyRank.get(a.id) ?? -1) - (recencyRank.get(b.id) ?? -1)
      );

    // Take the oldest chunk needed (with slight shuffle among the oldest window so it feels organic)
    const needed = count - selected.length;
    const windowSize = Math.min(recycleCandidates.length, Math.max(needed * 2, needed));
    const oldestWindow = shuffle(recycleCandidates.slice(0, windowSize));
    selected = [...selected, ...oldestWindow.slice(0, needed)];
  }

  // If still fewer than requested (tiny custom deck), cycle items safely
  while (selected.length < count && pool.length > 0) {
    selected.push(pool[selected.length % pool.length]);
  }

  const newlyPickedIds = selected.map((s) => s.id);
  recordGlobalPromptHistory(newlyPickedIds);

  // Keep room usedPromptIds ordered (oldest -> newest)
  const newlySet = new Set(newlyPickedIds);
  const nextUsedIds = [
    ...usedIds.filter((id) => !newlySet.has(id)),
    ...newlyPickedIds,
  ];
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

export function generateBotDoodleDataUrl(_label: string, seedIndex: number): string {
  const colors = ["#ffb703", "#ff4d6d", "#00e5c3", "#fff6e5", "#38bdf8"];
  const stroke = colors[seedIndex % colors.length];
  const stroke2 = colors[(seedIndex + 2) % colors.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
    <rect width="400" height="300" fill="#0c0f24"/>
    <circle cx="${120 + (seedIndex * 37) % 140}" cy="${95 + (seedIndex * 23) % 80}" r="42" fill="none" stroke="${stroke}" stroke-width="6" stroke-linecap="round"/>
    <path d="M 70 210 Q 190 ${110 + (seedIndex * 19) % 80} 330 195" fill="none" stroke="${stroke2}" stroke-width="6" stroke-linecap="round"/>
    <path d="M 135 160 L 175 230 M 220 155 L 265 225" stroke="${stroke}" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
