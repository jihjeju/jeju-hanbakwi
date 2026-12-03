import { describe, expect, it } from "vitest";
import { reviewDate, reviewProblem, snapRating, starFill } from "./review";

describe("별점 후기", () => {
  it("별 채움: 3.5 → 별 3개 + 반 개", () => {
    expect([0, 1, 2, 3, 4].map((i) => starFill(3.5, i))).toEqual(["full", "full", "full", "half", "empty"]);
    expect([0, 1, 2, 3, 4].map((i) => starFill(0, i))).toEqual(["empty", "empty", "empty", "empty", "empty"]);
    expect(starFill(5, 4)).toBe("full");
  });

  it("0.5 단위로 맞추고 0~5 밖은 끝값", () => {
    expect(snapRating(4.3)).toBe(4.5);
    expect(snapRating(4.2)).toBe(4);
    expect(snapRating(7)).toBe(5);
    expect(snapRating(-1)).toBe(0);
    expect(snapRating(Number.NaN)).toBe(0);
  });

  it("보내기 전 확인", () => {
    expect(reviewProblem({ rating: 4.5, body: "좋아요", nickname: "" })).toBe("");
    expect(reviewProblem({ rating: 4.3, body: "", nickname: "" })).toContain("0.5 단위");
    expect(reviewProblem({ rating: 3, body: "가".repeat(501), nickname: "" })).toContain("500자");
    expect(reviewProblem({ rating: 3, body: "", nickname: "가".repeat(21) })).toContain("20자");
  });

  it("날짜는 서울 시간 날짜로", () => {
    expect(reviewDate("2026-12-02T16:00:00+00:00")).toBe("2026. 12. 3.");
    expect(reviewDate("엉터리")).toBe("");
  });
});
