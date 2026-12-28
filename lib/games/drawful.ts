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
  DrawfulPromptItem,
  FibbageOption,
  RoomState,
} from "../types";

const DECK = drawfulDeck as DrawfulPromptItem[];

const BOT_TITLES = [
  "Segunda-feira sem café",
  "Crise existencial no trânsito",
  "Obra de arte abstrata demais",
  "Fim de festa às 5h da manhã",
  "Gato julgando suas escolhas",
  "Caos absoluto em 3 traços",
];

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
      turnPoints: {},
    };
  });

  const resetPlayers = room.players.map((p) => ({ ...p, lastRoundDelta: 0 }));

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
  if (!trimmed) return room;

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

export function scoreActiveDrawful(room: RoomState): RoomState {
  if (!room.drawful) return room;
  const idx = room.drawful.activeDrawingIndex;
  const drawing = room.drawful.drawings[idx];
  if (!drawing) return room;

  const turnPoints: Record<string, number> = {};
  for (const p of room.players) turnPoints[p.id] = 0;

  let truthGuessers = 0;
  for (const [voterId, optionId] of Object.entries(drawing.votes)) {
    const option = drawing.options.find((o) => o.id === optionId);
    if (!option) continue;
    if (option.isTruth) {
      truthGuessers += 1;
      turnPoints[voterId] = (turnPoints[voterId] ?? 0) + 1000;
    } else {
      for (const authorId of option.authorIds) {
        if (authorId !== voterId) {
          turnPoints[authorId] = (turnPoints[authorId] ?? 0) + 500;
        }
      }
    }
  }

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

  const drawings = room.drawful.drawings.map((d, i) =>
    i === idx ? { ...d, turnPoints } : d
  );

  return {
    ...room,
    players,
    drawful: {
      ...room.drawful,
      drawings,
      phase: "reveal",
    },
  };
}

export function advanceDrawful(room: RoomState): RoomState {
  if (!room.drawful) return room;
  const dr = room.drawful;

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
        },
      };
    }

    const penalties = computeDrinkPenalties(room.players, room.config.drinkMode);
    const isFinal = room.currentRound >= room.config.rounds;
    return {
      ...room,
      status: isFinal ? "finished" : "playing",
      drinkPenalties: penalties,
      drawful: {
        ...dr,
        phase: isFinal ? "game-over" : "round-scoreboard",
      },
    };
  }

  if (dr.phase === "round-scoreboard") {
    return startDrawfulRound({
      ...room,
      currentRound: room.currentRound + 1,
    });
  }

  return room;
}

export function simulateDrawfulBots(room: RoomState): RoomState {
  if (!room.drawful) return room;
  let state = room;
  const bots = state.players.filter((p) => p.isBot);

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
      for (const bot of bots) {
        if (bot.id !== drawing.artistId && !drawing.lies[bot.id]) {
          const fake =
            BOT_TITLES[Math.floor(Math.random() * BOT_TITLES.length)];
          state = submitDrawfulLie(state, bot.id, fake);
        }
      }
    }
  } else if (state.drawful?.phase === "voting") {
    const drawing = state.drawful.drawings[state.drawful.activeDrawingIndex];
    if (drawing) {
      for (const bot of bots) {
        if (bot.id !== drawing.artistId && !drawing.votes[bot.id]) {
          const valid = drawing.options.filter(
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
