import { describe, it, expect } from 'vitest';
import {
  makeLevel, newClimber, stepClimb, chargeLevel, jumpV, platX, platUnder, respawn, FOOT,
  LANE_H, GRAVITY, MAX_CHARGE, LEVELS, STEP, WOOD_TIME, MAX_HP, TOP, LEDGES, SECTIONS, sectionAt, heightM,
} from '../bosses/dongbaek/logic.js';

const DT = 1 / 60;
function run(lv, s, secs, input) {
  const events = [];
  for (let i = 0; i < Math.round(secs / DT); i++) {
    events.push(...stepClimb(s, typeof input === 'function' ? input(s) : input, DT, lv));
    if (s.dead || s.finished) break;
  }
  return events;
}
// 손으로 만든 작은 코스: 0층 땅 위에 층마다 발판 하나(움직임 없음 speed 0 또는 지정)
function tiny(lanes) {
  return {
    lanes: [{ i: 0, y: 0, ledge: true, speed: 0, plats: [] },
      ...lanes.map((l, n) => ({ i: n + 1, y: (n + 1) * LANE_H, ledge: !!l.ledge, speed: l.speed ?? 0, plats: l.plats ?? [] }))],
  };
}
const hold = (secs) => (s) => ({ held: s.t < secs }); // 처음 secs 초 누르고 뗌
const holdFor = (secs) => { let t0 = null; return (s) => { t0 ??= s.t; return { held: s.t - t0 < secs }; }; };

describe('오름을 오르다: 점프 힘', () => {
  it('누르는 시간 3초 동안 5단계', () => {
    expect(MAX_CHARGE).toBe(3);
    expect(LEVELS).toBe(5);
    expect(chargeLevel(0)).toBe(1);
    expect(chargeLevel(STEP - 0.01)).toBe(1);
    expect(chargeLevel(STEP)).toBe(2);
    expect(chargeLevel(STEP * 2.5)).toBe(3);
    expect(chargeLevel(STEP * 4)).toBe(5);
    expect(chargeLevel(10)).toBe(5);
  });
  it('n단계 점프는 n층 위까지 닿고 n+1층에는 못 닿는다', () => {
    for (let n = 1; n <= 5; n++) {
      const apex = jumpV(n) ** 2 / (2 * GRAVITY);
      expect(apex).toBeGreaterThan(n * LANE_H);
      expect(apex).toBeLessThan((n + 1) * LANE_H);
    }
  });
  it('위로만 뛴다: 바로 위 발판에 올라섬, 누른 만큼 더 높이', () => {
    const plat = { base: 0, w: 3, kind: 'stone' };
    const lv = tiny([{ plats: [plat] }, { plats: [plat] }, { plats: [plat] }]);
    const s = newClimber(lv);
    const ev = run(lv, s, 2, hold(0.1)); // 1단계
    expect(ev).toContain('jump');
    expect(ev).toContain('land');
    expect(s.lane).toBe(1);
    const s2 = newClimber(lv);
    run(lv, s2, 3, hold(STEP * 2 + 0.05)); // 3단계
    expect(s2.lane).toBe(3);
  });
  it('누르는 동안 단계가 오를 때마다 알려 줌', () => {
    const lv = tiny([]);
    const s = newClimber(lv);
    const ev = run(lv, s, MAX_CHARGE + 0.2, { held: true });
    expect(ev.filter((e) => e.startsWith('charge:'))).toEqual(['charge:1', 'charge:2', 'charge:3', 'charge:4', 'charge:5']);
  });
});

describe('오름을 오르다: 발판', () => {
  it('발판은 오른쪽에서 왼쪽으로 흐르고 화면 밖에서 오른쪽으로 돌아옴', () => {
    const lane = { speed: 2 };
    const p = { base: 0 };
    expect(platX(lane, p, 1)).toBeCloseTo(-2);
    expect(platX(lane, p, 1)).toBeLessThan(platX(lane, p, 0));
    expect(platX(lane, p, 7)).toBeGreaterThan(0); // 한 바퀴 돌아 오른쪽에서 다시
  });
  it('서 있는 발판이 밑에서 빠져나가면 떨어져 체력 1, 그 발판 위에서 다시', () => {
    const lv = tiny([{ speed: 2, plats: [{ base: 0, w: 2, kind: 'stone' }] }]);
    const s = newClimber(lv);
    s.lane = 1; s.plat = 0; s.y = LANE_H; s.from = { lane: 1, plat: 0 };
    const ev = run(lv, s, 1.2, { held: false }); // 한 번 떨어지고 다시 서는 데까지
    expect(ev).toContain('slip');
    expect(ev).toContain('fall');
    expect(ev).toContain('respawn');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.lane).toBe(1);
    expect(s.air).toBe(false);
    expect(platUnder(s, lv, 1)).toBe(0); // 다시 발판이 귤봇 밑에
  });
  it('놓치면 뛰었던 발판보다 아래로 떨어져 체력 1, 뛰었던 발판에서 다시', () => {
    const lv = tiny([
      { speed: 0, plats: [{ base: 0, w: 3, kind: 'stone' }] },
      { speed: 0, plats: [{ base: 9, w: 2, kind: 'stone' }] }, // 위층 발판은 멀리 있음
    ]);
    const s = newClimber(lv);
    s.lane = 1; s.plat = 0; s.y = LANE_H;
    // 같은 발판에 다시 내려앉지 않게 뛰는 사이 발판을 치움
    const ev = run(lv, s, 2, (st) => {
      if (st.air && st.vy < 0) lv.lanes[1].plats[0].base = 9;
      return { held: st.t < 0.05 };
    });
    expect(ev).toContain('fall');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.lane).toBe(1);
    expect(platUnder(s, lv, 1)).toBe(0);
  });
  it('쉼터 땅에서 놓치면 땅에 그대로 내려앉음(체력 그대로)', () => {
    const lv = tiny([{ plats: [{ base: 9, w: 2, kind: 'stone' }] }]);
    const s = newClimber(lv);
    const ev = run(lv, s, 2, hold(0.05));
    expect(ev).toContain('land');
    expect(ev).not.toContain('fall');
    expect(s.lane).toBe(0);
    expect(s.hp).toBe(MAX_HP);
  });
  it('진흙 발판에서는 누른 것보다 한 단계 덜 뜀', () => {
    const plat = { base: 0, w: 3, kind: 'stone' };
    const lv = tiny([{ plats: [{ ...plat, kind: 'mud' }] }, { plats: [plat] }, { plats: [plat] }]);
    const s = newClimber(lv);
    s.lane = 1; s.plat = 0; s.y = LANE_H;
    const ev = run(lv, s, 3, holdFor(STEP + 0.05)); // 2단계 → 진흙이라 1층만
    expect(ev).toContain('mud');
    expect(s.lane).toBe(2);
  });
  it('나무 발판: 5초 안에 안 뛰면 부서져 떨어지고, 다시 할 땐 멀쩡한 나무 위', () => {
    const lv = tiny([{ plats: [{ base: 0, w: 3, kind: 'wood' }] }]);
    const s = newClimber(lv);
    s.lane = 1; s.plat = 0; s.y = LANE_H;
    const ev = run(lv, s, WOOD_TIME + 1, { held: false });
    expect(ev).toContain('crack');
    expect(ev).toContain('break');
    expect(ev).toContain('fall');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.lane).toBe(1);
    expect(platUnder(s, lv, 1)).toBe(0);
  });
  it('나무 발판: 5초 안에 뛰면 괜찮음', () => {
    const plat = { base: 0, w: 3, kind: 'stone' };
    const lv = tiny([{ plats: [{ base: 0, w: 3, kind: 'wood' }] }, { plats: [plat] }]);
    const s = newClimber(lv);
    s.lane = 1; s.plat = 0; s.y = LANE_H;
    const ev = run(lv, s, WOOD_TIME + 1, (st) => ({ held: st.t > 3 && st.t < 3.1 }));
    expect(ev).not.toContain('break');
    expect(s.lane).toBe(2);
  });
  it('체력 10, 다 깎이면 끝', () => {
    const lv = tiny([{ speed: 3, plats: [{ base: 0, w: 1, kind: 'stone' }] }]);
    const s = newClimber(lv);
    expect(MAX_HP).toBe(10);
    let n = 0;
    while (!s.dead && n++ < 40) {
      s.lane = 1; s.plat = 0; s.y = LANE_H; s.air = false; s.from = { lane: 1, plat: 0 };
      respawn(s, lv);
      run(lv, s, 3, { held: false });
    }
    expect(s.dead).toBe(true);
    expect(s.hp).toBe(0);
  });
});

describe('오름을 오르다: 코스', () => {
  const lv = makeLevel({ seed: 5 });
  it('흙길 평지 → 돌 절벽 계단 → 정상, 쉼터 땅은 움직이지 않음', () => {
    expect(SECTIONS.map((x) => x.name)).toEqual(['path', 'cliff', 'peak']);
    expect(lv.lanes.length).toBe(TOP + 1);
    for (const i of LEDGES) expect(lv.lanes[i].ledge).toBe(true);
    expect(sectionAt(3)).toBe('path');
    expect(sectionAt(15)).toBe('cliff');
    expect(sectionAt(28)).toBe('peak');
    expect(heightM(TOP * LANE_H)).toBe(182);
  });
  it('쉼터가 아닌 층은 발판이 오른쪽에서 왼쪽으로, 나무는 흙길엔 없음', () => {
    for (const l of lv.lanes) {
      if (l.ledge) continue;
      expect(l.speed).toBeGreaterThan(0);
      expect(l.plats.length).toBeGreaterThanOrEqual(2);
      if (sectionAt(l.i) === 'path') expect(l.plats.some((p) => p.kind === 'wood')).toBe(false);
    }
    const kinds = new Set(lv.lanes.flatMap((l) => l.plats.map((p) => p.kind)));
    expect([...kinds].sort()).toEqual(['mud', 'stone', 'wood']);
  });

  // 자동 조종: 서 있을 때 기다릴 시간·단계를 바꿔 가며 미리 해 보고, 가장 높이(그리고 넉넉히 버틸 자리에) 올라서는 방법을 고름
  function plan(s, lv) {
    let bestPlan = null;
    for (let wait = 0; wait <= 3; wait += 0.1) {
      for (let level = LEVELS; level >= 1; level--) {
        const sim = structuredClone(s);
        const t0 = sim.t;
        const release = wait + (level - 1) * STEP + 0.05;
        let ok = null;
        for (let i = 0; i < (release + 3) / DT; i++) {
          const ev = stepClimb(sim, { held: sim.t - t0 >= wait && sim.t - t0 < release }, DT, lv);
          if (ev.includes('fall') || ev.includes('slip') || ev.includes('break')) break;
          if (ev.includes('land') && sim.lane > s.lane) {
            // 올라선 발판에 1.6초 넘게 버틸 수 있어야(다음 점프 힘을 모을 시간)
            const L = lv.lanes[sim.lane];
            const left = sim.plat < 0 ? 99 : (platX(L, L.plats[sim.plat], sim.t, sim.shift[sim.lane]) + L.plats[sim.plat].w / 2 + FOOT) / L.speed;
            if (left > 1.6) ok = sim.lane;
            break;
          }
        }
        if (ok !== null && (!bestPlan || ok > bestPlan.lane)) bestPlan = { lane: ok, start: t0 + wait, end: t0 + release };
      }
      if (bestPlan) break; // 가장 빨리 뛸 수 있는 때
    }
    return bestPlan;
  }
  it('자동 조종으로 정상까지 오를 수 있다', () => {
    const s = newClimber(lv);
    let p = null;
    let guard = 0;
    while (!s.finished && !s.dead && guard++ < 20000) {
      if (!s.air && !s.charging && (!p || s.t > p.end)) p = plan(s, lv);
      const held = !!p && s.t >= p.start && s.t < p.end;
      stepClimb(s, { held }, DT, lv);
    }
    expect(s.finished).toBe(true);
    expect(s.hp).toBe(MAX_HP);
  });
});
