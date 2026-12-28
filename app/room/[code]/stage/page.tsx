"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { StageView } from "@/components/stage-view";

function StagePageInner() {
  const params = useParams<{ code: string }>();
  const code = (params?.code ?? "").toUpperCase();
  return <StageView code={code} />;
}

export default function StagePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh flex items-center justify-center bg-[#0d0d0f] text-zinc-400 text-xl">
          Carregando palco...
        </main>
      }
    >
      <StagePageInner />
    </Suspense>
  );
}
