"use client";

import { useCallback, useEffect, useState } from "react";
import {
  dispatchGameAction,
  fetchRoomRemote,
  getSavedPlayerId,
  loadRoom,
  setSavedPlayerId,
  subscribeRoom,
  type GameAction,
} from "@/lib/room-store";
import type { RoomState } from "@/lib/types";

export function useRoom(code: string) {
  const normalizedCode = code.toUpperCase();
  const [room, setRoom] = useState<RoomState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [activePlayerId, setActivePlayerIdState] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const applyInitial = (found: RoomState | null) => {
      if (!active) return;
      setRoom(found);
      const saved = getSavedPlayerId(normalizedCode);
      if (saved && found?.players.some((p) => p.id === saved)) {
        setActivePlayerIdState(saved);
      } else {
        setActivePlayerIdState(null);
      }
    };

    const local = loadRoom(normalizedCode);
    if (local) {
      applyInitial(local);
      setLoaded(true);
    }

    const unsubscribe = subscribeRoom(normalizedCode, (next) => {
      if (!active) return;
      setRoom(next);
      setLoaded(true);
    });

    void fetchRoomRemote(normalizedCode).then((remote) => {
      if (!active) return;
      if (remote) {
        applyInitial(remote);
      }
      setLoaded(true);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [normalizedCode]);

  const setActivePlayerId = useCallback(
    (playerId: string) => {
      setActivePlayerIdState(playerId);
      setSavedPlayerId(normalizedCode, playerId);
    },
    [normalizedCode]
  );

  const dispatch = useCallback(
    (action: GameAction) => {
      return dispatchGameAction(normalizedCode, action);
    },
    [normalizedCode]
  );

  const activePlayer =
    room?.players.find((p) => p.id === activePlayerId) ?? null;

  return {
    room,
    loaded,
    activePlayer,
    activePlayerId: activePlayer?.id ?? null,
    setActivePlayerId,
    dispatch,
  };
}
