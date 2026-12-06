// 「오름을 오르다」(성산일출봉) 규칙. 화면 없이 숫자만 다루는 순수 함수라 tests/ 에서 시험합니다.
//   - 층(lane)마다 발판이 **하나**씩 있고 좌우로 왔다 갔다 합니다(처음엔 오른쪽에서 왼쪽으로).
//   - 귤봇은 서 있는 발판을 타고 같이 움직이고, **위로만** 뜁니다(공중에서는 x 그대로).
//     누르고 있는 시간(최대 3초)으로 높이가 5단계로 정해짐. 위층 발판이 머리 위로 올 때 맞춰 뛰기.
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
// 돌려주는 값: { lanes: [{ i, y, ledge, speed, range, plats: [{ base, w, kind:'stone'|'mud'|'wood' }] }] }
//   층마다 발판 하나(plats[0]). -range ~ +range 사이를 speed 로 왔다 갔다(base 는 처음 자리)
const MIX = {
  path: { stone: 0.8, mud: 0.2, wood: 0, speed: [1.5, 2.0], w: [3.4, 4.0], range: [4, 5] },
  cliff: { stone: 0.5, mud: 0.25, wood: 0.25, speed: [1.9, 2.5], w: [3.0, 3.5], range: [5, 6] },
  peak: { stone: 0.4, mud: 0.25, wood: 0.35, speed: [2.3, 2.9], w: [2.6, 3.1], range: [5.5, 6.5] },
};
export function makeLevel({ seed = 5 } = {}) {
  const rnd = mulberry32(seed);
  const between = ([a, b]) => a + (b - a) * rnd();
  const lanes = [];
  for (let i = 0; i <= TOP; i++) {
    const y = i * LANE_H;
    if (LEDGES.includes(i)) {
      lanes.push({ i, y, ledge: true, speed: 0, range: 0, plats: [] });
      continue;
    }
    const mix = MIX[sectionAt(i)];
    const speed = +between(mix.speed).toFixed(2);
    const range = +between(mix.range).toFixed(2);
    const r = rnd();
    const kind = r < mix.stone ? 'stone' : r < mix.stone + mix.mud ? 'mud' : 'wood';
    const base = +(rnd() * 4 * range).toFixed(2);
    lanes.push({ i, y, ledge: false, speed, range, plats: [{ base, w: +between(mix.w).toFixed(2), kind }] });
  }
  return { lanes };
}

// 왔다 갔다: u 가 늘면 +range 에서 -range 로(왼쪽으로) 갔다가 다시 오른쪽으로
export function platX(lane, p, t) {
  const R = lane.range ?? 0;
  if (R <= 0) return p.x ?? 0;
  const P = 4 * R;
  const u = ((((p.base + lane.speed * t) % P) + P) % P);
  return u < 2 * R ? R - u : u - 3 * R;
}
// 발판이 움직이는 방향(-1 왼쪽, +1 오른쪽, 0 멈춤)
export function platDir(lane, p, t) {
  const R = lane.range ?? 0;
  if (R <= 0 || !lane.speed) return 0;
  const P = 4 * R;
  const u = ((((p.base + lane.speed * t) % P) + P) % P);
  return u < 2 * R ? -1 : 1;
}

// ── 한 프레임 ────────────────────────────────────────
export function newClimber(lv) {
  return {
    t: 0, x: 0, y: 0, vy: 0, air: false,
    lane: 0, plat: -1, // 서 있는 곳(층, 발판 번호 / 쉼터 땅이면 -1)
    from: { lane: 0, plat: -1 }, // 뛰었던(마지막으로 서 있던) 곳 → 떨어지면 여기서 다시
    charge: 0, charging: false,
    standT: 0, // 지금 발판에 서 있은 시간(나무 발판용)
    hp: MAX_HP, best: 0, dead: false, finished: false,
    broken: new Set(), // 부서진 나무 발판(층 번호). 그 발판에서 다시 시작하면 멀쩡해짐
  };
}

export function isBroken(s, lv, laneI) {
  return s.broken.has(laneI);
}
// 귤봇(x) 밑에 있는 발판 번호(없으면 null, 쉼터 땅이면 -1)
export function platUnder(s, lv, laneI, t = s.t) {
  const lane = lv.lanes[laneI];
  if (lane.ledge) return -1;
  for (let k = 0; k < lane.plats.length; k++) {
    const p = lane.plats[k];
    if (Math.abs(platX(lane, p, t) - s.x) <= p.w / 2 + FOOT && !isBroken(s, lv, laneI)) return k;
  }
  return null;
}
export function standingKind(s, lv) {
  if (s.plat < 0) return 'ground';
  return lv.lanes[s.lane].plats[s.plat].kind;
}

// input: { held: 점프 버튼을 누르고 있음 }
// 돌려주는 값: 일어난 일 ['charge:<단계>','jump','land','mud','crack','break','fall','respawn','dead','finish']
export function stepClimb(s, input, dt, lv) {
  const ev = [];
  if (s.dead || s.finished) return ev;
  s.t += dt;
  const t = s.t;

  if (!s.air) {
    // 발판을 타고 같이 움직임. 나무는 5초가 지나면 부서짐
    if (s.plat >= 0) {
      const lane = lv.lanes[s.lane];
      const p = lane.plats[s.plat];
      s.x = platX(lane, p, t);
      s.standT += dt;
      if (p.kind === 'wood') {
        const before = s.standT - dt;
        if (before < WOOD_TIME - 2 && s.standT >= WOOD_TIME - 2) ev.push('crack');
        if (s.standT >= WOOD_TIME) {
          s.broken.add(s.lane);
          ev.push('break');
          s.air = true;
          s.vy = 0;
        }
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

// 뛰었던 발판 위로 되돌림(그 발판이 지금 있는 자리로). 부서졌으면 다시 멀쩡하게
export function respawn(s, lv) {
  const { lane: li, plat: k } = s.from;
  const lane = lv.lanes[li];
  if (k >= 0) {
    s.broken.delete(li);
    s.x = platX(lane, lane.plats[k], s.t);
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
