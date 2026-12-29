import fibbageDeck from "@/src/data/fibbage.json";
import {
  computeDrinkPenalties,
  filterByIntensity,
  interpolatePrompt,
  normalizeText,
  pickUnusedItems,
  shuffle,
} from "../prompt-engine";
import type {
  FibbageMatchStats,
  FibbageOption,
  FibbagePromptItem,
  FibbageSecretEntry,
  RoomState,
} from "../types";

function createEmptyStats(): FibbageMatchStats {
  return {
    fooledCount: {},
    gotFooledCount: {},
    truthCount: {},
    shotsCount: {},
    bestBluff: null,
  };
}

const DECK = fibbageDeck as FibbagePromptItem[];

export const FIBBAGE_TIMERS = {
  secretSetupSingle: 45,
  secretSetupBatch: 65,
  bluffing: 45,
  voting: 40,
  scoreboard: 15,
} as const;

const BOT_SECRETS = [
  "Comi macarrão frio direto da panela",
  "Cantei Evidências chorando no chuveiro",
  "Fingi estar sem sinal pra fugir do date",
  "Comprei uma airfryer às 3h da manhã",
  "Beijei no estacionamento do mercado",
  "Mandei áudio pro ex e apaguei em 2 segundos",
  "Fingi dor de barriga pra sair da festa",
  "Chorei vendo comercial de margarina",
  "Dormi no meio da balada sentado",
];

const HOUSE_LIES = [
  "um pato de borracha gigante",
  "cantar sertanejo no megafone",
  "esquecer o Pix no primeiro encontro",
  "mandar áudio bêbado pro chefe",
  "sumir no meio do churrasco sem avisar",
  "chorar ouvindo pagode dos anos 90",
  "pedir lanche pro endereço do ex",
  "dormir no sofá da balada",
  "fazer dancinha no espelho do banheiro",
  "stalkear a mãe do contatinho sem querer",
  "fingir que tá dormindo no Uber",
  "comprar roupa cara só pra tirar foto",
];

export interface FibbagePhaseGuard {
  expectedPhase?: string;
  expectedRound?: number;
  expectedTurnIndex?: number;
}

function matchesGuard(room: RoomState, guard?: FibbagePhaseGuard): boolean {
  if (!room.fibbage || !guard) return true;
  if (guard.expectedPhase && room.fibbage.phase !== guard.expectedPhase) {
    return false;
  }
  if (
    guard.expectedRound !== undefined &&
    room.currentRound !== guard.expectedRound
  ) {
    return false;
  }
  if (
    guard.expectedTurnIndex !== undefined &&
    room.fibbage.turnIndex !== guard.expectedTurnIndex
  ) {
    return false;
  }
  return true;
}

function makeTimer(seconds: number) {
  return {
    phaseEndsAt: Date.now() + seconds * 1000,
    phaseDurationSec: seconds,
  };
}

export function isMatchingTruth(input: string, truth: string): boolean {
  const a = normalizeText(input);
  const b = normalizeText(truth);
  return Boolean(a && b && a === b);
}

export function isDuplicateLie(
  input: string,
  lies: Record<string, string>
): boolean {
  const norm = normalizeText(input);
  if (!norm) return false;
  return Object.values(lies).some((existing) => normalizeText(existing) === norm);
}

function pickFreshHouseLie(
  truth: string,
  existingLies: Record<string, string>,
  extraUsed: string[] = []
): string {
  const taken = new Set([
    normalizeText(truth),
    ...Object.values(existingLies).map((l) => normalizeText(l)),
    ...extraUsed.map((l) => normalizeText(l)),
  ]);
  const candidates = shuffle(HOUSE_LIES).filter(
    (l) => !taken.has(normalizeText(l))
  );
  return (
    candidates[0] ?? `blefe misterioso #${Math.floor(Math.random() * 99)}`
  );
}

/**
 * Prepares a secret-setup batch for up to 2 upcoming rounds (e.g. Rounds 1-2, then 3-4, etc.).
 * Every player answers 1 question per round in the batch.
 */
function startSecretSetupBatch(room: RoomState, startRound: number): RoomState {
  const remainingRounds = Math.max(1, room.config.rounds - startRound + 1);
  const batchRoundsCount = Math.min(2, remainingRounds);

  const personalDeck = DECK.filter(
    (item) =>
      item.category === "o-tema-e-voce" &&
      item.secretQuestion &&
      item.stagePrompt
  );
  const pool = filterByIntensity(personalDeck, room.config.intensity, {
    mergeSpicy: true,
  });
  const orderedPlayers = [
    ...room.players.filter((p) => p.isBot),
    ...room.players.filter((p) => !p.isBot),
  ];

  const neededQuestions = orderedPlayers.length * batchRoundsCount;
  const { picked, nextUsedIds } = pickUnusedItems(
    pool,
    neededQuestions,
    room.usedPromptIds
  );

  const newSecrets: FibbageSecretEntry[] = [];
  let qIdx = 0;
  for (let rOffset = 0; rOffset < batchRoundsCount; rOffset++) {
    const roundNumber = startRound + rOffset;
    for (const p of orderedPlayers) {
      const q = picked[qIdx % picked.length];
      qIdx++;
      newSecrets.push({
        playerId: p.id,
        roundNumber,
        questionId: q.id,
        secretQuestion: q.secretQuestion!,
        stagePrompt: q.stagePrompt!,
        realAnswer: null,
      });
    }
  }

  const configuredTruthSec =
    room.config.fibbageTruthSec ?? FIBBAGE_TIMERS.secretSetupBatch;
  const timerSec =
    batchRoundsCount >= 2
      ? configuredTruthSec
      : Math.max(
          FIBBAGE_TIMERS.secretSetupSingle,
          Math.round(configuredTruthSec * 0.7)
        );

  return {
    ...room,
    status: "playing",
    currentRound: startRound,
    usedPromptIds: nextUsedIds,
    drinkPenalties: [],
    fibbage: {
      phase: "secret-setup",
      secrets: [...(room.fibbage?.secrets ?? []), ...newSecrets],
      turnIndex: 0,
      totalTurnsInRound: orderedPlayers.length,
      currentPrompt: "",
      currentTruth: "",
      subjectPlayerId: null,
      lies: {},
      options: [],
      votes: {},
      turnPoints: {},
      stats: room.fibbage?.stats ?? createEmptyStats(),
      isDoubleRound: startRound === room.config.rounds,
      ...makeTimer(timerSec),
    },
  };
}

export function initFibbageGame(room: RoomState): RoomState {
  if (room.config.category === "o-tema-e-voce") {
    return startSecretSetupBatch(room, 1);
  }
  return startFibbageTurn(room, 0);
}

export function submitFibbageSecret(
  room: RoomState,
  playerId: string,
  answer: string
): RoomState {
  if (!room.fibbage || room.fibbage.phase !== "secret-setup") return room;
  const trimmed = answer.trim().slice(0, 45);
  if (!trimmed || !normalizeText(trimmed)) return room;

  let filled = false;
  const secrets = room.fibbage.secrets.map((entry) => {
    if (!filled && entry.playerId === playerId && entry.realAnswer === null) {
      filled = true;
      return { ...entry, realAnswer: trimmed };
    }
    return entry;
  });

  if (!filled) return room;

  const allReady = secrets.every((s) => s.realAnswer !== null);
  const updated: RoomState = {
    ...room,
    fibbage: {
      ...room.fibbage,
      secrets,
    },
  };

  if (allReady) {
    return startFibbageTurn(updated, 0);
  }
  return updated;
}

export function startFibbageTurn(room: RoomState, turnIndex: number): RoomState {
  const isDoubleRound = room.currentRound === room.config.rounds;
  const resetPlayers = room.players.map((p) => ({ ...p, lastRoundDelta: 0 }));

  if (room.config.category === "o-tema-e-voce" && room.fibbage) {
    const roundSecrets = room.fibbage.secrets.filter(
      (s) => s.roundNumber === room.currentRound
    );
    const entry = roundSecrets[turnIndex];
    if (!entry) {
      return startSecretSetupBatch(room, room.currentRound);
    }

    const subject = room.players.find((p) => p.id === entry.playerId);
    const prompt = entry.stagePrompt.replace(
      /\{\{jogador\}\}/g,
      subject?.name ?? "Jogador"
    );

    return {
      ...room,
      status: "playing",
      players: resetPlayers,
      drinkPenalties: [],
      fibbage: {
        ...room.fibbage,
        phase: "bluffing",
        turnIndex,
        totalTurnsInRound: roundSecrets.length,
        currentPrompt: prompt,
        currentTruth: entry.realAnswer || "Segredo não enviado",
        subjectPlayerId: entry.playerId,
        lies: {},
        options: [],
        votes: {},
        turnPoints: {},
        isDoubleRound,
        ...makeTimer(room.config.fibbageBluffSec ?? FIBBAGE_TIMERS.bluffing),
      },
    };
  }

  const classicDeck = DECK.filter(
    (item) => item.category === "classico" && item.prompt && item.answer
  );
  const pool = filterByIntensity(classicDeck, room.config.intensity, {
    mergeSpicy: true,
  });
  const { picked, nextUsedIds } = pickUnusedItems(pool, 1, room.usedPromptIds);
  const chosen = picked[0];

  return {
    ...room,
    status: "playing",
    players: resetPlayers,
    usedPromptIds: nextUsedIds,
    drinkPenalties: [],
    fibbage: {
      phase: "bluffing",
      secrets: room.fibbage?.secrets ?? [],
      turnIndex: 0,
      totalTurnsInRound: 1,
      currentPrompt: interpolatePrompt(chosen.prompt!, room.players),
      currentTruth: chosen.answer!,
      subjectPlayerId: null,
      lies: {},
      options: [],
      votes: {},
      turnPoints: {},
      stats: room.fibbage?.stats ?? createEmptyStats(),
      isDoubleRound,
      ...makeTimer(room.config.fibbageBluffSec ?? FIBBAGE_TIMERS.bluffing),
    },
  };
}

export function startFibbageRound(room: RoomState): RoomState {
  return startFibbageTurn(room, 0);
}

function buildFibbageOptions(
  truth: string,
  lies: Record<string, string>,
  eligibleVoterIds: string[]
): FibbageOption[] {
  const map = new Map<string, FibbageOption>();
  const truthNorm = normalizeText(truth);

  map.set(truthNorm, {
    id: "opt-truth",
    text: truth,
    authorIds: [],
    isTruth: true,
  });

  Object.entries(lies).forEach(([playerId, lieText], idx) => {
    const norm = normalizeText(lieText);
    if (!norm || norm === truthNorm) return;
    const existing = map.get(norm);
    if (existing) {
      existing.authorIds.push(playerId);
    } else {
      map.set(norm, {
        id: `opt-lie-${idx}`,
        text: lieText,
        authorIds: [playerId],
        isTruth: false,
      });
    }
  });

  // Guarantee every eligible voter has at least 2 options (truth + >= 1 non-owned lie)
  const options = Array.from(map.values());
  const needsHouseLie =
    options.length < 2 ||
    eligibleVoterIds.some(
      (voterId) =>
        options.filter((opt) => !opt.authorIds.includes(voterId)).length < 2
    );

  if (needsHouseLie) {
    const houseLie = pickFreshHouseLie(truth, lies);
    options.push({
      id: "opt-house-0",
      text: houseLie,
      authorIds: [],
      isTruth: false,
      isHouseLie: true,
    });
  }

  return shuffle(options);
}

export function submitFibbageLie(
  room: RoomState,
  playerId: string,
  lie: string
): RoomState {
  if (!room.fibbage || room.fibbage.phase !== "bluffing") return room;
  if (room.fibbage.subjectPlayerId === playerId) return room;
  if (room.fibbage.lies[playerId]) return room; // idempotent guard

  const trimmed = lie.trim().slice(0, 45);
  if (!trimmed || !normalizeText(trimmed)) return room;

  if (isMatchingTruth(trimmed, room.fibbage.currentTruth)) {
    return room;
  }
  if (isDuplicateLie(trimmed, room.fibbage.lies)) {
    return room;
  }

  const lies = { ...room.fibbage.lies, [playerId]: trimmed };
  const expectedBluffers = room.players.filter(
    (p) => p.id !== room.fibbage!.subjectPlayerId
  );
  const allBluffed = expectedBluffers.every((p) => Boolean(lies[p.id]));

  return {
    ...room,
    fibbage: {
      ...room.fibbage,
      lies,
      options: allBluffed
        ? buildFibbageOptions(
            room.fibbage.currentTruth,
            lies,
            expectedBluffers.map((p) => p.id)
          )
        : room.fibbage.options,
      phase: allBluffed ? "voting" : "bluffing",
      ...(allBluffed ? makeTimer(FIBBAGE_TIMERS.voting) : {}),
    },
  };
}

export function submitFibbageVote(
  room: RoomState,
  voterId: string,
  optionId: string
): RoomState {
  if (!room.fibbage || room.fibbage.phase !== "voting") return room;
  if (room.fibbage.subjectPlayerId === voterId) return room;
  if (room.fibbage.votes[voterId]) return room; // idempotent guard

  const option = room.fibbage.options.find((o) => o.id === optionId);
  if (!option || option.authorIds.includes(voterId)) return room;

  const votes = { ...room.fibbage.votes, [voterId]: optionId };
  const eligibleVoters = room.players.filter(
    (p) => p.id !== room.fibbage!.subjectPlayerId
  );
  const allVoted = eligibleVoters.every((p) => Boolean(votes[p.id]));

  const nextRoom: RoomState = {
    ...room,
    fibbage: {
      ...room.fibbage,
      votes,
    },
  };

  if (allVoted) {
    return scoreFibbageTurn(nextRoom);
  }
  return nextRoom;
}

export function expireFibbagePhase(
  room: RoomState,
  guard?: FibbagePhaseGuard
): RoomState {
  if (!room.fibbage) return room;
  if (!matchesGuard(room, guard)) return room;

  const fb = room.fibbage;
  // Prevent multi-client stale timeouts from expiring a newly started phase
  if (fb.phaseEndsAt !== null && Date.now() < fb.phaseEndsAt - 250) {
    return room;
  }

  if (fb.phase === "secret-setup") {
    // Drop unanswered entries per round if at least 1 player answered that round;
    // otherwise keep a single neutral fallback so the round isn't empty.
    const groupedByRound = new Map<number, FibbageSecretEntry[]>();
    for (const s of fb.secrets) {
      const list = groupedByRound.get(s.roundNumber) ?? [];
      list.push(s);
      groupedByRound.set(s.roundNumber, list);
    }

    const cleanedSecrets: FibbageSecretEntry[] = [];
    for (const [, entries] of groupedByRound.entries()) {
      const answered = entries.filter((e) => e.realAnswer !== null);
      if (answered.length > 0) {
        cleanedSecrets.push(...answered);
      } else if (entries.length > 0) {
        cleanedSecrets.push({
          ...entries[0],
          realAnswer: "Segredo não enviado",
        });
      }
    }

    return startFibbageTurn(
      {
        ...room,
        fibbage: {
          ...fb,
          secrets: cleanedSecrets,
        },
      },
      0
    );
  }

  if (fb.phase === "bluffing") {
    const eligibleVoterIds = room.players
      .filter((p) => p.id !== fb.subjectPlayerId)
      .map((p) => p.id);
    const options = buildFibbageOptions(
      fb.currentTruth,
      fb.lies,
      eligibleVoterIds
    );
    return {
      ...room,
      fibbage: {
        ...fb,
        options,
        phase: "voting",
        ...makeTimer(FIBBAGE_TIMERS.voting),
      },
    };
  }

  if (fb.phase === "voting") {
    return scoreFibbageTurn(room);
  }

  if (fb.phase === "round-scoreboard") {
    return advanceFibbage(room, {
      expectedPhase: "round-scoreboard",
      expectedRound: room.currentRound,
      expectedTurnIndex: fb.turnIndex,
    });
  }

  return room;
}

export function scoreFibbageTurn(room: RoomState): RoomState {
  if (!room.fibbage) return room;
  const fb = room.fibbage;
  const multiplier = fb.isDoubleRound ? 2 : 1;
  const turnPoints: Record<string, number> = {};
  const prevStats = fb.stats ?? createEmptyStats();
  const fooledCount = { ...prevStats.fooledCount };
  const gotFooledCount = { ...prevStats.gotFooledCount };
  const truthCount = { ...prevStats.truthCount };
  const shotsCount = { ...prevStats.shotsCount };
  let bestBluff = prevStats.bestBluff;

  for (const p of room.players) {
    turnPoints[p.id] = 0;
  }

  // Count votes per bluff option to track bestBluff accurately
  const bluffVoteCounts = new Map<string, number>();

  for (const [voterId, optionId] of Object.entries(fb.votes)) {
    const option = fb.options.find((o) => o.id === optionId);
    if (!option) continue;
    if (option.isTruth) {
      turnPoints[voterId] = (turnPoints[voterId] ?? 0) + 1000 * multiplier;
      truthCount[voterId] = (truthCount[voterId] ?? 0) + 1;
    } else {
      gotFooledCount[voterId] = (gotFooledCount[voterId] ?? 0) + 1;
      bluffVoteCounts.set(option.id, (bluffVoteCounts.get(option.id) ?? 0) + 1);
      for (const authorId of option.authorIds) {
        if (authorId !== voterId) {
          turnPoints[authorId] = (turnPoints[authorId] ?? 0) + 500 * multiplier;
          fooledCount[authorId] = (fooledCount[authorId] ?? 0) + 1;
        }
      }
    }
  }

  for (const [optId, count] of bluffVoteCounts.entries()) {
    const opt = fb.options.find((o) => o.id === optId);
    if (!opt || opt.isTruth || opt.authorIds.length === 0) continue;
    if (
      !bestBluff ||
      count > bestBluff.victimsCount ||
      (count === bestBluff.victimsCount && fb.isDoubleRound)
    ) {
      bestBluff = {
        text: opt.text,
        authorIds: [...opt.authorIds],
        victimsCount: count,
      };
    }
  }

  const players = room.players.map((p) => {
    const gained = turnPoints[p.id] ?? 0;
    return {
      ...p,
      score: p.score + gained,
      lastRoundDelta: gained,
    };
  });

  return {
    ...room,
    players,
    fibbage: {
      ...fb,
      turnPoints,
      stats: {
        fooledCount,
        gotFooledCount,
        truthCount,
        shotsCount,
        bestBluff,
      },
      phase: "reveal",
      phaseEndsAt: null,
      phaseDurationSec: 0,
    },
  };
}

export function advanceFibbage(
  room: RoomState,
  guard?: FibbagePhaseGuard
): RoomState {
  if (!room.fibbage) return room;
  if (!matchesGuard(room, guard)) return room;

  const fb = room.fibbage;

  if (fb.phase === "voting") {
    return scoreFibbageTurn(room);
  }

  if (fb.phase === "reveal") {
    const penalties = computeDrinkPenalties(
      room.players,
      room.config.drinkMode,
      fb.subjectPlayerId ? [fb.subjectPlayerId] : [],
      true
    );

    const prevStats = fb.stats ?? createEmptyStats();
    const shotsCount = { ...prevStats.shotsCount };
    if (room.config.drinkMode) {
      for (const pen of penalties) {
        shotsCount[pen.playerId] = (shotsCount[pen.playerId] ?? 0) + 1;
      }
    }

    const isLastTurnInRound = fb.turnIndex + 1 >= fb.totalTurnsInRound;
    const isFinalTurn =
      isLastTurnInRound && room.currentRound >= room.config.rounds;
    const showFinalDrinkFirst =
      isFinalTurn && room.config.drinkMode && penalties.length > 0;

    return {
      ...room,
      status: "playing",
      drinkPenalties: penalties,
      fibbage: {
        ...fb,
        stats: {
          ...prevStats,
          shotsCount,
        },
        phase: showFinalDrinkFirst
          ? "drink-penalty"
          : isFinalTurn
            ? "awards"
            : "round-scoreboard",
        ...(isFinalTurn
          ? { phaseEndsAt: null, phaseDurationSec: 0 }
          : makeTimer(FIBBAGE_TIMERS.scoreboard)),
      },
    };
  }

  if (fb.phase === "awards") {
    return {
      ...room,
      status: "finished",
      fibbage: {
        ...fb,
        phase: "game-over",
        phaseEndsAt: null,
        phaseDurationSec: 0,
      },
    };
  }

  if (fb.phase === "round-scoreboard") {
    // If Modo Copo has drinkers this turn, show dedicated Drink screen right after Scoreboard
    if (room.config.drinkMode && room.drinkPenalties.length > 0) {
      return {
        ...room,
        fibbage: {
          ...fb,
          phase: "drink-penalty",
          phaseEndsAt: null,
          phaseDurationSec: 0,
        },
      };
    }

    if (fb.turnIndex + 1 < fb.totalTurnsInRound) {
      return startFibbageTurn(room, fb.turnIndex + 1);
    }

    const nextRound = room.currentRound + 1;
    const nextRoom: RoomState = {
      ...room,
      currentRound: nextRound,
    };

    if (room.config.category === "o-tema-e-voce") {
      const hasSecretsForNextRound = fb.secrets.some(
        (s) => s.roundNumber === nextRound
      );
      if (!hasSecretsForNextRound) {
        return startSecretSetupBatch(nextRoom, nextRound);
      }
    }

    return startFibbageTurn(nextRoom, 0);
  }

  if (fb.phase === "drink-penalty") {
    const isLastTurnInRound = fb.turnIndex + 1 >= fb.totalTurnsInRound;
    const isFinalTurn =
      isLastTurnInRound && room.currentRound >= room.config.rounds;

    if (isFinalTurn) {
      return {
        ...room,
        fibbage: {
          ...fb,
          phase: "awards",
          phaseEndsAt: null,
          phaseDurationSec: 0,
        },
      };
    }

    if (fb.turnIndex + 1 < fb.totalTurnsInRound) {
      return startFibbageTurn(room, fb.turnIndex + 1);
    }

    const nextRound = room.currentRound + 1;
    const nextRoom: RoomState = {
      ...room,
      currentRound: nextRound,
    };

    if (room.config.category === "o-tema-e-voce") {
      const hasSecretsForNextRound = fb.secrets.some(
        (s) => s.roundNumber === nextRound
      );
      if (!hasSecretsForNextRound) {
        return startSecretSetupBatch(nextRoom, nextRound);
      }
    }

    return startFibbageTurn(nextRoom, 0);
  }

  return room;
}

export function simulateFibbageBots(
  room: RoomState,
  excludePlayerId?: string
): RoomState {
  if (!room.fibbage) return room;
  let state = room;
  const bots = state.players.filter(
    (p) => p.isBot && p.id !== excludePlayerId
  );

  if (state.fibbage?.phase === "secret-setup") {
    for (const bot of bots) {
      while (state.fibbage?.phase === "secret-setup") {
        const unanswered = state.fibbage.secrets.find(
          (s) => s.playerId === bot.id && s.realAnswer === null
        );
        if (!unanswered) break;
        const ans =
          BOT_SECRETS[Math.floor(Math.random() * BOT_SECRETS.length)];
        state = submitFibbageSecret(state, bot.id, ans);
      }
    }
  } else if (state.fibbage?.phase === "bluffing") {
    for (const bot of bots) {
      const fb = state.fibbage;
      if (!fb) break;
      if (bot.id !== fb.subjectPlayerId && !fb.lies[bot.id]) {
        const lie = pickFreshHouseLie(fb.currentTruth, fb.lies);
        state = submitFibbageLie(state, bot.id, lie);
      }
    }
  } else if (state.fibbage?.phase === "voting") {
    for (const bot of bots) {
      const fb = state.fibbage;
      if (!fb) break;
      if (bot.id !== fb.subjectPlayerId && !fb.votes[bot.id]) {
        const valid = fb.options.filter((o) => !o.authorIds.includes(bot.id));
        if (valid.length > 0) {
          const pick = valid[Math.floor(Math.random() * valid.length)];
          state = submitFibbageVote(state, bot.id, pick.id);
        }
      }
    }
  }

  return state;
}
