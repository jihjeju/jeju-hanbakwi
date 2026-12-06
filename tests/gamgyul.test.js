import { describe, it, expect } from 'vitest';
import {
  makeCourse, newRunner, stepRun, posAt, segAt, speedAt, fwd, turnWindow,
  MAX_HP, LANE_W, TURN_WINDOW, TURN_WINDOW_1, INV_TIME, SEGS, MID,
} from '../bosses/gamgyul/logic.js';

const DT = 1 / 60;
// 귤봇을 코스 위 거리 d 로 옮김
const putAt = (s, course, d) => { s.d = d; s.seg = segAt(course, d).i; };
// 조건이 될 때까지 달림(입력 함수는 매 프레임 dir 을 돌려줌)
function runUntil(course, s, until, dirFn = () => 0, max = 200) {
  const ev = [];
  for (let n = 0; n < max / DT && !until(s); n++) ev.push(...stepRun(s, { dir: dirFn(s) }, DT, course));
  return ev;
}
// 아무것도 없는 코스(꺾임·칸 시험용)
const bare = () => { const c = makeCourse({ seed: 11 }); return { ...c, items: [], pigs: [] }; };

describe('감귤을 지켜라: 코스', () => {
  const c = makeCourse({ seed: 11 });
  it('90° 꺾임 15번, 남쪽으로는 안 가서 길이 겹치지 않음', () => {
    expect(c.segs.length).toBe(SEGS);
    expect(c.segs.filter((g) => g.turn !== 0).length).toBe(SEGS - 1);
    for (const g of c.segs) expect(g.h).not.toBe(2);
    for (let i = 1; i < c.segs.length; i++) expect((c.segs[i - 1].h + c.segs[i - 1].turn + 4) % 4).toBe(c.segs[i].h);
  });
  it('구간은 앞 구간 끝에서 이어짐', () => {
    for (let i = 1; i < c.segs.length; i++) {
      const a = c.segs[i - 1];
      const [fx, fz] = fwd(a.h);
      expect(c.segs[i].x).toBe(a.x + fx * a.len);
      expect(c.segs[i].z).toBe(a.z + fz * a.len);
    }
  });
  it('앞 절반 외길, 뒤 절반 3칸 길, 한 판 약 90초', () => {
    expect(c.segs.slice(0, MID).every((g) => g.lanes === 1)).toBe(true);
    expect(c.segs.slice(MID).every((g) => g.lanes === 3)).toBe(true);
    const avg = (speedAt(0, c.total) + speedAt(c.total, c.total)) / 2;
    expect(c.total / avg).toBeGreaterThan(80);
    expect(c.total / avg).toBeLessThan(100);
  });
  it('흑돼지는 3칸 길에만, 꺾이는 곳 근처엔 없고, 한 줄 3칸을 다 막지 않음', () => {
    expect(c.pigs.length).toBeGreaterThan(20);
    const rows = new Map();
    for (const p of c.pigs) {
      const g = c.segs[p.seg];
      expect(g.lanes).toBe(3);
      expect(p.s).toBeLessThan(g.len - TURN_WINDOW - 4);
      const k = `${p.seg}:${p.s}`;
      rows.set(k, (rows.get(k) ?? 0) + 1);
    }
    for (const n of rows.values()) expect(n).toBeLessThan(3);
  });
  it('감귤이 많고, 외길 감귤은 가운데', () => {
    expect(c.items.length).toBeGreaterThan(150);
    for (const it of c.items) if (c.segs[it.seg].lanes === 1) expect(it.lane).toBe(0);
  });
  it('posAt: 구간 위 자리, 오른쪽 옆 거리', () => {
    const g = c.segs[1];
    const p = posAt(c, g.start + 10, LANE_W);
    const [fx, fz] = fwd(g.h);
    const [rx, rz] = fwd((g.h + 1) % 4);
    expect(p.x).toBeCloseTo(g.x + fx * 10 + rx * LANE_W);
    expect(p.z).toBeCloseTo(g.z + fz * 10 + rz * LANE_W);
    expect(p.h).toBe(g.h);
  });
});

describe('감귤을 지켜라: 꺾기', () => {
  it('꺾기 창 안에서 맞는 쪽을 누르면 체력 그대로 다음 구간', () => {
    const c = bare();
    const s = newRunner(c);
    const g = c.segs[0];
    putAt(s, c, g.len - 5);
    const ev = runUntil(c, s, (st) => st.seg === 1, () => g.turn);
    expect(ev).toContain('turn');
    expect(ev).not.toContain('missTurn');
    expect(s.hp).toBe(MAX_HP);
  });
  it('안 틀면 체력 -1, 그래도 맞는 길로 계속', () => {
    const c = bare();
    const s = newRunner(c);
    putAt(s, c, c.segs[0].len - 5);
    const ev = runUntil(c, s, (st) => st.seg === 1);
    expect(ev).toContain('missTurn');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.seg).toBe(1);
  });
  it('반대로 틀면 체력 -1', () => {
    const c = bare();
    const s = newRunner(c);
    const g = c.segs[0];
    putAt(s, c, g.len - 5);
    const ev = runUntil(c, s, (st) => st.seg === 1, () => -g.turn);
    expect(ev).toContain('wrongTurn');
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('잘못 눌렀다가 다시 맞게 누르면 마지막 입력으로 판정', () => {
    const c = bare();
    const s = newRunner(c);
    const g = c.segs[0];
    putAt(s, c, g.len - 8);
    let n = 0;
    const ev = runUntil(c, s, (st) => st.seg === 1, () => { n++; return n === 1 ? -g.turn : n === 10 ? g.turn : 0; });
    expect(ev).not.toContain('wrongTurn');
    expect(s.hp).toBe(MAX_HP);
  });
  it('꺾기 창 밖에서 누른 건 꺾기로 안 침(외길은 창이 더 넉넉)', () => {
    const c = bare();
    expect(turnWindow(c.segs[0])).toBe(TURN_WINDOW_1);
    expect(turnWindow(c.segs[MID])).toBe(TURN_WINDOW);
    const s = newRunner(c);
    const g = c.segs[0];
    putAt(s, c, g.len - TURN_WINDOW_1 - 3);
    let first = true;
    const ev = runUntil(c, s, (st) => st.seg === 1, () => { const d = first ? g.turn : 0; first = false; return d; });
    expect(ev).toContain('missTurn');
  });
  it('꺾임 실패는 무적이어도 깎임', () => {
    const c = bare();
    const s = newRunner(c);
    putAt(s, c, c.segs[0].len - 2);
    s.inv = INV_TIME;
    runUntil(c, s, (st) => st.seg === 1);
    expect(s.hp).toBe(MAX_HP - 1);
  });
});

describe('감귤을 지켜라: 3칸 길', () => {
  it('외길에서는 옆으로 안 감, 3칸 길에선 -1..1 칸', () => {
    const c = bare();
    const s = newRunner(c);
    putAt(s, c, 5);
    stepRun(s, { dir: 1 }, DT, c);
    expect(s.lane).toBe(0);
    putAt(s, c, c.segs[MID].start + 5);
    expect(stepRun(s, { dir: 1 }, DT, c)).toContain('lane');
    stepRun(s, { dir: 1 }, DT, c);
    expect(s.lane).toBe(1);
    runUntil(c, s, () => false, () => 0, 0.5);
    expect(s.laneX).toBeCloseTo(LANE_W);
    stepRun(s, { dir: -1 }, DT, c);
    stepRun(s, { dir: -1 }, DT, c);
    stepRun(s, { dir: -1 }, DT, c);
    expect(s.lane).toBe(-1);
  });
  it('꺾기 창 안에서 누른 건 칸 이동이 아니라 꺾기', () => {
    const c = bare();
    const s = newRunner(c);
    const g = c.segs[MID];
    putAt(s, c, g.start + g.len - 4);
    stepRun(s, { dir: g.turn }, DT, c);
    expect(s.lane).toBe(0);
    expect(s.turnInput).toBe(g.turn);
  });
  it('흑돼지에 부딪히면 -1, 무적 중엔 안 깎임', () => {
    const c = makeCourse({ seed: 11 });
    const p = c.pigs[0];
    const one = { ...c, pigs: [{ ...p, v: 0 }, { ...p, s: p.s + 3, v: 0 }], items: [] };
    const s = newRunner(one);
    putAt(s, one, one.segs[p.seg].start + p.s - 5);
    s.lane = p.lane;
    s.laneX = p.lane * LANE_W;
    const ev = runUntil(one, s, (st) => st.d > one.segs[p.seg].start + p.s + 5);
    expect(ev.filter((e) => e === 'hit').length).toBe(1);
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('달려오는 흑돼지는 다가오면 마주 달려옴', () => {
    const c = makeCourse({ seed: 11 });
    const i = c.pigs.findIndex((p) => p.v > 0);
    expect(i).toBeGreaterThanOrEqual(0);
    const p = c.pigs[i];
    const s = newRunner(c);
    putAt(s, c, c.segs[p.seg].start + p.s - 25);
    s.lane = s.laneX = 0;
    s.lane = p.lane === 0 ? 1 : 0; // 다른 칸에서 지켜봄
    s.laneX = s.lane * LANE_W;
    stepRun(s, {}, 0.5, c);
    expect(s.pigS[i]).toBeLessThan(p.s);
  });
  it('감귤을 지나가면 주움', () => {
    const c = makeCourse({ seed: 11 });
    const it0 = c.items[0];
    const s = newRunner(c);
    const ev = runUntil(c, s, (st) => st.d > c.segs[it0.seg].start + it0.s + 1);
    expect(ev).toContain('coin');
    expect(s.tangerines).toBeGreaterThan(0);
  });
});

describe('감귤을 지켜라: 체력·끝', () => {
  it('체력 10, 0 이 되면 끝', () => {
    const c = bare();
    const s = newRunner(c);
    expect(MAX_HP).toBe(10);
    const ev = runUntil(c, s, (st) => st.dead);
    expect(ev).toContain('dead');
    expect(s.hp).toBe(0);
    expect(s.seg).toBe(MAX_HP - 1);
  });
  it('자동 조종: 맞게 틀고 흑돼지를 피하면 체력 10 그대로 끝까지', () => {
    const c = makeCourse({ seed: 11 });
    const s = newRunner(c);
    const pilot = (st) => {
      const g = c.segs[st.seg];
      const along = st.d - g.start;
      if (g.turn && along >= g.len - turnWindow(g) + 1 && st.turnInput !== g.turn) return g.turn;
      if (g.lanes !== 3 || along >= g.len - turnWindow(g)) return 0;
      const danger = (lane) => c.pigs.some((p, i) => p.seg === g.i && !st.pigHit.has(i)
        && p.lane === lane && st.pigS[i] > along - 1 && st.pigS[i] < along + 14);
      if (!danger(st.lane)) return 0;
      for (const l of [st.lane - 1, st.lane + 1]) if (l >= -1 && l <= 1 && !danger(l)) return Math.sign(l - st.lane);
      return st.lane === 0 ? 1 : -st.lane; // 두 칸 건너 빈 칸으로
    };
    const ev = runUntil(c, s, (st) => st.finished || st.dead, pilot);
    expect(ev).toContain('finish');
    expect(ev).toContain('mid');
    expect(s.hp).toBe(MAX_HP);
    expect(s.tangerines).toBeGreaterThan(40);
  });
});
