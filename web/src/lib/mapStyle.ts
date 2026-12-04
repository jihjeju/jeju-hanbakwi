// 지도 모양: 그림 지도(일러스트 — 파스텔 바탕 + 오름 모양 번호)와 지도가 보여 줄 범위(제주도).
// 순수 함수·값만 둡니다(mapStyle.test.ts). 파스텔 바탕은 globals.css 의 .map-illust 가 맡습니다.

/** 지도를 끌어도 벗어나지 않는 범위: 제주도 + 둘레 바다 조금 (남서 [위도, 경도], 북동 [위도, 경도]) */
export const JEJU_BOUNDS: [[number, number], [number, number]] = [
  [33.0, 125.9],
  [33.75, 127.15],
];

/** 가장 많이 줄였을 때의 확대 정도. 9 면 휴대폰 폭(약 340px) 지도에도 제주도가 한 번에 다 들어옵니다.
 *  (더 줄이면 한반도·세계가 보여서 막아 둠) */
export const JEJU_MIN_ZOOM = 9;

/** 손가락으로 쓰는 화면(휴대폰·태블릿)인지 */
export function isTouchScreen(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
}

/** Leaflet 끌기 옵션. 터치 화면에서는 한 손가락 끌기를 꺼서 페이지가 내려가게 합니다.
 *  (지도가 화면을 크게 차지해 아래로 내리려다 지도만 끌리는 일을 막음) 지도는 두 손가락으로 벌리고 옮겨서 움직입니다. */
export function mapDragOptions(touch: boolean): { dragging: boolean } {
  return { dragging: !touch };
}

/** 코스 출발점 번호 표지(HTML): 오름(언덕) 모양 + 가운데 번호. color 는 난이도 색.
 *  crown(왕관 색)을 주면 완주한 코스로 보고 오름 꼭대기에 왕관을 씌웁니다. */
export function coursePinHtml(
  number: number,
  color: string,
  crown?: string,
): { html: string; size: [number, number]; anchor: [number, number] } {
  // 왕관: 오름 그림과 같은 결로 — 흰 테두리 · 왼쪽 밝은 면 · 둥근 끝(구슬 3개), 그림자는 오름과 함께(.course-pin--hill)
  const crownSvg = crown
    ? `<svg class="course-pin__crown" viewBox="0 0 18 14" width="18" height="14" aria-hidden="true">` +
      `<path d="M3 12.5 Q2.7 8.5 2.5 4.6 L6 8 L9 2.6 L12 8 L15.5 4.6 Q15.3 8.5 15 12.5 Q9 13.5 3 12.5 Z" fill="${crown}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>` +
      `<path d="M4.2 11.8 Q4 9.5 3.9 7.2 L5.6 8.8 Q5.2 10.3 5.5 11.9 Z" fill="#fff" opacity=".4"/>` +
      [2.5, 9, 15.5].map((x) => `<circle cx="${x}" cy="${x === 9 ? 2.4 : 4.3}" r="1.4" fill="${crown}" stroke="#fff" stroke-width="1"/>`).join("") +
      `</svg>`
    : "";
  // 언덕 + 왼쪽 밝은 면 + 바닥 그림자, 숫자는 언덕 가운데 아래쪽
  return {
    html:
      `<span class="course-pin course-pin--hill">` +
      `<svg viewBox="0 0 40 34" width="40" height="34" aria-hidden="true">` +
      `<ellipse cx="20" cy="31.5" rx="13" ry="2.5" fill="#000" opacity=".18"/>` +
      `<path d="M3 29 Q9 12 17 8 Q20 6.5 23 8 Q31 12 37 29 Z" fill="${color}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M7.5 27 Q11 16 17 10.5 Q14 19 13.5 27 Z" fill="#fff" opacity=".3"/>` +
      `</svg>${crownSvg}<b>${number}</b></span>`,
    size: [40, 34],
    anchor: [20, 30],
  };
}

/** 제주도 섬이 꼭 맞게 들어오는 범위 — 오름 도장 지도를 처음 열 때 (남서 [위도, 경도], 북동 [위도, 경도]) */
export const JEJU_ISLAND: [[number, number], [number, number]] = [
  [33.19, 126.15],
  [33.57, 126.98],
];

/** 오름 도장(HTML): 인주 빨강 동그라미 + 안쪽 점선 테 + 흰 오름 모양 — 도장을 꾹 찍은 느낌.
 *  picked(고른 도장)면 크게. color 는 globals.css 의 camellia 토큰 값을 읽어 넘깁니다. */
export function stampPinHtml(color: string, picked = false): { html: string; size: [number, number]; anchor: [number, number] } {
  const s = picked ? 36 : 26;
  return {
    html:
      `<span class="oreum-stamp${picked ? " oreum-stamp--picked" : ""}">` +
      `<svg viewBox="0 0 28 28" width="${s}" height="${s}" aria-hidden="true">` +
      `<circle cx="14" cy="14" r="12" fill="${color}" stroke="#fff" stroke-width="2.2"/>` +
      `<circle cx="14" cy="14" r="8.6" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="2 1.6" opacity=".75"/>` +
      `<path d="M8.2 17.6 Q11 11 14 10.2 Q17 11 19.8 17.6 Z" fill="#fff"/>` +
      `</svg></span>`,
    size: [s, s],
    anchor: [s / 2, s / 2],
  };
}
