"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { PlayerController } from "@/components/player-controller";

function PlayPageInner() {
  const params = useParams<{ code: string }>();
  const code = (params?.code ?? "").toUpperCase();
  return <PlayerController code={code} />;
}

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh flex items-center justify-center bg-[#0d0d0f] text-zinc-400 text-sm">
          Carregando controle...
        </main>
      }
    >
      <PlayPageInner />
    </Suspense>
  );
}
