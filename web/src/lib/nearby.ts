// 출발점 근처 편의시설(주차장·화장실·버스 정류장)의 글과 지도 표지. 순수 함수만 둡니다(nearby.test.ts).
import type { NearbyKind } from "./types";

/** 종류 이름과 표지 색(globals.css 토큰 이름) — 목록 아이콘과 지도 표지가 같은 색 */
export const NEARBY_KIND: Record<NearbyKind, { label: string; tone: "sea" | "stone-dark" | "camellia" }> = {
  parking: { label: "주차장", tone: "sea" },
  toilet: { label: "화장실", tone: "stone-dark" },
  bus_stop: { label: "버스 정류장", tone: "camellia" },
};

/** 이름 옆에 붙일 종류 글. "제6부두" 처럼 이름만으로는 무엇인지 모르는 곳에만 붙이고, "○○ 공영주차장" 처럼 이미 들어 있으면 null */
export function nearbyKindHint(kind: NearbyKind, name: string): string | null {
  const words = { parking: ["주차"], toilet: ["화장실"], bus_stop: ["정류장", "정류소"] }[kind];
  return words.some((w) => name.includes(w)) ? null : NEARBY_KIND[kind].label;
}

const WALK_M_PER_MIN = 70; // 천천히 걷는 빠르기(분당 70m) — 곧은 거리라 실제 길은 조금 더 멂

/** 거리 글: "85m · 걸어서 2분", 1km 는 "1.0km · 걸어서 15분" */
export function formatNearbyDistance(m: number): string {
  const dist = m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`;
  return `${dist} · 걸어서 ${Math.max(1, Math.round(m / WALK_M_PER_MIN))}분`;
}

/** 지도 표지 안 글자: 주차장 P, 화장실 WC, 정류장은 버스 그림 */
const GLYPH: Record<NearbyKind, string> = {
  parking: `<text x="10" y="14.2" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">P</text>`,
  toilet: `<text x="10" y="13.6" text-anchor="middle" font-size="7.5" font-weight="800" fill="#fff">WC</text>`,
  bus_stop:
    `<rect x="5.5" y="4.5" width="9" height="9.5" rx="2" fill="#fff"/>` +
    `<rect x="7" y="6" width="6" height="3.2" rx=".6" fill="currentColor"/>` +
    `<circle cx="7.6" cy="15" r="1.2" fill="#fff"/><circle cx="12.4" cy="15" r="1.2" fill="#fff"/>`,
};

/** 지도 표지(HTML): 흰 테두리 동그라미 + 종류 글자. color 는 NEARBY_KIND 의 토큰 색 값 */
export function nearbyPinHtml(kind: NearbyKind, color: string): { html: string; size: [number, number]; anchor: [number, number] } {
  return {
    html:
      `<svg viewBox="0 0 20 20" width="20" height="20" style="color:${color}" aria-hidden="true">` +
      `<circle cx="10" cy="10" r="8.6" fill="${color}" stroke="#fff" stroke-width="1.8"/>${GLYPH[kind]}</svg>`,
    size: [20, 20],
    anchor: [10, 10],
  };
}
