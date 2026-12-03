import { describe, expect, it } from "vitest";
import { artrunName, outlinePathD, pickCandidate, roadLabel, roundPosition, scoreLabel } from "./artrun";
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

describe("내 위치", () => {
  it("소수 넷째 자리(약 10m)까지만 보냄", () => {
    expect(roundPosition(33.499612345, 126.531249)).toEqual({ lat: 33.4996, lng: 126.5312 });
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
    expect(roadLabel(null)).toEqual({ text: "차도 비율 확인 안 됨", caution: false });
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
