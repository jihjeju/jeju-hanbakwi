import { describe, it, expect } from 'vitest';
import {
  makeCourse, extendCourse, newRunner, stepRun, posAt, segAt, fwd, turnWindow, levelOf, speedFor,
  MAX_HP, GOAL, MID_AT, BACK_AT, LEVEL_EVERY, CURVE_R, LANE_W, TURN_WINDOW, TURN_WINDOW_1, INV_TIME, AHEAD, FINAL_LEN,
} from '../bosses/gamgyul/logic.js';

const DT = 1 / 60;
function runUntil(course, s, until, dirFn = () => 0, max = 600) {
  const ev = [];
  for (let n = 0; n < max / DT && !until(s, ev); n++) ev.push(...stepRun(s, { dir: dirFn(s) }, DT, course));
  return ev;
}
// 지금 지어진 구간들에서 감귤·흑돼지를 치움(꺾기 시험용)
const strip = (c) => { for (const g of c.segs) { g.items = []; g.pigs = []; } };
// 3칸 길(흑돼지 있는 구간)까지 지어 둔 코스와, 그 구간 처음에 선 귤봇
function threeLane(tang = 160) {
  const c = makeCourse({ seed: 11 });
  const s = newRunner(c);
  s.tangerines = tang;
  s.level = levelOf(tang);
  s.speed = speedFor(s.level);
  for (let k = 0; k < 20 && !c.segs.some((g) => g.lanes === 3 && g.pigs.length); k++) {
    s.seg = c.segs.length - 1;
    s.d = c.length;
    extendCourse(c, s);
  }
  const g = c.segs.find((x) => x.lanes === 3 && x.pigs.length);
  s.d = g.start + 1;
  s.seg = g.i;
  return { c, s, g };
}
// 자동 조종: 맞게 틀고, 흑돼지를 피함
function pilot(c) {
  return (st) => {
    const g = c.segs[st.seg];
    const along = st.d - g.start;
    if (g.turn && !g.curved && along >= g.pathLen - turnWindow(g) + 1 && st.turnInput !== g.turn) return g.turn;
    if (g.lanes !== 3) return 0;
    const danger = (lane) => g.pigs.some((i) => !st.pigHit.has(i) && c.pigs[i].lane === lane
      && st.pigS[i] > along - 1 && st.pigS[i] < along + 14);
    if (!danger(st.lane)) {
      // 위험 없으면 가까운 감귤 줄 쪽으로
      const it = g.items.map((i) => c.items[i]).find((x, k) => !st.got.has(g.items[k]) && x.s > along && x.s < along + 10);
      if (it && it.lane !== st.lane && !danger(st.lane + Math.sign(it.lane - st.lane))) return Math.sign(it.lane - st.lane);
      return 0;
    }
    for (const l of [st.lane - 1, st.lane + 1]) if (l >= -1 && l <= 1 && !danger(l)) return Math.sign(l - st.lane);
    return st.lane === 0 ? 1 : -st.lane;
  };
}

describe('감귤을 지켜라: 끝없는 코스', () => {
  it('처음엔 외길, 남쪽으로 안 가고 구간이 이어짐', () => {
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c);
    expect(c.length).toBeGreaterThanOrEqual(AHEAD);
    expect(c.segs[0].lanes).toBe(1);
    for (let i = 1; i < c.segs.length; i++) {
      const a = c.segs[i - 1];
      const [fx, fz] = fwd(a.h);
      expect(c.segs[i].h).not.toBe(2);
      expect(c.segs[i].h).toBe((a.h + a.turn + 4) % 4);
      expect(c.segs[i].x).toBe(a.x + fx * a.len);
      expect(c.segs[i].z).toBe(a.z + fz * a.len);
    }
    expect(s.hp).toBe(MAX_HP);
  });
  it('달리는 동안 앞쪽으로 늘 AHEAD 만큼 지어 둠', () => {
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c);
    runUntil(c, s, (st) => st.d > 400, pilot(c));
    expect(c.length).toBeGreaterThanOrEqual(s.d + AHEAD - 1);
    expect(c.final).toBe(null);
  });
  it('외길 감귤은 가운데, 3칸 길 흑돼지는 한 줄 3칸을 다 막지 않고 꺾이는 곳 근처엔 없음', () => {
    const { c } = threeLane(350);
    for (const it of c.items) if (c.segs[it.seg].lanes === 1) expect(it.lane).toBe(0);
    const rows = new Map();
    for (const p of c.pigs) {
      const g = c.segs[p.seg];
      expect(g.lanes).toBe(3);
      expect(p.s).toBeLessThan(g.straight - 8); // 곡선 근처엔 없음
      const k = `${p.seg}:${p.s}`;
      rows.set(k, (rows.get(k) ?? 0) + 1);
    }
    for (const n of rows.values()) expect(n).toBeLessThan(3);
  });
  it('난이도가 높을수록 흑돼지가 촘촘하고 속도가 빠름', () => {
    const per = (tang) => {
      const { c, s } = threeLane(tang);
      for (let k = 0; k < 10; k++) { s.seg = c.segs.length - 1; s.d = c.length; extendCourse(c, s); }
      const gs = c.segs.filter((g) => g.lanes === 3 && g.pigs.length);
      return gs.reduce((n, g) => n + g.pigs.length, 0) / gs.reduce((n, g) => n + g.len, 0);
    };
    expect(per(350)).toBeGreaterThan(per(150));
    expect(speedFor(4)).toBeGreaterThan(speedFor(0));
    expect(levelOf(99)).toBe(0);
    expect(levelOf(100)).toBe(1);
    expect(levelOf(450)).toBe(4);
    expect(levelOf(9999)).toBe(4);
  });
  it('posAt: 구간 위 자리, 오른쪽 옆 거리', () => {
    const c = makeCourse({ seed: 11 });
    newRunner(c);
    const g = c.segs[1];
    const p = posAt(c, g.start + 10, LANE_W);
    const [fx, fz] = fwd(g.h);
    const [rx, rz] = fwd((g.h + 1) % 4);
    expect(p.x).toBeCloseTo(g.x + fx * 10 + rx * LANE_W);
    expect(p.z).toBeCloseTo(g.z + fz * 10 + rz * LANE_W);
  });
});

describe('감귤을 지켜라: 꺾기', () => {
  const setup = (back) => {
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c);
    strip(c);
    s.d = c.segs[0].len - back;
    return { c, s, g: c.segs[0] };
  };
  it('꺾기 창 안에서 맞는 쪽을 누르면 체력 그대로 다음 구간', () => {
    const { c, s, g } = setup(5);
    const ev = runUntil(c, s, (st) => st.seg === 1, () => g.turn);
    expect(ev).toContain('turn');
    expect(s.hp).toBe(MAX_HP);
  });
  it('안 틀면 체력 -1, 그래도 맞는 길로 계속', () => {
    const { c, s } = setup(5);
    const ev = runUntil(c, s, (st) => st.seg === 1);
    expect(ev).toContain('missTurn');
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('반대로 틀면 체력 -1', () => {
    const { c, s, g } = setup(5);
    const ev = runUntil(c, s, (st) => st.seg === 1, () => -g.turn);
    expect(ev).toContain('wrongTurn');
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('잘못 눌렀다가 다시 맞게 누르면 마지막 입력으로 판정', () => {
    const { c, s, g } = setup(8);
    let n = 0;
    const ev = runUntil(c, s, (st) => st.seg === 1, () => { n++; return n === 1 ? -g.turn : n === 10 ? g.turn : 0; });
    expect(ev).not.toContain('wrongTurn');
    expect(s.hp).toBe(MAX_HP);
  });
  it('꺾기 창 밖에서 누른 건 꺾기로 안 침(외길은 창이 더 넉넉)', () => {
    const { c, s, g } = setup(TURN_WINDOW_1 + 3);
    expect(turnWindow(g)).toBe(TURN_WINDOW_1);
    let first = true;
    const ev = runUntil(c, s, (st) => st.seg === 1, () => { const d = first ? g.turn : 0; first = false; return d; });
    expect(ev).toContain('missTurn');
  });
  it('꺾임 실패는 무적이어도 깎임', () => {
    const { c, s } = setup(2);
    s.inv = INV_TIME;
    runUntil(c, s, (st) => st.seg === 1);
    expect(s.hp).toBe(MAX_HP - 1);
  });
});

describe('감귤을 지켜라: 3칸 길', () => {
  it('외길에서는 옆으로 안 감, 3칸 길에선 -1..1 칸', () => {
    const c = makeCourse({ seed: 11 });
    const s0 = newRunner(c);
    stepRun(s0, { dir: 1 }, DT, c);
    expect(s0.lane).toBe(0);
    const { c: c3, s, g } = threeLane();
    expect(turnWindow(g)).toBe(TURN_WINDOW);
    expect(stepRun(s, { dir: 1 }, DT, c3)).toContain('lane');
    stepRun(s, { dir: 1 }, DT, c3);
    expect(s.lane).toBe(1);
    stepRun(s, { dir: -1 }, DT, c3);
    stepRun(s, { dir: -1 }, DT, c3);
    stepRun(s, { dir: -1 }, DT, c3);
    expect(s.lane).toBe(-1);
  });
  it('3칸 길 꺾이는 곳은 곡선이고 저절로 돎: 안 눌러도 체력 그대로, 누르면 칸 이동', () => {
    const { c, s, g } = threeLane();
    expect(g.curved).toBe(true);
    expect(g.arc).toBeCloseTo(Math.PI / 2 * CURVE_R);
    g.pigs = [];
    s.d = g.start + g.pathLen - 4;
    expect(stepRun(s, { dir: 1 }, DT, c)).toContain('lane');
    expect(s.turnInput).toBe(0);
    const ev = runUntil(c, s, (st) => st.seg === g.i + 1);
    expect(ev).toContain('turn');
    expect(ev).not.toContain('missTurn');
    expect(s.hp).toBe(MAX_HP);
  });
  it('길은 끊기지 않음: 구간 경계·곡선 앞뒤에서 자리가 이어지고 곡선은 반지름대로 휨', () => {
    const { c, s } = threeLane(300);
    for (let k = 0; k < 10; k++) { s.seg = c.segs.length - 1; s.d = c.length; extendCourse(c, s); }
    for (const g of c.segs.slice(1, -1)) {
      // 옆 칸(LANE_W)은 곡선 뒤에서만 따짐(90° 꺾임은 외길이라 늘 가운데)
      for (const lx of [0, LANE_W]) {
        const a = posAt(c, g.start - 0.001, lx);
        const b = posAt(c, g.start + 0.001, lx);
        if (lx === 0 || c.segs[g.i - 1].curved) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.05);
        if (g.curved) {
          const e1 = posAt(c, g.start + g.straight - 0.001, lx);
          const e2 = posAt(c, g.start + g.straight + 0.001, lx);
          expect(Math.hypot(e1.x - e2.x, e1.z - e2.z)).toBeLessThan(0.05);
        }
      }
      if (g.curved) {
        // 곡선 한가운데는 꺾이는 점에서 R(√2-1) 만큼 안쪽
        const m = posAt(c, g.start + g.straight + g.arc / 2, 0);
        const [fx, fz] = fwd(g.h);
        const px = g.x + fx * g.len; const pz = g.z + fz * g.len;
        expect(Math.hypot(m.x - px, m.z - pz)).toBeCloseTo(CURVE_R * (Math.SQRT2 - 1), 3);
      }
    }
  });
  it('흑돼지에 부딪히면 -1, 무적 중엔 안 깎임', () => {
    const { c, s, g } = threeLane();
    const i = g.pigs[0];
    const p = c.pigs[i];
    p.v = 0;
    // 같은 칸 바로 뒤에 한 마리 더
    const j = c.pigs.length;
    c.pigs.push({ seg: g.i, s: p.s + 3, lane: p.lane, v: 0 });
    s.pigS.push(p.s + 3);
    g.pigs = [i, j];
    s.d = g.start + p.s - 5;
    s.lane = p.lane;
    s.laneX = p.lane * LANE_W;
    const ev = runUntil(c, s, (st) => st.d > g.start + p.s + 5);
    expect(ev.filter((e) => e === 'hit').length).toBe(1);
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('달려오는 흑돼지는 다가오면 마주 달려옴', () => {
    const { c, s } = threeLane(350);
    const i = c.pigs.findIndex((p) => p.v > 0);
    expect(i).toBeGreaterThanOrEqual(0);
    const p = c.pigs[i];
    const g = c.segs[p.seg];
    s.seg = g.i;
    s.d = g.start + p.s - 25;
    s.lane = p.lane === 0 ? 1 : 0;
    s.laneX = s.lane * LANE_W;
    stepRun(s, {}, 0.5, c);
    expect(s.pigS[i]).toBeLessThan(p.s);
  });
});

describe('감귤을 지켜라: 500개까지', () => {
  it('자동 조종: 150개쯤 3칸 길, 100개마다 난이도, 500개면 마지막 길 → 끝(체력 10)', () => {
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c);
    let midAt = -1;
    let backAt = -1;
    let goalSeg = -1;
    let finalSeen = false;
    const levels = [];
    const ev = runUntil(c, s, (st, e) => {
      if (midAt < 0 && e.includes('mid')) midAt = st.tangerines;
      if (backAt < 0 && e.includes('back')) backAt = st.tangerines;
      if (goalSeg < 0 && e.includes('goal')) goalSeg = st.seg;
      if (e.length && e[e.length - 1] === 'level') levels.push(st.tangerines);
      if (e.includes('final')) finalSeen = true;
      e.length = 0;
      return st.finished || st.dead;
    }, pilot(c), 1200);
    expect(s.finished).toBe(true);
    expect(s.dead).toBe(false);
    expect(s.hp).toBe(MAX_HP);
    expect(s.tangerines).toBeGreaterThanOrEqual(GOAL);
    expect(midAt).toBeGreaterThan(MID_AT - 25);
    expect(midAt).toBeLessThan(MID_AT + 25);
    expect(backAt).toBeGreaterThan(BACK_AT - 25);
    expect(backAt).toBeLessThan(BACK_AT + 25);
    expect(levels).toEqual([100, 200, 300, 400]);
    // 3단계 외길은 구간이 짧아 꺾임이 잦음
    const p1 = c.segs.filter((g) => g.lanes === 1 && g.i > 0 && g.i < c.segs.findIndex((x) => x.lanes === 3));
    const p3 = c.segs.filter((g) => g.lanes === 1 && !g.final && g.i > c.segs.findIndex((x) => x.lanes === 3));
    const avg = (a) => a.reduce((n, g) => n + g.len, 0) / a.length;
    expect(p3.length).toBeGreaterThan(3);
    expect(avg(p3)).toBeLessThan(avg(p1) * 0.7);
    expect(finalSeen).toBe(true);
    // 500개를 모은 뒤 곧(두 구간 안에) 마지막 길
    expect(c.final.i).toBeLessThanOrEqual(goalSeg + 2);
    expect(c.final.len).toBe(FINAL_LEN);
    expect(c.final.turn).toBe(0);
    expect(c.segs.filter((g) => g.final).length).toBe(1);
    expect(s.level).toBe(4);
    void ev;
  });
  it('500개 전에는 마지막 길이 안 지어짐', () => {
    expect(BACK_AT).toBe(400);
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c);
    runUntil(c, s, (st) => st.tangerines >= 300 || st.dead, pilot(c), 1200);
    expect(c.final).toBe(null);
    expect(c.total).toBe(Infinity);
  });
  it('체력 10, 0 이 되면 끝', () => {
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c);
    const ev = runUntil(c, s, (st) => st.dead);
    expect(MAX_HP).toBe(10);
    expect(ev).toContain('dead');
    expect(s.hp).toBe(0);
  });
  it('시험용 시작 거리(at)', () => {
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c, { at: 300 });
    expect(s.d).toBe(300);
    expect(s.seg).toBe(segAt(c, 300).i);
    expect(c.length).toBeGreaterThanOrEqual(300 + AHEAD);
    expect(LEVEL_EVERY).toBe(100);
  });
});
