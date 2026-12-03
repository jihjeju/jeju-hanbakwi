import { describe, expect, it } from "vitest";
import { challenges, doneCount } from "./challenge";
import type { CourseSummary } from "./types";

// 배지 계산에 쓰는 칸만 채운 코스
function run(id: number, over: Partial<CourseSummary> = {}): CourseSummary {
  return { id, kind: "loop", via: [`오름${id}`], distance_m: 5000, ascent_m: 100, difficulty: "보통", ...over } as CourseSummary;
}
const get = (list: ReturnType<typeof challenges>, key: string) => list.find((c) => c.key === key)!;

describe("완주 도전 배지", () => {
  it("완주가 없으면 받은 배지 0개, 지금 값은 모두 0", () => {
    const list = challenges([]);
    expect(doneCount(list)).toBe(0);
    expect(list.every((c) => c.now === 0 && !c.done)).toBe(true);
  });

  it("첫 완주: 코스 1개면 받음", () => {
    expect(get(challenges([run(1)]), "first").done).toBe(true);
  });

  it("오름 수: 같은 오름을 여러 코스로 지나도 한 번만 셈", () => {
    const list = challenges([run(1, { via: ["새별오름", "이달봉"] }), run(2, { via: ["새별오름"] }), run(3, { via: ["다랑쉬오름"] })]);
    expect(get(list, "oreum5").now).toBe(3);
    expect(get(list, "oreum5").done).toBe(false);
  });

  it("거리 합: 9.96km 는 10km 로 올려 주지 않음, 10km 면 받음", () => {
    expect(get(challenges([run(1, { distance_m: 4980 }), run(2, { distance_m: 4980 })]), "km10")).toMatchObject({ now: 9.9, done: false });
    expect(get(challenges([run(1), run(2)]), "km10")).toMatchObject({ now: 10, done: true });
  });

  it("지금 값은 목표를 넘지 않게 자름 (진행 막대가 넘치지 않게)", () => {
    expect(get(challenges([run(1), run(2), run(3)]), "first").now).toBe(1);
  });

  it("오름 잇기·어려움 코스는 종류·난이도로 셈", () => {
    const list = challenges([run(1, { kind: "link" }), run(2, { difficulty: "어려움" })]);
    expect(get(list, "link").done).toBe(true);
    expect(get(list, "hard").done).toBe(true);
  });

  it("한라산만큼: 오르막 합 1,947m", () => {
    const many = Array.from({ length: 20 }, (_, i) => run(i + 1, { ascent_m: 100 }));
    expect(get(challenges(many), "halla")).toMatchObject({ now: 1947, done: true });
  });

  it("같은 코스가 두 번 들어와도 한 번만", () => {
    expect(get(challenges([run(1), run(1)]), "km10").now).toBe(5);
  });
});
