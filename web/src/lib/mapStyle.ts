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

/** 코스 출발점 번호 표지(HTML): 오름(언덕) 모양 + 가운데 번호. color 는 난이도 색.
 *  crown(왕관 색)을 주면 완주한 코스로 보고 오름 꼭대기에 왕관을 씌웁니다. */
export function coursePinHtml(
  number: number,
  color: string,
  crown?: string,
): { html: string; size: [number, number]; anchor: [number, number] } {
  // 왕관: 뾰족한 끝 3개. 밝은 노랑이라 옅은 검은 테두리를 둘러 밝은 지도 위에서도 보이게
  const crownSvg = crown
    ? `<svg class="course-pin__crown" viewBox="0 0 18 14" width="18" height="14" aria-hidden="true">` +
      `<path d="M2 12 L1 3 L5.5 7 L9 1.5 L12.5 7 L17 3 L16 12 Z" fill="${crown}" stroke="#000" stroke-opacity=".45" stroke-width="1.3" stroke-linejoin="round"/>` +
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
