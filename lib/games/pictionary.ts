import pictionaryDeck from "@/src/data/pictionary.json";
import {
  computeDrinkPenalties,
  filterByIntensity,
  generateBotDoodleDataUrl,
  normalizeText,
  pickUnusedItems,
  shuffle,
} from "../prompt-engine";
import type {
  PictionaryDifficulty,
  PictionaryOption,
  PictionaryPromptItem,
  RoomState,
} from "../types";

const DECK = pictionaryDeck as PictionaryPromptItem[];

const DIFFICULTY_POINTS: Record<PictionaryDifficulty, 1 | 2 | 3> = {
  facil: 1,
  media: 2,
  dificil: 3,
};

function buildWordOptions(
  intensity: RoomState["config"]["intensity"],
  usedIds: string[]
): { options: PictionaryOption[]; nextUsedIds: string[] } {
  const byIntensity = filterByIntensity(DECK, intensity);
  const difficulties: PictionaryDifficulty[] = ["facil", "media", "dificil"];

  let currentUsed = [...usedIds];
  const options: PictionaryOption[] = [];

  for (const diff of difficulties) {
    const pool = byIntensity.filter((item) => item.difficulty === diff);
    const fallbackPool =
      pool.length > 0 ? pool : DECK.filter((item) => item.difficulty === diff);
    const { picked, nextUsedIds } = pickUnusedItems(
      fallbackPool,
      1,
      currentUsed
    );
    currentUsed = nextUsedIds;
    if (picked[0]) {
      options.push({
        difficulty: diff,
        word: picked[0].word,
        points: DIFFICULTY_POINTS[diff],
      });
    }
  }

  return { options, nextUsedIds: currentUsed };
}

export function startPictionaryRound(room: RoomState): RoomState {
  const turnOrder = shuffle(room.players.map((p) => p.id));
  const drawerId = turnOrder[0];
  const { options, nextUsedIds } = buildWordOptions(
    room.config.intensity,
    room.usedPromptIds
  );

  const resetPlayers = room.players.map((p) => ({ ...p, lastRoundDelta: 0 }));

  return {
    ...room,
    status: "playing",
    players: resetPlayers,
    usedPromptIds: nextUsedIds,
    drinkPenalties: [],
    pictionary: {
      phase: "choosing",
      turnOrder,
      activeTurnIndex: 0,
      drawerId,
      wordOptions: options,
      chosenOption: null,
      canvasDataUrl: null,
      timerEndsAt: null,
      guesses: [],
      winnerId: null,
      pointsAwarded: 0,
    },
  };
}

export function choosePictionaryWord(
  room: RoomState,
  drawerId: string,
  difficulty: PictionaryDifficulty
): RoomState {
  if (!room.pictionary || room.pictionary.phase !== "choosing") return room;
  if (room.pictionary.drawerId !== drawerId) return room;

  const chosen = room.pictionary.wordOptions.find(
    (o) => o.difficulty === difficulty
  );
  if (!chosen) return room;

  return {
    ...room,
    pictionary: {
      ...room.pictionary,
      phase: "drawing",
      chosenOption: chosen,
      timerEndsAt: Date.now() + 60_000,
      guesses: [],
      canvasDataUrl: null,
    },
  };
}

export function updatePictionaryCanvas(
  room: RoomState,
  drawerId: string,
  canvasDataUrl: string
): RoomState {
  if (!room.pictionary || room.pictionary.phase !== "drawing") return room;
  if (room.pictionary.drawerId !== drawerId) return room;

  return {
    ...room,
    pictionary: {
      ...room.pictionary,
      canvasDataUrl,
    },
  };
}

export function submitPictionaryGuess(
  room: RoomState,
  playerId: string,
  guessText: string
): RoomState {
  if (!room.pictionary || room.pictionary.phase !== "drawing") return room;
  if (room.pictionary.drawerId === playerId) return room;
  if (!room.pictionary.chosenOption) return room;

  const trimmed = guessText.trim();
  if (!trimmed) return room;

  const target = normalizeText(room.pictionary.chosenOption.word);
  const candidate = normalizeText(trimmed);
  const isCorrect =
    candidate === target ||
    (target.length >= 5 && candidate.includes(target));

  const newGuess = {
    id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerId,
    text: trimmed,
    isCorrect,
    timestamp: Date.now(),
  };

  if (isCorrect) {
    const pts = room.pictionary.chosenOption.points;
    const players = room.players.map((p) => {
      if (p.id === playerId || p.id === room.pictionary!.drawerId) {
        return {
          ...p,
          score: p.score + pts,
          lastRoundDelta: p.lastRoundDelta + pts,
        };
      }
      return p;
    });

    return {
      ...room,
      players,
      pictionary: {
        ...room.pictionary,
        guesses: [...room.pictionary.guesses, newGuess],
        phase: "turn-reveal",
        winnerId: playerId,
        pointsAwarded: pts,
        timerEndsAt: null,
      },
    };
  }

  return {
    ...room,
    pictionary: {
      ...room.pictionary,
      guesses: [...room.pictionary.guesses, newGuess],
    },
  };
}

export function expirePictionaryTurn(room: RoomState): RoomState {
  if (!room.pictionary || room.pictionary.phase !== "drawing") return room;
  return {
    ...room,
    pictionary: {
      ...room.pictionary,
      phase: "turn-reveal",
      winnerId: null,
      pointsAwarded: 0,
      timerEndsAt: null,
    },
  };
}

export function advancePictionary(room: RoomState): RoomState {
  if (!room.pictionary) return room;
  const pic = room.pictionary;

  if (pic.phase === "turn-reveal") {
    const nextIdx = pic.activeTurnIndex + 1;
    if (nextIdx < pic.turnOrder.length) {
      const nextDrawerId = pic.turnOrder[nextIdx];
      const { options, nextUsedIds } = buildWordOptions(
        room.config.intensity,
        room.usedPromptIds
      );
      return {
        ...room,
        usedPromptIds: nextUsedIds,
        pictionary: {
          ...pic,
          phase: "choosing",
          activeTurnIndex: nextIdx,
          drawerId: nextDrawerId,
          wordOptions: options,
          chosenOption: null,
          canvasDataUrl: null,
          timerEndsAt: null,
          guesses: [],
          winnerId: null,
          pointsAwarded: 0,
        },
      };
    }

    const penalties = computeDrinkPenalties(room.players, room.config.drinkMode);
    const isFinal = room.currentRound >= room.config.rounds;
    return {
      ...room,
      status: isFinal ? "finished" : "playing",
      drinkPenalties: penalties,
      pictionary: {
        ...pic,
        phase: isFinal ? "game-over" : "round-scoreboard",
      },
    };
  }

  if (pic.phase === "round-scoreboard") {
    return startPictionaryRound({
      ...room,
      currentRound: room.currentRound + 1,
    });
  }

  return room;
}

export function simulatePictionaryBotAction(room: RoomState): RoomState {
  if (!room.pictionary) return room;
  const pic = room.pictionary;
  const drawer = room.players.find((p) => p.id === pic.drawerId);

  if (pic.phase === "choosing" && drawer?.isBot) {
    const pick =
      pic.wordOptions[Math.floor(Math.random() * pic.wordOptions.length)];
    if (!pick) return room;
    let next = choosePictionaryWord(room, drawer.id, pick.difficulty);
    const doodle = generateBotDoodleDataUrl(pick.word, pic.activeTurnIndex + 1);
    next = updatePictionaryCanvas(next, drawer.id, doodle);
    return next;
  }

  if (pic.phase === "drawing" && pic.chosenOption) {
    const botGuessers = room.players.filter(
      (p) => p.isBot && p.id !== pic.drawerId
    );
    if (botGuessers.length > 0) {
      const guesser =
        botGuessers[Math.floor(Math.random() * botGuessers.length)];
      // 45% chance a simulated bot guesses right on click, otherwise funny wrong guess
      const guesses = ["cerveja", "ressaca", "boleto", "motel", "pizza"];
      const text =
        Math.random() < 0.45
          ? pic.chosenOption.word
          : guesses[Math.floor(Math.random() * guesses.length)];
      return submitPictionaryGuess(room, guesser.id, text);
    }
  }

  return room;
}
