import { describe, it, expect } from 'vitest';
import {
  makeLevel, newClimber, stepClimb, chargeLevel, jumpV, platX, platDir, platUnder, respawn, SEGMENTS, HEIGHT_M, SEA_GAP, difficultyAt,
  LANE_H, GRAVITY, MAX_CHARGE, LEVELS, STEP, WOOD_TIME, WOOD_BACK, isBroken, MAX_HP, TOP, LEDGES, SECTIONS, sectionAt, heightM,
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
// 손으로 만든 작은 코스: 0층 땅 위에 층마다 발판 하나(range 0 이면 x 자리에 멈춰 있음)
function tiny(lanes) {
  return {
    lanes: [{ i: 0, y: 0, ledge: true, speed: 0, range: 0, plats: [] },
      ...lanes.map((l, n) => ({ i: n + 1, y: (n + 1) * LANE_H, ledge: !!l.ledge, speed: l.speed ?? 0, range: l.range ?? 0, plats: l.plats ?? [] }))],
  };
}
const standOn = (s, lane) => { s.lane = lane; s.plat = 0; s.y = lane * LANE_H; s.from = { lane, plat: 0 }; };
const hold = (secs) => (s) => ({ held: s.t < secs }); // 처음 secs 초 누르고 뗌
const holdFor = (secs) => { let t0 = null; return (s) => { t0 ??= s.t; return { held: s.t - t0 < secs }; }; };

describe('오름을 오르다: 점프 힘', () => {
  it('누르는 시간 1.2초 동안 5단계', () => {
    expect(MAX_CHARGE).toBe(1.2);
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
    const plat = { x: 0, w: 3, kind: 'stone' };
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
  it('층마다 발판 하나가 좌우로 왔다 갔다(처음엔 오른쪽에서 왼쪽으로)', () => {
    const lane = { speed: 2, range: 5 };
    const p = { base: 0 };
    expect(platX(lane, p, 0)).toBeCloseTo(5);
    expect(platDir(lane, p, 0)).toBe(-1);
    expect(platX(lane, p, 2.5)).toBeCloseTo(0);
    expect(platX(lane, p, 5)).toBeCloseTo(-5); // 왼쪽 끝
    expect(platDir(lane, p, 6)).toBe(1); // 돌아서 오른쪽으로
    expect(platX(lane, p, 7.5)).toBeCloseTo(0);
    expect(platX(lane, p, 10)).toBeCloseTo(5);
    for (let t = 0; t < 20; t += 0.37) expect(Math.abs(platX(lane, p, t))).toBeLessThanOrEqual(5 + 1e-9);
  });
  it('서 있으면 발판을 타고 같이 움직임', () => {
    const lv = tiny([{ speed: 2, range: 5, plats: [{ base: 0, w: 2, kind: 'stone' }] }]);
    const s = newClimber(lv);
    standOn(s, 1);
    const ev = run(lv, s, 3, { held: false });
    expect(ev).not.toContain('fall');
    expect(s.x).toBeCloseTo(platX(lv.lanes[1], lv.lanes[1].plats[0], s.t));
    expect(s.x).toBeLessThan(0);
  });
  it('위로만 뜀: 공중에서는 x 가 그대로', () => {
    const lv = tiny([{ speed: 2, range: 5, plats: [{ base: 2, w: 3, kind: 'stone' }] }]);
    const s = newClimber(lv);
    standOn(s, 1);
    let x0 = null;
    run(lv, s, 0.5, (st) => {
      if (st.air) { x0 ??= st.x; expect(st.x).toBe(x0); }
      return { held: st.t < 0.05 };
    });
    expect(x0).not.toBeNull();
  });
  it('뛰었는데 위층 발판이 없으면 같은 발판에 다시 내려앉음(체력 그대로)', () => {
    const lv = tiny([
      { plats: [{ x: 0, w: 3, kind: 'stone' }] },
      { plats: [{ x: 6, w: 2, kind: 'stone' }] }, // 위층 발판은 옆에 있음
    ]);
    const s = newClimber(lv);
    standOn(s, 1);
    const ev = run(lv, s, 2, (st) => ({ held: st.t < 0.05 }));
    expect(ev).toContain('jump');
    expect(ev).toContain('land');
    expect(ev).not.toContain('fall');
    expect(s.lane).toBe(1);
    expect(s.hp).toBe(MAX_HP);
  });
  it('놓쳐서 떨어지다 아래층 발판에 걸리면 거기 섬(체력 그대로)', () => {
    const lv = tiny([
      { plats: [{ x: 0, w: 3, kind: 'stone' }] }, // 1층
      { plats: [{ x: 0, w: 3, kind: 'stone' }] }, // 2층(여기서 뜀)
      { plats: [{ x: 6, w: 2, kind: 'stone' }] },
    ]);
    const s = newClimber(lv);
    standOn(s, 2);
    // 뛰는 사이 2층 발판을 치움 → 1층 발판에 걸림
    const ev = run(lv, s, 2, (st) => {
      if (st.air) lv.lanes[2].plats[0].x = 9;
      return { held: st.t < 0.05 };
    });
    expect(ev).toContain('drop');
    expect(ev).not.toContain('fall');
    expect(s.lane).toBe(1);
    expect(s.hp).toBe(MAX_HP);
  });
  it('중간 쉼터 땅(중간 세이브)에 떨어지면 체력 그대로, 거기 섬', () => {
    const lv = tiny([
      { ledge: true }, // 1층: 중간 쉼터 땅
      { plats: [{ x: 0, w: 3, kind: 'stone' }] }, // 2층(여기서 뜀)
      { plats: [{ x: 6, w: 2, kind: 'stone' }] },
    ]);
    const s = newClimber(lv);
    standOn(s, 2);
    const ev = run(lv, s, 2, (st) => {
      if (st.air) lv.lanes[2].plats[0].x = 9;
      return { held: st.t < 0.05 };
    });
    expect(ev).not.toContain('fall');
    expect(s.hp).toBe(MAX_HP);
    expect(s.lane).toBe(1);
    expect(s.plat).toBe(-1);
  });
  it('바다는 뛰는 동안에도 귤봇을 따라 계속 올라오지만 뛰었던 발판은 잠기지 않음', () => {
    const plat = { x: 0, w: 3, kind: 'stone' };
    const lv = tiny(Array.from({ length: 7 }, () => ({ plats: [{ ...plat }] })));
    const s = newClimber(lv);
    standOn(s, 1);
    let prev = s.sea;
    let rose = false;
    run(lv, s, 4, (st) => {
      expect(st.sea).toBeGreaterThanOrEqual(prev); // 내려가지 않음
      if (st.air && st.sea > prev) rose = true; // 공중에서도 올라옴
      expect(st.sea).toBeLessThan(lv.lanes[st.from.lane].y); // 뛰었던 발판은 물 위
      prev = st.sea;
      return { held: st.t < 4 * STEP + 0.05 };
    });
    expect(rose).toBe(true);
    expect(s.lane).toBe(6);
  });
  it('바다는 귤봇을 따라 차오르고, 잠긴 발판은 사라짐(쉼터 땅은 그대로)', () => {
    const plat = { x: 0, w: 3, kind: 'stone' };
    const lanes = Array.from({ length: 7 }, () => ({ plats: [{ ...plat }] })); // 1~7층 발판
    const lv = tiny(lanes);
    const s = newClimber(lv);
    expect(s.sea).toBe(-SEA_GAP);
    standOn(s, 1);
    run(lv, s, 4, holdFor(4 * STEP + 0.05)); // 5단계 → 6층
    expect(s.lane).toBe(6);
    expect(s.sea).toBeCloseTo(6 * LANE_H - SEA_GAP);
    expect(platUnder(s, lv, 2)).toBe(null); // 2층(3.6) 은 바다(4.8) 아래 → 사라짐
    expect(platUnder(s, lv, 4)).toBe(0); // 4층(7.2) 은 아직 위
    expect(platUnder(s, lv, 0)).toBe(-1); // 쉼터 땅(0층)은 그대로
    // 내려가도 바다는 안 내려감
    const sea = s.sea;
    lv.lanes[6].plats[0].x = 9;
    run(lv, s, 2, (st) => ({ held: false }));
    expect(s.sea).toBe(sea);
  });
  it('떨어지다 바다에 빠지면 체력 1, 뛰었던 발판에서 다시(잠긴 쉼터 땅은 못 붙잡음)', () => {
    const lv = tiny([
      { ledge: true }, // 1층 쉼터 땅(바다에 잠김)
      { plats: [{ x: 6, w: 2, kind: 'stone' }] },
      { plats: [{ x: 6, w: 2, kind: 'stone' }] },
      { plats: [{ x: 0, w: 3, kind: 'stone' }] }, // 4층(여기서 뜀)
      { plats: [{ x: 6, w: 2, kind: 'stone' }] },
    ]);
    const s = newClimber(lv);
    standOn(s, 4);
    s.sea = 3; // 1층(1.8) 위까지 바다
    const ev = run(lv, s, 3, (st) => {
      if (st.air) lv.lanes[4].plats[0].x = 9; // 뛰는 사이 발판을 치움 → 놓침
      return { held: st.t < 0.05 };
    });
    expect(ev).toContain('splash');
    expect(ev.filter((e) => e === 'fall').length).toBe(1);
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.lane).toBe(4); // 뛰었던 발판 위
    expect(s.air).toBe(false);
    expect(s.x).toBe(9);
  });
  it('맨 밑 바닥(0층)까지 떨어지면 체력 1, 뛰었던 발판에서 다시', () => {
    const lv = tiny([
      { plats: [{ x: 6, w: 2, kind: 'stone' }] }, // 1층 발판은 옆에
      { plats: [{ x: 0, w: 3, kind: 'stone' }] }, // 2층(여기서 뜀)
      { plats: [{ x: 6, w: 2, kind: 'stone' }] },
    ]);
    const s = newClimber(lv);
    standOn(s, 2);
    let lowest = Infinity;
    const ev = run(lv, s, 2, (st) => {
      lowest = Math.min(lowest, st.y);
      if (st.air) lv.lanes[2].plats[0].x = 9;
      return { held: st.t < 0.05 };
    });
    expect(lowest).toBeLessThan(0.5); // 바닥까지 실제로 떨어짐
    expect(ev).toContain('fall');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.lane).toBe(2);
    expect(s.x).toBe(9); // 뛰었던 발판이 지금 있는 자리
    expect(platUnder(s, lv, 2)).toBe(0);
  });
  it('발판을 5칸으로 나눠, 내려앉은 칸 가운데에 서서 같이 움직임', () => {
    expect(SEGMENTS).toBe(5);
    const w = 3;
    for (const [x, want] of [[0, 0], [0.5, 0.6], [-0.7, -0.6], [1.0, 1.2], [1.6, 1.2], [-1.7, -1.2]]) {
      const lv = tiny([{ plats: [{ x, w, kind: 'stone' }] }]); // 발판 가운데가 x → 귤봇(0)은 발판에서 -x 자리
      const s = newClimber(lv);
      run(lv, s, 1.2, hold(0.05));
      expect(s.lane).toBe(1);
      expect(s.x - x).toBeCloseTo(-want);
    }
    // 그 자리 그대로 발판을 타고 움직임
    const lv = tiny([{ speed: 2, range: 5, plats: [{ base: 5, w, kind: 'stone' }] }]); // t=0 에 x=0, 왼쪽으로
    const s = newClimber(lv);
    s.x = 0;
    run(lv, s, 0.8, hold(0.05)); // 뛰는 사이 발판이 왼쪽으로 → 귤봇은 발판 오른쪽 칸에
    expect(s.lane).toBe(1);
    const off = s.x - platX(lv.lanes[1], lv.lanes[1].plats[0], s.t);
    expect(off).toBeGreaterThan(0);
    run(lv, s, 1, { held: false });
    expect(s.x - platX(lv.lanes[1], lv.lanes[1].plats[0], s.t)).toBeCloseTo(off);
  });
  it('쉼터 땅에서 놓치면 땅에 그대로 내려앉음(체력 그대로)', () => {
    const lv = tiny([{ plats: [{ x: 9, w: 2, kind: 'stone' }] }]);
    const s = newClimber(lv);
    const ev = run(lv, s, 2, hold(0.05));
    expect(ev).toContain('land');
    expect(ev).not.toContain('fall');
    expect(s.lane).toBe(0);
    expect(s.hp).toBe(MAX_HP);
  });
  it('진흙 발판에서는 누른 것보다 한 단계 덜 뜀', () => {
    const plat = { x: 0, w: 3, kind: 'stone' };
    const lv = tiny([{ plats: [{ ...plat, kind: 'mud' }] }, { plats: [plat] }, { plats: [plat] }]);
    const s = newClimber(lv);
    standOn(s, 1);
    const ev = run(lv, s, 3, holdFor(STEP + 0.05)); // 2단계 → 진흙이라 1층만
    expect(ev).toContain('mud');
    expect(s.lane).toBe(2);
  });
  it('나무 발판: 3초 안에 안 뛰면 부서져 떨어지고, 다시 할 땐 멀쩡한 나무 위', () => {
    const lv = tiny([{ plats: [{ x: 0, w: 3, kind: 'wood' }] }]);
    const s = newClimber(lv);
    standOn(s, 1);
    const ev = run(lv, s, WOOD_TIME + 1, { held: false });
    expect(ev).toContain('crack');
    expect(ev).toContain('break');
    expect(ev).toContain('fall');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.lane).toBe(1);
    expect(platUnder(s, lv, 1)).toBe(0);
  });
  it('나무 발판: 3초 안에 뛰면 괜찮음', () => {
    const plat = { x: 0, w: 3, kind: 'stone' };
    const lv = tiny([{ plats: [{ x: 0, w: 3, kind: 'wood' }] }, { plats: [plat] }]);
    const s = newClimber(lv);
    standOn(s, 1);
    const ev = run(lv, s, WOOD_TIME + 1, (st) => ({ held: st.t > 2 && st.t < 2.1 }));
    expect(ev).not.toContain('break');
    expect(s.lane).toBe(2);
  });
  it('나무 발판: 3초 만에 부서지고, 부서진 뒤 3초 지나면 다시 생김', () => {
    expect(WOOD_TIME).toBe(3);
    expect(WOOD_BACK).toBe(3);
    const plat = { x: 0, w: 3, kind: 'stone' };
    const lv = tiny([{ plats: [plat] }, { plats: [{ x: 0, w: 3, kind: 'wood' }] }]);
    const s = newClimber(lv);
    standOn(s, 2); // 나무
    s.from = { lane: 1, plat: 0 }; // 뛰었던 곳은 아래 돌 발판
    const ev = run(lv, s, WOOD_TIME + 0.5, { held: false });
    expect(ev).toContain('break');
    expect(s.lane).toBe(1); // 아래 돌 발판에 받힘
    expect(isBroken(s, lv, 2)).toBe(true);
    expect(platUnder(s, lv, 2)).toBe(null);
    run(lv, s, WOOD_BACK, { held: false });
    expect(isBroken(s, lv, 2)).toBe(false);
    expect(platUnder(s, lv, 2)).toBe(0);
  });
  it('체력 10, 다 깎이면 끝', () => {
    const lv = tiny([{ plats: [{ x: 0, w: 3, kind: 'wood' }] }]); // 가만히 있으면 3초마다 부서져 떨어짐
    const s = newClimber(lv);
    standOn(s, 1);
    expect(MAX_HP).toBe(10);
    run(lv, s, 80, { held: false });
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
    expect(sectionAt(30)).toBe('path');
    expect(sectionAt(100)).toBe('cliff');
    expect(sectionAt(160)).toBe('peak');
  });
  it('올라갈수록 조금씩 어려워짐: 빨라지고 좁아지고 나무가 늘어남', () => {
    const third = (from, to) => lv.lanes.filter((l) => !l.ledge && l.i >= from && l.i < to);
    const avg = (ls, f) => ls.reduce((a, l) => a + f(l), 0) / ls.length;
    const low = third(0, TOP / 3);
    const high = third((TOP * 2) / 3, TOP);
    expect(avg(high, (l) => l.speed)).toBeGreaterThan(avg(low, (l) => l.speed) * 1.4);
    expect(avg(high, (l) => l.plats[0].w)).toBeLessThan(avg(low, (l) => l.plats[0].w) * 0.8);
    const woodShare = (ls) => ls.filter((l) => l.plats[0].kind === 'wood').length / ls.length;
    expect(woodShare(high)).toBeGreaterThan(woodShare(third(TOP / 3, (TOP * 2) / 3)));
    // 한 층씩 갑자기가 아니라 이어서: 바로 위층과 가운데 값 차이가 작음
    for (let i = 1; i < TOP; i++) expect(Math.abs(difficultyAt(i + 1).speed - difficultyAt(i).speed)).toBeLessThan(0.05);
  });
  it('화면에는 182m 로 보이지만 실제로는 1000m 만큼 오름(32층 = 182m 기준 176층)', () => {
    expect(HEIGHT_M).toBe(182);
    expect(heightM(TOP * LANE_H)).toBe(182);
    expect(TOP).toBe(Math.round((32 * 1000) / 182));
    expect(TOP % LEDGES[1]).toBe(0);
    expect(LEDGES.length).toBeGreaterThan(4); // 중간 쉼터 땅이 여러 번
  });
  it('쉼터가 아닌 층은 발판 하나가 왔다 갔다, 화면 안(±10.5)에서만, 나무는 흙길엔 없음', () => {
    for (const l of lv.lanes) {
      if (l.ledge) continue;
      expect(l.speed).toBeGreaterThan(0);
      expect(l.plats.length).toBe(1);
      expect(l.range + l.plats[0].w / 2).toBeLessThan(10.5);
      if (sectionAt(l.i) === 'path') expect(l.plats.some((p) => p.kind === 'wood')).toBe(false);
    }
    const kinds = new Set(lv.lanes.flatMap((l) => l.plats.map((p) => p.kind)));
    expect([...kinds].sort()).toEqual(['mud', 'stone', 'wood']);
  });

  // 자동 조종: 서 있을 때 기다릴 시간·단계를 바꿔 가며 미리 해 보고, 가장 빨리 가장 높이 올라서는 방법을 고름
  function plan(s, lv) {
    let bestPlan = null;
    for (let wait = 0; wait <= 8; wait += 0.1) {
      for (let level = LEVELS; level >= 1; level--) {
        const sim = structuredClone(s);
        const t0 = sim.t;
        const release = wait + (level - 1) * STEP + 0.05;
        let ok = null;
        for (let i = 0; i < (release + 3) / DT; i++) {
          const ev = stepClimb(sim, { held: sim.t - t0 >= wait && sim.t - t0 < release }, DT, lv);
          if (ev.includes('fall') || ev.includes('break')) break;
          if (ev.includes('land') && sim.lane > s.lane) { ok = sim.lane; break; }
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
    while (!s.finished && !s.dead && guard++ < 40000) {
      if (!s.air && !s.charging && (!p || s.t > p.end)) p = plan(s, lv);
      const held = !!p && s.t >= p.start && s.t < p.end;
      stepClimb(s, { held }, DT, lv);
    }
    expect(s.finished).toBe(true);
    expect(s.hp).toBe(MAX_HP);
    console.log('정상까지', s.t.toFixed(1), '초');
  });
});
