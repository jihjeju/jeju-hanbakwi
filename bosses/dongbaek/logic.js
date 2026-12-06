// 「오름을 오르다」(성산일출봉) 규칙. 화면 없이 숫자만 다루는 순수 함수라 tests/ 에서 시험합니다.
//   - 층(lane)마다 발판이 **하나**씩 있고 좌우로 왔다 갔다 합니다(처음엔 오른쪽에서 왼쪽으로).
//   - 귤봇은 서 있는 발판을 타고 같이 움직이고, **위로만** 뜁니다(공중에서는 x 그대로).
//     누르고 있는 시간(최대 1.2초)으로 높이가 5단계로 정해짐. 위층 발판이 머리 위로 올 때 맞춰 뛰기.
//   - 오를 때는 발판을 뚫고 지나가고, 내려올 때 발밑에 발판이 있으면 올라섬(한쪽으로만 막힘).
//     같은 발판에 다시 내려앉아도 괜찮고, 떨어지다 아래층 발판에 걸리면 거기 섬(체력 그대로).
//   - 맨 밑 바닥(0층 흙길)까지 떨어지거나 바다에 빠지면 체력 1 깎이고, 뛰었던 발판 위에서 다시 시작.
//     중간 쉼터 땅(중간 세이브)에 떨어지면 체력 그대로, 거기 섬.
//   - 바다는 귤봇보다 SEA_GAP 아래를 따라 정상까지 계속 차오르고(내려가지 않음), 잠긴(지나간) 발판은 사라짐.
//     떨어지다 바다에 빠지면 체력 1 깎이고 뛰었던 발판에서 다시. 바다에 잠긴 쉼터 땅은 못 붙잡음.
//   - 화면에는 성산일출봉 높이(182m)로 보여 주지만, 실제로는 1000m 만큼 층을 오름(처음 32층 = 182m 기준 → 176층).
//   - 발판: 돌(보통) · 진흙(누른 것보다 한 단계 덜 뜀) · 나무(올라서고 5초 안에 안 뛰면 부서짐)
//   - 층마다 높이 LANE_H. 0층(맨 밑 흙길), 쉼터 층, 맨 위(정상)는 움직이지 않는 넓은 땅.
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const LANE_H = 1.8; // 층 사이 높이
export const GRAVITY = 30;
export const MAX_CHARGE = 1.2; // 최대 누르는 시간(초). 게이지가 빠르게 참
export const LEVELS = 5; // 점프 힘 단계
export const STEP = MAX_CHARGE / LEVELS; // 한 단계 = 0.24초
export const APEX_PAD = 0.55; // 목표 층보다 이만큼 더 높이 솟음(내려오며 올라서게)
export const FOOT = 0.25; // 발판 끝에서 이만큼은 걸쳐도 서 있음
export const SEGMENTS = 5; // 발판을 5칸으로 나눠, 내려앉은 칸 가운데에 섬
export const WOOD_TIME = 3; // 나무 발판이 버티는 시간
export const WOOD_BACK = 3; // 부서진 나무 발판이 다시 생기기까지
export const MAX_FALL = 26; // 떨어지는 가장 빠른 속도
export const SEA_GAP = 6; // 바다는 귤봇보다 이만큼 아래를 따라 차오름. 바다에 잠긴 발판은 사라짐
export const MAX_HP = 10;
export const HEIGHT_M = 182; // 성산일출봉 높이(화면에 m 로 보여 줌)

// 구간: 흙길 평지 → 바다가 보이는 돌 절벽 계단 → 정상
// 32층 = 182m 기준으로 1000m = 176층. 화면에는 182m 로 줄여 보여 줌
export const REAL_M = 1000;
export const SECTIONS = [
  { name: 'path', from: 0, to: 66 }, // 0층 흙길 ~ 66층
  { name: 'cliff', from: 66, to: 132 }, // 돌 절벽 사이 계단 ~ 132층
  { name: 'peak', from: 132, to: 176 }, // 정상까지
];
export const TOP = SECTIONS[SECTIONS.length - 1].to; // 정상 층
export const LEDGE_EVERY = 44; // 이만큼마다 움직이지 않는 넓은 쉼터 땅(중간 세이브)
export const LEDGES = Array.from({ length: TOP / LEDGE_EVERY + 1 }, (_, k) => k * LEDGE_EVERY);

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
//   올라갈수록 조금씩 어려워짐(층마다 이어서): 빨라지고, 좁아지고, 멀리 오가고, 진흙·나무가 늘어남
//   difficultyAt(층) → { speed, w, range, mud, wood }  (각 값의 가운데. 층마다 조금씩 흔들림)
const EASY = { speed: 1.5, w: 4.0, range: 4.0, mud: 0.15, wood: 0 };
const HARD = { speed: 3.0, w: 2.5, range: 6.5, mud: 0.3, wood: 0.4 };
const lerp = (a, b, k) => a + (b - a) * k;
export function difficultyAt(i) {
  const k = Math.min(1, Math.max(0, i / TOP));
  const e = k * (0.6 + 0.4 * k); // 처음엔 천천히, 위로 갈수록 조금 더 빨리 어려워짐
  const d = {};
  for (const key of Object.keys(EASY)) d[key] = lerp(EASY[key], HARD[key], e);
  if (sectionAt(i) === 'path') d.wood = 0; // 흙길엔 나무 발판 없음
  else d.wood = Math.max(0.12, d.wood);
  return d;
}
export function makeLevel({ seed = 5 } = {}) {
  const rnd = mulberry32(seed);
  const jitter = (v, amt) => v * (1 + (rnd() - 0.5) * 2 * amt);
  const lanes = [];
  for (let i = 0; i <= TOP; i++) {
    const y = i * LANE_H;
    if (LEDGES.includes(i)) {
      lanes.push({ i, y, ledge: true, speed: 0, range: 0, plats: [] });
      continue;
    }
    const d = difficultyAt(i);
    const speed = +jitter(d.speed, 0.12).toFixed(2);
    const range = +Math.min(7, jitter(d.range, 0.1)).toFixed(2);
    const w = +jitter(d.w, 0.08).toFixed(2);
    const r = rnd();
    const kind = r < d.wood ? 'wood' : r < d.wood + d.mud ? 'mud' : 'stone';
    const base = +(rnd() * 4 * range).toFixed(2);
    lanes.push({ i, y, ledge: false, speed, range, plats: [{ base, w, kind }] });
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
    off: 0, // 발판 가운데에서 선 자리까지(5칸 중 한 칸의 가운데)
    lane: 0, plat: -1, // 서 있는 곳(층, 발판 번호 / 쉼터 땅이면 -1)
    from: { lane: 0, plat: -1 }, // 뛰었던(마지막으로 서 있던) 곳 → 떨어지면 여기서 다시
    charge: 0, charging: false,
    standT: 0, // 지금 발판에 서 있은 시간(나무 발판용)
    hp: MAX_HP, best: 0, dead: false, finished: false,
    sea: -SEA_GAP, // 바다 높이(올라갈 때만 따라 올라옴)
    broken: new Map(), // 부서진 나무 발판: 층 번호 → 부서진 시각. WOOD_BACK 초 뒤(또는 그 발판에서 다시 시작하면) 다시 생김
  };
}

export function isBroken(s, lv, laneI, t = s.t) {
  return s.broken.has(laneI) && t - s.broken.get(laneI) < WOOD_BACK;
}
// 다시 생긴 지 얼마나 됐는지(0 → 1, 화면에서 톡 튀어나오게). 부서진 적 없으면 1
export function woodBack(s, laneI, t = s.t) {
  if (!s.broken.has(laneI)) return 1;
  return Math.min(1, Math.max(0, (t - s.broken.get(laneI) - WOOD_BACK) / 0.3));
}
// 귤봇(x) 밑에 있는 발판 번호(없으면 null, 쉼터 땅이면 -1)
export function platUnder(s, lv, laneI, t = s.t) {
  const lane = lv.lanes[laneI];
  if (lane.ledge) return -1; // 쉼터 땅(중간 세이브)은 바다에 잠겨도 그대로
  if (lane.y < s.sea) return null; // 바다에 잠긴 발판은 사라짐
  for (let k = 0; k < lane.plats.length; k++) {
    const p = lane.plats[k];
    if (Math.abs(platX(lane, p, t) - s.x) <= p.w / 2 + FOOT && !isBroken(s, lv, laneI)) return k;
  }
  return null;
}
// 발판을 SEGMENTS 칸으로 나눴을 때 x 가 닿은 칸의 가운데(발판 가운데 기준 거리). 끝에 걸치면 끝 칸
export function segmentOffset(lane, p, t, x) {
  const seg = p.w / SEGMENTS;
  const half = (SEGMENTS - 1) / 2;
  const idx = Math.max(-half, Math.min(half, Math.round((x - platX(lane, p, t)) / seg)));
  return idx * seg;
}
// 바다는 귤봇을 따라 계속 올라옴(뛰는 동안에도). 내려가지는 않고, 뛰었던 발판은 잠기지 않게 그 바로 아래까지만
export function raiseSea(s, lv) {
  s.sea = Math.max(s.sea, Math.min(s.y - SEA_GAP, lv.lanes[s.from.lane].y - 0.5));
}
export function standingKind(s, lv) {
  if (s.plat < 0) return 'ground';
  return lv.lanes[s.lane].plats[s.plat].kind;
}

// input: { held: 점프 버튼을 누르고 있음 }
// 돌려주는 값: 일어난 일 ['charge:<단계>','jump','land','drop','mud','crack','break','fall','splash','respawn','dead','finish']
//   land: 올라섬(아래층이면 drop 도 같이) · fall: 맨 밑 바닥(0층)까지 떨어져 체력 1 · splash: 바다에 빠짐(fall 도 같이: 체력 1, 뛰었던 발판에서 다시)
export function stepClimb(s, input, dt, lv) {
  const ev = [];
  if (s.dead || s.finished) return ev;
  s.t += dt;
  const t = s.t;

  if (!s.air) {
    // 발판을 타고 같이 움직임. 나무는 3초가 지나면 부서짐(3초 뒤 다시 생김)
    if (s.plat >= 0) {
      const lane = lv.lanes[s.lane];
      const p = lane.plats[s.plat];
      s.x = platX(lane, p, t) + s.off;
      s.standT += dt;
      if (p.kind === 'wood') {
        const before = s.standT - dt;
        if (before < WOOD_TIME - 2 && s.standT >= WOOD_TIME - 2) ev.push('crack');
        if (s.standT >= WOOD_TIME) {
          s.broken.set(s.lane, t);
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
        const lanes = standingKind(s, lv) === 'mud' ? Math.max(1, level - 1) : level; // 진흙은 한 단계 덜(적어도 한 층)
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
    s.vy = Math.max(-MAX_FALL, s.vy - GRAVITY * dt);
    s.y += s.vy * dt;
    // 내려오는 중이면 지나친 층 중 가장 높은 곳의 발판(또는 쉼터 땅)에 올라섬
    if (s.vy < 0) {
      const hi = Math.min(TOP, Math.floor(y0 / LANE_H + 1e-6));
      for (let i = hi; i >= 0 && i * LANE_H >= s.y; i--) {
        const k = platUnder(s, lv, i);
        if (k === null) continue;
        // 맨 밑 바닥(0층)에 떨어짐 → 체력 1, 뛰었던 발판에서 다시(중간 쉼터 땅은 그냥 올라섬)
        if (i === 0 && s.from.lane > 0) {
          s.y = i * LANE_H;
          s.hp -= 1;
          ev.push('fall');
          if (s.hp <= 0) {
            s.dead = true;
            s.air = false;
            s.vy = 0;
            ev.push('dead');
            return ev;
          }
          respawn(s, lv);
          ev.push('respawn');
          break;
        }
        if (i < s.from.lane) ev.push('drop');
        s.y = i * LANE_H;
        s.vy = 0;
        s.air = false;
        s.lane = i;
        s.plat = k;
        s.off = k >= 0 ? segmentOffset(lv.lanes[i], lv.lanes[i].plats[k], s.t, s.x) : 0;
        if (k >= 0) s.x = platX(lv.lanes[i], lv.lanes[i].plats[k], s.t) + s.off;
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
    // 바다 아래로 떨어짐(잠긴 발판·쉼터 땅은 못 붙잡음) → 풍덩, 체력 1, 뛰었던 발판(바다가 안 잠그는 마지막 발판)에서 다시
    if (s.air && s.vy < 0 && s.y < s.sea) {
      s.y = s.sea;
      s.splashAt = { x: s.x, y: s.sea }; // 빠진 자리(물보라 연출용)
      ev.push('splash');
      s.hp -= 1;
      ev.push('fall');
      if (s.hp <= 0) {
        s.dead = true;
        s.air = false;
        s.vy = 0;
        ev.push('dead');
        return ev;
      }
      respawn(s, lv);
      ev.push('respawn');
    }
  }
  raiseSea(s, lv);
  return ev;
}

// 뛰었던 발판 위로 되돌림(그 발판이 지금 있는 자리로). 부서졌으면 바로 다시 멀쩡하게
export function respawn(s, lv) {
  const { lane: li, plat: k } = s.from;
  const lane = lv.lanes[li];
  if (k >= 0) {
    s.broken.delete(li);
    s.off = 0; // 다시 할 땐 발판 가운데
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
