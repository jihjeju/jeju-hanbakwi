// 「제주도를 지켜라」 1페이즈 규칙: 귤봇이 하늘에서 한라산 분화구 속으로 떨어져 내려감.
// 화면 없이 숫자만 다루는 순수 함수라 tests/hallasan.test.js 에서 시험합니다.
//
//   깊이 depth: 0(하늘) → DEPTH(분화구 속). 귤봇은 저절로 떨어지고, 깊어질수록 빨라짐.
//   귤봇은 왼쪽·오른쪽으로만 움직임(x). 장애물은 밑에서 나타나는 줄(row)에 왼쪽·가운데·오른쪽 세 길 중 무작위로.
//   장애물 종류: 'crater'(떠 있는 작은 분화구) · 'ghost'(악령). 한 줄에 1개, 깊어지면 2개(세 길을 다 막지는 않음).
//   깊어질수록(단계 0~4) 줄 사이가 좁아지고, 두 개짜리 줄이 많아지고, 화산 연기가 더 자주·오래 앞을 가림(외워야 함).
//   부딪히면 체력 1 깎이고 잠깐 무적. 체력 0 이면 끝. DEPTH 에 닿으면 1페이즈 성공.
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const MAX_HP = 5;
export const DEPTH = 640; // 분화구 속까지의 깊이
export const LEVELS = 5; // 단계 0~4
export const LANE_W = 3.2; // 길 사이 거리
export const X_MAX = LANE_W * 1.35; // 귤봇이 갈 수 있는 끝
export const MOVE_SPEED = 16; // 옆으로 움직이는 빠르기(초당)
export const INV_TIME = 1.3; // 다친 뒤 무적
export const HIT_X = 1.25; // 장애물 가운데에서 옆으로 이만큼 안이면 부딪힘
const START_GAP = 32; // 첫 장애물까지(처음엔 숨 돌릴 틈)
const END_GAP = 22; // 분화구 바로 앞은 비워 둠

export const levelAt = (depth) => Math.min(LEVELS - 1, Math.floor((Math.max(0, depth) / DEPTH) * LEVELS));
export const speedAt = (depth) => 8 + 4.5 * Math.min(1, Math.max(0, depth) / DEPTH); // 8 → 12.5
export const gapFor = (level) => 21 - level * 1.8; // 줄 사이(띄엄띄엄): 21 → 13.8
export const twoChance = (level) => [0, 0.08, 0.15, 0.22, 0.3][level];
export const laneX = (lane) => lane * LANE_W; // lane: -1 왼쪽 · 0 가운데 · 1 오른쪽

// 화산 연기 바람: 깊어질수록 한라산 연기가 더 자주·더 오래 앞을 가림(그동안 장애물이 안 보여 외워야 함).
//   every: 연기가 몰려오는 간격(초), hold: 가리고 있는 시간(초). 0단계는 연기 없음.
export function smokePlan(level) {
  return [null, { every: 7.5, hold: 0.9 }, { every: 6.5, hold: 1.1 }, { every: 5.5, hold: 1.4 }, { every: 4.8, hold: 1.7 }][level];
}

export function makeCourse({ seed = 7 } = {}) {
  const rnd = mulberry32(seed);
  const rows = [];
  let y = START_GAP;
  while (y < DEPTH - END_GAP) {
    const level = levelAt(y);
    const lanes = [-1, 0, 1];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }
    const n = rnd() < twoChance(level) ? 2 : 1;
    const obs = lanes.slice(0, n).sort((a, b) => a - b).map((lane) => ({ lane, kind: rnd() < 0.5 ? 'crater' : 'ghost' }));
    rows.push({ y, obs });
    y += gapFor(level) * (0.85 + rnd() * 0.3);
  }
  return { seed, rows };
}

export function newRun(course) {
  return { depth: 0, x: 0, hp: MAX_HP, inv: 0, next: 0, dead: false, done: false, course };
}

// 한 프레임 진행. move: -1~1(키·화면을 누른 쪽) 또는 { target: x }(기울기 센서가 정한 자리)
// 돌려줌: 일어난 일 목록 ['hit', 'level', 'dead', 'done']
export function step(s, dt, move = 0) {
  const ev = [];
  if (s.dead || s.done) return ev;
  // 옆으로
  if (typeof move === 'object' && move !== null) {
    const d = Math.max(-X_MAX, Math.min(X_MAX, move.target)) - s.x;
    s.x += Math.sign(d) * Math.min(Math.abs(d), MOVE_SPEED * 1.3 * dt);
  } else {
    s.x += move * MOVE_SPEED * dt;
  }
  s.x = Math.max(-X_MAX, Math.min(X_MAX, s.x));
  s.inv = Math.max(0, s.inv - dt);
  // 아래로
  const lv0 = levelAt(s.depth);
  s.depth += speedAt(s.depth) * dt;
  if (levelAt(s.depth) > lv0) ev.push('level');
  // 귤봇 높이를 지나간 줄과 부딪힘 판정
  const rows = s.course.rows;
  while (s.next < rows.length && rows[s.next].y <= s.depth) {
    const row = rows[s.next];
    s.next += 1;
    if (s.inv > 0) continue;
    if (row.obs.some((o) => Math.abs(laneX(o.lane) - s.x) < HIT_X)) {
      s.hp -= 1;
      s.inv = INV_TIME;
      ev.push('hit');
      if (s.hp <= 0) {
        s.hp = 0;
        s.dead = true;
        ev.push('dead');
        return ev;
      }
    }
  }
  if (s.depth >= DEPTH) {
    s.depth = DEPTH;
    s.done = true;
    ev.push('done');
  }
  return ev;
}

// 지금 자리에서 가장 가까운 길(-1·0·1)과 그 x
export const nearestLane = (x) => Math.max(-1, Math.min(1, Math.round(x / LANE_W)));
export const nearestLaneX = (x) => laneX(nearestLane(x));
// 키·화면 한 번 누르기 = 그쪽 옆 길로 한 칸(끝에선 그대로)
export const hopLane = (lane, dir) => Math.max(-1, Math.min(1, lane + Math.sign(dir)));

// 길 옮기기: 한 번에 한 칸만, 옮긴 뒤 HOP_GAP 초는 쉼(기울기를 크게 해도 두 칸씩 휙 넘어가지 않게)
export const HOP_GAP = 0.5;
export const newHopper = () => ({ lane: 0, wait: 0 });
// want 쪽으로 한 칸 옮겼으면 true
export function hopToward(h, want, dt) {
  h.wait = Math.max(0, h.wait - dt);
  if (h.wait > 0 || want === h.lane) return false;
  h.lane = hopLane(h.lane, want - h.lane);
  h.wait = HOP_GAP;
  return true;
}

// 기울기(도, 왼쪽 -) → 귤봇이 갈 자리
export const tiltToX = (deg, full = 22) => Math.max(-1, Math.min(1, deg / full)) * X_MAX;
