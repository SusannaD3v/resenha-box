"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

function RoomRedirectInner() {
  const params = useParams<{ code: string }>();
  const router = useRouter();

  useEffect(() => {
    const code = (params?.code ?? "").toUpperCase();
    if (code) {
      router.replace(`/room/${code}/play`);
    }
  }, [params, router]);

  return null;
}

export default function RoomIndexPage() {
  return (
    <Suspense fallback={null}>
      <RoomRedirectInner />
    </Suspense>
  );
}
