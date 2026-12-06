// 「감귤을 지켜라」 숲길 달리기의 규칙. 화면 없이 숫자만 다루는 순수 함수라 tests/gamgyul.test.js 에서 시험합니다.
//
// 감귤 500개를 모을 때까지 끝없이 달림. 코스는 달리는 동안 앞쪽으로 계속 지어 나감(extendCourse).
//   코스 = 곧은 길(구간)을 이어 붙인 것. 구간 끝마다 길이 90° 로 꺾임(왼쪽 -1 / 오른쪽 +1).
//   방향 h: 0 북(-z) · 1 동(+x) · 3 서(-x). 남쪽으로는 가지 않아 길이 자기와 겹치지 않음(계단처럼 북쪽으로).
//   1단계: 외길(1칸), 90° 꺾임을 직접 틀어야 함.
//   2단계: 감귤 150개쯤부터 3칸 길(왼쪽·가운데·오른쪽) + 흑돼지. 꺾이는 곳은 둥근 곡선이고 저절로 돎.
//   3단계: 감귤 400개쯤부터 다시 외길. 대신 구간이 짧아 90° 꺾임이 훨씬 잦음.
//   감귤 100개마다 난이도 한 단계(빨라지고, 흑돼지가 많아지고 더 자주 달려옴).
//   500개를 모으면 다음에 지어지는 구간이 마지막 곧은 길(끝에 검게 물든 감귤).
// 거리 d 는 길을 따라 잰 거리(곡선 구간은 곡선 길이만큼).
// 귤봇은 저절로 달림. 입력은 왼쪽/오른쪽 한 번 누르기(dir -1 / +1).
//   외길의 꺾이는 곳 바로 앞(꺾기 창) → 그쪽으로 틀기(마지막으로 누른 쪽으로 판정)
//   3칸 길 → 언제나 옆 칸으로
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const MAX_HP = 10;
export const GOAL = 500; // 모아야 할 감귤
export const MID_AT = 150; // 이쯤 모았을 때 3칸 길 시작
export const BACK_AT = 400; // 이쯤 모았을 때 다시 외길(꺾임이 잦게)
export const CURVE_R = 8; // 3칸 길 곡선 꺾임의 반지름(길 가운데 기준)
export const LEVEL_EVERY = 100; // 감귤 이만큼마다 난이도 한 단계
export const MAX_LEVEL = 4;
export const LANE_W = 2; // 칸 사이 거리
export const LANE_SPEED = 14; // 옆 칸으로 옮기는 빠르기(초당)
export const TURN_WINDOW = 9; // 3칸 길: 꺾이는 곳 몇 칸 앞부터 꺾기로 받는지
export const TURN_WINDOW_1 = 14; // 외길: 칸 이동이 없으니 더 넉넉히
export const INV_TIME = 1.5; // 다친 뒤 무적
export const AHEAD = 150; // 귤봇 앞으로 이만큼은 늘 지어 둠
export const FINAL_LEN = 60; // 마지막 곧은 길
const HIT_X = 1.1; // 옆으로 이만큼 안이면 부딪힘
const HIT_S = 0.8; // 앞뒤로 이만큼 안이면 부딪힘
const GET_X = 1.2;
const PIG_WAKE = 30; // 귤봇이 이만큼 다가오면 달려오는 흑돼지가 움직이기 시작
const ACCEL = 1.2; // 난이도가 오르면 이 가속도로 목표 속도까지

// 방향 h 의 앞 / 오른쪽
export const fwd = (h) => [Math.round(Math.sin((h * Math.PI) / 2)), -Math.round(Math.cos((h * Math.PI) / 2))];
export const right = (h) => fwd((h + 1) % 4);
export const turnWindow = (seg) => (seg.lanes === 1 ? TURN_WINDOW_1 : TURN_WINDOW);
export const levelOf = (tangerines) => Math.min(MAX_LEVEL, Math.floor(tangerines / LEVEL_EVERY));
export const speedFor = (level) => 9 + 1.3 * level; // 9 → 14.2

export function makeCourse({ seed = 11 } = {}) {
  return { seed, rnd: mulberry32(seed), segs: [], items: [], pigs: [], length: 0, total: Infinity, final: null, phase: 1 };
}

// 귤봇 앞쪽으로 AHEAD 만큼 코스를 더 지음(마지막 구간이 지어졌으면 그만)
export function extendCourse(c, s) {
  while (!c.final && c.length < s.d + AHEAD) addSegment(c, s);
}

// 500개를 모은 순간: 지금 구간과 바로 다음 구간만 남기고 앞쪽에 미리 지어 둔 길을 걷어 냄 → 곧 마지막 길이 지어짐
function trimAhead(c, s) {
  const keep = Math.min(c.segs.length, s.seg + 2);
  if (keep >= c.segs.length) return;
  c.segs.length = keep;
  const last = c.segs[keep - 1];
  c.length = last.start + last.pathLen;
  // 3칸 길 곡선 끝에서 외길 마지막 길로 이어질 수 있게 그대로 둠
}

function addSegment(c, s) {
  const { rnd, segs } = c;
  const prev = segs[segs.length - 1];
  const i = segs.length;
  const h = prev ? (prev.h + prev.turn + 4) % 4 : 0;
  let x = 0;
  let z = 0;
  if (prev) {
    const [fx, fz] = fwd(prev.h);
    x = prev.x + fx * prev.len;
    z = prev.z + fz * prev.len;
  }
  const final = s.tangerines >= GOAL;
  // 이 구간에 닿을 즈음 감귤 수(아직 안 지나간 감귤은 다 줍는다고 보고) → 150개쯤 3칸 길, 400개쯤 다시 외길
  let ahead = 0;
  for (let k = s.seg; k < segs.length; k++) for (const n of segs[k].items) if (!s.got.has(n)) ahead++;
  const soon = s.tangerines + ahead;
  if (c.phase === 1 && soon >= MID_AT) c.phase = 2;
  else if (c.phase === 2 && soon >= BACK_AT && prev?.lanes === 3 && prev.i > 0 && segs[prev.i - 1].lanes === 3) c.phase = 3; // 3칸 길은 적어도 두 구간
  const lanes = c.phase === 2 && !final ? 3 : 1;
  const level = levelOf(s.tangerines);
  const len = i === 0 ? 46 : final ? FINAL_LEN
    : c.phase === 3 ? Math.round(30 + rnd() * 12) // 3단계: 짧은 구간 → 꺾임이 잦음
      : Math.round(54 + rnd() * 24 - level * 2);
  let turn = 0;
  if (!final) turn = h === 1 ? -1 : h === 3 ? 1 : rnd() < 0.5 ? -1 : 1;
  const curved = lanes === 3 && turn !== 0; // 3칸 길은 둥글게 저절로 돎
  const cut0 = prev?.curved ? CURVE_R : 0; // 앞 구간 곡선이 차지한 몫
  const cut1 = curved ? CURVE_R : 0;
  const straight = len - cut0 - cut1;
  const arc = curved ? (Math.PI / 2) * CURVE_R : 0;
  const seg = {
    i, h, len, lanes, x, z, turn, level, final, curved, cut0, cut1, straight, arc,
    pathLen: straight + arc, start: c.length, items: [], pigs: [],
  };
  segs.push(seg);
  c.length += seg.pathLen;
  if (final) { c.final = seg; c.total = c.length; return; }

  // 흑돼지: 3칸 길에만(첫 구간은 익숙해지게 없이), 한 줄에 1~2마리(3칸을 다 막지 않음). 곡선 근처엔 없음.
  // 난이도가 오르면 더 촘촘·더 자주 달려옴
  const pigRows = [];
  if (lanes === 3 && prev?.lanes === 3) {
    let p = 14;
    const last = straight - 10;
    while (p < last) {
      const moving = rnd() < 0.12 + 0.1 * level;
      const two = !moving && rnd() < 0.2 + 0.12 * level;
      const a = Math.floor(rnd() * 3) - 1;
      const blocked = new Set([a]);
      if (two) blocked.add(((a + 1 + (rnd() < 0.5 ? 1 : 2)) % 3) - 1);
      for (const lane of blocked) {
        seg.pigs.push(c.pigs.length);
        c.pigs.push({ seg: i, s: p, lane, v: moving ? 3 + rnd() * 1.5 : 0 });
        s.pigS.push(p);
      }
      pigRows.push({ s: p, blocked });
      p += (moving ? 22 : 18 - level) + rnd() * 6;
    }
  }
  // 감귤: 다섯 개씩 한 줄(3칸 길은 더 촘촘히), 흑돼지 줄과 겹치지 않는 칸에. 곧은 길 위에만
  for (let p = 6; p < straight - 6; p += lanes === 3 ? 12 : 14) {
    let lane = 0;
    if (lanes === 3) {
      const near = pigRows.filter((r) => r.s > p - 4 && r.s < p + 14);
      const free = [-1, 0, 1].filter((l) => near.every((r) => !r.blocked.has(l)));
      if (!free.length) continue;
      lane = free[Math.floor(rnd() * free.length)];
    }
    for (let n = 0; n < 5; n++) {
      const si = p + n * 2.2;
      if (si < straight - 2) { seg.items.push(c.items.length); c.items.push({ seg: i, s: si, lane }); }
    }
  }
}

export function segAt(course, d) {
  const { segs } = course;
  for (let i = segs.length - 1; i >= 0; i--) if (d >= segs[i].start) return segs[i];
  return segs[0];
}

// 코스 위 거리 d, 옆 거리 laneX(오른쪽 +) → 월드 자리와 방향(yaw: 귤봇 회전, 곡선에서는 부드럽게 바뀜)
export function posAt(course, d, laneX = 0) {
  const seg = segAt(course, d);
  const u = Math.min(seg.pathLen, Math.max(0, d - seg.start));
  const [fx, fz] = fwd(seg.h);
  const [rx, rz] = right(seg.h);
  if (u <= seg.straight || !seg.curved) {
    const a = seg.cut0 + Math.min(u, seg.straight);
    return { x: seg.x + fx * a + rx * laneX, z: seg.z + fz * a + rz * laneX, h: seg.h, yaw: -seg.h * Math.PI / 2, seg: seg.i, along: u };
  }
  // 곡선: 꺾이는 점 P 에서 반지름만큼 앞(A)에서 시작해, 꺾는 쪽(sd)으로 90° 돎
  const th = ((u - seg.straight) / seg.arc) * (Math.PI / 2);
  const sx = rx * seg.turn; const sz = rz * seg.turn;
  const px = seg.x + fx * seg.len; const pz = seg.z + fz * seg.len;
  const cx = px - fx * CURVE_R + sx * CURVE_R; const cz = pz - fz * CURVE_R + sz * CURVE_R;
  const tx = fx * Math.cos(th) + sx * Math.sin(th); const tz = fz * Math.cos(th) + sz * Math.sin(th); // 진행 방향
  const ox = -tz; const oz = tx; // 진행 방향의 오른쪽
  const R = CURVE_R;
  return {
    x: cx + R * (-sx * Math.cos(th) + fx * Math.sin(th)) + ox * laneX,
    z: cz + R * (-sz * Math.cos(th) + fz * Math.sin(th)) + oz * laneX,
    h: seg.h, yaw: -(seg.h + seg.turn * (th / (Math.PI / 2))) * Math.PI / 2, seg: seg.i, along: u,
  };
}

export function newRunner(course, { at = 0, tangerines = 0 } = {}) {
  const s = {
    t: 0,
    d: 0, // 코스 위 거리
    seg: 0,
    speed: speedFor(levelOf(tangerines)),
    level: levelOf(tangerines),
    lane: 0, // -1 왼쪽 · 0 가운데 · 1 오른쪽
    laneX: 0, // 실제 옆 자리(부드럽게 따라감)
    turnInput: 0, // 꺾기 창 안에서 마지막으로 누른 쪽
    hp: MAX_HP,
    inv: 0,
    got: new Set(), // 주운 감귤 번호
    pigHit: new Set(), // 부딪힌 흑돼지 번호
    pigS: [], // 흑돼지 자리(달려오는 흑돼지는 줄어듦)
    tangerines, // 시험용으로 들고 시작할 수 있음
    dead: false,
    finished: false,
  };
  extendCourse(course, s);
  if (at > 0) {
    s.d = at;
    extendCourse(course, s);
    s.seg = segAt(course, at).i;
  }
  return s;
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
  extendCourse(course, s);
  s.t += dt;
  s.inv = Math.max(0, s.inv - dt);
  const dir = input?.dir ?? 0;

  // 누른 입력: 꺾기 창이면 꺾기, 아니면(3칸 길) 칸 이동
  let seg = course.segs[s.seg];
  if (dir) {
    if (seg.turn !== 0 && !seg.curved && s.d - seg.start >= seg.pathLen - turnWindow(seg)) s.turnInput = dir;
    else if (seg.lanes === 3) {
      const lane = Math.max(-1, Math.min(1, s.lane + dir));
      if (lane !== s.lane) { s.lane = lane; ev.push('lane'); }
    }
  }
  // 3칸 길이 끝나고 외길로 돌아가기 전 곡선에서는 가운데로 모임
  if (seg.lanes === 3 && course.segs[seg.i + 1]?.lanes === 1 && s.d - seg.start >= seg.straight - 6) s.lane = 0;
  const target = seg.lanes === 3 ? s.lane * LANE_W : 0;
  const step = LANE_SPEED * dt;
  s.laneX += Math.max(-step, Math.min(step, target - s.laneX));

  // 앞으로(난이도가 오르면 목표 속도까지 서서히 빨라짐)
  const want = speedFor(s.level);
  s.speed = Math.min(want, s.speed + ACCEL * dt);
  const before = s.d;
  s.d += s.speed * dt;

  // 감귤·흑돼지(꺾이기 전 구간에서 먼저)
  collide(s, ev, course, seg, before - seg.start, Math.min(s.d, seg.start + seg.pathLen) - seg.start, dt);
  if (s.dead) return ev;

  // 꺾이는 곳을 지남
  while (s.d >= seg.start + seg.pathLen && seg.i < course.segs.length - 1) {
    if (seg.curved || s.turnInput === seg.turn) ev.push('turn'); // 곡선은 저절로 돎
    else {
      hurt(s, ev, s.turnInput === 0 ? 'missTurn' : 'wrongTurn');
      ev.push('turn'); // 맞는 길로 돌려 계속 달림
      if (s.dead) return ev;
    }
    s.turnInput = 0;
    s.seg += 1;
    seg = course.segs[s.seg];
    if (seg.lanes === 3 && course.segs[seg.i - 1].lanes === 1) ev.push('mid');
    if (seg.lanes === 1 && course.segs[seg.i - 1].lanes === 3 && !seg.final) ev.push('back');
    if (seg.final) ev.push('final');
    collide(s, ev, course, seg, 0, Math.min(s.d - seg.start, seg.pathLen), 0);
    if (s.dead) return ev;
  }
  if (ev.includes('goal')) { trimAhead(course, s); extendCourse(course, s); }
  if (course.final && s.d >= course.total) {
    s.d = course.total;
    s.finished = true;
    ev.push('finish');
  }
  return ev;
}

function collide(s, ev, course, seg, a0, a1, dt) {
  for (const i of seg.items) {
    if (s.got.has(i)) continue;
    const it = course.items[i];
    if (it.s > a0 - 0.6 && it.s <= a1 + 0.6 && Math.abs(it.lane * LANE_W - s.laneX) < GET_X) {
      s.got.add(i);
      s.tangerines += 1;
      ev.push('coin');
      if (s.tangerines === GOAL) ev.push('goal');
      const lv = levelOf(s.tangerines);
      if (lv > s.level) { s.level = lv; ev.push('level'); }
    }
  }
  for (const i of seg.pigs) {
    if (s.pigHit.has(i)) continue;
    const p = course.pigs[i];
    // 달려오는 흑돼지: 귤봇이 가까워지면 마주 달려옴(구간 처음 4칸까지만)
    if (p.v && s.pigS[i] - a1 < PIG_WAKE) s.pigS[i] = Math.max(4, s.pigS[i] - p.v * dt);
    const ps = s.pigS[i];
    if (ps > a0 - HIT_S && ps <= a1 + HIT_S && Math.abs(p.lane * LANE_W - s.laneX) < HIT_X) {
      s.pigHit.add(i);
      if (s.inv > 0) continue; // 무적 중엔 그냥 밀어냄
      hurt(s, ev, 'hit');
    }
  }
}
