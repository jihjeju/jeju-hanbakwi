"use client";

// 아트런 조건(도형 · 단어 · 구역 · 고른 후보)을 주소로 바꿔 이동합니다. 서버 화면(app/artrun/page.tsx)이 그 주소로 후보를 받아 옵니다.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { artrunHref, type ArtrunParams } from "@/lib/artrun";

export function useArtrun() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(p: Partial<ArtrunParams>, replace = false) {
    const href = artrunHref(p);
    startTransition(() => (replace ? router.replace(href, { scroll: false }) : router.push(href, { scroll: false })));
  }

  return { go, pending };
}
