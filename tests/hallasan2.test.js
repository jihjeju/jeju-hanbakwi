import { describe, it, expect } from 'vitest';
import {
  RUN_LEN, SPAWN_Z, CHARGE_DMG, SHOT_GAP, WAVE_HOLD, FINAL_HP, FINAL_TIME, FINAL_INTRO,
  level2At, rollSpeed, rockHp, spawnGap, pairChance, chargeLevel, newRun2, step2, startFinal,
} from '../bosses/hallasan/logic2.js';

const DT = 1 / 60;
// 기를 모아 쏘는 귤봇: 가장 가까운 분화구 길로 0.5초에 한 칸씩 옮기고,
// 그 분화구를 부술 만큼만 모았다가 뗌. react 초만큼 늦게 알아챔(사람처럼).
function bot({ react = 0, tapOnly = false } = {}) {
  let lane = 0;
  let wait = 0;
  let hold = 0;
  let seen = 0;
  return (s) => {
    wait -= DT;
    const target = s.rocks.length ? s.rocks.reduce((a, b) => (a.z < b.z ? a : b)) : null;
    seen = target ? seen + DT : 0;
    if (!target || seen < react) return { lane, fire: null };
    if (wait <= 0 && target.lane !== lane) {
      lane += Math.sign(target.lane - lane);
      wait = 0.5;
    }
    const need = tapOnly || target.hp <= CHARGE_DMG[1] ? 0 : target.hp <= CHARGE_DMG[2] ? 0.5 : 1.0;
    hold += DT;
    if (target.lane === lane && hold >= need) {
      const fire = hold;
      hold = 0;
      return { lane, fire };
    }
    return { lane, fire: null };
  };
}
const play = (s, sec, ctl) => {
  const all = [];
  for (let t = 0; t < sec && !s.over && !s.done; t += DT) {
    const c = typeof ctl === 'function' ? ctl(s) : ctl;
    all.push(...step2(s, DT, c.lane, c.fire));
  }
  return all;
};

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
    // 너무 어렵지 않게: 꽉 모은 볼(10) 한 방이면 어느 분화구든 부서지고, 두 개 동시는 5% 이하
    for (let l = 0; l < 5; l++) {
      expect(rockHp(l)).toBeLessThan(10);
      expect(pairChance(l)).toBeLessThanOrEqual(0.05);
    }
  });

  it('누른 시간 1초 안에서 3단계: 1단계 2 · 2단계 5 · 3단계 10 데미지', () => {
    expect(chargeLevel(0)).toBe(1);
    expect(chargeLevel(0.3)).toBe(1);
    expect(chargeLevel(0.5)).toBe(2);
    expect(chargeLevel(0.9)).toBe(2);
    expect(chargeLevel(1)).toBe(3);
    expect(chargeLevel(5)).toBe(3); // 1초 넘게 눌러도 3단계(마지막 화산 앞이 아니면)
    expect(CHARGE_DMG.slice(1, 4)).toEqual([2, 5, 10]);
  });

  it('누르고만 있으면 안 쏘고, 떼면 그 단계의 에너지볼을 한 발 쏨', () => {
    const s = newRun2();
    s.spawnT = 99;
    expect(play(s, 1, { lane: 0, fire: null })).not.toContain('shot');
    const ev = step2(s, DT, 1, 0.6);
    expect(ev).toContain('shot');
    expect(ev.level).toBe(2);
    expect(s.shots).toHaveLength(1);
    expect(s.shots[0]).toMatchObject({ lane: 1, level: 2, dmg: 5 });
  });

  it('너무 빨리 연달아 떼면 간격(SHOT_GAP)이 끝난 뒤에 나감(버려지지 않음)', () => {
    const s = newRun2();
    s.spawnT = 99;
    step2(s, DT, 0, 0);
    expect(step2(s, DT, 0, 0)).not.toContain('shot');
    expect(play(s, SHOT_GAP, { lane: 0, fire: null })).toContain('shot');
    expect(s.fired).toBe(2);
  });

  it('탭만 연타하면 뒤로 갈수록 못 버팀(기를 모아야 함)', () => {
    let lost = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const s = newRun2({ seed });
      const tapper = bot({ react: 0.25, tapOnly: true });
      play(s, 200, tapper);
      if (s.over) lost += 1;
    }
    expect(lost).toBeGreaterThanOrEqual(4);
  });

  it('분화구는 세 길 중 하나에 앞에서 나타나 굴러옴', () => {
    const s = newRun2();
    play(s, 1.6, { lane: 0, fire: null });
    expect(s.rocks.length).toBeGreaterThan(0);
    for (const r of s.rocks) {
      expect([-1, 0, 1]).toContain(r.lane);
      expect(r.z).toBeLessThan(SPAWN_Z);
      expect(r.hp).toBe(rockHp(0));
    }
  });

  it('같은 길의 볼에 맞으면 데미지만큼 깎이고 0 이하면 부서짐(다른 길은 안 맞음)', () => {
    const s = newRun2();
    s.spawnT = 99;
    s.rocks.push({ id: 1, lane: 1, z: 30, hp: 12, max: 12, speed: 0 });
    step2(s, DT, 0, 1);
    play(s, 1.2, { lane: 0, fire: null });
    expect(s.rocks[0].hp).toBe(12);
    step2(s, DT, 1, 1); // 10
    let ev = play(s, 1.2, { lane: 1, fire: null });
    expect(ev).toContain('hit');
    expect(s.rocks[0].hp).toBe(2);
    step2(s, DT, 1, 0); // 2
    ev = play(s, 1.2, { lane: 1, fire: null });
    expect(ev).toContain('break');
    expect(s.rocks).toHaveLength(0);
    expect(s.broken).toBe(1);
  });

  it('부서지지 않고 귤봇 줄까지 오면(닿거나 옆으로 지나가면) 게임 오버', () => {
    const s = newRun2();
    s.spawnT = 99;
    s.rocks.push({ id: 1, lane: -1, z: 5, hp: 50, max: 50, speed: 10 });
    expect(play(s, 2, { lane: 1, fire: null })).toContain('dead');
    expect(s.over).toBe(true);
  });

  it('가만히 있으면 결국 놓쳐서 끝남', () => {
    const s = newRun2({ seed: 3 });
    play(s, 120, { lane: 0, fire: null });
    expect(s.over).toBe(true);
  });

  it('모아 쏘며 따라가면 끝까지 달려 마지막 화산까지 감(0.5초 쉬는 이동, 0.25초 늦게 알아채도)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = newRun2({ seed });
      const ctl = bot({ react: 0.25 });
      const ev = [];
      for (let t = 0; t < 200 && !s.over && !s.final; t += DT) {
        const c = ctl(s);
        ev.push(...step2(s, DT, c.lane, c.fire));
      }
      expect(ev, `seed ${seed}: ${Math.round(s.dist)}`).toContain('final');
      expect(s.dist).toBe(RUN_LEN);
      expect(s.over).toBe(false);
      expect(s.final).toMatchObject({ hp: FINAL_HP, t: FINAL_TIME });
    }
  });
});

describe('마지막: 보라 화산의 최후의 폭발', () => {
  // 손을 떼는 때(초)만 정해 주면 그대로 누르고 떼는 조종
  const holder = (plan) => {
    let t = 0;
    let held = 0;
    let i = 0;
    return () => {
      t += DT;
      held += DT;
      if (i < plan.length && t >= plan[i].at) {
        const fire = plan[i].hold ?? held;
        i += 1;
        held = 0;
        return { lane: 0, fire };
      }
      return { lane: 0, fire: null };
    };
  };

  it('에너지파는 마지막에만: 3단계에서 4초 더(모두 5초) 누르면 4단계 100 데미지', () => {
    expect(WAVE_HOLD).toBe(5);
    expect(chargeLevel(4.9, true)).toBe(3);
    expect(chargeLevel(5, true)).toBe(4);
    expect(chargeLevel(9, false)).toBe(3);
    expect(CHARGE_DMG[4]).toBe(100);
  });

  it('달리기가 끝나도 바로 클리어가 아니고 화산이 나타남(시간은 모습을 드러낸 뒤부터)', () => {
    const s = newRun2();
    s.dist = RUN_LEN;
    s.spawnT = 99;
    const ev = step2(s, DT, 0);
    expect(ev).toContain('final');
    expect(s.done).toBe(false);
    play(s, FINAL_INTRO - 0.1, { lane: 0, fire: null });
    expect(s.final.t).toBe(FINAL_TIME);
    play(s, 1.1, { lane: 0, fire: null });
    expect(s.final.t).toBeLessThan(FINAL_TIME);
  });

  it('모습을 드러내는 동안 쏜 볼은 안 먹힘', () => {
    const s = startFinal(newRun2());
    step2(s, DT, 0, 1);
    play(s, 1.5, { lane: 0, fire: null });
    expect(s.final.hp).toBe(FINAL_HP);
  });

  it('10초 안에 100 을 못 깎으면 최후의 폭발로 게임 오버', () => {
    const s = startFinal(newRun2());
    const ev = play(s, FINAL_INTRO + FINAL_TIME + 1, { lane: 0, fire: null });
    expect(ev).toContain('erupt');
    expect(s.over).toBe(true);
    expect(s.erupted).toBe(true);
  });

  it('3단계(10)만 계속 쏘면 10초로는 모자람 → 에너지파가 필요', () => {
    const s = startFinal(newRun2());
    const plan = [];
    for (let k = 1; k <= 14; k++) plan.push({ at: FINAL_INTRO + k * 1.0, hold: 1.0 });
    play(s, FINAL_INTRO + FINAL_TIME + 2, holder(plan));
    expect(s.over).toBe(true);
    expect(s.final.hp).toBeGreaterThan(0);
  });

  it('5초 모은 에너지파 한 방이면 100 을 깎아 클리어(모습을 드러낼 때부터 모아도 됨)', () => {
    const s = startFinal(newRun2());
    const ev = play(s, FINAL_INTRO + FINAL_TIME, holder([{ at: 5.0 }]));
    expect(ev).toContain('bosshit');
    expect(ev).toContain('done');
    expect(s.done).toBe(true);
    expect(s.final.hp).toBe(0);
  });
});
