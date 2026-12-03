import { describe, expect, it } from "vitest";
import { JEJU_BOUNDS, JEJU_MIN_ZOOM, coursePinHtml } from "./mapStyle";

describe("지도 모양", () => {
  it("번호 표지: 난이도 색 오름 모양 + 번호", () => {
    const hill = coursePinHtml(3, "#2e9e5b");
    expect(hill.html).toContain("course-pin--hill");
    expect(hill.html).toContain('fill="#2e9e5b"');
    expect(hill.html).toContain("<b>3</b>");
    expect(hill.size).toEqual([40, 34]);
    expect(hill.html).not.toContain("course-pin__crown"); // 완주하지 않은 코스는 왕관 없음
  });

  it("완주한 코스 번호: 오름 위에 왕관(준 색) + 번호는 그대로", () => {
    const won = coursePinHtml(7, "#e0a100", "#ffc83d");
    expect(won.html).toContain("course-pin__crown");
    expect(won.html).toContain('fill="#ffc83d"');
    expect(won.html).toContain('fill="#ffc83d" stroke="#fff"'); // 오름처럼 흰 테두리
    expect(won.html).toContain("<b>7</b>");
    expect(won.size).toEqual([40, 34]); // 자리(눌리는 곳)는 바뀌지 않음
  });

  it("지도 범위: 제주도(한라산·성산·마라도·우도)가 다 들어가고, 너무 많이 줄이지 못함", () => {
    const [[south, west], [north, east]] = JEJU_BOUNDS;
    const inside = ([lat, lng]: [number, number]) => lat > south && lat < north && lng > west && lng < east;
    expect(inside([33.3617, 126.5292])).toBe(true); // 한라산
    expect(inside([33.4581, 126.9425])).toBe(true); // 성산일출봉
    expect(inside([33.1167, 126.2667])).toBe(true); // 마라도
    expect(inside([33.5065, 126.9527])).toBe(true); // 우도
    expect(inside([37.5665, 126.978])).toBe(false); // 서울
    expect(JEJU_MIN_ZOOM).toBeGreaterThanOrEqual(9);
  });
});
