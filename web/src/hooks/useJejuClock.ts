"use client";

// 지금 제주 시각("2026-12-03T15:20")을 1분마다 새로 줍니다. 서버에서 그릴 때는 null —
// 서버와 브라우저의 시각이 달라 화면이 어긋나지 않게, 시각에 따른 글은 브라우저에서만 그림.
import { useSyncExternalStore } from "react";
import { jejuNow } from "@/lib/weather";

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

export function useJejuClock(): string | null {
  return useSyncExternalStore(subscribe, () => jejuNow(), () => null);
}
