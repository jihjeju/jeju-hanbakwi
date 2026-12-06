// 「용암을 피해라」(만장굴) 횡스크롤 런 게임의 규칙. 화면 없이 숫자만 다루는 순수 함수라 tests/ 에서 시험합니다.
//   - 귤봇은 +x(화면 오른쪽)로 저절로 달리고, 플레이어는 점프(한 번)와 슬라이드만 합니다.
//   - 단위: 블록 한 칸 = 1m. 바닥 윗면이 y = 0, 천장 아랫면이 y = CEIL.
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

// 동굴 끝까지 실제 거리(블록 칸 수). 보통 속도로 달리면 약 60초.
export const LENGTH = 596;
// 화면에 보여 주는 거리: 끝이 7416 M (블록 한 칸 ≈ 12.4 M)
export const DISPLAY_LENGTH = 7416;
export const displayDist = (x, length = LENGTH) => Math.round((Math.min(Math.max(x, 0), length) / length) * DISPLAY_LENGTH);
export const MAX_HP = 5;
export const CEIL = 7;
export const GRAVITY = 34;
export const JUMP_V = 12; // 한 번 점프: 약 2.1m 높이, 0.7초
export const RESCUE_V = 15; // 용암에 빠지면 튀어 오름
export const COYOTE = 0.1; // 발판에서 막 떨어진 뒤에도 점프를 받아 주는 시간
export const JUMP_BUFFER = 0.12; // 땅에 닿기 직전에 누른 점프를 기억하는 시간
export const SLIDE_MIN = 0.45; // 슬라이드를 톡 눌러도 이만큼은 유지
export const INVINCIBLE = 1.5; // 맞은 뒤 무적 시간
export const SHIELD_EVERY = 100; // 감귤을 이만큼 모을 때마다 쉴드(한 번 막아 줌, 하나만 가짐)
export const HALF_W = 0.28; // 귤봇 판정 반너비
export const STAND_H = 1.15; // 서 있을 때 판정 키
export const SLIDE_H = 0.55; // 슬라이드할 때 판정 키
export const HANG_Y = 1.0; // 천장에 매달린 블록의 아랫면 높이(서 있으면 부딪힘, 슬라이드로 통과)
export const PLATFORM_Y = 1.8; // 공중 발판 높이(한 번 점프로 올라감)

// 달리기 속도(칸/초): 처음 7 → 끝 가까이 13
export function speedAt(x, length = LENGTH) {
  const k = Math.min(1, Math.max(0, x / (length * 0.9)));
  return 7 + 6 * k;
}

// ── 코스 만들기 ──────────────────────────────────────
// 돌려주는 값(모두 x 순서대로):
//   pits:       [{ x0, x1 }]           용암 구덩이(바닥 없음)
//   blocks:     [{ x0, x1, h }]        땅 위 블록(점프로 넘기, h=1)
//   hangs:      [{ x0, x1 }]           천장에 매달린 블록(아랫면 HANG_Y) → 슬라이드
//   platforms:  [{ x0, x1, y }]        공중 발판(위에서만 착지)
//   tangerines: [{ x, y }]             감귤(점수)
export function makeCourse({ seed = 7, length = LENGTH } = {}) {
  const rng = mulberry32(seed);
  const c = { length, pits: [], blocks: [], hangs: [], platforms: [], tangerines: [] };
  const arc = (cx, peak = 1.6, n = 5, half = 2.2) => {
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      c.tangerines.push({ x: cx + u * half, y: 0.6 + peak * (1 - u * u) });
    }
  };
  const row = (x0, x1, y = 0.6) => {
    for (let x = x0; x <= x1; x += 1.2) c.tangerines.push({ x, y });
  };
  const pick = (weights) => {
    const total = weights.reduce((s, [, w]) => s + w, 0);
    let r = rng() * total;
    for (const [name, w] of weights) if ((r -= w) <= 0) return name;
    return weights[0][0];
  };

  let x = 26; // 처음 몇 초는 장애물 없이 달리기
  const END = length - 26; // 출구 앞도 비워 둠
  let last = '';
  while (x < END) {
    const v = speedAt(x, length);
    const k = x / length; // 난이도 0 → 1
    const type = pick([
      ['block', 3],
      ['pit', 3],
      ['hang', 2.5],
      ['tall', 0.4 + 1.6 * k], // 예전 두 칸 블록 자리(지금은 한 칸, 코스 모양을 그대로 두려고 남김)
      ['platform', 1.4],
      ['double', 0.3 + 1.8 * k],
    ].filter(([n]) => n !== last || n === 'block'));
    last = type;
    let end = x;
    if (type === 'block') {
      const w = rng() < 0.3 + 0.3 * k ? 2 : 1;
      c.blocks.push({ x0: x, x1: x + w, h: 1 });
      arc(x + w / 2);
      end = x + w;
    } else if (type === 'tall') {
      c.blocks.push({ x0: x, x1: x + 1, h: 1 });
      arc(x + 0.5);
      end = x + 1;
    } else if (type === 'pit') {
      // 한 번 점프로 넉넉히 넘는 폭(가장 느릴 때도 체공 거리의 60% 이하)
      const maxW = Math.min(4, Math.floor(v * 0.7 * 0.6));
      const w = 2 + Math.floor(rng() * (maxW - 1));
      c.pits.push({ x0: x, x1: x + w });
      arc(x + w / 2, 1.8);
      end = x + w;
    } else if (type === 'hang') {
      const w = 1 + Math.floor(rng() * (2 + 2 * k));
      c.hangs.push({ x0: x, x1: x + w });
      row(x - 0.6, x + w + 0.6, 0.4);
      end = x + w;
    } else if (type === 'platform') {
      const w = 5 + Math.floor(rng() * 4);
      c.platforms.push({ x0: x, x1: x + w, y: PLATFORM_Y });
      row(x + 0.6, x + w - 0.6, PLATFORM_Y + 0.6);
      // 뒤쪽 절반부터는 발판 아래가 용암(발판을 타고 건너야 함)
      if (k > 0.3) c.pits.push({ x0: x + 1, x1: x + w - 1 });
      end = x + w;
    } else if (type === 'double') {
      // 블록 두 개를 연달아(착지하고 바로 다시 점프)
      const gap = Math.round(v * 0.55) + 2;
      c.blocks.push({ x0: x, x1: x + 1, h: 1 });
      c.blocks.push({ x0: x + 1 + gap, x1: x + 2 + gap, h: 1 });
      arc(x + 0.5, 1.4, 3, 1.4);
      arc(x + 1.5 + gap, 1.4, 3, 1.4);
      end = x + 2 + gap;
    }
    // 다음 장애물까지: 반응할 시간(뒤로 갈수록 짧게) × 속도
    const gapT = (0.75 + rng() * 0.6) * (1.15 - 0.35 * k);
    const gap = Math.max(6, Math.round(v * gapT + 3));
    if (gap > 9 && rng() < 0.5) row(end + 2.5, end + gap - 2.5);
    x = end + gap;
  }
  for (const list of Object.values(c)) if (Array.isArray(list)) list.sort((p, q) => (p.x0 ?? p.x) - (q.x0 ?? q.x));
  return c;
}

// 바닥이 비어 있는(구덩이 위) 곳인지. 귤봇 몸 가운데 기준, 가장자리는 살짝 봐줌.
export function inPit(c, x) {
  for (const p of c.pits) {
    if (p.x0 > x) break;
    if (x > p.x0 + 0.15 && x < p.x1 - 0.15) return true;
  }
  return false;
}

// 지금 서 있을 수 있는 면의 높이들 중, feetY 바로 아래(또는 같은) 것. 없으면 null.
export function supportBelow(c, x, feetY) {
  let best = null;
  if (!inPit(c, x) && feetY >= -0.001) best = 0;
  for (const p of c.platforms) {
    if (p.x0 - 0.2 > x) break;
    if (x <= p.x1 + 0.2 && feetY >= p.y - 0.001 && (best === null || p.y > best)) best = p.y;
  }
  return best;
}

// 두 상자가 겹치는지(x 구간, y 구간)
export function overlap(ax0, ax1, ay0, ay1, bx0, bx1, by0, by1) {
  return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0;
}

// 귤봇 판정 상자에 닿은 장애물(없으면 null)
export function hitObstacle(c, s) {
  const h = s.sliding ? SLIDE_H : STAND_H;
  const x0 = s.x - HALF_W;
  const x1 = s.x + HALF_W;
  for (const b of c.blocks) {
    if (b.x0 > x1) break;
    if (overlap(x0, x1, s.y, s.y + h, b.x0, b.x1, 0, b.h)) return b;
  }
  for (const g of c.hangs) {
    if (g.x0 > x1) break;
    if (overlap(x0, x1, s.y, s.y + h, g.x0, g.x1, HANG_Y, CEIL)) return g;
  }
  return null;
}

export function newRunner() {
  return {
    x: 2, y: 0, vy: 0, grounded: true, jumps: 0, coyote: 0, buffer: 0, slideT: 0, sliding: false,
    inv: 0, slow: 0, hp: MAX_HP, shield: false, tangerines: 0, got: new Set(), finished: false, dead: false,
  };
}

// 한 프레임 진행. input: { jump: 이번에 누름, slide: 이번에 누름, slideHeld: 누르고 있음 }
// 돌려주는 값: 일어난 일 목록 ['jump','land','slideStart','hurt','shield','shieldBreak','fall','pickup','dead','finish']
export function stepRunner(s, input, dt, c) {
  const ev = [];
  if (s.dead || s.finished) return ev;
  s.inv = Math.max(0, s.inv - dt);
  s.slow = Math.max(0, s.slow - dt);
  const v = speedAt(s.x, c.length) * (s.slow > 0 ? 0.65 : 1);
  s.x += v * dt;

  // 점프(미리 누른 것도 잠깐 기억). 공중에서는 다시 뛸 수 없음
  s.buffer = input.jump ? JUMP_BUFFER : Math.max(0, s.buffer - dt);
  if (s.buffer > 0) {
    if (s.grounded || s.coyote > 0) {
      s.vy = JUMP_V;
      s.grounded = false;
      s.coyote = 0;
      s.jumps = 1;
      s.buffer = 0;
      s.slideT = 0;
      ev.push('jump');
    }
  }
  // 슬라이드: 톡 눌러도 SLIDE_MIN 만큼, 누르고 있으면 계속. 공중에서 누르면 빨리 떨어짐.
  if (input.slide) s.slideT = SLIDE_MIN;
  else s.slideT = Math.max(0, s.slideT - dt);
  const wantSlide = !!input.slideHeld || s.slideT > 0;

  const prevY = s.y;
  if (s.grounded) {
    if (supportBelow(c, s.x, s.y) !== s.y) {
      s.grounded = false; // 발판 끝·구덩이에서 떨어짐
      s.coyote = COYOTE;
      s.vy = 0;
    }
  } else {
    s.coyote = Math.max(0, s.coyote - dt);
  }
  if (!s.grounded) {
    const g = GRAVITY * (wantSlide && s.vy < 0 ? 1.8 : 1);
    s.vy -= g * dt;
    s.y += s.vy * dt;
    if (s.vy <= 0) {
      const sup = supportBelow(c, s.x, prevY);
      if (sup !== null && s.y <= sup) {
        s.y = sup;
        s.vy = 0;
        s.grounded = true;
        s.jumps = 0;
        ev.push('land');
      }
    }
  }
  const wasSliding = s.sliding;
  s.sliding = wantSlide && s.grounded;
  if (s.sliding && !wasSliding) ev.push('slideStart');

  // 천장
  const h = s.sliding ? SLIDE_H : STAND_H;
  if (s.y + h > CEIL) {
    s.y = CEIL - h;
    s.vy = Math.min(s.vy, 0);
  }

  const hurt = () => {
    // 쉴드가 있으면 하트 대신 쉴드가 깨지고 잠깐 무적
    if (s.shield) {
      s.shield = false;
      s.inv = INVINCIBLE;
      ev.push('shieldBreak');
      return;
    }
    s.hp -= 1;
    s.inv = INVINCIBLE;
    s.slow = 0.5;
    ev.push('hurt');
    if (s.hp <= 0) {
      s.dead = true;
      ev.push('dead');
    }
  };
  // 용암에 빠짐: 한 칸 잃고 높이 튀어 오름(무적일 땐 튀어 오르기만)
  if (s.y < -0.9) {
    s.y = -0.9;
    s.vy = RESCUE_V;
    s.jumps = 1;
    ev.push('fall');
    if (s.inv <= 0) hurt();
  }
  if (!s.dead && s.inv <= 0 && hitObstacle(c, s)) hurt();

  // 감귤 줍기
  for (let i = 0; i < c.tangerines.length; i++) {
    const t = c.tangerines[i];
    if (t.x > s.x + 1) break;
    if (s.got.has(i) || t.x < s.x - 1) continue;
    if (Math.abs(t.x - s.x) < 0.55 && t.y > s.y - 0.2 && t.y < s.y + h + 0.25) {
      s.got.add(i);
      s.tangerines += 1;
      ev.push('pickup');
      if (s.tangerines % SHIELD_EVERY === 0 && !s.shield) {
        s.shield = true;
        ev.push('shield');
      }
    }
  }
  if (!s.dead && s.x >= c.length) {
    s.x = c.length; // 동굴 끝에서 멈춤
    s.finished = true;
    ev.push('finish');
  }
  return ev;
}
