import {
  scoreActiveDrawful,
  submitDrawfulDrawing,
  submitDrawfulLie,
} from "./games/drawful";
import {
  scoreFibbageTurn,
  startFibbageTurn,
  submitFibbageLie,
} from "./games/fibbage";
import {
  scoreActiveQuiplashDuel,
  submitQuiplashAnswer,
} from "./games/quiplash";
import type { RoomState } from "./types";

function mergeRecord<V>(
  base: Record<string, V> | undefined,
  incoming: Record<string, V> | undefined
): {
  merged: Record<string, V>;
  hadNewFromBase: boolean;
  hadNewFromIncoming: boolean;
} {
  const b = base ?? {};
  const inc = incoming ?? {};
  const merged: Record<string, V> = { ...b, ...inc };
  let hadNewFromBase = false;
  let hadNewFromIncoming = false;

  for (const key of Object.keys(b)) {
    if (!(key in inc)) {
      hadNewFromBase = true;
      break;
    }
  }
  for (const key of Object.keys(inc)) {
    if (!(key in b)) {
      hadNewFromIncoming = true;
      break;
    }
  }
  return { merged, hadNewFromBase, hadNewFromIncoming };
}

function compareTuples(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function getStatusRank(status: RoomState["status"]): number {
  if (status === "lobby") return 0;
  if (status === "playing") return 1;
  return 2; // "finished"
}

function getGameProgressTuple(state: RoomState): number[] {
  const gameId = state.config.gameId;

  if (gameId === "quiplash" && state.quiplash) {
    const q = state.quiplash;
    if (q.phase === "answering") {
      const answeredCount = q.duels.reduce(
        (acc, d) =>
          acc + (d.answerA !== null ? 1 : 0) + (d.answerB !== null ? 1 : 0),
        0
      );
      return [0, 0, 0, answeredCount];
    }
    if (q.phase === "voting") {
      const votesCount = Object.keys(
        q.duels[q.activeDuelIndex]?.votes ?? {}
      ).length;
      return [1, q.activeDuelIndex, 0, votesCount];
    }
    if (q.phase === "duel-reveal") {
      return [1, q.activeDuelIndex, 1, 0];
    }
    if (q.phase === "drink-penalty") {
      return [
        1,
        q.activeDuelIndex,
        2,
        q.pendingBonusShot?.chosenVictimId ? 1 : 0,
      ];
    }
    if (q.phase === "round-scoreboard") {
      return [2, 0, 0, 0];
    }
    if (q.phase === "game-over") {
      return [3, 0, 0, 0];
    }
  }

  if (gameId === "fibbage" && state.fibbage) {
    const fb = state.fibbage;
    if (fb.phase === "secret-setup") {
      const answeredCount = fb.secrets.filter(
        (s) => s.realAnswer !== null
      ).length;
      return [0, 0, 0, answeredCount];
    }
    if (fb.phase === "bluffing") {
      return [1, fb.turnIndex, 0, Object.keys(fb.lies).length];
    }
    if (fb.phase === "voting") {
      return [1, fb.turnIndex, 1, Object.keys(fb.votes).length];
    }
    if (fb.phase === "reveal") {
      return [1, fb.turnIndex, 2, 0];
    }
    if (fb.phase === "round-scoreboard") {
      return [1, fb.turnIndex, 3, 0];
    }
    if (fb.phase === "drink-penalty") {
      return [1, fb.turnIndex, 4, 0];
    }
    if (fb.phase === "awards") {
      return [2, 0, 0, 0];
    }
    if (fb.phase === "game-over") {
      return [3, 0, 0, 0];
    }
  }

  if (gameId === "drawful" && state.drawful) {
    const dr = state.drawful;
    if (dr.phase === "drawing") {
      const drawnCount = dr.drawings.filter(
        (d) => d.imageDataUrl !== null
      ).length;
      return [0, 0, 0, drawnCount];
    }
    const active = dr.drawings[dr.activeDrawingIndex];
    if (dr.phase === "titling") {
      return [1, dr.activeDrawingIndex, 0, Object.keys(active?.lies ?? {}).length];
    }
    if (dr.phase === "voting") {
      return [1, dr.activeDrawingIndex, 1, Object.keys(active?.votes ?? {}).length];
    }
    if (dr.phase === "reveal") {
      return [
        1,
        dr.activeDrawingIndex,
        2,
        Object.keys(active?.ratings ?? {}).length,
      ];
    }
    if (dr.phase === "round-scoreboard") {
      return [2, 0, 0, 0];
    }
    if (dr.phase === "drink-penalty") {
      return [3, 0, 0, 0];
    }
    if (dr.phase === "awards") {
      return [4, 0, 0, 0];
    }
    if (dr.phase === "game-over") {
      return [5, 0, 0, 0];
    }
  }

  if (gameId === "pictionary" && state.pictionary) {
    const pic = state.pictionary;
    if (pic.phase === "choosing") {
      return [1, pic.activeTurnIndex, 0, 0];
    }
    if (pic.phase === "drawing") {
      return [1, pic.activeTurnIndex, 1, pic.guesses.length];
    }
    if (pic.phase === "turn-reveal") {
      return [1, pic.activeTurnIndex, 2, 0];
    }
    if (pic.phase === "round-scoreboard") {
      return [2, 0, 0, 0];
    }
    if (pic.phase === "game-over") {
      return [3, 0, 0, 0];
    }
  }

  return [0];
}

/**
 * Lexicographically compares game progress between two snapshots of the same room.
 * Returns > 0 if `a` is strictly ahead of `b`, < 0 if `b` is ahead of `a`, and 0 if tied.
 *
 * Within the same `matchGeneration`, game progression is strictly monotonic — a room
 * never goes backwards from reveal -> voting or voting -> bluffing/answering/titling.
 */
export function compareRoomProgress(a: RoomState, b: RoomState): number {
  const genDiff = (a.matchGeneration ?? 0) - (b.matchGeneration ?? 0);
  if (genDiff !== 0) return genDiff;

  const statusDiff = getStatusRank(a.status) - getStatusRank(b.status);
  if (statusDiff !== 0) return statusDiff;

  if (a.status === "lobby" && b.status === "lobby") {
    return 0;
  }

  if (a.config.gameId !== b.config.gameId) {
    return 0;
  }

  const roundDiff = a.currentRound - b.currentRound;
  if (roundDiff !== 0) return roundDiff;

  return compareTuples(getGameProgressTuple(a), getGameProgressTuple(b));
}

export interface MergeResult {
  state: RoomState;
  /** True when `local` had data or progress missing from `remote` that must be pushed to Supabase. */
  needsRePush: boolean;
  /** True when `remote` introduced data or progress that `local` did not have yet (UI should update). */
  changedLocal: boolean;
}

/**
 * Merges concurrent player submissions (answers, lies, votes, drawings, guesses, lobby joins)
 * and prevents stale/out-of-order remote snapshots from regressing game phases.
 *
 * `local` = this device's current state; `remote` = state received from Supabase.
 */
export function mergeConcurrentRoomState(
  local: RoomState,
  remote: RoomState
): MergeResult {
  if (local.code !== remote.code) {
    return { state: remote, needsRePush: false, changedLocal: true };
  }

  // 0. Match generation (startGame / returnToLobby): higher generation always wins
  const genDiff = (local.matchGeneration ?? 0) - (remote.matchGeneration ?? 0);
  if (genDiff < 0) {
    return { state: remote, needsRePush: false, changedLocal: true };
  }
  if (genDiff > 0) {
    return { state: local, needsRePush: true, changedLocal: false };
  }

  // 1. LOBBY: preserve concurrent human player joins
  if (local.status === "lobby" && remote.status === "lobby") {
    const remoteIds = new Set(remote.players.map((p) => p.id));
    const missingLocalPlayers = local.players.filter(
      (p) => !remoteIds.has(p.id) && !p.isBot
    );
    if (
      missingLocalPlayers.length > 0 &&
      remote.updatedAt - local.updatedAt < 15_000
    ) {
      const localIds = new Set(local.players.map((p) => p.id));
      const hadNewFromRemote =
        remote.players.some((p) => !localIds.has(p.id)) ||
        remote.updatedAt > local.updatedAt;
      return {
        state: {
          ...remote,
          players: [...remote.players, ...missingLocalPlayers],
          updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
        },
        needsRePush: true,
        changedLocal: hadNewFromRemote,
      };
    }
    if (local.updatedAt > remote.updatedAt) {
      return { state: local, needsRePush: false, changedLocal: false };
    }
    if (local.updatedAt === remote.updatedAt) {
      return { state: local, needsRePush: false, changedLocal: false };
    }
    return { state: remote, needsRePush: false, changedLocal: true };
  }

  // 2. If status, round, or gameId diverged -> strictly follow progress order (never regress!)
  if (
    local.status !== remote.status ||
    local.currentRound !== remote.currentRound ||
    local.config.gameId !== remote.config.gameId
  ) {
    const prog = compareRoomProgress(local, remote);
    if (prog > 0) {
      return { state: local, needsRePush: true, changedLocal: false };
    }
    if (prog < 0) {
      return { state: remote, needsRePush: false, changedLocal: true };
    }
    return remote.updatedAt > local.updatedAt
      ? { state: remote, needsRePush: false, changedLocal: true }
      : { state: local, needsRePush: false, changedLocal: false };
  }

  // 3. SAME ROUND & STATUS — attempt same-phase concurrent merge first

  // 3a. QUIPLASH
  if (
    local.quiplash &&
    remote.quiplash &&
    local.quiplash.phase === remote.quiplash.phase
  ) {
    const lq = local.quiplash;
    const rq = remote.quiplash;

    if (rq.phase === "answering") {
      let mergedRoom = remote;
      let hadNewFromLocal = false;
      let hadNewFromRemote = false;

      for (const rd of rq.duels) {
        const ld = lq.duels.find((d) => d.id === rd.id);
        if (!ld) continue;
        if (rd.answerA === null && ld.answerA !== null) {
          hadNewFromLocal = true;
          mergedRoom = submitQuiplashAnswer(
            mergedRoom,
            rd.playerAId,
            rd.id,
            ld.answerA
          );
        } else if (rd.answerA !== null && ld.answerA === null) {
          hadNewFromRemote = true;
        }
        if (rd.answerB === null && ld.answerB !== null) {
          hadNewFromLocal = true;
          mergedRoom = submitQuiplashAnswer(
            mergedRoom,
            rd.playerBId,
            rd.id,
            ld.answerB
          );
        } else if (rd.answerB !== null && ld.answerB === null) {
          hadNewFromRemote = true;
        }
      }

      if (hadNewFromLocal) {
        return {
          state: {
            ...mergedRoom,
            updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
          },
          needsRePush: true,
          changedLocal:
            hadNewFromRemote ||
            mergedRoom.quiplash?.phase !== local.quiplash.phase,
        };
      }
      if (hadNewFromRemote) {
        return { state: remote, needsRePush: false, changedLocal: true };
      }
      return { state: local, needsRePush: false, changedLocal: false };
    }

    if (rq.phase === "voting" && lq.activeDuelIndex === rq.activeDuelIndex) {
      const idx = rq.activeDuelIndex;
      const ld = lq.duels[idx];
      const rd = rq.duels[idx];
      if (ld && rd) {
        const { merged: votes, hadNewFromBase, hadNewFromIncoming } =
          mergeRecord(ld.votes, rd.votes);
        if (hadNewFromBase) {
          const duels = rq.duels.map((d, i) =>
            i === idx ? { ...d, votes } : d
          );
          let mergedRoom: RoomState = {
            ...remote,
            updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
            quiplash: { ...rq, duels },
          };
          const eligibleVoters = mergedRoom.players.filter(
            (p) => p.id !== rd.playerAId && p.id !== rd.playerBId
          );
          if (eligibleVoters.every((p) => Boolean(votes[p.id]))) {
            mergedRoom = scoreActiveQuiplashDuel(mergedRoom);
          }
          return {
            state: mergedRoom,
            needsRePush: true,
            changedLocal:
              hadNewFromIncoming ||
              mergedRoom.quiplash?.phase !== local.quiplash.phase,
          };
        }
        if (hadNewFromIncoming) {
          return { state: remote, needsRePush: false, changedLocal: true };
        }
        return { state: local, needsRePush: false, changedLocal: false };
      }
    }
  }

  // 3b. FIBBAGE
  if (
    local.fibbage &&
    remote.fibbage &&
    local.fibbage.phase === remote.fibbage.phase
  ) {
    const lf = local.fibbage;
    const rf = remote.fibbage;

    if (rf.phase === "secret-setup") {
      let hadNewFromLocal = false;
      let hadNewFromRemote = false;

      const mergedSecrets = rf.secrets.map((rs, idx) => {
        const ls =
          lf.secrets.find(
            (s) =>
              s.playerId === rs.playerId &&
              s.roundNumber === rs.roundNumber &&
              s.questionId === rs.questionId
          ) ?? lf.secrets[idx];
        if (!ls) return rs;
        if (rs.realAnswer === null && ls.realAnswer !== null) {
          hadNewFromLocal = true;
          return { ...rs, realAnswer: ls.realAnswer };
        }
        if (rs.realAnswer !== null && ls.realAnswer === null) {
          hadNewFromRemote = true;
        }
        return rs;
      });

      if (hadNewFromLocal) {
        let mergedRoom: RoomState = {
          ...remote,
          updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
          fibbage: { ...rf, secrets: mergedSecrets },
        };
        if (mergedSecrets.every((s) => s.realAnswer !== null)) {
          mergedRoom = startFibbageTurn(mergedRoom, 0);
        }
        return {
          state: mergedRoom,
          needsRePush: true,
          changedLocal:
            hadNewFromRemote ||
            mergedRoom.fibbage?.phase !== local.fibbage.phase,
        };
      }
      if (hadNewFromRemote) {
        return { state: remote, needsRePush: false, changedLocal: true };
      }
      return { state: local, needsRePush: false, changedLocal: false };
    }

    if (rf.phase === "bluffing" && lf.turnIndex === rf.turnIndex) {
      let mergedRoom = remote;
      let hadNewFromLocal = false;
      const hadNewFromRemote = Object.keys(rf.lies).some(
        (pid) => !(pid in lf.lies)
      );

      for (const [pid, lie] of Object.entries(lf.lies)) {
        if (!rf.lies[pid]) {
          hadNewFromLocal = true;
          mergedRoom = submitFibbageLie(mergedRoom, pid, lie);
        }
      }
      if (hadNewFromLocal) {
        return {
          state: {
            ...mergedRoom,
            updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
          },
          needsRePush: true,
          changedLocal:
            hadNewFromRemote ||
            mergedRoom.fibbage?.phase !== local.fibbage.phase,
        };
      }
      if (hadNewFromRemote) {
        return { state: remote, needsRePush: false, changedLocal: true };
      }
      return { state: local, needsRePush: false, changedLocal: false };
    }

    if (rf.phase === "voting" && lf.turnIndex === rf.turnIndex) {
      const { merged: votes, hadNewFromBase, hadNewFromIncoming } = mergeRecord(
        lf.votes,
        rf.votes
      );
      if (hadNewFromBase) {
        let mergedRoom: RoomState = {
          ...remote,
          updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
          fibbage: { ...rf, votes },
        };
        const eligibleVoters = mergedRoom.players.filter(
          (p) => p.id !== rf.subjectPlayerId
        );
        if (eligibleVoters.every((p) => Boolean(votes[p.id]))) {
          mergedRoom = scoreFibbageTurn(mergedRoom);
        }
        return {
          state: mergedRoom,
          needsRePush: true,
          changedLocal:
            hadNewFromIncoming ||
            mergedRoom.fibbage?.phase !== local.fibbage.phase,
        };
      }
      if (hadNewFromIncoming) {
        return { state: remote, needsRePush: false, changedLocal: true };
      }
      return { state: local, needsRePush: false, changedLocal: false };
    }
  }

  // 3c. DRAWFUL
  if (
    local.drawful &&
    remote.drawful &&
    local.drawful.phase === remote.drawful.phase
  ) {
    const ld = local.drawful;
    const rd = remote.drawful;

    if (rd.phase === "drawing") {
      let mergedRoom = remote;
      let hadNewFromLocal = false;
      let hadNewFromRemote = false;

      for (const rDraw of rd.drawings) {
        const lDraw = ld.drawings.find((d) => d.id === rDraw.id);
        if (!lDraw) continue;
        if (rDraw.imageDataUrl === null && lDraw.imageDataUrl !== null) {
          hadNewFromLocal = true;
          mergedRoom = submitDrawfulDrawing(
            mergedRoom,
            rDraw.artistId,
            lDraw.imageDataUrl
          );
        } else if (rDraw.imageDataUrl !== null && lDraw.imageDataUrl === null) {
          hadNewFromRemote = true;
        }
      }

      if (hadNewFromLocal) {
        return {
          state: {
            ...mergedRoom,
            updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
          },
          needsRePush: true,
          changedLocal:
            hadNewFromRemote ||
            mergedRoom.drawful?.phase !== local.drawful.phase,
        };
      }
      if (hadNewFromRemote) {
        return { state: remote, needsRePush: false, changedLocal: true };
      }
      return { state: local, needsRePush: false, changedLocal: false };
    }

    if (ld.activeDrawingIndex === rd.activeDrawingIndex) {
      const idx = rd.activeDrawingIndex;
      const lDraw = ld.drawings[idx];
      const rDraw = rd.drawings[idx];
      if (lDraw && rDraw) {
        if (rd.phase === "titling") {
          let mergedRoom = remote;
          let hadNewFromLocal = false;
          const hadNewFromRemote = Object.keys(rDraw.lies).some(
            (pid) => !(pid in lDraw.lies)
          );

          for (const [pid, title] of Object.entries(lDraw.lies)) {
            if (!rDraw.lies[pid]) {
              hadNewFromLocal = true;
              mergedRoom = submitDrawfulLie(mergedRoom, pid, title);
            }
          }
          if (hadNewFromLocal) {
            return {
              state: {
                ...mergedRoom,
                updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
              },
              needsRePush: true,
              changedLocal:
                hadNewFromRemote ||
                mergedRoom.drawful?.phase !== local.drawful.phase,
            };
          }
          if (hadNewFromRemote) {
            return { state: remote, needsRePush: false, changedLocal: true };
          }
          return { state: local, needsRePush: false, changedLocal: false };
        }

        if (rd.phase === "voting") {
          const { merged: votes, hadNewFromBase, hadNewFromIncoming } =
            mergeRecord(lDraw.votes, rDraw.votes);
          if (hadNewFromBase) {
            const drawings = rd.drawings.map((d, i) =>
              i === idx ? { ...d, votes } : d
            );
            let mergedRoom: RoomState = {
              ...remote,
              updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
              drawful: { ...rd, drawings },
            };
            const eligible = mergedRoom.players.filter(
              (p) => p.id !== rDraw.artistId
            );
            if (eligible.every((p) => Boolean(votes[p.id]))) {
              mergedRoom = scoreActiveDrawful(mergedRoom);
            }
            return {
              state: mergedRoom,
              needsRePush: true,
              changedLocal:
                hadNewFromIncoming ||
                mergedRoom.drawful?.phase !== local.drawful.phase,
            };
          }
          if (hadNewFromIncoming) {
            return { state: remote, needsRePush: false, changedLocal: true };
          }
          return { state: local, needsRePush: false, changedLocal: false };
        }

        if (rd.phase === "reveal") {
          const { merged: ratings, hadNewFromBase, hadNewFromIncoming } =
            mergeRecord(lDraw.ratings, rDraw.ratings);
          if (hadNewFromBase) {
            const drawings = rd.drawings.map((d, i) =>
              i === idx ? { ...d, ratings } : d
            );
            return {
              state: {
                ...remote,
                updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
                drawful: { ...rd, drawings },
              },
              needsRePush: true,
              changedLocal: hadNewFromIncoming,
            };
          }
          if (hadNewFromIncoming) {
            return { state: remote, needsRePush: false, changedLocal: true };
          }
          return { state: local, needsRePush: false, changedLocal: false };
        }
      }
    }
  }

  // 3d. PICTIONARY
  if (
    local.pictionary &&
    remote.pictionary &&
    local.pictionary.phase === "drawing" &&
    remote.pictionary.phase === "drawing" &&
    local.pictionary.activeTurnIndex === remote.pictionary.activeTurnIndex
  ) {
    const remoteGuessIds = new Set(remote.pictionary.guesses.map((g) => g.id));
    const localGuessIds = new Set(local.pictionary.guesses.map((g) => g.id));
    const missingGuesses = local.pictionary.guesses.filter(
      (g) => !remoteGuessIds.has(g.id)
    );
    const hasNewRemoteGuesses = remote.pictionary.guesses.some(
      (g) => !localGuessIds.has(g.id)
    );
    const canvasChanged =
      remote.pictionary.canvasDataUrl !== local.pictionary.canvasDataUrl &&
      remote.updatedAt > local.updatedAt;

    if (missingGuesses.length > 0) {
      const mergedGuesses = [
        ...remote.pictionary.guesses,
        ...missingGuesses,
      ].sort((a, b) => a.timestamp - b.timestamp);
      return {
        state: {
          ...remote,
          updatedAt: Math.max(local.updatedAt, remote.updatedAt) + 1,
          pictionary: {
            ...remote.pictionary,
            canvasDataUrl: canvasChanged
              ? remote.pictionary.canvasDataUrl
              : local.pictionary.canvasDataUrl ??
                remote.pictionary.canvasDataUrl,
            guesses: mergedGuesses,
          },
        },
        needsRePush: true,
        changedLocal: hasNewRemoteGuesses || canvasChanged,
      };
    }

    if (hasNewRemoteGuesses || canvasChanged) {
      return { state: remote, needsRePush: false, changedLocal: true };
    }
    return { state: local, needsRePush: false, changedLocal: false };
  }

  // 4. DIFFERENT PHASES / TURNS / INDICES (within same round & matchGeneration):
  // Never allow an older/delayed remote state to regress local progress!
  const prog = compareRoomProgress(local, remote);
  if (prog > 0) {
    return { state: local, needsRePush: true, changedLocal: false };
  }
  if (prog < 0) {
    return { state: remote, needsRePush: false, changedLocal: true };
  }

  // Same exact progress (e.g., identical phase with no missing submissions)
  if (remote.updatedAt > local.updatedAt) {
    return { state: remote, needsRePush: false, changedLocal: true };
  }
  return { state: local, needsRePush: false, changedLocal: false };
}
