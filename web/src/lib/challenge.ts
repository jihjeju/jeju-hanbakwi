// 완주 도전 배지: 완주한 코스(✓)만으로 계산합니다(서버·기록 없이). 런데이의 "도전"처럼 다음 목표를 보여 주려고 만들었습니다.
// 순수 함수만 둡니다(challenge.test.ts). 화면은 components/Challenges.tsx.
import type { CourseSummary } from "./types";

export type Challenge = {
  key: string;
  title: string;
  hint: string; // 무엇을 하면 받는지
  goal: number;
  now: number; // 지금까지 (goal 을 넘지 않게 자름)
  unit: string;
  done: boolean;
};

/** 도전 목록 표 — 한 줄 더하면 배지가 하나 늘어납니다. measure 는 완주한 코스들로 지금 값을 셉니다. */
const RULES: { key: string; title: string; hint: string; goal: number; unit: string; measure: (ran: CourseSummary[]) => number }[] = [
  { key: "first", title: "첫 완주", hint: "코스 1개 완주", goal: 1, unit: "개", measure: (r) => r.length },
  { key: "oreum5", title: "오름 다섯 곳", hint: "서로 다른 오름 5곳 지나기", goal: 5, unit: "곳", measure: oreumCount },
  { key: "oreum10", title: "오름 열 곳", hint: "서로 다른 오름 10곳 지나기", goal: 10, unit: "곳", measure: oreumCount },
  { key: "oreum30", title: "오름 서른 곳", hint: "서로 다른 오름 30곳 지나기", goal: 30, unit: "곳", measure: oreumCount },
  { key: "km10", title: "10km 달림", hint: "완주한 코스 거리 합 10km", goal: 10, unit: "km", measure: totalKm },
  { key: "km50", title: "50km 달림", hint: "완주한 코스 거리 합 50km", goal: 50, unit: "km", measure: totalKm },
  // 한라산 높이 1,947m — 제주다운 목표
  { key: "halla", title: "한라산만큼 오르기", hint: "오르막 합 1,947m", goal: 1947, unit: "m", measure: (r) => sum(r, (c) => c.ascent_m) },
  { key: "link", title: "오름 잇기", hint: "오름 잇기 코스 1개 완주", goal: 1, unit: "개", measure: (r) => r.filter((c) => c.kind === "link").length },
  { key: "hard", title: "어려움 정복", hint: "어려움 코스 1개 완주", goal: 1, unit: "개", measure: (r) => r.filter((c) => c.difficulty === "어려움").length },
];

function sum(list: CourseSummary[], f: (c: CourseSummary) => number): number {
  return list.reduce((s, c) => s + (f(c) || 0), 0);
}

/** 거리 합(km, 소수 첫째 자리에서 버림 — 9.96km 를 10km 로 올려 주지 않게) */
function totalKm(ran: CourseSummary[]): number {
  return Math.floor(sum(ran, (c) => c.distance_m) / 100) / 10;
}

/** 지나간 서로 다른 오름 수 (같은 오름을 여러 코스로 지나도 한 번) */
function oreumCount(ran: CourseSummary[]): number {
  return new Set(ran.flatMap((c) => c.via)).size;
}

/** 완주한 코스들 → 배지 목록 (같은 코스가 두 번 들어와도 한 번만 셈) */
export function challenges(ran: CourseSummary[]): Challenge[] {
  const unique = [...new Map(ran.map((c) => [c.id, c])).values()];
  return RULES.map(({ measure, ...r }) => {
    const value = measure(unique);
    return { ...r, now: Math.min(value, r.goal), done: value >= r.goal };
  });
}

/** 받은 배지 수 */
export function doneCount(list: Challenge[]): number {
  return list.filter((c) => c.done).length;
}
