import { describe, expect, it } from "vitest";
import {
  courseListKey,
  ROUTE_MAX_ZOOM,
  NEAR_LIMIT_M,
  nearestIfFar,
  routePoints,
  ACCESS_HELP,
  accessTone,
  isLink,
  LIST_ACCESS,
  showAccessOnCard,
  DEFAULT_POSITION,
  difficultyTone,
  directionsUrl,
  formatAway,
  formatDistance,
  formatMinutes,
  LOCATE_MESSAGE,
  locateFailure,
  coursePopupHtml,
  shapeDrawing,
  pickedFirst,
  cleanSearch,
  parseFilters,
  formatRating,
  SORTS,
  mapFitKey,
  courseNo,
  profileChart,
} from "./course";

describe("parseFilters", () => {
  it("값이 없으면 기본값과 기준점(제주시청)", () => {
    expect(parseFilters({})).toEqual({
      band: "",
      sort: "near",
      difficulty: "",
      lat: DEFAULT_POSITION.lat,
      lng: DEFAULT_POSITION.lng,
      myPosition: false,
      q: "",
      size: 10,
      pick: null,
    });
  });

  it("올바른 값은 그대로, 위치가 둘 다 있으면 내 위치", () => {
    const f = parseFilters({ band: "3-5", sort: "easy", difficulty: "보통", lat: "33.25", lng: "126.56" });
    expect(f).toMatchObject({ band: "3-5", sort: "easy", difficulty: "보통", lat: 33.25, lng: 126.56, myPosition: true });
  });

  it("이상한 값은 기본값으로 (위치가 하나만 있거나 범위 밖이어도)", () => {
    const f = parseFilters({ band: "1-2", sort: "fast", difficulty: "최고", lat: "33.2", lng: "999" });
    expect(f).toMatchObject({ band: "", sort: "near", difficulty: "", myPosition: false });
    expect(parseFilters({ lat: "abc", lng: "126" }).myPosition).toBe(false);
    expect(parseFilters({ band: ["3-5", "0-3"] }).band).toBe(""); // 같은 이름이 두 번이면 무시
  });
});

describe("courseNo", () => {
  it("고유 번호를 쓰고, 없으면 목록 순서", () => {
    expect(courseNo({ no: 21 }, 0)).toBe(21);
    expect(courseNo({}, 2)).toBe(3);
    expect(courseNo({ no: 0 }, 4)).toBe(5);
  });
});

describe("mapFitKey", () => {
  it("조건이 바뀌면 달라지고, 더 보기·고른 코스만 바뀌면 그대로", () => {
    const f = parseFilters({});
    expect(mapFitKey({ ...f, size: 20 })).toBe(mapFitKey(f));
    expect(mapFitKey({ ...f, pick: 7 })).toBe(mapFitKey(f));
    expect(mapFitKey({ ...f, band: "10-" })).not.toBe(mapFitKey(f));
    expect(mapFitKey({ ...f, difficulty: "어려움" })).not.toBe(mapFitKey(f));
    expect(mapFitKey({ ...f, q: "새별" })).not.toBe(mapFitKey(f));
  });
});

describe("courseListKey (커서 목록을 처음부터 다시 받을지)", () => {
  it("검색어·필터·정렬·위치·♥·고른 코스가 바뀌면 달라지고, 같으면 그대로", () => {
    const f = parseFilters({});
    const key = courseListKey(f, [3]);
    expect(courseListKey({ ...f }, [3])).toBe(key);
    for (const changed of [{ q: "새별" }, { band: "3-5" }, { difficulty: "쉬움" }, { sort: "name" }, { lat: 33.3 }, { pick: 7 }]) {
      expect(courseListKey({ ...f, ...changed }, [3])).not.toBe(key);
    }
    expect(courseListKey(f, [3, 9])).not.toBe(key);
  });
});

describe("글자 만들기", () => {
  it("거리", () => {
    expect(formatDistance(950)).toBe("950m");
    expect(formatDistance(4820)).toBe("4.8km");
    expect(formatDistance(12_400)).toBe("12km");
  });
  it("시간", () => {
    expect(formatMinutes(36)).toBe("36분");
    expect(formatMinutes(95)).toBe("1시간 35분");
    expect(formatMinutes(120)).toBe("2시간");
  });
  it("출발점까지", () => {
    expect(formatAway(1830, true)).toBe("내 위치에서 1.8km");
    expect(formatAway(1830, false)).toBe("제주시청에서 1.8km");
    expect(formatAway(null, true)).toBe("");
  });
  it("난이도 색", () => {
    expect(difficultyTone("쉬움")).toBe("easy");
    expect(difficultyTone("보통")).toBe("normal");
    expect(difficultyTone("어려움")).toBe("hard");
  });
  it("길 안내 주소는 이름을 인코딩", () => {
    expect(directionsUrl("새별오름", 33.36, 126.35)).toBe(
      `https://map.kakao.com/link/to/${encodeURIComponent("새별오름 출발점")},33.36,126.35`,
    );
  });
});

describe("profileChart", () => {
  it("점이 2개보다 적으면 null", () => {
    expect(profileChart([[0, 100]], 300, 100)).toBeNull();
  });

  it("처음은 왼쪽 끝, 마지막은 오른쪽 끝, 높은 곳일수록 위(작은 y)", () => {
    const c = profileChart([[0, 100], [500, 160], [1000, 120]], 300, 100)!;
    expect(c.line.startsWith("M0.0 ")).toBe(true);
    expect(c.line).toContain("L300.0 ");
    const ys = c.line.split(/[ML]/).filter(Boolean).map((p) => Number(p.trim().split(" ")[1]));
    expect(ys[1]).toBeLessThan(ys[0]); // 160m 가 100m 보다 위
    expect(c).toMatchObject({ minEle: 100, maxEle: 160, totalM: 1000 });
    expect(c.area.endsWith("L300 100 L0 100 Z")).toBe(true);
  });
});

describe("locateFailure", () => {
  it("오류 번호마다 다른 상태와 안내", () => {
    expect(locateFailure(1)).toBe("denied");
    expect(locateFailure(2)).toBe("unavailable");
    expect(locateFailure(3)).toBe("timeout");
    expect(LOCATE_MESSAGE[locateFailure(2)]).not.toBe(LOCATE_MESSAGE.denied);
  });
});

describe("coursePopupHtml", () => {
  const base = {
    id: 7,
    name: "새별오름 둘레 코스",
    via: ["새별오름"],
    distance_m: 4820,
    minutes: 36,
    difficulty: "보통" as const,
  };

  it("그림·이름·숫자·코스 링크가 들어 있고, 사진·사진 출처는 없음", () => {
    const html = coursePopupHtml(base);
    expect(html).toContain("pop-hill"); // 길 자료가 없으면 초록 언덕
    expect(html).toContain("새별오름 둘레 코스");
    expect(html).toContain("4.8km · 36분 · 보통");
    expect(html).toContain('href="/courses/7"');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("사진:");
  });

  it("글자는 escape", () => {
    const html = coursePopupHtml({ ...base, name: '<b>"x"</b>' });
    expect(html).toContain("&lt;b&gt;&quot;x&quot;&lt;/b&gt;");
  });
});

describe("shapeDrawing (코스 모양 그림)", () => {
  // 동서로 긴 직사각형 코스: 출발(서남) → 동남 → 동북 → 서북 → 출발
  const rect: [number, number][] = [
    [126.5, 33.4],
    [126.52, 33.4],
    [126.52, 33.405],
    [126.5, 33.405],
    [126.5, 33.4],
  ];

  it("점이 2개보다 적으면 null", () => {
    expect(shapeDrawing([[126.5, 33.4]])).toBeNull();
    expect(shapeDrawing([])).toBeNull();
  });

  it("코스 모양 그대로: 출발점은 왼쪽 아래, 동쪽은 오른쪽, 북쪽은 위", () => {
    const g = shapeDrawing(rect, 100, 10)!;
    const pts = g.d.split(/[ML]/).filter(Boolean).map((p) => p.trim().split(" ").map(Number));
    expect(g.start).toEqual([pts[0][0], pts[0][1]]);
    expect(pts[1][0]).toBeGreaterThan(pts[0][0]); // 동쪽 → 오른쪽
    expect(pts[2][1]).toBeLessThan(pts[1][1]); // 북쪽 → 위
    // 가로가 긴 코스는 가로를 칸 폭(여백 빼고 80)에 맞추고, 세로는 실제 비율대로 짧게
    const width = pts[1][0] - pts[0][0];
    const height = pts[1][1] - pts[2][1];
    expect(width).toBeCloseTo(80, 0);
    expect(height / width).toBeCloseTo((0.005 * 1) / (0.02 * Math.cos((33.402 * Math.PI) / 180)), 1);
  });

  it("말풍선: 코스 모양 그림", () => {
    const html = coursePopupHtml({
      id: 1, name: "x 코스", via: ["x"], distance_m: 3000, minutes: 20, difficulty: "쉬움",
      shape: rect,
    });
    expect(html).toContain('viewBox="0 0 100 100"');
    expect(html).toContain("x 코스 코스 모양");
  });
});

describe("코스 모양 그림의 오름 ▲", () => {
  const loop: [number, number][] = [
    [126.5, 33.4],
    [126.51, 33.4],
    [126.51, 33.41],
    [126.5, 33.41],
    [126.5, 33.4],
  ];

  it("고리 안의 오름은 그림 가운데, 이름도 함께", () => {
    const g = shapeDrawing(loop, 100, 10, [{ name: "가운데오름", lat: 33.405, lng: 126.505 }])!;
    expect(g.oreums).toHaveLength(1);
    expect(g.oreums[0].name).toBe("가운데오름");
    expect(g.oreums[0].x).toBeCloseTo(50, 0);
    expect(g.oreums[0].y).toBeCloseTo(50, 0);
  });

  it("길 밖의 오름도 칸 안에 들어오도록 범위를 넓힘", () => {
    const g = shapeDrawing(loop, 100, 10, [{ name: "북쪽오름", lat: 33.43, lng: 126.505 }])!;
    expect(g.oreums[0].y).toBeGreaterThanOrEqual(10); // 여백 안쪽
    expect(g.oreums[0].y).toBeLessThan(20); // 가장 북쪽 → 맨 위
  });

  it("말풍선 그림에 ▲ 와 오름 이름", () => {
    const html = coursePopupHtml({
      id: 2, name: "y 코스", via: ["가운데오름"], distance_m: 3000, minutes: 20, difficulty: "쉬움",
      shape: loop,
      via_oreums: [{ name: "가운데오름", lat: 33.405, lng: 126.505 }],
    });
    expect(html).toContain("var(--color-oreum)");
    expect(html).toContain(">가운데오름</text>");
  });
});

describe("pickedFirst (고른 코스 + 가까운 코스)", () => {
  const near = [{ id: 7 }, { id: 3 }, { id: 9 }, { id: 4 }];

  it("고른 코스가 맨 위, 가까운 목록에 섞인 자기 자신은 빼고 limit 개", () => {
    expect(pickedFirst({ id: 3 }, near, 2).map((c) => c.id)).toEqual([3, 7, 9]);
    expect(pickedFirst({ id: 5 }, near).map((c) => c.id)).toEqual([5, 7, 3, 9, 4]);
  });
});

describe("parseFilters — 개수·고른 코스", () => {
  it("size 는 10 의 배수(10~200), 이상하면 10", () => {
    expect(parseFilters({}).size).toBe(10);
    expect(parseFilters({ size: "30" }).size).toBe(30);
    expect(parseFilters({ size: "25" }).size).toBe(10);
    expect(parseFilters({ size: "990" }).size).toBe(200);
    expect(parseFilters({ size: "-10" }).size).toBe(10);
  });
  it("pick 은 양의 정수만", () => {
    expect(parseFilters({ pick: "178" }).pick).toBe(178);
    expect(parseFilters({ pick: "0" }).pick).toBeNull();
    expect(parseFilters({ pick: "x" }).pick).toBeNull();
    expect(parseFilters({}).pick).toBeNull();
  });
});

describe("검색어", () => {
  it("앞뒤 빈칸을 없애고 30자까지", () => {
    expect(cleanSearch("  새별 ")).toBe("새별");
    expect(cleanSearch(undefined)).toBe("");
    expect(cleanSearch("가".repeat(40))).toHaveLength(30);
  });
  it("주소의 q 를 필터로", () => {
    expect(parseFilters({ q: " 다랑쉬 " }).q).toBe("다랑쉬");
    expect(parseFilters({ q: ["a", "b"] }).q).toBe(""); // 같은 이름이 두 번이면 무시
  });
});

describe("출입 상태", () => {
  it("목록은 출입 금지만 빼고 부름", () => {
    expect(LIST_ACCESS).not.toContain("출입 금지");
    expect(LIST_ACCESS).toHaveLength(4);
  });
  it("배지 색 · 카드에는 알릴 것만 · 모든 상태에 설명", () => {
    expect(accessTone("출입 금지")).toBe("closed");
    expect(accessTone("사유지 주의")).toBe("caution");
    expect(accessTone("일부 통제")).toBe("caution");
    expect(accessTone("확인됨")).toBe("ok");
    expect(accessTone("확인 안 됨")).toBe("unknown");
    expect(showAccessOnCard("확인 안 됨")).toBe(false);
    expect(showAccessOnCard("사유지 주의")).toBe(true);
    expect(Object.keys(ACCESS_HELP)).toHaveLength(5);
  });
  it("출처가 주소일 때만 링크", () => {
    expect(isLink("https://www.khan.co.kr/article/1")).toBe(true);
    expect(isLink("OpenStreetMap")).toBe(false);
  });
});

describe("코스 길 범위 (고르거나 검색했을 때 확대)", () => {
  it("길(shape) 점을 [위도, 경도] 로 모두, 길이 없으면 출발점", () => {
    const a = { shape: [[126.35, 33.36], [126.36, 33.37]] as [number, number][], start_lat: 33.36, start_lng: 126.35 };
    const b = { shape: [] as [number, number][], start_lat: 33.5, start_lng: 126.6 };
    expect(routePoints([a, b])).toEqual([
      [33.36, 126.35],
      [33.37, 126.36],
      [33.5, 126.6],
    ]);
    expect(ROUTE_MAX_ZOOM).toBe(15); // 앱 routeMaxZoom 과 같음
  });
});

describe("정렬·별점", () => {
  it("번호 순·가나다 순·별점 순을 고를 수 있고 주소 값으로 받음", () => {
    expect(SORTS.map((s) => s.value)).toEqual(["near", "easy", "short", "long", "no", "name", "rating"]);
    expect(parseFilters({ sort: "rating" }).sort).toBe("rating");
    expect(parseFilters({ sort: "name" }).sort).toBe("name");
  });

  it("별점은 소수 한 자리 + 후기 수, 후기가 없으면 빈 글", () => {
    expect(formatRating(4.46, 3)).toBe("4.5 (3)");
    expect(formatRating(5, 1)).toBe("5.0 (1)");
    expect(formatRating(null, 0)).toBe("");
    expect(formatRating(undefined, undefined)).toBe("");
  });
});

describe("nearestIfFar (내 위치 근처에 코스가 없을 때)", () => {
  const c = (id: number, away_m: number | null) => ({ id, away_m });

  it("5km 안에 코스가 있으면 null", () => {
    expect(NEAR_LIMIT_M).toBe(5000);
    expect(nearestIfFar([c(1, 2500), c(2, 7000)])).toBeNull();
    expect(nearestIfFar([c(1, 5000)])).toBeNull(); // 딱 5km 는 근처
  });

  it("모두 5km 넘게 멀면 가장 가까운 코스 (♥ 코스가 맨 위에 있어도 목록 전체에서 고름)", () => {
    expect(nearestIfFar([c(9, 30000), c(1, 12000), c(2, 15000)])).toEqual(c(1, 12000));
  });

  it("거리를 모르거나 목록이 비면 null", () => {
    expect(nearestIfFar([c(1, null)])).toBeNull();
    expect(nearestIfFar([])).toBeNull();
  });

  it("기준 거리를 바꿀 수 있음", () => {
    expect(nearestIfFar([c(1, 2500)], 2000)).toEqual(c(1, 2500));
  });
});
