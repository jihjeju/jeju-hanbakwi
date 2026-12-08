// 한라산 내부(2페이즈) 규칙 — 화면 없는 순수 함수(시험: tests/hallasan2.test.js).
// 귤봇은 동굴 길을 앞으로 달림. 누르고 있으면 기를 모으고, 떼면 자기 길(왼쪽·가운데·오른쪽)로 에너지볼을 날림.
// 누른 시간에 따라 1초 동안 3단계: 1단계 2 · 2단계 5 · 3단계 10 데미지(chargeLevel, CHARGE_DMG).
// 앞에서 굴러오는 분화구는 체력(숫자)이 있고, 에너지볼에 맞아 0 이하가 되면 부서짐.
// 분화구가 부서지지 않고 귤봇 줄(z 0)까지 오면(닿거나 옆으로 지나가면) 게임 오버.
// 끝까지 달리고(RUN_LEN) 남은 분화구를 다 부수면 → 마지막: 보라 눈알 화산이 다가와 최후의 화산폭발을 일으킴.
//   화산이 모습을 드러내는 동안(FINAL_INTRO)은 볼이 안 먹힘(기는 모을 수 있음). 그 뒤 10초 안에 체력 100 을 깎으면 클리어,
//   못 깎으면 폭발로 게임 오버. 이때만 4단계 에너지파: 3단계(1초)에서 4초 더(모두 5초) 누르면 100 데미지.
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const RUN_LEN = 600; // 달릴 거리(초당 RUN_SPEED → 약 60초)
export const RUN_SPEED = 10;
export const LEVELS2 = 5;
export const SPAWN_Z = 70; // 분화구가 나타나는 거리(앞쪽)
export const CHARGE_STEPS = [0, 0.5, 1.0]; // 이만큼 누르고 있으면 1·2·3단계(1초면 끝 단계)
export const CHARGE_FULL = 1.0;
export const CHARGE_DMG = [0, 2, 5, 10, 100]; // 단계별 데미지(4단계 = 마지막의 에너지파)
export const WAVE_HOLD = 5; // 에너지파: 3단계(1초) + 4초 더
export const FINAL_HP = 100;
export const FINAL_TIME = 10;
export const FINAL_INTRO = 2.5; // 화산이 다가와 모습을 드러내는 시간(이동안 시간이 안 감)
export const BOSS_Z = 45; // 다가온 화산까지 거리(볼이 여기서 맞음)
export const SHOT_GAP = 0.3; // 쏘고 나서 다음 볼까지 최소 간격(탭 연타가 꾹 모으기보다 세지 않게)
export const SHOT_SPEED = 45;
export const SHOT_MAX_Z = SPAWN_Z + 5; // 이보다 멀리 가면 사라짐
export const ROCK_R = 1.4; // 분화구 반지름(귤이 맞는 거리)

export const level2At = (dist) => Math.min(LEVELS2 - 1, Math.floor((Math.max(0, dist) / RUN_LEN) * LEVELS2));
export const rollSpeed = (level) => 7 + level * 1.2; // 굴러오는 빠르기 7 → 11.8
export const rockHp = (level) => [2, 4, 5, 6, 8][level]; // 탭(2) 한 번 ~ 2단계 볼(5) + 탭(2). 꽉 모은 볼(10) 한 방이면 늘 부서짐
export const spawnGap = (level) => 3.6 - level * 0.3; // 3.6초 → 2.4초
// 누른 시간 → 단계(1~3). wave(마지막 화산 앞)면 5초에 4단계(에너지파)
export function chargeLevel(sec, wave = false) {
  if (wave && sec >= WAVE_HOLD - 1e-9) return 4;
  let lv = 1;
  for (let i = 1; i < CHARGE_STEPS.length; i++) if (sec >= CHARGE_STEPS[i] - 1e-9) lv = i + 1;
  return lv;
}
export const pairChance = (level) => [0, 0.01, 0.02, 0.03, 0.05][level]; // 두 길에 한꺼번에(아주 드물게, 최대 5%)

export function newRun2({ seed = 11 } = {}) {
  return {
    dist: 0, rocks: [], shots: [], fireT: 0, spawnT: 1.5, fired: 0, pending: null, final: null, erupted: false, nextId: 1, broken: 0,
    over: false, done: false, rnd: mulberry32(seed),
  };
}

function spawn(s) {
  const lv = level2At(s.dist);
  const lanes = [-1, 0, 1];
  const first = lanes[Math.floor(s.rnd() * 3)];
  const pick = [first];
  if (s.rnd() < pairChance(lv)) {
    const rest = lanes.filter((l) => l !== first);
    pick.push(rest[Math.floor(s.rnd() * 2)]);
  }
  for (const lane of pick) {
    const hp = rockHp(lv);
    s.rocks.push({ id: s.nextId++, lane, z: SPAWN_Z, hp, max: hp, speed: rollSpeed(lv) });
  }
}

// 마지막(화산 폭발)부터 다시: 달리기를 끝낸 상태로 만들고 화산을 새로 세움
export function startFinal(s) {
  s.dist = RUN_LEN;
  s.rocks = [];
  s.shots = [];
  s.pending = null;
  s.fireT = 0;
  s.over = false;
  s.done = false;
  s.erupted = false;
  s.final = { hp: FINAL_HP, max: FINAL_HP, t: FINAL_TIME, intro: FINAL_INTRO };
  return s;
}

// lane: 귤봇이 지금 있는 길. fire: 이번에 손을 뗐으면 누르고 있던 시간(초), 아니면 null.
// 돌려주는 것: 이번에 생긴 일 ['shot', 'hit', 'break', 'final', 'bosshit', 'dead', 'erupt', 'done']
// bosshit 은 events.boss = { dmg, level, hp } (마지막 화산을 맞힘).
// hit/break 는 { id, lane, z, hp, dmg } 를 events.rocks 에 담아 화면에서 터지는 자리로 씀.
export function step2(s, dt, lane, fire = null) {
  const ev = [];
  ev.rocks = [];
  if (s.over || s.done) return ev;
  s.dist = Math.min(RUN_LEN, s.dist + RUN_SPEED * dt);
  const fin = s.final;
  if (fin) {
    if (fin.intro > 0) fin.intro = Math.max(0, fin.intro - dt);
    else fin.t = Math.max(0, fin.t - dt);
  }

  // 나타나기(끝 거리까지)
  if (s.dist < RUN_LEN) {
    s.spawnT -= dt;
    if (s.spawnT <= 0) {
      spawn(s);
      s.spawnT += spawnGap(level2At(s.dist));
    }
  }
  // 에너지볼 날리기(손을 뗐을 때)
  // 간격 중에 뗐으면 버리지 않고 간격이 끝나자마자 나감
  s.fireT = Math.max(0, s.fireT - dt);
  if (fire != null) s.pending = Math.max(s.pending ?? 0, fire);
  if (s.pending != null && s.fireT <= 0) {
    const level = chargeLevel(s.pending, !!fin);
    s.pending = null;
    s.shots.push({ lane, z: 0.8, level, dmg: CHARGE_DMG[level] });
    s.fireT = SHOT_GAP;
    s.fired += 1;
    ev.push('shot');
    ev.level = level;
  }
  // 굴러오기
  for (const r of s.rocks) r.z -= r.speed * dt;
  // 에너지볼 날아가며 맞히기(같은 길에서 가장 가까운 분화구)
  for (const sh of s.shots) {
    sh.z += SHOT_SPEED * dt;
    if (fin) {
      // 마지막: 다가온 화산에 맞음(모습을 드러내는 동안엔 튕겨 나감)
      if (sh.z >= BOSS_Z) {
        sh.dead = true;
        if (fin.intro > 0 || fin.hp <= 0) continue;
        fin.hp = Math.max(0, fin.hp - sh.dmg);
        ev.push('bosshit');
        ev.boss = { dmg: sh.dmg, level: sh.level, hp: fin.hp };
      }
      continue;
    }
    let best = null;
    for (const r of s.rocks) {
      if (r.lane !== sh.lane || r.hp <= 0) continue;
      if (sh.z >= r.z - ROCK_R && (!best || r.z < best.z)) best = r;
    }
    if (best) {
      sh.dead = true;
      best.hp = Math.max(0, best.hp - sh.dmg);
      if (best.hp <= 0) {
        s.broken += 1;
        ev.push('break');
      } else ev.push('hit');
      ev.rocks.push({ id: best.id, lane: best.lane, z: best.z, hp: best.hp, dmg: sh.dmg, level: sh.level });
    }
  }
  s.shots = s.shots.filter((sh) => !sh.dead && sh.z < SHOT_MAX_Z);
  s.rocks = s.rocks.filter((r) => r.hp > 0);
  // 귤봇 줄까지 온 분화구 → 끝
  if (s.rocks.some((r) => r.z <= 0)) {
    s.over = true;
    ev.push('dead');
    return ev;
  }
  if (!fin && s.dist >= RUN_LEN && s.rocks.length === 0) {
    s.final = { hp: FINAL_HP, max: FINAL_HP, t: FINAL_TIME, intro: FINAL_INTRO };
    ev.push('final');
    return ev;
  }
  if (fin && fin.hp <= 0) {
    s.done = true;
    ev.push('done');
  } else if (fin && fin.intro <= 0 && fin.t <= 0) {
    s.over = true;
    s.erupted = true;
    ev.push('dead', 'erupt');
  }
  return ev;
}
