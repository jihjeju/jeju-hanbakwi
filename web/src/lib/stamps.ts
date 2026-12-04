// 오름 도장 지도: 완주한 코스(✓)가 지나는 오름마다 도장을 찍습니다. 순수 함수만 둡니다(stamps.test.ts).
// 화면은 components/OreumStamps.tsx. 오름 점은 서버 GET /oreums/points(코스가 실제로 지나는 오름만)에서 받습니다.
import type { CourseSummary, OreumPoint, ViaOreum } from "./types";

/** 도장 하나: 오름 + 그 오름을 지나는 완주 코스들 */
export type Stamp = OreumPoint & { courses: CourseSummary[] };

export type StampBoard = {
  stamps: Stamp[]; // 도장 찍은 오름 (이름순)
  rest: OreumPoint[]; // 아직 안 간 오름 (옅은 점)
  total: number; // 제주 오름 N개 — 서로 다른 오름 점 수
};

// 서버가 via_oreums 와 같은 함수로 점을 골라 위치가 똑같지만, 자료가 바뀌어 조금 어긋나도 맞추고
// 같은 이름의 먼 오름에 잘못 찍지는 않도록 이 거리 안에서 가장 가까운 점을 고릅니다.
const MATCH_M = 1000;

/** 두 위치 사이 대략의 거리(m). 제주 정도 넓이에서는 평면으로 봐도 충분합니다. */
function roughM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dy = (a.lat - b.lat) * 111_000;
  const dx = (a.lng - b.lng) * 111_000 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

/** 코스가 지나는 오름 하나 → 지도 위 점 (이름이 같고 MATCH_M 안에서 가장 가까운 것, 없으면 undefined) */
function matchPoint(byName: Map<string, OreumPoint[]>, v: ViaOreum): OreumPoint | undefined {
  let best: OreumPoint | undefined;
  let bestM = MATCH_M;
  for (const p of byName.get(v.name) ?? []) {
    const m = roughM(p, v);
    if (m <= bestM) [best, bestM] = [p, m];
  }
  return best;
}

/** 오름 점들 + 완주한 코스들 → 도장판. 같은 코스가 두 번 와도, 한 오름을 여러 코스로 지나도 도장은 하나. */
export function stampBoard(points: OreumPoint[], ran: CourseSummary[]): StampBoard {
  const unique = [...new Map(points.map((p) => [p.id, p])).values()];
  const byName = new Map<string, OreumPoint[]>();
  for (const p of unique) byName.set(p.name, [...(byName.get(p.name) ?? []), p]);

  const courses = [...new Map(ran.map((c) => [c.id, c])).values()];
  const hit = new Map<number, CourseSummary[]>(); // 오름 id → 지나는 완주 코스 (완주 목록 순서 그대로)
  for (const c of courses) {
    for (const v of c.via_oreums ?? []) {
      const p = matchPoint(byName, v);
      if (!p) continue;
      const list = hit.get(p.id) ?? [];
      if (!list.includes(c)) hit.set(p.id, [...list, c]);
    }
  }

  const byKo = (a: OreumPoint, b: OreumPoint) => a.name.localeCompare(b.name, "ko") || a.id - b.id;
  return {
    stamps: unique.filter((p) => hit.has(p.id)).map((p) => ({ ...p, courses: hit.get(p.id)! })).sort(byKo),
    rest: unique.filter((p) => !hit.has(p.id)),
    total: unique.length,
  };
}
