import drawfulDeck from "@/src/data/drawful.json";
import {
  computeDrinkPenalties,
  filterByIntensity,
  generateBotDoodleDataUrl,
  interpolatePrompt,
  normalizeText,
  pickUnusedItems,
  shuffle,
} from "../prompt-engine";
import type {
  DrawfulDrawing,
  DrawfulGalleryEntry,
  DrawfulMatchStats,
  DrawfulPromptItem,
  FibbageOption,
  RoomState,
} from "../types";

const DECK = drawfulDeck as DrawfulPromptItem[];

const DRAWING_SEC = 75;
const TITLING_SEC = 45;
const VOTING_SEC = 30;
const SCOREBOARD_SEC = 8;

const BOT_TITLES = [
  "Segunda-feira sem café",
  "Crise existencial no trânsito",
  "Obra de arte abstrata demais",
  "Fim de festa às 5h da manhã",
  "Gato julgando suas escolhas",
  "Caos absoluto em 3 traços",
  "Boleto vencido correndo atrás de mim",
  "Almoço de domingo em família",
  "Tentativa fracassada de dieta",
  "Sexta-feira às 17h59",
];

function emptyStats(): DrawfulMatchStats {
  return {
    artistGuessedCount: {},
    artistMissedCount: {},
    correctGuessCount: {},
    fooledCount: {},
    shotsCount: {},
    gallery: [],
  };
}

function makeTimer(sec: number) {
  return {
    phaseEndsAt: Date.now() + sec * 1000,
    phaseDurationSec: sec,
  };
}

function countRatings(ratings: Record<string, "like" | "dislike">): {
  likes: number;
  dislikes: number;
} {
  let likes = 0;
  let dislikes = 0;
  for (const val of Object.values(ratings)) {
    if (val === "like") likes += 1;
    else if (val === "dislike") dislikes += 1;
  }
  return { likes, dislikes };
}

function syncDrawingInGallery(
  gallery: DrawfulGalleryEntry[],
  drawing: DrawfulDrawing
): DrawfulGalleryEntry[] {
  if (!drawing.imageDataUrl) return gallery;
  const { likes, dislikes } = countRatings(drawing.ratings ?? {});
  const entry: DrawfulGalleryEntry = {
    id: drawing.id,
    artistId: drawing.artistId,
    realPrompt: drawing.realPrompt,
    imageDataUrl: drawing.imageDataUrl,
    likes,
    dislikes,
  };
  const exists = gallery.some((g) => g.id === drawing.id);
  if (exists) {
    return gallery.map((g) => (g.id === drawing.id ? entry : g));
  }
  return [...gallery, entry];
}

export function isDrawfulMatchingTruth(input: string, truth: string): boolean {
  const normIn = normalizeText(input);
  const normTruth = normalizeText(truth);
  if (!normIn || !normTruth) return false;
  return normIn === normTruth;
}

export function isDrawfulDuplicateLie(
  input: string,
  lies: Record<string, string>
): boolean {
  const normIn = normalizeText(input);
  if (!normIn) return false;
  return Object.values(lies).some((l) => normalizeText(l) === normIn);
}

export function startDrawfulRound(room: RoomState): RoomState {
  const pool = filterByIntensity(DECK, room.config.intensity);
  const { picked, nextUsedIds } = pickUnusedItems(
    pool,
    room.players.length,
    room.usedPromptIds
  );

  const drawings: DrawfulDrawing[] = room.players.map((player, idx) => {
    const item = picked[idx % picked.length];
    return {
      id: `draw-r${room.currentRound}-${player.id}`,
      artistId: player.id,
      realPrompt: interpolatePrompt(item.prompt, room.players, [player.id]),
      imageDataUrl: null,
      lies: {},
      options: [],
      votes: {},
      ratings: {},
      turnPoints: {},
    };
  });

  const resetPlayers = room.players.map((p) => ({ ...p, lastRoundDelta: 0 }));
  const stats = room.drawful?.stats ?? emptyStats();

  return {
    ...room,
    status: "playing",
    players: resetPlayers,
    usedPromptIds: nextUsedIds,
    drinkPenalties: [],
    drawful: {
      phase: "drawing",
      drawings,
      activeDrawingIndex: 0,
      stats,
      ...makeTimer(DRAWING_SEC),
    },
  };
}

export function submitDrawfulDrawing(
  room: RoomState,
  artistId: string,
  imageDataUrl: string
): RoomState {
  if (!room.drawful || room.drawful.phase !== "drawing") return room;

  const drawings = room.drawful.drawings.map((d) =>
    d.artistId === artistId ? { ...d, imageDataUrl } : d
  );

  const allDrawn = drawings.every((d) => d.imageDataUrl !== null);

  return {
    ...room,
    drawful: {
      ...room.drawful,
      drawings,
      phase: allDrawn ? "titling" : "drawing",
      activeDrawingIndex: 0,
      ...(allDrawn ? makeTimer(TITLING_SEC) : {}),
    },
  };
}

function buildDrawfulOptions(
  realPrompt: string,
  lies: Record<string, string>
): FibbageOption[] {
  const map = new Map<string, FibbageOption>();
  const realNorm = normalizeText(realPrompt);

  map.set(realNorm, {
    id: "draw-opt-truth",
    text: realPrompt,
    authorIds: [],
    isTruth: true,
  });

  Object.entries(lies).forEach(([playerId, lieText], idx) => {
    const norm = normalizeText(lieText);
    if (!norm || norm === realNorm) return;
    const existing = map.get(norm);
    if (existing) {
      existing.authorIds.push(playerId);
    } else {
      map.set(norm, {
        id: `draw-opt-lie-${idx}`,
        text: lieText,
        authorIds: [playerId],
        isTruth: false,
      });
    }
  });

  // Ensure at least 2 options even if everyone timed out
  if (map.size < 2) {
    const fallback = BOT_TITLES[Math.floor(Math.random() * BOT_TITLES.length)];
    map.set(normalizeText(fallback), {
      id: "draw-opt-house-0",
      text: fallback,
      authorIds: [],
      isTruth: false,
      isHouseLie: true,
    });
  }

  return shuffle(Array.from(map.values()));
}

export function submitDrawfulLie(
  room: RoomState,
  playerId: string,
  title: string
): RoomState {
  if (!room.drawful || room.drawful.phase !== "titling") return room;
  const idx = room.drawful.activeDrawingIndex;
  const drawing = room.drawful.drawings[idx];
  if (!drawing || drawing.artistId === playerId) return room;

  const trimmed = title.trim();
  if (!trimmed || !normalizeText(trimmed)) return room;
  if (isDrawfulMatchingTruth(trimmed, drawing.realPrompt)) return room;
  if (isDrawfulDuplicateLie(trimmed, drawing.lies)) return room;

  const lies = { ...drawing.lies, [playerId]: trimmed };
  const others = room.players.filter((p) => p.id !== drawing.artistId);
  const allTitled = others.every((p) => Boolean(lies[p.id]));

  const updatedDrawing: DrawfulDrawing = {
    ...drawing,
    lies,
    options: allTitled
      ? buildDrawfulOptions(drawing.realPrompt, lies)
      : drawing.options,
  };

  const drawings = room.drawful.drawings.map((d, i) =>
    i === idx ? updatedDrawing : d
  );

  return {
    ...room,
    drawful: {
      ...room.drawful,
      drawings,
      phase: allTitled ? "voting" : "titling",
      ...(allTitled ? makeTimer(VOTING_SEC) : {}),
    },
  };
}

export function submitDrawfulVote(
  room: RoomState,
  voterId: string,
  optionId: string
): RoomState {
  if (!room.drawful || room.drawful.phase !== "voting") return room;
  const idx = room.drawful.activeDrawingIndex;
  const drawing = room.drawful.drawings[idx];
  if (!drawing || drawing.artistId === voterId) return room;

  const option = drawing.options.find((o) => o.id === optionId);
  if (!option || option.authorIds.includes(voterId)) return room;

  const votes = { ...drawing.votes, [voterId]: optionId };
  const eligible = room.players.filter((p) => p.id !== drawing.artistId);
  const allVoted = eligible.every((p) => Boolean(votes[p.id]));

  const drawings = room.drawful.drawings.map((d, i) =>
    i === idx ? { ...d, votes } : d
  );

  const nextRoom: RoomState = {
    ...room,
    drawful: {
      ...room.drawful,
      drawings,
    },
  };

  if (allVoted) {
    return scoreActiveDrawful(nextRoom);
  }
  return nextRoom;
}

export function rateDrawfulDrawing(
  room: RoomState,
  playerId: string,
  drawingId: string,
  rating: "like" | "dislike"
): RoomState {
  if (!room.drawful) return room;
  const drawing = room.drawful.drawings.find((d) => d.id === drawingId);
  if (!drawing || drawing.artistId === playerId) return room;

  const current = drawing.ratings ?? {};
  const nextRatings = { ...current };
  if (nextRatings[playerId] === rating) {
    delete nextRatings[playerId];
  } else {
    nextRatings[playerId] = rating;
  }

  const updatedDrawing: DrawfulDrawing = {
    ...drawing,
    ratings: nextRatings,
  };

  const drawings = room.drawful.drawings.map((d) =>
    d.id === drawingId ? updatedDrawing : d
  );

  const stats = room.drawful.stats ?? emptyStats();
  const nextGallery = syncDrawingInGallery(stats.gallery, updatedDrawing);

  return {
    ...room,
    drawful: {
      ...room.drawful,
      drawings,
      stats: {
        ...stats,
        gallery: nextGallery,
      },
    },
  };
}

export function scoreActiveDrawful(room: RoomState): RoomState {
  if (!room.drawful) return room;
  const idx = room.drawful.activeDrawingIndex;
  const drawing = room.drawful.drawings[idx];
  if (!drawing) return room;

  const turnPoints: Record<string, number> = {};
  for (const p of room.players) turnPoints[p.id] = 0;

  const prevStats = room.drawful.stats ?? emptyStats();
  const artistGuessedCount = { ...prevStats.artistGuessedCount };
  const artistMissedCount = { ...prevStats.artistMissedCount };
  const correctGuessCount = { ...prevStats.correctGuessCount };
  const fooledCount = { ...prevStats.fooledCount };

  let truthGuessers = 0;
  let totalMisses = 0;

  for (const [voterId, optionId] of Object.entries(drawing.votes)) {
    const option = drawing.options.find((o) => o.id === optionId);
    if (!option) continue;
    if (option.isTruth) {
      truthGuessers += 1;
      turnPoints[voterId] = (turnPoints[voterId] ?? 0) + 1000;
      correctGuessCount[voterId] = (correctGuessCount[voterId] ?? 0) + 1;
    } else {
      totalMisses += 1;
      for (const authorId of option.authorIds) {
        if (authorId !== voterId) {
          turnPoints[authorId] = (turnPoints[authorId] ?? 0) + 500;
          fooledCount[authorId] = (fooledCount[authorId] ?? 0) + 1;
        }
      }
    }
  }

  artistGuessedCount[drawing.artistId] =
    (artistGuessedCount[drawing.artistId] ?? 0) + truthGuessers;
  artistMissedCount[drawing.artistId] =
    (artistMissedCount[drawing.artistId] ?? 0) + totalMisses;

  // Artist gets +1.000 if at least 1 person guessed the real title; otherwise 0
  if (truthGuessers > 0) {
    turnPoints[drawing.artistId] = (turnPoints[drawing.artistId] ?? 0) + 1000;
  }

  const players = room.players.map((p) => {
    const gained = turnPoints[p.id] ?? 0;
    return {
      ...p,
      score: p.score + gained,
      lastRoundDelta: p.lastRoundDelta + gained,
    };
  });

  const updatedDrawing: DrawfulDrawing = {
    ...drawing,
    turnPoints,
  };

  const drawings = room.drawful.drawings.map((d, i) =>
    i === idx ? updatedDrawing : d
  );

  const nextGallery = syncDrawingInGallery(prevStats.gallery, updatedDrawing);

  return {
    ...room,
    players,
    drawful: {
      ...room.drawful,
      drawings,
      phase: "reveal",
      phaseEndsAt: null,
      phaseDurationSec: 0,
      stats: {
        ...prevStats,
        artistGuessedCount,
        artistMissedCount,
        correctGuessCount,
        fooledCount,
        gallery: nextGallery,
      },
    },
  };
}

export function expireDrawfulPhase(
  room: RoomState,
  guard?: {
    expectedPhase?: string;
    expectedRound?: number;
    expectedDrawingIndex?: number;
  }
): RoomState {
  if (!room.drawful) return room;
  const dr = room.drawful;

  if (guard?.expectedPhase && dr.phase !== guard.expectedPhase) return room;
  if (
    guard?.expectedRound !== undefined &&
    room.currentRound !== guard.expectedRound
  ) {
    return room;
  }
  if (
    guard?.expectedDrawingIndex !== undefined &&
    dr.activeDrawingIndex !== guard.expectedDrawingIndex
  ) {
    return room;
  }

  if (dr.phase === "drawing") {
    const drawings = dr.drawings.map((d, idx) =>
      d.imageDataUrl
        ? d
        : {
            ...d,
            imageDataUrl: generateBotDoodleDataUrl(d.realPrompt, idx + 1),
          }
    );
    return {
      ...room,
      drawful: {
        ...dr,
        drawings,
        phase: "titling",
        activeDrawingIndex: 0,
        ...makeTimer(TITLING_SEC),
      },
    };
  }

  if (dr.phase === "titling") {
    const idx = dr.activeDrawingIndex;
    const drawing = dr.drawings[idx];
    if (!drawing) return room;

    const updatedDrawing: DrawfulDrawing = {
      ...drawing,
      options: buildDrawfulOptions(drawing.realPrompt, drawing.lies),
    };
    const drawings = dr.drawings.map((d, i) => (i === idx ? updatedDrawing : d));

    return {
      ...room,
      drawful: {
        ...dr,
        drawings,
        phase: "voting",
        ...makeTimer(VOTING_SEC),
      },
    };
  }

  if (dr.phase === "voting") {
    return scoreActiveDrawful(room);
  }

  if (dr.phase === "round-scoreboard") {
    return advanceDrawful(room, guard);
  }

  return room;
}

export function advanceDrawful(
  room: RoomState,
  guard?: {
    expectedPhase?: string;
    expectedRound?: number;
    expectedDrawingIndex?: number;
  }
): RoomState {
  if (!room.drawful) return room;
  const dr = room.drawful;

  if (guard?.expectedPhase && dr.phase !== guard.expectedPhase) return room;
  if (
    guard?.expectedRound !== undefined &&
    room.currentRound !== guard.expectedRound
  ) {
    return room;
  }
  if (
    guard?.expectedDrawingIndex !== undefined &&
    dr.activeDrawingIndex !== guard.expectedDrawingIndex
  ) {
    return room;
  }

  if (dr.phase === "voting") {
    return scoreActiveDrawful(room);
  }

  if (dr.phase === "reveal") {
    const nextIdx = dr.activeDrawingIndex + 1;
    if (nextIdx < dr.drawings.length) {
      return {
        ...room,
        drawful: {
          ...dr,
          activeDrawingIndex: nextIdx,
          phase: "titling",
          ...makeTimer(TITLING_SEC),
        },
      };
    }

    const penalties = computeDrinkPenalties(room.players, room.config.drinkMode);
    const prevStats = dr.stats ?? emptyStats();
    const shotsCount = { ...prevStats.shotsCount };
    for (const pen of penalties) {
      shotsCount[pen.playerId] = (shotsCount[pen.playerId] ?? 0) + 1;
    }

    return {
      ...room,
      drinkPenalties: penalties,
      drawful: {
        ...dr,
        phase: "round-scoreboard",
        ...makeTimer(SCOREBOARD_SEC),
        stats: {
          ...prevStats,
          shotsCount,
        },
      },
    };
  }

  if (dr.phase === "round-scoreboard") {
    if (room.config.drinkMode && room.drinkPenalties.length > 0) {
      return {
        ...room,
        drawful: {
          ...dr,
          phase: "drink-penalty",
          phaseEndsAt: null,
          phaseDurationSec: 0,
        },
      };
    }

    const isFinal = room.currentRound >= room.config.rounds;
    if (isFinal) {
      return {
        ...room,
        drawful: {
          ...dr,
          phase: "awards",
          phaseEndsAt: null,
          phaseDurationSec: 0,
        },
      };
    }

    return startDrawfulRound({
      ...room,
      currentRound: room.currentRound + 1,
    });
  }

  if (dr.phase === "drink-penalty") {
    const isFinal = room.currentRound >= room.config.rounds;
    if (isFinal) {
      return {
        ...room,
        drawful: {
          ...dr,
          phase: "awards",
          phaseEndsAt: null,
          phaseDurationSec: 0,
        },
      };
    }

    return startDrawfulRound({
      ...room,
      currentRound: room.currentRound + 1,
    });
  }

  if (dr.phase === "awards") {
    return {
      ...room,
      status: "finished",
      drawful: {
        ...dr,
        phase: "game-over",
        phaseEndsAt: null,
        phaseDurationSec: 0,
      },
    };
  }

  return room;
}

export function simulateDrawfulBots(
  room: RoomState,
  excludePlayerId?: string
): RoomState {
  if (!room.drawful) return room;
  let state = room;
  const bots = state.players.filter(
    (p) => p.isBot && p.id !== excludePlayerId
  );

  if (state.drawful?.phase === "drawing") {
    bots.forEach((bot, idx) => {
      const drawing = state.drawful?.drawings.find((d) => d.artistId === bot.id);
      if (drawing && !drawing.imageDataUrl) {
        const doodle = generateBotDoodleDataUrl(drawing.realPrompt, idx + 1);
        state = submitDrawfulDrawing(state, bot.id, doodle);
      }
    });
  } else if (state.drawful?.phase === "titling") {
    const drawing = state.drawful.drawings[state.drawful.activeDrawingIndex];
    if (drawing) {
      const pool = shuffle([...BOT_TITLES]);
      let cursor = 0;
      for (const bot of bots) {
        if (bot.id !== drawing.artistId && !drawing.lies[bot.id]) {
          let fake = pool[cursor % pool.length];
          cursor += 1;
          const currentLies =
            state.drawful?.drawings[state.drawful.activeDrawingIndex]?.lies ??
            drawing.lies;
          if (isDrawfulDuplicateLie(fake, currentLies)) {
            fake = `${fake} #${cursor}`;
          }
          state = submitDrawfulLie(state, bot.id, fake);
        }
      }
    }
  } else if (state.drawful?.phase === "voting") {
    const drawing = state.drawful.drawings[state.drawful.activeDrawingIndex];
    if (drawing) {
      for (const bot of bots) {
        if (bot.id === drawing.artistId) continue;
        // Bots also leave likes/dislikes so awards have rich data in solo test
        const activeDrawing =
          state.drawful?.drawings[state.drawful.activeDrawingIndex];
        if (activeDrawing && !activeDrawing.ratings?.[bot.id]) {
          const roll = Math.random();
          if (roll < 0.55) {
            state = rateDrawfulDrawing(state, bot.id, activeDrawing.id, "like");
          } else if (roll < 0.85) {
            state = rateDrawfulDrawing(
              state,
              bot.id,
              activeDrawing.id,
              "dislike"
            );
          }
        }
        const refreshed =
          state.drawful?.drawings[state.drawful.activeDrawingIndex];
        if (refreshed && !refreshed.votes[bot.id]) {
          const valid = refreshed.options.filter(
            (o) => !o.authorIds.includes(bot.id)
          );
          if (valid.length > 0) {
            const pick = valid[Math.floor(Math.random() * valid.length)];
            state = submitDrawfulVote(state, bot.id, pick.id);
          }
        }
      }
    }
  }

  return state;
}
