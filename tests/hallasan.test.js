import { describe, it, expect } from 'vitest';
import {
  MAX_HP, DEPTH, LEVELS, INV_TIME, X_MAX, LANE_W, levelAt, speedAt, gapFor, twoChance, smokePlan,
  makeCourse, newRun, step, laneX, nearestLaneX, nearestLane, hopLane, tiltToX, HOP_GAP, newHopper, hopToward,
} from '../bosses/hallasan/logic.js';

describe('제주도를 지켜라 1페이즈', () => {
  it('체력은 5', () => {
    expect(MAX_HP).toBe(5);
    expect(newRun(makeCourse()).hp).toBe(5);
  });

  it('깊어질수록 단계가 오르고 빨라지고 줄 사이가 좁아지고 두 개짜리 줄이 많아짐', () => {
    expect(levelAt(0)).toBe(0);
    expect(levelAt(DEPTH)).toBe(LEVELS - 1);
    for (let l = 1; l < LEVELS; l++) {
      expect(gapFor(l)).toBeLessThan(gapFor(l - 1));
      expect(twoChance(l)).toBeGreaterThan(twoChance(l - 1));
    }
    expect(speedAt(DEPTH)).toBeGreaterThan(speedAt(0));
  });

  it('화산 연기: 처음엔 없고, 깊어질수록 더 자주·오래 가림', () => {
    expect(smokePlan(0)).toBeNull();
    for (let l = 2; l < LEVELS; l++) {
      expect(smokePlan(l).every).toBeLessThan(smokePlan(l - 1).every);
      expect(smokePlan(l).hold).toBeGreaterThan(smokePlan(l - 1).hold);
    }
  });

  it('장애물은 세 길 중에 무작위, 한 줄에 1~2개(세 길을 다 막지 않음), 분화구와 악령', () => {
    const c = makeCourse({ seed: 3 });
    expect(c.rows.length).toBeGreaterThan(30);
    const kinds = new Set();
    const lanes = new Set();
    for (const r of c.rows) {
      expect(r.obs.length).toBeGreaterThanOrEqual(1);
      expect(r.obs.length).toBeLessThanOrEqual(2);
      expect(new Set(r.obs.map((o) => o.lane)).size).toBe(r.obs.length);
      for (const o of r.obs) { kinds.add(o.kind); lanes.add(o.lane); }
      expect(r.y).toBeLessThan(DEPTH);
    }
    expect([...kinds].sort()).toEqual(['crater', 'ghost']);
    expect([...lanes].sort()).toEqual([-1, 0, 1]);
    // 같은 seed 면 같은 코스
    expect(makeCourse({ seed: 3 })).toEqual(c);
  });

  it('장애물 길에 있으면 체력이 깎이고 잠깐 무적, 비어 있는 길로 피하면 안 깎임', () => {
    const c = { rows: [{ y: 5, obs: [{ lane: 0, kind: 'ghost' }] }, { y: 6, obs: [{ lane: 0, kind: 'crater' }] }, { y: 30, obs: [{ lane: 1, kind: 'crater' }] }] };
    const s = newRun(c);
    let ev = [];
    for (let i = 0; i < 60; i++) ev = ev.concat(step(s, 1 / 60));
    expect(ev.filter((e) => e === 'hit')).toHaveLength(1); // 바로 다음 줄은 무적이라 안 깎임
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.inv).toBeGreaterThan(0);
    expect(s.inv).toBeLessThanOrEqual(INV_TIME);
    // 가운데에 있으니 오른쪽 장애물은 그냥 지나감
    for (let i = 0; i < 240; i++) step(s, 1 / 60);
    expect(s.hp).toBe(MAX_HP - 1);
  });

  it('체력이 0 이 되면 게임 오버', () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ y: 5 + i * 20, obs: [{ lane: 0, kind: 'ghost' }] }));
    const s = newRun({ rows });
    let ev = [];
    for (let i = 0; i < 60 * 30 && !s.dead; i++) ev = ev.concat(step(s, 1 / 60));
    expect(s.dead).toBe(true);
    expect(s.hp).toBe(0);
    expect(ev).toContain('dead');
    expect(step(s, 1)).toEqual([]);
  });

  it('분화구 속(DEPTH)까지 내려가면 1페이즈 성공', () => {
    const s = newRun({ rows: [] });
    let ev = [];
    for (let i = 0; i < 60 * 120 && !s.done; i++) ev = ev.concat(step(s, 1 / 60));
    expect(s.done).toBe(true);
    expect(s.depth).toBe(DEPTH);
    expect(ev).toContain('done');
    expect(ev.filter((e) => e === 'level')).toHaveLength(LEVELS - 1);
  });

  it('왼쪽·오른쪽 이동: 키는 누른 만큼, 기울기는 그 자리로, 끝을 넘지 않음', () => {
    const s = newRun({ rows: [] });
    step(s, 0.1, 1);
    expect(s.x).toBeGreaterThan(0);
    for (let i = 0; i < 100; i++) step(s, 0.05, -1);
    expect(s.x).toBe(-X_MAX);
    for (let i = 0; i < 100; i++) step(s, 0.05, { target: laneX(1) });
    expect(s.x).toBeCloseTo(LANE_W);
    expect(nearestLaneX(1.9)).toBe(LANE_W);
    expect(nearestLaneX(-9)).toBe(-LANE_W);
    expect(tiltToX(-90)).toBe(-X_MAX);
    expect(tiltToX(0)).toBe(0);
  });

  it('한 번 누르면 옆 길로 한 칸씩, 끝에선 그대로', () => {
    expect(hopLane(0, 1)).toBe(1);
    expect(hopLane(1, 1)).toBe(1);
    expect(hopLane(0, -1)).toBe(-1);
    expect(hopLane(-1, -1)).toBe(-1);
    expect(nearestLane(LANE_W * 0.6)).toBe(1);
    // 옆 길까지 0.3초 안에 옮겨 감
    const s = newRun({ rows: [] });
    for (let i = 0; i < 18; i++) step(s, 1 / 60, { target: laneX(hopLane(0, 1)) });
    expect(s.x).toBeCloseTo(LANE_W);
  });

  it('옆으로는 한 칸씩, 옮긴 뒤 0.5초는 쉼(크게 기울여도 두 칸씩 안 넘어감)', () => {
    expect(HOP_GAP).toBe(0.5);
    const h = newHopper();
    expect(hopToward(h, 1, 1 / 60)).toBe(true);
    expect(h.lane).toBe(1);
    // 왼쪽 끝으로 가려 해도 한 칸씩, 0.5초마다
    expect(hopToward(h, -1, 1 / 60)).toBe(false);
    let t = 0;
    while (!hopToward(h, -1, 0.05)) t += 0.05;
    expect(h.lane).toBe(0);
    expect(t).toBeGreaterThanOrEqual(0.4);
    expect(hopToward(h, -1, 0.1)).toBe(false);
    for (let i = 0; i < 10; i++) hopToward(h, -1, 0.1);
    expect(h.lane).toBe(-1);
    // 이미 그 길이면 그대로
    expect(hopToward(h, -1, 1)).toBe(false);
  });

  it('띄엄띄엄: 가장 어려운 단계에서도 줄 사이가 넉넉함', () => {
    const c = makeCourse({ seed: 5 });
    for (let i = 1; i < c.rows.length; i++) expect(c.rows[i].y - c.rows[i - 1].y).toBeGreaterThan(11);
  });
});
