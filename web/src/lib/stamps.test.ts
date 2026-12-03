import { describe, expect, it } from "vitest";
import { stampBoard } from "./stamps";
import type { CourseSummary, OreumPoint, ViaOreum } from "./types";

const POINTS: OreumPoint[] = [
  { id: 1, name: "새별오름", lat: 33.3663, lng: 126.3577 },
  { id: 2, name: "이달봉", lat: 33.3721, lng: 126.3437 },
  { id: 3, name: "다랑쉬오름", lat: 33.4777, lng: 126.8183 },
  { id: 4, name: "알오름", lat: 33.3, lng: 126.3 }, // 이름이 같은 오름이 두 곳
  { id: 5, name: "알오름", lat: 33.45, lng: 126.9 },
];

// 도장 계산에 쓰는 칸만 채운 완주 코스
function run(id: number, via: ViaOreum[]): CourseSummary {
  return { id, name: `코스${id}`, via: via.map((v) => v.name), via_oreums: via } as CourseSummary;
}
const at = (p: OreumPoint): ViaOreum => ({ name: p.name, lat: p.lat, lng: p.lng });

describe("오름 도장판", () => {
  it("완주가 없으면 도장 0개, 모든 오름이 옅은 점", () => {
    const b = stampBoard(POINTS, []);
    expect(b).toMatchObject({ stamps: [], total: 5 });
    expect(b.rest).toHaveLength(5);
  });

  it("완주 코스가 지나는 오름마다 도장, 나머지는 옅은 점 (도장은 이름순)", () => {
    const b = stampBoard(POINTS, [run(10, [at(POINTS[0]), at(POINTS[1])])]);
    expect(b.stamps.map((s) => s.name)).toEqual(["새별오름", "이달봉"]);
    expect(b.rest.map((p) => p.id)).toEqual([3, 4, 5]);
  });

  it("한 오름을 여러 코스로 지나면 도장은 하나, 코스는 모두 (완주 순서 그대로)", () => {
    const b = stampBoard(POINTS, [run(10, [at(POINTS[0])]), run(11, [at(POINTS[0]), at(POINTS[1])])]);
    expect(b.stamps).toHaveLength(2);
    expect(b.stamps[0].courses.map((c) => c.id)).toEqual([10, 11]);
  });

  it("같은 코스가 두 번 와도 한 번만", () => {
    const c = run(10, [at(POINTS[0])]);
    expect(stampBoard(POINTS, [c, c]).stamps[0].courses).toHaveLength(1);
  });

  it("이름이 같은 오름은 위치가 가까운 쪽에만 찍음", () => {
    const b = stampBoard(POINTS, [run(10, [{ name: "알오름", lat: 33.4501, lng: 126.9001 }])]);
    expect(b.stamps.map((s) => s.id)).toEqual([5]);
  });

  it("이름은 같아도 1km 넘게 떨어진 오름, 목록에 없는 오름에는 찍지 않음", () => {
    const b = stampBoard(POINTS, [run(10, [{ name: "새별오름", lat: 33.5, lng: 126.5 }, { name: "없는오름", lat: 33.3, lng: 126.3 }])]);
    expect(b.stamps).toEqual([]);
  });

  it("via_oreums 가 없는 옛 응답도 죽지 않음", () => {
    const old = { id: 9, via: ["새별오름"] } as CourseSummary;
    expect(stampBoard(POINTS, [old]).stamps).toEqual([]);
  });

  it("점 목록에 같은 오름이 두 번 와도 N 은 한 번만 셈", () => {
    expect(stampBoard([...POINTS, POINTS[0]], []).total).toBe(5);
  });
});
