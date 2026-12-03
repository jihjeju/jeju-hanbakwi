// 오늘 달리기 날씨를 화면 글로 바꾸는 순수 함수(weather.test.ts). 날씨 받기·판단은 서버(GET /weather)가 합니다.
import type { RunLevel, SunTimes } from "./types";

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

/** 지금 제주 시각 "2026-12-03T15:20". 한국은 서머타임이 없어 UTC+9 로 고정해 계산(기기 시간대와 상관없이) */
export function jejuNow(date: Date = new Date()): string {
  return new Date(date.getTime() + 9 * 3_600_000).toISOString().slice(0, 16);
}

/** "2026-12-03T17:24" 에서 min 분 앞 → "2026-12-03T16:40" */
function minutesBefore(time: string, min: number): string {
  return new Date(Date.parse(`${time}:00Z`) - min * 60_000).toISOString().slice(0, 16);
}

/** 코스 상세 날씨 칸의 해 한 줄. dark 면 어두울 때 달리는 것이라 불빛 안내.
 *  시각은 모두 "YYYY-MM-DDTHH:MM" 이라 글자 비교가 곧 시간 비교. sun 이 없으면 null(줄을 숨김). */
export function sunLine(
  sun: SunTimes | null | undefined,
  minutes: number,
  now: string,
): { text: string; dark: boolean } | null {
  if (!sun) return null;
  const sunset = sun.sunset.slice(11, 16);
  if (now >= sun.sunset) return { text: `일몰 ${sunset} · 해가 졌어요 — 밝은 옷·불빛을 챙기세요`, dark: true };
  if (now < sun.sunrise) {
    return { text: `일출 ${sun.sunrise.slice(11, 16)} · 아직 해가 뜨기 전이에요 — 밝은 옷·불빛을 챙기세요`, dark: true };
  }
  const leave = minutesBefore(sun.sunset, minutes);
  if (now > leave) return { text: `일몰 ${sunset} · 지금 출발하면 해가 진 뒤에 끝나요 — 불빛을 챙기세요`, dark: true };
  return { text: `일몰 ${sunset} · 이 코스는 예상 시간으로 ${leave.slice(11, 16)} 전에 출발하세요`, dark: false };
}
