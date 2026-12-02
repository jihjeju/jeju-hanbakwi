import { describe, expect, it } from "vitest";
import {
  arrowMarks,
  ARROW_GAP_M,
  ARROW_MARK_GAP_M,
  arrowGaps,
  metersPerPixel,
  bearing,
  cumulative,
  elevationAt,
  gradeAt,
  gradeSegments,
  gradeTone,
  kmMarks,
  distanceM,
  pointAt,
  type LngLat,
} from "./route";

// 북쪽으로 곧게 2.2km 가는 길 (위도 0.01도 ≈ 1112m)
const north: LngLat[] = [
  [126.5, 33.4],
  [126.5, 33.41],
  [126.5, 33.42],
];

describe("cumulative · pointAt", () => {
  it("걸은 거리가 쌓이고, d 미터 지점의 자리", () => {
    const cum = cumulative(north);
    expect(cum[0]).toBe(0);
    expect(cum[2]).toBeGreaterThan(2220);
    expect(cum[2]).toBeLessThan(2230);
    const mid = pointAt(north, cum[2] / 2, cum);
    expect(mid[1]).toBeCloseTo(33.41, 4);
    expect(pointAt(north, -5)).toEqual(north[0]);
    expect(pointAt(north, 99999)).toEqual(north[2]);
  });
});

describe("경사 · 높이", () => {
  const profile: [number, number][] = [
    [0, 100],
    [100, 103], // 3% 오르막
    [200, 111], // 8%
    [300, 99], // -12% 내리막
  ];

  it("그 지점을 품은 구간의 경사", () => {
    expect(gradeAt(profile, 50)).toBeCloseTo(3);
    expect(gradeAt(profile, 150)).toBeCloseTo(8);
    expect(gradeAt(profile, 250)).toBeCloseTo(-12);
    expect(gradeAt(profile, 999)).toBeCloseTo(-12); // 끝 넘어도 마지막 구간
  });

  it("경사 색: 5% 미만 · 5~10% · 10% 이상(내리막도 같음)", () => {
    expect(gradeTone(3)).toBe("easy");
    expect(gradeTone(-7)).toBe("normal");
    expect(gradeTone(-12)).toBe("hard");
    expect(gradeTone(10)).toBe("hard");
  });

  it("높이는 앞뒤 사이를 곧게", () => {
    expect(elevationAt(profile, 50)).toBeCloseTo(101.5);
    expect(elevationAt(profile, 0)).toBe(100);
    expect(elevationAt(profile, 1000)).toBe(99);
  });
});

describe("gradeSegments", () => {
  it("색이 같은 이웃 구간은 합치고, 처음·끝이 길과 같음", () => {
    const cum = cumulative(north);
    const total = cum[2];
    const profile: [number, number][] = [
      [0, 0],
      [500, 5], // 1% 완만
      [1000, 10], // 1% 완만 → 앞과 합쳐짐
      [1500, 110], // 20% 가파름
      [total, 112], // 0.3% 완만
    ];
    const segs = gradeSegments(north, profile);
    expect(segs.map((s) => s.tone)).toEqual(["easy", "hard", "easy"]);
    expect(segs[0].coords[0]).toEqual(north[0]);
    const lastSeg = segs[segs.length - 1];
    expect(lastSeg.coords[lastSeg.coords.length - 1][1]).toBeCloseTo(33.42, 6);
    // 가파른 구간은 1000m ~ 1500m 사이
    expect(segs[1].coords[0][1]).toBeCloseTo(33.4 + 0.01 * (1000 / (total / 2)), 3);
  });

  it("점이 모자라면 빈 목록", () => {
    expect(gradeSegments([north[0]], [])).toEqual([]);
  });
});

describe("1km 표지 · 방향 화살표", () => {
  it("2.2km 길: 1km·2km 표지", () => {
    const marks = kmMarks(north);
    expect(marks.map((m) => m.km)).toEqual([1, 2]);
    expect(marks[0].at[1]).toBeCloseTo(33.40899, 3);
  });

  it("북쪽으로 가는 길의 화살표는 0도, 동쪽은 90도, 500m 마다", () => {
    const arrows = arrowMarks(north, 500);
    expect(arrows).toHaveLength(4); // 250, 750, 1250, 1750, (2250 은 끝 넘음)
    arrows.forEach((a) => expect(a.deg).toBeCloseTo(0, 0));
    expect(bearing([126.5, 33.4], [126.51, 33.4])).toBeCloseTo(90, 0);
    expect(bearing([126.5, 33.4], [126.5, 33.39])).toBeCloseTo(180, 0);
  });

  it("갔다가 되돌아오는 길: 가는 쪽과 오는 쪽 화살표가 반대", () => {
    const outAndBack: LngLat[] = [north[0], north[1], north[0]]; // 북쪽 1.1km 갔다가 돌아옴
    const arrows = arrowMarks(outAndBack, 500);
    expect(arrows[0].deg).toBeCloseTo(0, 0);
    expect(arrows[arrows.length - 1].deg).toBeCloseTo(180, 0);
  });

  it("화살표끼리·1km 표지와 겹치지 않음 (같은 길을 되돌아와도)", () => {
    const outAndBack: LngLat[] = [north[0], north[1], north[0]];
    const arrows = arrowMarks(outAndBack, 500);
    const marks = [outAndBack[0], ...kmMarks(outAndBack).map((m) => m.at)];
    arrows.forEach((a, i) => {
      arrows.slice(i + 1).forEach((b) => expect(distanceM(a.at, b.at)).toBeGreaterThanOrEqual(ARROW_GAP_M));
      marks.forEach((m) => expect(distanceM(a.at, m)).toBeGreaterThanOrEqual(ARROW_MARK_GAP_M));
    });
  });

  it("화면 간격: 확대가 작을수록(멀리 볼수록) 화살표 간격이 넓어짐", () => {
    const near = arrowGaps(metersPerPixel(33.4, 15));
    const far = arrowGaps(metersPerPixel(33.4, 13));
    expect(far.arrowM).toBeCloseTo(near.arrowM * 4, 5);
    expect(metersPerPixel(0, 0)).toBeCloseTo(156543.03, 1);
    const wide = arrowMarks([north[0], north[1], north[0]], 500, [], far);
    wide.forEach((a, i) => wide.slice(i + 1).forEach((b) => expect(distanceM(a.at, b.at)).toBeGreaterThanOrEqual(far.arrowM)));
  });

  it("화살표 색은 그 자리 경사 색 (높이 자료가 없으면 완만)", () => {
    // 0~1000m 평지, 1000~2000m 에서 150m 오름(15%)
    const profile: [number, number][] = [[0, 10], [1000, 10], [2000, 160]];
    const arrows = arrowMarks(north, 500, profile);
    expect(arrows[0].tone).toBe("easy"); // 250m
    expect(arrows[arrows.length - 1].tone).toBe("hard"); // 1750m
    expect(arrowMarks(north, 500).every((a) => a.tone === "easy")).toBe(true);
  });
});
