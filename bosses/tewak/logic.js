// 「바다 생물을 넘어서」(협재 해수욕장) 규칙. 화면 없이 숫자만 다루는 순수 함수라 tests/ 에서 시험합니다.
//   - 귤봇은 바닷속 x = 0 에 있고, 누르면 위로 솟고(FLAP_V) 가만히 있으면 가라앉습니다(GRAVITY).
//   - 해양생물·보스 공격은 오른쪽(SPAWN_X)에서 왼쪽으로 옵니다.
//   - 단위: 바닥(모래) y = 0, 수면 y = H. 바닥·수면에 닿거나 무언가에 부딪히면 체력 1 깎임(체력 5).
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const H = 9; // 바다 높이
export const R = 0.42; // 귤봇 크기(반지름)
export const START_Y = 4.5;
export const GRAVITY = 18;
export const FLAP_V = 6.6; // 한 번 누르면 약 1.2 솟음
export const MAX_FALL = 8;
export const MAX_HP = 5;
export const INVINCIBLE = 1.2; // 맞은 뒤 무적 시간
export const SPAWN_X = 16; // 오른쪽 화면 밖(넓은 화면에서도 갑자기 나타나지 않게)
export const GONE_X = -7; // 왼쪽 화면 밖
export const COL_W = 0.6; // 해양생물 기둥 반폭
export const DOLPHIN_X = 9; // 중간보스 돌고래 자리
export const SHARK_START_X = 12.5; // 상어가 나타나는 자리(화면 오른쪽 끝)
export const SHARK_LOCK = 1.0; // 상어가 귤봇을 겨누는(락온) 시간
export const SHARK_V = 10; // 상어가 일자로 돌진하는 빠르기
export const SHARK_R = 0.55; // 상어 판정 크기
export const SHOT_V = 7; // 돌고래가 던진 것의 속도
export const BUBBLE_R = 0.55; // 방패가 든 거품 방울 크기(닿으면 체력이 꽉 찼으면 쉴드, 아니면 체력 1칸)
export const SHOT_R = { abalone: 0.38, urchin: 0.42, cucumber: 0.36 }; // 전복·성게·해삼

// 구간(초)
export const PHASES = [
  { name: 'intro', t0: 0, t1: 3 },
  { name: 'wave1', t0: 3, t1: 30 }, // 물고기·해파리 사이 지나기
  { name: 'dolphin', t0: 30, t1: 50 }, // 중간보스 회색 돌고래: 전복·성게·해삼 던지기
  { name: 'wave2', t0: 50, t1: 70 }, // 더 빠르고 좁게 + 미사일처럼 돌진하는 상어
  { name: 'octopus', t0: 70, t1: 92 }, // 최종보스 문어: 가로로 다리 휘두르기
];
export const END_T = PHASES[PHASES.length - 1].t1;

export function phaseAt(t) {
  for (const p of PHASES) if (t >= p.t0 && t < p.t1) return p.name;
  return t < 0 ? 'intro' : 'end';
}

// ── 코스 만들기 ──────────────────────────────────────
// 돌려주는 값:
//   gates:  [{ t, gapY, gapH, kind:'fish'|'jelly', speed }]   위아래 해양생물 기둥 사이 틈(t 에 SPAWN_X 에서 출발)
//   throws: [{ t, kind:'abalone'|'urchin'|'cucumber' }]       돌고래가 던지는 때
//   sharks: [{ t }]                                           상어가 나타나 겨누기 시작하는 때(SHARK_LOCK 뒤 돌진)
//   sweeps: [{ t, warn, active, bands:[{ y, h }] }]          문어 다리: t 부터 warn 초 경고, 그다음 active 초 휘두름
//   bubbles: [{ t, y, speed }]                                쉴드가 든 거품 방울(중간보스 전·후 하나씩, 두 관문 사이로 지나감)
export function makeLevel({ seed = 11 } = {}) {
  const rnd = mulberry32(seed);
  const between = (a, b) => a + (b - a) * rnd();
  const lv = { gates: [], throws: [], sweeps: [], sharks: [], bubbles: [] };
  const P = Object.fromEntries(PHASES.map((p) => [p.name, p]));

  // 상어가 나타나서(겨누기 SHARK_LOCK) 귤봇 줄(x=0)에 닿기까지
  const sharkArrive = SHARK_LOCK + SHARK_START_X / SHARK_V;
  // sharkEvery: 관문 자리 몇 개마다 하나를 상어로 바꿈(앞뒤 관문 사이가 넓어 피할 틈이 있음)
  const wave = (p, { speed, gapH, every, lo, hi, step, sharkEvery = 0 }) => {
    let gapY = START_Y;
    let slot = 0;
    // 마지막 관문도 구간이 끝나기 전에 귤봇을 지나가게
    for (let t = p.t0 + 0.5; t + SPAWN_X / speed < p.t1 - 0.4; t += every, slot++) {
      gapY = Math.min(hi, Math.max(lo, gapY + between(-step, step)));
      if (sharkEvery && slot % sharkEvery === 1) {
        lv.sharks.push({ t: +(t + SPAWN_X / speed - sharkArrive).toFixed(3) });
        continue;
      }
      lv.gates.push({ t: +t.toFixed(3), gapY: +gapY.toFixed(3), gapH, kind: rnd() < 0.5 ? 'fish' : 'jelly', speed });
    }
  };
  wave(P.wave1, { speed: 4.2, gapH: 3.6, every: 2.4, lo: 2.6, hi: 6.4, step: 2.4 });
  wave(P.wave2, { speed: 5.0, gapH: 3.1, every: 2.1, lo: 2.4, hi: 6.6, step: 2.6, sharkEvery: 3 });

  // 쉴드 거품: 구간 가운데쯤, 바로 붙어 있는 두 관문(사이에 상어 없음) 한가운데로 지나가게
  for (const p of [P.wave1, P.wave2]) {
    const gs = lv.gates.filter((g) => g.t >= p.t0 && g.t < p.t1);
    const pass = (g) => g.t + SPAWN_X / g.speed;
    for (let i = Math.floor(gs.length / 2) - 1; i + 1 < gs.length; i++) {
      const [a, b] = [gs[i], gs[i + 1]];
      if (b.t - a.t > 2.5) continue; // 사이가 넓으면 그 자리는 상어 차례
      const mid = (pass(a) + pass(b)) / 2;
      lv.bubbles.push({ t: +(mid - SPAWN_X / a.speed).toFixed(3), y: +((a.gapY + b.gapY) / 2).toFixed(3), speed: a.speed });
      break;
    }
  }

  const kinds = ['abalone', 'urchin', 'cucumber'];
  let k = Math.floor(rnd() * 3);
  for (let t = P.dolphin.t0 + 2; t < P.dolphin.t1 - 2; t += 1.15) {
    k = (k + 1 + Math.floor(rnd() * 2)) % 3;
    lv.throws.push({ t: +t.toFixed(3), kind: kinds[k] });
  }

  for (let t = P.octopus.t0 + 2.5; ; t += 1.9) {
    const double = rnd() < 0.45;
    const warn = double ? 1.2 : 0.9;
    const active = 0.6;
    if (t + warn + active >= P.octopus.t1 - 1) break;
    let bands;
    if (double) {
      const gy = between(3.8, 5.2); // 두 다리 사이 틈의 가운데(틈을 넉넉히)
      bands = [{ y: gy - 2.6, h: 0.75 }, { y: gy + 2.6, h: 0.75 }];
    } else {
      bands = [{ y: between(1.2, 7.8), h: 0.75 }];
    }
    lv.sweeps.push({ t: +t.toFixed(3), warn, active, bands: bands.map((b) => ({ y: +b.y.toFixed(3), h: b.h })) });
  }
  return lv;
}

export const gateX = (g, t) => SPAWN_X - g.speed * (t - g.t);
export const bubbleX = gateX; // 거품도 관문처럼 흘러옴
export const dolphinY = (t) => START_Y + 2.6 * Math.sin((t - PHASES[2].t0) * 1.3);

// ── 한 프레임 ────────────────────────────────────────
export function newSwimmer() {
  return { t: 0, y: START_Y, vy: 0, hp: MAX_HP, inv: 0, shield: false, got: new Set(), shots: [], sharks: [], dead: false, finished: false };
}

// input: { flap: 이번에 누름 }
// 돌려주는 값: 일어난 일 ['flap','edge','hurt','heal','shield','shieldBreak','throw','lock','dash','warn','sweep','phase:<이름>','dead','finish']
export function stepSwim(s, input, dt, lv) {
  const ev = [];
  if (s.dead || s.finished) return ev;
  const t0 = s.t;
  const t = (s.t += dt);
  s.inv = Math.max(0, s.inv - dt);
  const crossed = (when) => t0 < when && when <= t;

  for (const p of PHASES) if (p.t0 > 0 && crossed(p.t0)) ev.push(`phase:${p.name}`);

  if (input.flap) {
    s.vy = FLAP_V;
    ev.push('flap');
  }
  s.vy = Math.max(-MAX_FALL, s.vy - GRAVITY * dt);
  s.y += s.vy * dt;

  const hurt = () => {
    if (s.inv > 0 || s.dead) return;
    if (s.shield) { // 쉴드가 대신 깨짐(체력 그대로)
      s.shield = false;
      s.inv = INVINCIBLE;
      ev.push('shieldBreak');
      return;
    }
    s.hp -= 1;
    s.inv = INVINCIBLE;
    ev.push('hurt');
    if (s.hp <= 0) {
      s.dead = true;
      ev.push('dead');
    }
  };

  // 바닥(모래)·수면: 밀어내고 체력 1
  if (s.y - R < 0) {
    s.y = R;
    s.vy = FLAP_V * 0.8;
    ev.push('edge');
    hurt();
  } else if (s.y + R > H) {
    s.y = H - R;
    s.vy = -2;
    ev.push('edge');
    hurt();
  }

  // 방패 거품: 체력이 꽉 찼으면 쉴드, 덜 찼으면 체력 1칸 채움
  (lv.bubbles ?? []).forEach((b, i) => {
    if (s.got.has(i)) return;
    if (Math.hypot(bubbleX(b, t), b.y - s.y) < BUBBLE_R + R) {
      s.got.add(i);
      if (s.hp < MAX_HP) {
        s.hp += 1;
        ev.push('heal');
      } else {
        s.shield = true;
        ev.push('shield');
      }
    }
  });

  // 위아래 해양생물 기둥
  const forgive = R * 0.8;
  for (const g of lv.gates) {
    const x = gateX(g, t);
    if (x > COL_W + R || x < -COL_W - R) continue;
    if (s.y - forgive < g.gapY - g.gapH / 2 || s.y + forgive > g.gapY + g.gapH / 2) hurt();
  }

  // 돌고래가 던지기: 던질 때 귤봇이 있던 높이를 겨눔
  for (const th of lv.throws) {
    if (!crossed(th.t)) continue;
    const sy = dolphinY(th.t);
    const travel = DOLPHIN_X / SHOT_V;
    s.shots.push({ x: DOLPHIN_X, y: sy, vy: (s.y - sy) / travel, kind: th.kind, r: SHOT_R[th.kind] });
    ev.push('throw');
  }
  for (const p of s.shots) {
    p.x -= SHOT_V * dt;
    p.y += p.vy * dt;
    if (Math.hypot(p.x, p.y - s.y) < p.r + forgive) {
      p.hit = true;
      hurt();
    }
  }
  s.shots = s.shots.filter((p) => !p.hit && p.x > GONE_X);

  // 상어: 오른쪽 끝에 나타나 귤봇 높이를 따라가며 겨눔(락온) → 그때 귤봇 쪽으로 일자 돌진
  for (const sk of lv.sharks ?? []) {
    if (!crossed(sk.t)) continue;
    s.sharks.push({ x: SHARK_START_X, y: s.y, vx: 0, vy: 0, lock: SHARK_LOCK, dashing: false });
    ev.push('lock');
  }
  for (const k of s.sharks) {
    if (!k.dashing) {
      k.y += (s.y - k.y) * Math.min(1, dt * 5); // 따라가며 겨눔
      k.lock -= dt;
      if (k.lock <= 0) {
        const dx = 0 - k.x;
        const dy = s.y - k.y;
        const d = Math.hypot(dx, dy) || 1;
        k.vx = (dx / d) * SHARK_V;
        k.vy = (dy / d) * SHARK_V;
        k.dashing = true;
        ev.push('dash');
      }
    } else {
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      if (Math.hypot(k.x, k.y - s.y) < SHARK_R + forgive) {
        k.hit = true;
        hurt();
      }
    }
  }
  s.sharks = s.sharks.filter((k) => !k.hit && k.x > GONE_X);

  // 문어 다리 휘두르기
  for (const sw of lv.sweeps) {
    if (crossed(sw.t)) ev.push('warn');
    const a0 = sw.t + sw.warn;
    if (crossed(a0)) ev.push('sweep');
    if (t >= a0 && t < a0 + sw.active) {
      for (const b of sw.bands) if (Math.abs(s.y - b.y) < b.h + forgive) hurt();
    }
  }

  if (!s.dead && t >= END_T) {
    s.finished = true;
    ev.push('finish');
  }
  return ev;
}
