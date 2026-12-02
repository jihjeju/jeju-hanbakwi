import { describe, expect, it } from "vitest";
import { JEJU_BOUNDS, JEJU_MIN_ZOOM, coursePinHtml } from "./mapStyle";

describe("지도 모양", () => {
  it("번호 표지: 난이도 색 오름 모양 + 번호", () => {
    const hill = coursePinHtml(3, "#2e9e5b");
    expect(hill.html).toContain("course-pin--hill");
    expect(hill.html).toContain('fill="#2e9e5b"');
    expect(hill.html).toContain("<b>3</b>");
    expect(hill.size).toEqual([40, 34]);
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
