import { describe, it, expect } from 'vitest';
import {
  RUN_LEN, SPAWN_Z, FIRE_EVERY, level2At, rollSpeed, rockHp, spawnGap, pairChance, newRun2, step2,
} from '../bosses/hallasan/logic2.js';

const run = (s, sec, lane = 0, dt = 1 / 60) => {
  const all = [];
  for (let t = 0; t < sec && !s.over && !s.done; t += dt) all.push(...step2(s, dt, typeof lane === 'function' ? lane(s) : lane));
  return all;
};
// 가장 가까운 분화구 길로 따라가는 귤봇
const chase = (s) => (s.rocks.length ? s.rocks.reduce((a, b) => (a.z < b.z ? a : b)).lane : 0);

describe('한라산 내부(2페이즈)', () => {
  it('갈수록 어려워짐: 빨라지고, 단단해지고, 자주, 두 개씩', () => {
    expect(level2At(0)).toBe(0);
    expect(level2At(RUN_LEN)).toBe(4);
    for (let l = 1; l < 5; l++) {
      expect(rollSpeed(l)).toBeGreaterThan(rollSpeed(l - 1));
      expect(rockHp(l)).toBeGreaterThan(rockHp(l - 1));
      expect(spawnGap(l)).toBeLessThan(spawnGap(l - 1));
      expect(pairChance(l)).toBeGreaterThan(pairChance(l - 1));
    }
  });

  it('귤을 저절로 쏨', () => {
    const s = newRun2();
    const ev = run(s, 1);
    expect(ev.filter((e) => e === 'shot').length).toBe(Math.ceil(1 / FIRE_EVERY));
  });

  it('분화구는 세 길 중 하나에 앞에서 나타나 굴러옴', () => {
    const s = newRun2();
    run(s, 1.6);
    expect(s.rocks.length).toBeGreaterThan(0);
    for (const r of s.rocks) {
      expect([-1, 0, 1]).toContain(r.lane);
      expect(r.z).toBeLessThan(SPAWN_Z);
      expect(r.max).toBe(rockHp(0));
    }
  });

  it('같은 길의 귤에 맞으면 체력이 깎이고 0 이면 부서짐', () => {
    const s = newRun2();
    s.spawnT = 99;
    s.rocks.push({ id: 1, lane: 1, z: 30, hp: 3, max: 3, speed: 0 });
    run(s, 0.3, 0);
    expect(s.rocks[0].hp).toBe(3); // 다른 길이면 안 맞음
    const ev = run(s, 2, 1);
    expect(ev).toContain('hit');
    expect(ev).toContain('break');
    expect(s.rocks.length).toBe(0);
    expect(s.broken).toBe(1);
  });

  it('부서지지 않고 귤봇 줄까지 오면(닿거나 옆으로 지나가면) 게임 오버', () => {
    const s = newRun2();
    s.spawnT = 99;
    s.rocks.push({ id: 1, lane: -1, z: 5, hp: 50, max: 50, speed: 10 });
    const ev = run(s, 2, 1);
    expect(ev).toContain('dead');
    expect(s.over).toBe(true);
  });

  it('가만히 있으면 결국 놓쳐서 끝남', () => {
    const s = newRun2({ seed: 3 });
    run(s, 120, 0);
    expect(s.over).toBe(true);
  });

  it('분화구를 따라가며 쏘면 끝까지 갈 수 있음(0.5초 쉬는 이동도 고려해 여유)', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = newRun2({ seed });
      // 0.5초마다 한 칸씩만 옮길 수 있는 귤봇
      let lane = 0;
      let wait = 0;
      const mover = (st) => {
        wait -= 1 / 60;
        const want = chase(st);
        if (wait <= 0 && want !== lane) {
          lane += Math.sign(want - lane);
          wait = 0.5;
        }
        return lane;
      };
      const ev = run(s, 200, mover);
      expect(ev).toContain('done');
      expect(s.done).toBe(true);
      expect(s.dist).toBe(RUN_LEN);
    }
  });
});
