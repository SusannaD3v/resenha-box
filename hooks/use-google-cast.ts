"use client";

import { useCallback, useEffect, useState } from "react";

export type CastStatus = "idle" | "connecting" | "connected" | "unavailable";

interface GoogleCastWindow extends Window {
  cast?: {
    framework?: {
      CastContext?: {
        getInstance: () => {
          requestSession: () => Promise<void>;
          endCurrentSession: (stopCasting: boolean) => void;
          getCurrentSession: () => {
            getCastDevice?: () => { friendlyName?: string };
          } | null;
        };
      };
    };
  };
}

/**
 * Stub pronto para integração futura com Google Cast Web Sender SDK.
 * Quando o SDK estiver carregado na janela, solicita sessão Cast e abre `/room/:code/stage`.
 * No MVP local, permite simular a transmissão ou abrir/copiar o link do Palco (`/stage`).
 */
export function useGoogleCast(roomCode: string) {
  const [status, setStatus] = useState<CastStatus>("idle");
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [sdkAvailable, setSdkAvailable] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const stagePath = `/room/${roomCode.toUpperCase()}/stage`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as GoogleCastWindow;
    setSdkAvailable(Boolean(win.cast?.framework?.CastContext));
  }, []);

  const getStageUrl = useCallback(() => {
    if (typeof window === "undefined") return stagePath;
    return `${window.location.origin}${stagePath}`;
  }, [stagePath]);

  const startCasting = useCallback(async () => {
    const win = typeof window !== "undefined" ? (window as GoogleCastWindow) : null;
    const castContext = win?.cast?.framework?.CastContext?.getInstance();

    if (castContext) {
      try {
        setStatus("connecting");
        await castContext.requestSession();
        const session = castContext.getCurrentSession();
        setDeviceName(
          session?.getCastDevice?.()?.friendlyName ?? "TV Chromecast"
        );
        setStatus("connected");
        setFeedback("Transmitindo o Palco para a TV.");
        return;
      } catch {
        setStatus("idle");
        setFeedback("Transmissão cancelada.");
        return;
      }
    }

    // MVP fallback: simulates Cast readiness & opens /stage in a new window
    setStatus("connecting");
    setTimeout(() => {
      setStatus("connected");
      setDeviceName("Palco TV (Espelhamento Local)");
      setFeedback(
        "SDK Google Cast pronto para plugar. Abrindo rota /stage em nova aba para teste."
      );
      if (typeof window !== "undefined") {
        window.open(stagePath, "_blank", "noopener,noreferrer");
      }
    }, 350);
  }, [stagePath]);

  const stopCasting = useCallback(() => {
    const win = typeof window !== "undefined" ? (window as GoogleCastWindow) : null;
    win?.cast?.framework?.CastContext?.getInstance()?.endCurrentSession(true);
    setStatus("idle");
    setDeviceName(null);
    setFeedback(null);
  }, []);

  const copyStageUrl = useCallback(async () => {
    const url = getStageUrl();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setFeedback("Link do Palco copiado!");
      setTimeout(() => setFeedback(null), 2500);
    }
    return url;
  }, [getStageUrl]);

  return {
    status,
    deviceName,
    sdkAvailable,
    stagePath,
    feedback,
    getStageUrl,
    startCasting,
    stopCasting,
    copyStageUrl,
  };
}
