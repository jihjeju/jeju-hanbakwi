import { describe, expect, it } from "vitest";
import { pickedKm, shortHref, shortItems, shortItemText, shortLabel } from "./short";

const option = (km: number, distance_m: number, difficulty: "쉬움" | "보통" | "어려움", ascent_m: number) => ({
  km, distance_m, ascent_m, difficulty, max_grade: 8, minutes: 20, kcal: 150,
});
const course = {
  distance_m: 5000, difficulty: "보통" as const, ascent_m: 120,
  short_options: [option(3, 3000, "쉬움", 60), option(1, 1000, "쉬움", 19), option(2, 2000, "쉬움", 40)],
};

describe("짧게 달리기", () => {
  it("거리 짧은 순, 원래 코스가 맨 아래", () => {
    expect(shortItems(course).map((i) => i.km)).toEqual([1, 2, 3, null]);
  });
  it("줄일 버전이 없거나 옛 서버면 빈 목록(칸을 안 보임)", () => {
    expect(shortItems({ ...course, short_options: [] })).toEqual([]);
    expect(shortItems({ distance_m: 1000, difficulty: "쉬움", ascent_m: 5 })).toEqual([]);
  });
  it("한 줄 글과 꼬리표", () => {
    const items = shortItems(course);
    expect(shortItemText(items[3])).toBe("원래 5.0km · 보통 · 오르막 120m");
    expect(shortItemText(items[1])).toBe("2.0km · 쉬움 · 오르막 40m");
    expect(shortLabel(2)).toBe("2km 왕복");
  });
  it("주소의 km 는 후보에 있는 것만", () => {
    expect(pickedKm("2", course)).toBe(2);
    expect(pickedKm(["3", "1"], course)).toBe(3);
    expect(pickedKm("5", course)).toBeNull();
    expect(pickedKm("2.5", course)).toBeNull();
    expect(pickedKm("abc", course)).toBeNull();
    expect(pickedKm(undefined, course)).toBeNull();
    expect(pickedKm("2", { short_options: undefined })).toBeNull();
  });
  it("고르면 갈 주소", () => {
    expect(shortHref(7, 2)).toBe("/courses/7?km=2");
    expect(shortHref(7, null)).toBe("/courses/7");
  });
});
