// 「감귤을 지켜라」 숲길 달리기의 규칙. 화면 없이 숫자만 다루는 순수 함수라 tests/gamgyul.test.js 에서 시험합니다.
//
// 코스 = 곧은 길(구간)을 이어 붙인 것. 구간 끝마다 길이 90° 로 꺾임(왼쪽 -1 / 오른쪽 +1).
//   방향 h: 0 북(-z) · 1 동(+x) · 3 서(-x). 남쪽으로는 가지 않아 길이 자기와 겹치지 않음(계단처럼 북쪽으로).
//   앞 절반 구간은 외길(1칸), 뒤 절반은 3칸 길(왼쪽·가운데·오른쪽). 흑돼지는 3칸 길에만.
// 귤봇은 저절로 달림. 입력은 왼쪽/오른쪽 한 번 누르기(dir -1 / +1).
//   꺾이는 곳 바로 앞(꺾기 창) → 그쪽으로 틀기(마지막으로 누른 쪽으로 판정)
//   그 밖의 3칸 길 → 옆 칸으로
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const MAX_HP = 10;
export const LANE_W = 2; // 칸 사이 거리
export const LANE_SPEED = 14; // 옆 칸으로 옮기는 빠르기(초당)
export const TURN_WINDOW = 9; // 3칸 길: 꺾이는 곳 몇 칸 앞부터 꺾기로 받는지
export const TURN_WINDOW_1 = 14; // 외길: 칸 이동이 없으니 더 넉넉히
export const INV_TIME = 1.5; // 다친 뒤 무적
export const SPEED_START = 9;
export const SPEED_END = 15;
export const SEGS = 16; // 구간 수(꺾임은 15번)
export const MID = 8; // 이 구간부터 3칸 길
const HIT_X = 1.1; // 옆으로 이만큼 안이면 부딪힘
const HIT_S = 0.8; // 앞뒤로 이만큼 안이면 부딪힘
const GET_X = 1.2;
const PIG_WAKE = 30; // 귤봇이 이만큼 다가오면 달려오는 흑돼지가 움직이기 시작

// 방향 h 의 앞 / 오른쪽
export const fwd = (h) => [Math.round(Math.sin((h * Math.PI) / 2)), -Math.round(Math.cos((h * Math.PI) / 2))];
export const right = (h) => fwd((h + 1) % 4);
export const turnWindow = (seg) => (seg.lanes === 1 ? TURN_WINDOW_1 : TURN_WINDOW);

export function makeCourse({ seed = 11 } = {}) {
  const rnd = mulberry32(seed);
  const segs = [];
  let h = 0;
  let x = 0;
  let z = 0;
  let start = 0;
  for (let i = 0; i < SEGS; i++) {
    const len = i === 0 ? 46 : i === SEGS - 1 ? 84 : Math.round(56 + rnd() * 24);
    const lanes = i >= MID ? 3 : 1;
    let turn = 0;
    if (i < SEGS - 1) turn = h === 1 ? -1 : h === 3 ? 1 : rnd() < 0.5 ? -1 : 1;
    segs.push({ i, h, len, lanes, x, z, start, turn });
    const [fx, fz] = fwd(h);
    x += fx * len;
    z += fz * len;
    start += len;
    h = (h + turn + 4) % 4;
  }
  const total = start;

  // 감귤: 다섯 개씩 한 줄, 줄마다 14칸쯤 띄움
  const items = [];
  // 흑돼지: 3칸 길에만, 한 줄에 1~2마리(3칸을 다 막지 않음). 꺾이는 곳 근처엔 없음
  const pigs = [];
  for (const seg of segs) {
    const k = seg.i / (SEGS - 1); // 코스 진행(뒤로 갈수록 어려움)
    const pigRows = []; // { s, lanes:Set }
    if (seg.lanes === 3) {
      let s = 14;
      const last = seg.len - TURN_WINDOW - 8;
      while (s < last) {
        const moving = rnd() < 0.15 + 0.35 * k;
        const two = !moving && rnd() < 0.25 + 0.45 * k;
        const a = Math.floor(rnd() * 3) - 1;
        const blocked = new Set([a]);
        if (two) blocked.add(((a + 1 + (rnd() < 0.5 ? 1 : 2)) % 3) - 1);
        for (const lane of blocked) pigs.push({ seg: seg.i, s, lane, v: moving ? 3 + rnd() * 1.5 : 0 });
        pigRows.push({ s, blocked });
        s += moving ? 22 + rnd() * 6 : 16 + rnd() * 6;
      }
    }
    // 감귤 줄: 흑돼지 줄과 겹치지 않는 칸에
    for (let s = 6; s < seg.len - 6; s += 14) {
      let lane = 0;
      if (seg.lanes === 3) {
        const near = pigRows.filter((r) => r.s > s - 4 && r.s < s + 14);
        const free = [-1, 0, 1].filter((l) => near.every((r) => !r.blocked.has(l)));
        if (!free.length) continue;
        lane = free[Math.floor(rnd() * free.length)];
      }
      for (let n = 0; n < 5; n++) {
        const si = s + n * 2.2;
        if (si < seg.len - 2) items.push({ seg: seg.i, s: si, lane });
      }
    }
  }
  return { segs, total, items, pigs, mid: segs[MID].start };
}

export const speedAt = (d, total) => SPEED_START + (SPEED_END - SPEED_START) * Math.min(1, Math.max(0, d / total));

export function segAt(course, d) {
  const { segs } = course;
  for (let i = segs.length - 1; i >= 0; i--) if (d >= segs[i].start) return segs[i];
  return segs[0];
}

// 코스 위 거리 d, 옆 거리 laneX(오른쪽 +) → 월드 자리와 방향
export function posAt(course, d, laneX = 0) {
  const seg = segAt(course, d);
  const along = Math.min(seg.len, Math.max(0, d - seg.start));
  const [fx, fz] = fwd(seg.h);
  const [rx, rz] = right(seg.h);
  return { x: seg.x + fx * along + rx * laneX, z: seg.z + fz * along + rz * laneX, h: seg.h, seg: seg.i, along };
}

export function newRunner(course) {
  return {
    t: 0,
    d: 0, // 코스 위 거리
    seg: 0,
    lane: 0, // -1 왼쪽 · 0 가운데 · 1 오른쪽
    laneX: 0, // 실제 옆 자리(부드럽게 따라감)
    turnInput: 0, // 꺾기 창 안에서 마지막으로 누른 쪽
    hp: MAX_HP,
    inv: 0,
    got: new Set(), // 주운 감귤 번호
    pigHit: new Set(), // 부딪힌 흑돼지 번호
    pigS: course.pigs.map((p) => p.s), // 흑돼지 자리(달려오는 흑돼지는 줄어듦)
    tangerines: 0,
    dead: false,
    finished: false,
  };
}

function hurt(s, ev, kind) {
  if (s.dead) return;
  s.hp -= 1;
  s.inv = INV_TIME;
  ev.push(kind);
  if (s.hp <= 0) {
    s.hp = 0;
    s.dead = true;
    ev.push('dead');
  }
}

export function stepRun(s, input, dt, course) {
  const ev = [];
  if (s.dead || s.finished) return ev;
  s.t += dt;
  s.inv = Math.max(0, s.inv - dt);
  const dir = input?.dir ?? 0;

  // 누른 입력: 꺾기 창이면 꺾기, 아니면(3칸 길) 칸 이동
  let seg = course.segs[s.seg];
  const inWindow = (d) => seg.turn !== 0 && d - seg.start >= seg.len - turnWindow(seg);
  if (dir) {
    if (inWindow(s.d)) s.turnInput = dir;
    else if (seg.lanes === 3) {
      const lane = Math.max(-1, Math.min(1, s.lane + dir));
      if (lane !== s.lane) { s.lane = lane; ev.push('lane'); }
    }
  }
  const target = seg.lanes === 3 ? s.lane * LANE_W : 0;
  const step = LANE_SPEED * dt;
  s.laneX += Math.max(-step, Math.min(step, target - s.laneX));

  // 앞으로
  const before = s.d;
  s.d += speedAt(s.d, course.total) * dt;

  // 감귤·흑돼지(꺾이기 전 구간에서 먼저)
  const along0 = before - seg.start;
  const along1 = Math.min(s.d, seg.start + seg.len) - seg.start;
  collide(s, ev, course, seg, along0, along1, dt);
  if (s.dead) return ev;

  // 꺾이는 곳을 지남
  while (s.d >= seg.start + seg.len && seg.i < course.segs.length - 1) {
    if (s.turnInput === seg.turn) ev.push('turn');
    else {
      hurt(s, ev, s.turnInput === 0 ? 'missTurn' : 'wrongTurn');
      ev.push('turn'); // 맞는 길로 돌려 계속 달림
      if (s.dead) return ev;
    }
    s.turnInput = 0;
    s.seg += 1;
    seg = course.segs[s.seg];
    if (seg.i === MID) ev.push('mid');
    collide(s, ev, course, seg, 0, Math.min(s.d - seg.start, seg.len), 0);
    if (s.dead) return ev;
  }
  if (s.d >= course.total) {
    s.d = course.total;
    s.finished = true;
    ev.push('finish');
  }
  return ev;
}

function collide(s, ev, course, seg, a0, a1, dt) {
  course.items.forEach((it, i) => {
    if (it.seg !== seg.i || s.got.has(i)) return;
    if (it.s > a0 - 0.6 && it.s <= a1 + 0.6 && Math.abs(it.lane * LANE_W - s.laneX) < GET_X) {
      s.got.add(i);
      s.tangerines += 1;
      ev.push('coin');
    }
  });
  course.pigs.forEach((p, i) => {
    if (p.seg !== seg.i || s.pigHit.has(i)) return;
    // 달려오는 흑돼지: 귤봇이 가까워지면 마주 달려옴(구간 처음 4칸까지만)
    if (p.v && s.pigS[i] - a1 < PIG_WAKE) s.pigS[i] = Math.max(4, s.pigS[i] - p.v * dt);
    const ps = s.pigS[i];
    if (ps > a0 - HIT_S && ps <= a1 + HIT_S && Math.abs(p.lane * LANE_W - s.laneX) < HIT_X) {
      s.pigHit.add(i);
      if (s.inv > 0) return; // 무적 중엔 그냥 밀어냄
      hurt(s, ev, 'hit');
    }
  });
}
