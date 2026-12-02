// 지도 모양: "그림 지도"(일러스트 — 파스텔 바탕 + 오름 모양 번호) ↔ "기본 지도"(OpenStreetMap 그대로 + 동그라미 번호).
// 순수 함수만 둡니다(mapStyle.test.ts). 고른 모양을 기억하는 일은 hooks/useMapStyle.ts 가 합니다.

export type MapStyle = "illust" | "basic";

export const DEFAULT_MAP_STYLE: MapStyle = "illust";

/** 저장해 둔 글을 모양으로 (이상한 값이면 기본값) */
export function parseMapStyle(value: string | null | undefined): MapStyle {
  return value === "basic" || value === "illust" ? value : DEFAULT_MAP_STYLE;
}

/** 전환 버튼에 쓸 글: 지금 모양의 반대쪽으로 가는 이름 */
export function toggleLabel(style: MapStyle): string {
  return style === "illust" ? "기본 지도로" : "그림 지도로";
}

/** 지도 상자에 붙이는 CSS 클래스 (globals.css 의 .map-illust 가 바탕 그림을 파스텔로 바꿈) */
export function mapStyleClass(style: MapStyle): string {
  return style === "illust" ? "map-illust" : "map-basic";
}

/** 코스 출발점 번호 표지(HTML). 그림 지도는 오름(언덕) 모양, 기본 지도는 동그라미. color 는 난이도 색. */
export function coursePinHtml(number: number, color: string, style: MapStyle): { html: string; size: [number, number]; anchor: [number, number] } {
  if (style === "basic") {
    return {
      html: `<span class="course-pin" style="display:flex;width:26px;height:26px;align-items:center;justify-content:center;border-radius:999px;background:${color};color:#fff;font:700 12px/1 var(--font-sans);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${number}</span>`,
      size: [26, 26],
      anchor: [13, 13],
    };
  }
  // 언덕 + 왼쪽 밝은 면 + 바닥 그림자, 숫자는 언덕 가운데 아래쪽
  return {
    html:
      `<span class="course-pin course-pin--hill">` +
      `<svg viewBox="0 0 40 34" width="40" height="34" aria-hidden="true">` +
      `<ellipse cx="20" cy="31.5" rx="13" ry="2.5" fill="#000" opacity=".18"/>` +
      `<path d="M3 29 Q9 12 17 8 Q20 6.5 23 8 Q31 12 37 29 Z" fill="${color}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M7.5 27 Q11 16 17 10.5 Q14 19 13.5 27 Z" fill="#fff" opacity=".3"/>` +
      `</svg><b>${number}</b></span>`,
    size: [40, 34],
    anchor: [20, 30],
  };
}
