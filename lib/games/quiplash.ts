import quiplashDeck from "@/src/data/quiplash.json";
import {
  filterByIntensity,
  interpolatePrompt,
  normalizeText,
  pickUnusedItems,
  shuffle,
} from "../prompt-engine";
import type {
  DrinkPenalty,
  QuiplashDuel,
  QuiplashPromptItem,
  QuiplashState,
  RoomState,
} from "../types";

const DECK = quiplashDeck as QuiplashPromptItem[];
export const QUIPLASH_ANSWER_DURATION_SEC = 90;
export const QUIPLASH_VOTE_DURATION_SEC = 30;

export function normalizeQuiplashText(text: string): string {
  return normalizeText(text);
}

const BOT_ANSWERS = [
  "Culpa do mercúrio retrógrado",
  "Um Pix de R$ 2,50 pra esquecer",
  "Chamar o Uber e sumir sem dar tchau",
  "Fingir demência até segunda-feira",
  "Culpar o open bar da firma",
  "Mandar figurinha e sair correndo",
  "Áudio de 4 minutos chorando",
  "Prometer que nunca mais bebe",
  "Plot twist digno de novela das 9",
  "Sair de fininho pela porta dos fundos",
];

/**
 * Circular pairing for any N >= 4 (even or odd):
 * Shuffles players [p0..p_{N-1}]. Duel k pairs p_k vs p_{(k+1)%N}.
 * Every player receives exactly 2 distinct prompts in 2 distinct 1v1 duels.
 */
export function startQuiplashRound(room: RoomState): RoomState {
  const players = room.players;
  const n = players.length;
  const ordered = shuffle(players);

  // Quiplash mistura aleatoriamente prompts gerais de criatividade e prompts com {{jogador}}
  const byIntensity = filterByIntensity(DECK, room.config.intensity, {
    mergeSpicy: true,
  });

  const { picked, nextUsedIds } = pickUnusedItems(
    byIntensity,
    n,
    room.usedPromptIds
  );

  const duels: QuiplashDuel[] = ordered.map((playerA, index) => {
    const playerB = ordered[(index + 1) % n];
    const promptItem = picked[index % picked.length];
    const promptText = interpolatePrompt(promptItem.prompt, players, [
      playerA.id,
      playerB.id,
    ]);

    return {
      id: `duel-r${room.currentRound}-${index}`,
      prompt: promptText,
      playerAId: playerA.id,
      playerBId: playerB.id,
      answerA: null,
      answerB: null,
      votes: {},
    };
  });

  const resetPlayers = room.players.map((p) => ({ ...p, lastRoundDelta: 0 }));

  const preservedShots =
    room.currentRound > 1 && room.quiplash?.shotsCount
      ? { ...room.quiplash.shotsCount }
      : {};

  return {
    ...room,
    status: "playing",
    players: resetPlayers,
    usedPromptIds: nextUsedIds,
    drinkPenalties: [],
    quiplash: {
      phase: "answering",
      duels,
      activeDuelIndex: 0,
      isDoubleRound: room.currentRound === room.config.rounds,
      timerDurationSec: QUIPLASH_ANSWER_DURATION_SEC,
      timerEndsAt: Date.now() + QUIPLASH_ANSWER_DURATION_SEC * 1000,
      shotsCount: preservedShots,
    },
  };
}

export function submitQuiplashAnswer(
  room: RoomState,
  playerId: string,
  duelId: string,
  answer: string
): RoomState {
  if (!room.quiplash || room.quiplash.phase !== "answering") return room;
  const trimmed = answer.trim();
  if (!trimmed || !normalizeQuiplashText(trimmed)) return room;

  let changed = false;
  const duels = room.quiplash.duels.map((d) => {
    if (d.id !== duelId) return d;
    if (d.playerAId === playerId && d.answerA === null) {
      changed = true;
      return { ...d, answerA: trimmed };
    }
    if (d.playerBId === playerId && d.answerB === null) {
      changed = true;
      return { ...d, answerB: trimmed };
    }
    return d;
  });

  if (!changed) return room;

  const allAnswered = duels.every((d) => d.answerA !== null && d.answerB !== null);

  return {
    ...room,
    quiplash: {
      ...room.quiplash,
      duels,
      phase: allAnswered ? "voting" : "answering",
      activeDuelIndex: 0,
      timerDurationSec: allAnswered
        ? QUIPLASH_VOTE_DURATION_SEC
        : room.quiplash.timerDurationSec,
      timerEndsAt: allAnswered
        ? Date.now() + QUIPLASH_VOTE_DURATION_SEC * 1000
        : room.quiplash.timerEndsAt,
    },
  };
}

export function expireQuiplashAnsweringTimer(room: RoomState): RoomState {
  if (!room.quiplash || room.quiplash.phase !== "answering") return room;

  const duels = room.quiplash.duels.map((d) => ({
    ...d,
    timedOutA: d.answerA === null ? true : d.timedOutA,
    timedOutB: d.answerB === null ? true : d.timedOutB,
    answerA: d.answerA ?? "(ficou sem palavras)",
    answerB: d.answerB ?? "(ficou sem palavras)",
  }));

  const nextRoom: RoomState = {
    ...room,
    quiplash: {
      ...room.quiplash,
      duels,
      phase: "voting",
      activeDuelIndex: 0,
      timerDurationSec: QUIPLASH_VOTE_DURATION_SEC,
      timerEndsAt: Date.now() + QUIPLASH_VOTE_DURATION_SEC * 1000,
    },
  };

  // If both duelists timed out on the first duel, auto-score 0/0 instead of forcing a pointless vote
  if (duels[0]?.timedOutA && duels[0]?.timedOutB) {
    return scoreActiveQuiplashDuel(nextRoom);
  }
  return nextRoom;
}

export function expireQuiplashPhase(
  room: RoomState,
  opts?: {
    expectedPhase?: string;
    expectedRound?: number;
    expectedDuelIndex?: number;
  }
): RoomState {
  if (!room.quiplash) return room;
  if (opts?.expectedPhase && room.quiplash.phase !== opts.expectedPhase) {
    return room;
  }
  if (
    opts?.expectedRound !== undefined &&
    room.currentRound !== opts.expectedRound
  ) {
    return room;
  }
  if (
    opts?.expectedDuelIndex !== undefined &&
    room.quiplash.activeDuelIndex !== opts.expectedDuelIndex
  ) {
    return room;
  }

  if (room.quiplash.phase === "answering") {
    return expireQuiplashAnsweringTimer(room);
  }
  if (room.quiplash.phase === "voting") {
    return scoreActiveQuiplashDuel(room);
  }
  return room;
}

export function submitQuiplashVote(
  room: RoomState,
  voterId: string,
  choice: "A" | "B"
): RoomState {
  if (!room.quiplash || room.quiplash.phase !== "voting") return room;
  const idx = room.quiplash.activeDuelIndex;
  const duel = room.quiplash.duels[idx];
  if (!duel) return room;
  if (voterId === duel.playerAId || voterId === duel.playerBId) return room;
  if (!room.players.some((p) => p.id === voterId)) return room;
  if (duel.votes[voterId]) return room;

  const updatedDuel: QuiplashDuel = {
    ...duel,
    votes: { ...duel.votes, [voterId]: choice },
  };

  const eligibleVoters = room.players.filter(
    (p) => p.id !== duel.playerAId && p.id !== duel.playerBId
  );
  const allVoted = eligibleVoters.every((p) => updatedDuel.votes[p.id]);

  const duels = room.quiplash.duels.map((d, i) => (i === idx ? updatedDuel : d));
  const nextRoom: RoomState = {
    ...room,
    quiplash: {
      ...room.quiplash,
      duels,
    },
  };

  if (allVoted) {
    return scoreActiveQuiplashDuel(nextRoom);
  }
  return nextRoom;
}

export function scoreActiveQuiplashDuel(room: RoomState): RoomState {
  if (!room.quiplash) return room;
  const idx = room.quiplash.activeDuelIndex;
  const duel = room.quiplash.duels[idx];
  if (!duel || duel.pointsAwarded) return room;

  const votesList = Object.values(duel.votes);
  const votesA = votesList.filter((v) => v === "A").length;
  const votesB = votesList.filter((v) => v === "B").length;
  const totalVotes = votesA + votesB;

  const multiplier = room.quiplash.isDoubleRound ? 2 : 1;
  let ptsA = duel.timedOutA ? 0 : votesA * 100 * multiplier;
  let ptsB = duel.timedOutB ? 0 : votesB * 100 * multiplier;
  let unanimousWinner: "A" | "B" | undefined;

  if (totalVotes > 0 && votesA === totalVotes && !duel.timedOutA) {
    ptsA += 250 * multiplier;
    unanimousWinner = "A";
  } else if (totalVotes > 0 && votesB === totalVotes && !duel.timedOutB) {
    ptsB += 250 * multiplier;
    unanimousWinner = "B";
  }

  const scoredDuel: QuiplashDuel = {
    ...duel,
    pointsAwarded: {
      playerA: ptsA,
      playerB: ptsB,
      unanimousWinner,
    },
  };

  const players = room.players.map((p) => {
    if (p.id === duel.playerAId) {
      return {
        ...p,
        score: p.score + ptsA,
        lastRoundDelta: p.lastRoundDelta + ptsA,
      };
    }
    if (p.id === duel.playerBId) {
      return {
        ...p,
        score: p.score + ptsB,
        lastRoundDelta: p.lastRoundDelta + ptsB,
      };
    }
    return p;
  });

  const duels = room.quiplash.duels.map((d, i) => (i === idx ? scoredDuel : d));

  // Modo Shot: quem perder o duelo toma 1 shot; se deu QUIPLASH!, o vencedor ainda escolhe outro player pra beber
  const shotsCount = { ...(room.quiplash.shotsCount ?? {}) };
  const duelPenalties: DrinkPenalty[] = [];
  let pendingBonusShot: QuiplashState["pendingBonusShot"] = null;

  if (room.config.drinkMode && ptsA !== ptsB) {
    const winnerId = ptsA > ptsB ? duel.playerAId : duel.playerBId;
    const loserId = ptsA > ptsB ? duel.playerBId : duel.playerAId;
    duelPenalties.push({
      playerId: loserId,
      reason: unanimousWinner ? "0 votos — QUIPLASH!" : "Perdeu o duelo",
    });
    shotsCount[loserId] = (shotsCount[loserId] ?? 0) + 1;

    if (unanimousWinner) {
      pendingBonusShot = { winnerId, loserId };
    }
  }

  return {
    ...room,
    players,
    drinkPenalties: duelPenalties,
    quiplash: {
      ...room.quiplash,
      duels,
      shotsCount,
      pendingBonusShot,
      phase: "duel-reveal",
      timerEndsAt: undefined,
      timerDurationSec: undefined,
    },
  };
}

export function pickQuiplashBonusShotVictim(
  room: RoomState,
  victimId: string
): RoomState {
  if (!room.quiplash || room.quiplash.phase !== "drink-penalty") return room;
  const bonus = room.quiplash.pendingBonusShot;
  if (!bonus) return room;
  if (victimId === bonus.loserId || victimId === bonus.winnerId) return room;
  if (!room.players.some((p) => p.id === victimId)) return room;
  if (bonus.chosenVictimId === victimId) return room;

  const shotsCount = { ...(room.quiplash.shotsCount ?? {}) };
  if (bonus.chosenVictimId) {
    shotsCount[bonus.chosenVictimId] = Math.max(
      0,
      (shotsCount[bonus.chosenVictimId] ?? 1) - 1
    );
  }
  shotsCount[victimId] = (shotsCount[victimId] ?? 0) + 1;

  const winnerName =
    room.players.find((p) => p.id === bonus.winnerId)?.name ?? "QUIPLASH";
  const basePenalties = room.drinkPenalties.filter(
    (p) => p.playerId === bonus.loserId
  );
  const nextPenalties: DrinkPenalty[] = [
    ...basePenalties,
    {
      playerId: victimId,
      reason: `Escolhido por ${winnerName}`,
    },
  ];

  return {
    ...room,
    drinkPenalties: nextPenalties,
    quiplash: {
      ...room.quiplash,
      shotsCount,
      pendingBonusShot: {
        ...bonus,
        chosenVictimId: victimId,
      },
    },
  };
}

export function advanceQuiplash(
  room: RoomState,
  opts?: {
    expectedPhase?: string;
    expectedRound?: number;
    expectedDuelIndex?: number;
  }
): RoomState {
  if (!room.quiplash) return room;
  const q = room.quiplash;
  if (opts?.expectedPhase && q.phase !== opts.expectedPhase) return room;
  if (
    opts?.expectedRound !== undefined &&
    room.currentRound !== opts.expectedRound
  ) {
    return room;
  }
  if (
    opts?.expectedDuelIndex !== undefined &&
    q.activeDuelIndex !== opts.expectedDuelIndex
  ) {
    return room;
  }

  if (q.phase === "voting") {
    return scoreActiveQuiplashDuel(room);
  }

  if (q.phase === "duel-reveal") {
    if (room.config.drinkMode && room.drinkPenalties.length > 0) {
      return {
        ...room,
        quiplash: {
          ...q,
          phase: "drink-penalty",
          timerEndsAt: undefined,
          timerDurationSec: undefined,
        },
      };
    }

    const nextIdx = q.activeDuelIndex + 1;
    if (nextIdx < q.duels.length) {
      const nextDuel = q.duels[nextIdx];
      const nextRoom: RoomState = {
        ...room,
        drinkPenalties: [],
        quiplash: {
          ...q,
          activeDuelIndex: nextIdx,
          phase: "voting",
          timerDurationSec: QUIPLASH_VOTE_DURATION_SEC,
          timerEndsAt: Date.now() + QUIPLASH_VOTE_DURATION_SEC * 1000,
        },
      };
      if (nextDuel?.timedOutA && nextDuel?.timedOutB) {
        return scoreActiveQuiplashDuel(nextRoom);
      }
      return nextRoom;
    }

    const isFinal = room.currentRound >= room.config.rounds;
    return {
      ...room,
      status: isFinal ? "finished" : "playing",
      drinkPenalties: [],
      quiplash: {
        ...q,
        phase: isFinal ? "game-over" : "round-scoreboard",
        timerEndsAt: undefined,
        timerDurationSec: undefined,
      },
    };
  }

  if (q.phase === "drink-penalty") {
    // Enforce bonus shot pick in reducer before advancing (when eligible players exist)
    if (q.pendingBonusShot && !q.pendingBonusShot.chosenVictimId) {
      const hasEligible = room.players.some(
        (p) =>
          p.id !== q.pendingBonusShot?.loserId &&
          p.id !== q.pendingBonusShot?.winnerId
      );
      if (hasEligible) return room;
    }

    const nextIdx = q.activeDuelIndex + 1;
    if (nextIdx < q.duels.length) {
      const nextDuel = q.duels[nextIdx];
      const nextRoom: RoomState = {
        ...room,
        drinkPenalties: [],
        quiplash: {
          ...q,
          activeDuelIndex: nextIdx,
          pendingBonusShot: null,
          phase: "voting",
          timerDurationSec: QUIPLASH_VOTE_DURATION_SEC,
          timerEndsAt: Date.now() + QUIPLASH_VOTE_DURATION_SEC * 1000,
        },
      };
      if (nextDuel?.timedOutA && nextDuel?.timedOutB) {
        return scoreActiveQuiplashDuel(nextRoom);
      }
      return nextRoom;
    }

    const isFinal = room.currentRound >= room.config.rounds;
    return {
      ...room,
      status: isFinal ? "finished" : "playing",
      drinkPenalties: [],
      quiplash: {
        ...q,
        pendingBonusShot: null,
        phase: isFinal ? "game-over" : "round-scoreboard",
        timerEndsAt: undefined,
        timerDurationSec: undefined,
      },
    };
  }

  if (q.phase === "round-scoreboard") {
    return startQuiplashRound({
      ...room,
      currentRound: room.currentRound + 1,
    });
  }

  return room;
}

export function simulateQuiplashBots(
  room: RoomState,
  excludePlayerId?: string
): RoomState {
  if (!room.quiplash) return room;
  let state = room;
  const bots = state.players.filter(
    (p) => p.isBot && p.id !== excludePlayerId
  );

  if (state.quiplash?.phase === "answering") {
    for (const bot of bots) {
      const currentDuels = state.quiplash?.duels ?? [];
      const botDuels = currentDuels.filter(
        (d) =>
          (d.playerAId === bot.id && d.answerA === null) ||
          (d.playerBId === bot.id && d.answerB === null)
      );
      for (const duel of botDuels) {
        const opponentAnswer =
          duel.playerAId === bot.id ? duel.answerB : duel.answerA;
        const oppNorm = opponentAnswer ? normalizeText(opponentAnswer) : "";
        const pool = BOT_ANSWERS.filter((a) => normalizeText(a) !== oppNorm);
        const choices = pool.length > 0 ? pool : BOT_ANSWERS;
        const answer = choices[Math.floor(Math.random() * choices.length)];
        state = submitQuiplashAnswer(state, bot.id, duel.id, answer);
      }
    }
  } else if (state.quiplash?.phase === "voting") {
    const duel = state.quiplash.duels[state.quiplash.activeDuelIndex];
    if (duel) {
      for (const bot of bots) {
        if (
          bot.id !== duel.playerAId &&
          bot.id !== duel.playerBId &&
          !duel.votes[bot.id]
        ) {
          const pick: "A" | "B" = Math.random() > 0.5 ? "A" : "B";
          state = submitQuiplashVote(state, bot.id, pick);
        }
      }
    }
  }

  return state;
}
