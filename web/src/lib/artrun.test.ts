import { describe, expect, it } from "vitest";
import { artrunHref, artrunName, outlinePathD, parseArtrunParams, pickCandidate, roadLabel, scoreLabel } from "./artrun";
import type { ArtCandidate, ArtRun } from "./types";

const cand = (rank: number): ArtCandidate => ({
  rank, score: 80 - rank, distance_m: 6000, big_road_pct: 10, minutes: 39, kcal: 400,
  start_lat: 33.5, start_lng: 126.5, path: [[126.5, 33.5], [126.51, 33.5]], target: [[126.5, 33.5], [126.51, 33.5]],
});
const run: ArtRun = {
  shape: { key: "gyul", name: "귤", words: ["귤"], outline: [[0, 0], [1, 1]] },
  zone: { key: "yeondong", name: "제주시 연동·노형", lat: 33.488, lng: 126.49 },
  candidates: [cand(1), cand(2), cand(3)],
  source: "",
};

describe("아트런 주소", () => {
  it("쿼리를 읽고 이상한 값은 버림", () => {
    expect(parseArtrunParams({ shape: "gyul", zone: "yeondong", c: "2" })).toEqual({ shape: "gyul", word: "", zone: "yeondong", exclude: "", c: 2 });
    expect(parseArtrunParams({ shape: "<x>", c: "9", word: " 감귤 " })).toEqual({ shape: "", word: "감귤", zone: "", exclude: "", c: 1 });
    expect(parseArtrunParams({ shape: ["heart", "gyul"] }).shape).toBe("heart");
  });
  it("주소 만들기: 기본값(1안)은 뺌", () => {
    expect(artrunHref({ shape: "gyul", zone: "yeondong", c: 1 })).toBe("/artrun?shape=gyul&zone=yeondong");
    expect(artrunHref({ shape: "gyul", c: 3 })).toBe("/artrun?shape=gyul&c=3");
    expect(artrunHref({})).toBe("/artrun");
  });
});

describe("아트런 후보", () => {
  it("고른 번호가 없으면 첫 후보", () => {
    expect(pickCandidate(run, 2)?.rank).toBe(2);
    expect(pickCandidate(run, 5)?.rank).toBe(1);
    expect(pickCandidate({ ...run, candidates: [] }, 1)).toBeNull();
  });
  it("완성도·차도 말", () => {
    expect(scoreLabel(85)).toBe("또렷해요");
    expect(scoreLabel(70)).toBe("알아볼 만해요");
    expect(scoreLabel(40)).toBe("조금 뭉개져요");
    expect(roadLabel(12)).toEqual({ text: "차도 12%", caution: false });
    expect(roadLabel(35).caution).toBe(true);
  });
  it("이름", () => {
    expect(artrunName(run, cand(2))).toBe("아트런 귤 · 제주시 연동·노형 2안");
  });
});

describe("도형 그림", () => {
  it("y 를 뒤집고 칸 안에 가운데로", () => {
    // (0,0) 은 왼쪽 아래, (1,1) 은 오른쪽 위
    expect(outlinePathD([[0, 0], [1, 1]], 40, 4)).toBe("M4.0 36.0 L36.0 4.0");
    // 가로로 긴 도형은 세로 가운데
    expect(outlinePathD([[0, 0], [1, 0]], 40, 4)).toBe("M4.0 20.0 L36.0 20.0");
    expect(outlinePathD([[0, 0]])).toBe("");
  });
});
