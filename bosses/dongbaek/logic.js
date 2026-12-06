// 「오름을 오르다」(성산일출봉) 규칙. 화면 없이 숫자만 다루는 순수 함수라 tests/ 에서 시험합니다.
//   - 귤봇은 화면 가운데(x = 0)에 있고 **위로만** 뜁니다. 누르고 있는 시간(최대 3초)으로 높이가 5단계로 정해짐.
//   - 발판은 층(lane)마다 오른쪽에서 왼쪽으로 흘러갑니다. 서 있는 발판이 밑에서 빠져나가면 떨어짐.
//   - 오를 때는 발판을 뚫고 지나가고, 내려올 때 발밑에 발판이 있으면 올라섬(한쪽으로만 막힘).
//   - 뛰었던 발판보다 아래로 떨어지면 체력 1 깎이고, 뛰었던 발판 위에서 다시 시작.
//   - 발판: 돌(보통) · 진흙(누른 것보다 한 단계 덜 뜀) · 나무(올라서고 5초 안에 안 뛰면 부서짐)
//   - 층마다 높이 LANE_H. 0층(맨 밑 흙길), 쉼터 층, 맨 위(정상)는 움직이지 않는 넓은 땅.
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const LANE_H = 1.8; // 층 사이 높이
export const GRAVITY = 30;
export const MAX_CHARGE = 3; // 최대 누르는 시간(초)
export const LEVELS = 5; // 점프 힘 단계
export const STEP = MAX_CHARGE / LEVELS; // 한 단계 = 0.6초
export const APEX_PAD = 0.55; // 목표 층보다 이만큼 더 높이 솟음(내려오며 올라서게)
export const FOOT = 0.25; // 발판 끝에서 이만큼은 걸쳐도 서 있음
export const WOOD_TIME = 5; // 나무 발판이 버티는 시간
export const FALL_DEPTH = 1.4; // 뛰었던 발판보다 이만큼 아래로 내려가면 떨어진 것
export const WRAP = 26; // 발판이 한 바퀴 도는 폭(-13 ~ 13). 화면 밖에서 오른쪽으로 돌아옴
export const MAX_HP = 10;
export const HEIGHT_M = 182; // 성산일출봉 높이(화면에 m 로 보여 줌)

// 구간: 흙길 평지 → 바다가 보이는 돌 절벽 계단 → 정상
export const SECTIONS = [
  { name: 'path', from: 0, to: 10 }, // 0층 흙길 ~ 10층 쉼터
  { name: 'cliff', from: 10, to: 22 }, // 돌 절벽 사이 계단 ~ 22층 쉼터
  { name: 'peak', from: 22, to: 32 }, // 정상까지
];
export const TOP = SECTIONS[SECTIONS.length - 1].to; // 정상 층
export const LEDGES = [0, 10, 22, TOP]; // 움직이지 않는 넓은 땅

export function sectionAt(lane) {
  for (const sec of SECTIONS) if (lane < sec.to) return sec.name;
  return 'peak';
}

// 누른 시간 → 1~5단계
export function chargeLevel(c) {
  return Math.max(1, Math.min(LEVELS, 1 + Math.floor(Math.max(0, c) / STEP + 1e-9)));
}
// n층 위까지 닿는 처음 속도(0층 = 제자리 깡충)
export function jumpV(lanes) {
  return Math.sqrt(2 * GRAVITY * (Math.max(0, lanes) * LANE_H + APEX_PAD));
}

// ── 코스 만들기 ──────────────────────────────────────
// 돌려주는 값: { lanes: [{ i, y, ledge, speed, plats: [{ base, w, kind:'stone'|'mud'|'wood' }] }] }
//   발판 x(t) = wrap(base + shift - speed × t)  (speed > 0 → 오른쪽에서 왼쪽으로)
// 힘을 다 모으는 데 3초 걸리므로 발판이 느긋하게 지나가야 함(가운데 서면 2~3초 버팀)
const MIX = {
  path: { stone: 0.8, mud: 0.2, wood: 0, speed: [0.7, 1.0], w: [3.4, 4.2], n: 4 },
  cliff: { stone: 0.5, mud: 0.25, wood: 0.25, speed: [0.9, 1.25], w: [3.0, 3.6], n: 4 },
  peak: { stone: 0.4, mud: 0.25, wood: 0.35, speed: [1.1, 1.45], w: [2.6, 3.2], n: 4 },
};
export function makeLevel({ seed = 5 } = {}) {
  const rnd = mulberry32(seed);
  const between = ([a, b]) => a + (b - a) * rnd();
  const lanes = [];
  for (let i = 0; i <= TOP; i++) {
    const y = i * LANE_H;
    if (LEDGES.includes(i)) {
      lanes.push({ i, y, ledge: true, speed: 0, plats: [] });
      continue;
    }
    const mix = MIX[sectionAt(i)];
    const speed = +between(mix.speed).toFixed(2);
    const n = mix.n;
    const off = rnd() * WRAP;
    const plats = [];
    for (let k = 0; k < n; k++) {
      const r = rnd();
      const kind = r < mix.stone ? 'stone' : r < mix.stone + mix.mud ? 'mud' : 'wood';
      const base = +(off + (k * WRAP) / n + (rnd() - 0.5) * 1.2).toFixed(2);
      plats.push({ base, w: +between(mix.w).toFixed(2), kind });
    }
    lanes.push({ i, y, ledge: false, speed, plats });
  }
  return { lanes };
}

const wrap = (x) => ((((x + WRAP / 2) % WRAP) + WRAP) % WRAP) - WRAP / 2;
export function platX(lane, p, t, shift = 0) {
  return wrap(p.base + shift - lane.speed * t);
}
// 한 바퀴 돌 때마다 바뀌는 번호(부서진 나무는 화면 밖을 돌아 다시 나오면 멀쩡해짐)
function cycle(lane, p, t, shift) {
  return Math.floor((p.base + shift - lane.speed * t + WRAP / 2) / WRAP);
}

// ── 한 프레임 ────────────────────────────────────────
export function newClimber(lv) {
  return {
    t: 0, y: 0, vy: 0, air: false,
    lane: 0, plat: -1, // 서 있는 곳(층, 발판 번호 / 쉼터 땅이면 -1)
    from: { lane: 0, plat: -1 }, // 뛰었던(마지막으로 서 있던) 곳 → 떨어지면 여기서 다시
    charge: 0, charging: false,
    standT: 0, // 지금 발판에 서 있은 시간(나무 발판용)
    hp: MAX_HP, best: 0, dead: false, finished: false,
    shift: lv.lanes.map(() => 0), // 다시 시작할 때 발판을 귤봇 밑으로 옮긴 만큼
    broken: new Map(), // '층:번호' → 부서진 바퀴 번호
  };
}

const key = (lane, idx) => `${lane}:${idx}`;
export function isBroken(s, lv, laneI, idx, t = s.t) {
  const lane = lv.lanes[laneI];
  const b = s.broken.get(key(laneI, idx));
  return b !== undefined && b === cycle(lane, lane.plats[idx], t, s.shift[laneI]);
}
// x = 0 밑에 있는 발판 번호(없으면 null, 쉼터 땅이면 -1)
export function platUnder(s, lv, laneI, t = s.t) {
  const lane = lv.lanes[laneI];
  if (lane.ledge) return -1;
  for (let k = 0; k < lane.plats.length; k++) {
    const p = lane.plats[k];
    if (Math.abs(platX(lane, p, t, s.shift[laneI])) <= p.w / 2 + FOOT && !isBroken(s, lv, laneI, k, t)) return k;
  }
  return null;
}
export function standingKind(s, lv) {
  if (s.plat < 0) return 'ground';
  return lv.lanes[s.lane].plats[s.plat].kind;
}

// input: { held: 점프 버튼을 누르고 있음 }
// 돌려주는 값: 일어난 일 ['charge:<단계>','jump','land','mud','slip','crack','break','fall','respawn','dead','finish']
export function stepClimb(s, input, dt, lv) {
  const ev = [];
  if (s.dead || s.finished) return ev;
  s.t += dt;
  const t = s.t;

  if (!s.air) {
    // 발밑이 빠져나갔거나 나무가 부서졌나
    if (s.plat >= 0) {
      const lane = lv.lanes[s.lane];
      const p = lane.plats[s.plat];
      s.standT += dt;
      if (p.kind === 'wood') {
        const before = s.standT - dt;
        if (before < WOOD_TIME - 2 && s.standT >= WOOD_TIME - 2) ev.push('crack');
        if (s.standT >= WOOD_TIME) {
          s.broken.set(key(s.lane, s.plat), cycle(lane, p, t, s.shift[s.lane]));
          ev.push('break');
          s.air = true;
          s.vy = 0;
        }
      }
      if (!s.air && Math.abs(platX(lane, p, t, s.shift[s.lane])) > p.w / 2 + FOOT) {
        ev.push('slip');
        s.air = true;
        s.vy = 0;
      }
      if (s.air) { s.charging = false; s.charge = 0; }
    }
    // 누르는 동안 힘 모으기 → 떼면 위로 점프
    if (!s.air) {
      if (input.held) {
        const before = s.charging ? chargeLevel(s.charge) : 0;
        s.charging = true;
        s.charge = Math.min(MAX_CHARGE, s.charge + dt);
        const lvNow = chargeLevel(s.charge);
        if (lvNow > before) ev.push(`charge:${lvNow}`);
      } else if (s.charging) {
        const level = chargeLevel(s.charge);
        const lanes = standingKind(s, lv) === 'mud' ? level - 1 : level; // 진흙은 한 단계 덜
        if (standingKind(s, lv) === 'mud') ev.push('mud');
        s.vy = jumpV(lanes);
        s.air = true;
        s.charging = false;
        s.charge = 0;
        ev.push('jump');
      }
    }
    if (s.air) s.from = { lane: s.lane, plat: s.plat };
  }

  if (s.air) {
    const y0 = s.y;
    s.vy -= GRAVITY * dt;
    s.y += s.vy * dt;
    // 내려오는 중이면 지나친 층 중 가장 높은 곳의 발판에 올라섬
    if (s.vy < 0) {
      const hi = Math.min(TOP, Math.floor(y0 / LANE_H + 1e-6));
      for (let i = hi; i >= 0 && i * LANE_H >= s.y; i--) {
        const k = platUnder(s, lv, i);
        if (k === null) continue;
        s.y = i * LANE_H;
        s.vy = 0;
        s.air = false;
        s.lane = i;
        s.plat = k;
        s.standT = 0;
        s.from = { lane: i, plat: k };
        s.best = Math.max(s.best, i);
        ev.push('land');
        if (i === TOP) {
          s.finished = true;
          ev.push('finish');
        }
        break;
      }
    }
    // 뛰었던 발판보다 아래로 떨어짐 → 체력 1, 뛰었던 발판에서 다시
    if (s.air && s.y < lv.lanes[s.from.lane].y - FALL_DEPTH) {
      s.hp -= 1;
      ev.push('fall');
      if (s.hp <= 0) {
        s.dead = true;
        ev.push('dead');
        return ev;
      }
      respawn(s, lv);
      ev.push('respawn');
    }
  }
  return ev;
}

// 뛰었던 발판 위로 되돌림: 그 발판이 귤봇 밑(x = 0)에 오도록 그 층을 옮기고, 부서졌으면 다시 멀쩡하게
export function respawn(s, lv) {
  const { lane: li, plat: k } = s.from;
  const lane = lv.lanes[li];
  if (k >= 0) {
    const p = lane.plats[k];
    s.shift[li] += -platX(lane, p, s.t, s.shift[li]);
    s.broken.delete(key(li, k));
  }
  s.lane = li;
  s.plat = k;
  s.y = lane.y;
  s.vy = 0;
  s.air = false;
  s.standT = 0;
  s.charging = false;
  s.charge = 0;
}

export const heightM = (y) => Math.round((Math.max(0, y) / (TOP * LANE_H)) * HEIGHT_M);
