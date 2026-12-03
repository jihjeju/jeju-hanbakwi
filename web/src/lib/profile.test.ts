import { describe, expect, it } from "vitest";
import { AVATARS, DEFAULT_PROFILE, profileSummary, recommendedHref, formatPace, parsePace, parseProfile, personalKcal, personalMinutes, recommendedFilters } from "./profile";

describe("내 정보 (개인 맞춤)", () => {
  it("기본값은 서버 계산과 같음 (4.8km·오르막 96m → 36분, 325kcal)", () => {
    expect(personalMinutes(4820, 96, DEFAULT_PROFILE)).toBe(36);
    expect(personalKcal(4820, DEFAULT_PROFILE)).toBe(325);
  });

  it("페이스가 빠르면 짧게, 몸무게가 무거우면 칼로리가 많게", () => {
    const fast = { ...DEFAULT_PROFILE, paceSec: 300 }; // 5'00"
    expect(personalMinutes(10000, 0, fast)).toBe(50);
    expect(personalMinutes(10000, 200, fast)).toBe(58); // 오르막 덤 10분 × (300/390)
    expect(personalKcal(10000, { ...DEFAULT_PROFILE, weightKg: 80 })).toBe(829);
  });

  it("저장한 글 읽기: 범위 밖·깨진 값은 기본값", () => {
    expect(parseProfile(null)).toBe(DEFAULT_PROFILE);
    expect(parseProfile("{oops")).toBe(DEFAULT_PROFILE);
    const p = parseProfile('{"gender":"female","age":31,"weightKg":55,"paceSec":360,"level":"beginner","band":"3-5"}');
    expect(p).toEqual({ gender: "female", age: 31, weightKg: 55, paceSec: 360, level: "beginner", band: "3-5", avatar: null });
    const bad = parseProfile('{"gender":"x","age":200,"weightKg":5,"paceSec":10,"level":"pro","band":"99"}');
    expect(bad).toEqual(DEFAULT_PROFILE);
  });

  it("프로필 그림: 제주 그림 11개 중 하나만, 모르는 이름은 고르기 전(null)", () => {
    expect(AVATARS).toHaveLength(11); // + "기본" 사람 모양 칸 = 12칸(6개씩 2줄)
    expect(new Set(AVATARS.map((a) => a.id)).size).toBe(11);
    expect(parseProfile('{"avatar":"blackpig"}').avatar).toBe("blackpig");
    expect(parseProfile('{"avatar":"dolharubang"}').avatar).toBe("dolharubang");
    expect(parseProfile('{"avatar":"pikachu"}').avatar).toBeNull();
    expect(parseProfile('{"weightKg":70}').avatar).toBeNull(); // 그림이 생기기 전에 저장한 정보도 그대로 읽힘
  });

  it("메뉴 요약 한 줄 · 내 맞춤 추천 주소", () => {
    expect(profileSummary(DEFAULT_PROFILE)).toBe(`65kg · 6'30"/km · 중급`);
    expect(recommendedHref({ ...DEFAULT_PROFILE, level: "beginner", band: "3-5" })).toBe(`/?band=3-5&difficulty=${encodeURIComponent("쉬움")}`);
    expect(recommendedHref(DEFAULT_PROFILE)).toBe(`/?difficulty=${encodeURIComponent("보통")}`);
  });

  it("페이스 글: 6:30·6분 30초·6 → 초, 이상한 값은 null", () => {
    expect(parsePace("6:30")).toBe(390);
    expect(parsePace("6'30\"")).toBe(390);
    expect(parsePace("6분 30초")).toBe(390);
    expect(parsePace("5")).toBe(300);
    expect(parsePace("6:75")).toBeNull();
    expect(parsePace("1:00")).toBeNull(); // 너무 빠름
    expect(parsePace("abc")).toBeNull();
    expect(formatPace(390)).toBe("6'30\"");
  });

  it("맞춤 추천: 수준 → 난이도, 선호 거리 → 거리 칩", () => {
    expect(recommendedFilters({ ...DEFAULT_PROFILE, level: "beginner", band: "0-3" })).toEqual({ band: "0-3", difficulty: "쉬움" });
    expect(recommendedFilters({ ...DEFAULT_PROFILE, level: "advanced" })).toEqual({ band: "", difficulty: "어려움" });
  });
});
