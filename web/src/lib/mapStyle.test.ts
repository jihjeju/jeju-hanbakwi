import { describe, expect, it } from "vitest";
import { JEJU_BOUNDS, JEJU_ISLAND, JEJU_MIN_ZOOM, coursePinHtml, mapDragOptions, spreadOverlaps, stampPinHtml } from "./mapStyle";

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

  it("오름 도장: 준 색 동그라미 + 흰 오름, 고르면 크게(가운데 기준)", () => {
    const one = stampPinHtml("#d63b4a");
    expect(one.html).toContain('fill="#d63b4a"');
    expect(one.html).not.toContain("oreum-stamp--picked");
    expect(one.size).toEqual([26, 26]);
    const big = stampPinHtml("#d63b4a", true);
    expect(big.html).toContain("oreum-stamp--picked");
    expect(big.size).toEqual([36, 36]);
    expect(big.anchor).toEqual([18, 18]);
  });

  it("처음 보여 줄 섬 범위는 끌기 범위 안", () => {
    const [[s, w], [n, e]] = JEJU_ISLAND;
    const [[bs, bw], [bn, be]] = JEJU_BOUNDS;
    expect(s > bs && w > bw && n < bn && e < be).toBe(true);
  });
});

describe("지도 끌기", () => {
  it("터치 화면은 한 손가락 끌기를 꺼서 페이지가 내려가게, 마우스 화면은 그대로 끌기", () => {
    expect(mapDragOptions(true)).toEqual({ dragging: false });
    expect(mapDragOptions(false)).toEqual({ dragging: true });
  });
});

describe("겹치는 번호 벌리기", () => {
  it("떨어져 있으면 그대로", () => {
    expect(spreadOverlaps([[0, 0], [100, 0]], 40)).toEqual([[0, 0], [0, 0]]);
  });
  it("겹친 셋은 가운데를 중심으로 40px 간격 한 줄로 (왼쪽 번호는 왼쪽에)", () => {
    const pts: [number, number][] = [[10, 0], [0, 0], [5, 6], [300, 300]];
    const out = spreadOverlaps(pts, 40);
    const moved = pts.map(([x, y], i) => [x + out[i][0], y + out[i][1]]);
    expect(moved[1]).toEqual([-35, 2]); // 가장 왼쪽
    expect(moved[2]).toEqual([5, 2]);
    expect(moved[0]).toEqual([45, 2]);
    expect(out[3]).toEqual([0, 0]); // 혼자 떨어진 번호
  });
  it("벌린 번호가 옆 번호와 새로 겹치면 다시 한 줄로", () => {
    const pts: [number, number][] = [[0, 0], [10, 0], [60, 0]]; // 0·10 을 벌리면 오른쪽 번호가 60 과 닿음
    const out = spreadOverlaps(pts, 40);
    const xs = pts.map(([x], i) => Math.round((x + out[i][0]) * 100) / 100).sort((a, b) => a - b);
    expect(xs[1] - xs[0]).toBeCloseTo(40);
    expect(xs[2] - xs[1]).toBeCloseTo(40);
  });
});
