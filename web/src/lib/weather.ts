// 오늘 달리기 날씨를 화면 글로 바꾸는 순수 함수(weather.test.ts). 날씨 받기·판단은 서버(GET /weather)가 합니다.
import type { RunLevel } from "./types";

/** 달리기 판단 → 배지 글과 색 이름(globals.css 토큰) */
export const RUN_LEVEL: Record<RunLevel, { label: string; tone: "primary" | "normal" | "hard" }> = {
  good: { label: "달리기 좋음", tone: "primary" },
  caution: { label: "조심해서 달리기", tone: "normal" },
  bad: { label: "오늘은 쉬어요", tone: "hard" },
};

/** "2026-12-03T16:00" → "16시" (자정은 날이 바뀐 것이 보이게 "내일 0시") */
export function hourLabel(time: string): string {
  const h = Number(time.slice(11, 13));
  return h === 0 ? "내일 0시" : `${h}시`;
}

/** 온도: 반올림 정수 + °, 모르면 "-" */
export function formatTemp(v: number | null): string {
  return v === null ? "-" : `${Math.round(v)}°`;
}

/** 바람: "초속 6m", 돌풍이 바람보다 3m 넘게 세면 "(돌풍 11m)" 도 */
export function formatWind(wind: number | null, gust: number | null = null): string {
  if (wind === null) return "-";
  const base = `초속 ${Math.round(wind)}m`;
  return gust !== null && gust - wind > 3 ? `${base} (돌풍 ${Math.round(gust)}m)` : base;
}

/** 강수 확률: "30%", 모르면 "-" */
export function formatRain(p: number | null): string {
  return p === null ? "-" : `${p}%`;
}
