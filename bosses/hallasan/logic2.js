// 한라산 내부(2페이즈) 규칙 — 화면 없는 순수 함수(시험: tests/hallasan2.test.js).
// 귤봇은 동굴 길을 앞으로 달리며 자기 길(왼쪽·가운데·오른쪽)로 귤을 저절로 쏨.
// 앞에서 굴러오는 분화구는 체력(숫자)이 있고, 귤에 맞아 0 이 되면 부서짐.
// 분화구가 부서지지 않고 귤봇 줄(z 0)까지 오면(닿거나 옆으로 지나가면) 게임 오버.
// 끝까지 달리고(RUN_LEN) 남은 분화구를 다 부수면 성공.
import { mulberry32 } from '../../src/shared/logic/scheduler.js';

export const RUN_LEN = 600; // 달릴 거리(초당 RUN_SPEED → 약 60초)
export const RUN_SPEED = 10;
export const LEVELS2 = 5;
export const SPAWN_Z = 70; // 분화구가 나타나는 거리(앞쪽)
export const FIRE_EVERY = 0.15; // 귤 쏘는 간격(초당 약 6.7발)
export const SHOT_SPEED = 45;
export const SHOT_MAX_Z = SPAWN_Z + 5; // 이보다 멀리 가면 사라짐
export const ROCK_R = 1.4; // 분화구 반지름(귤이 맞는 거리)

export const level2At = (dist) => Math.min(LEVELS2 - 1, Math.floor((Math.max(0, dist) / RUN_LEN) * LEVELS2));
export const rollSpeed = (level) => 7 + level * 1.2; // 굴러오는 빠르기 7 → 11.8
export const rockHp = (level) => 3 + level; // 3 → 7
export const spawnGap = (level) => 3.4 - level * 0.35; // 3.4초 → 2초
export const pairChance = (level) => [0, 0.1, 0.15, 0.2, 0.25][level]; // 두 길에 한꺼번에

export function newRun2({ seed = 11 } = {}) {
  return {
    dist: 0, rocks: [], shots: [], fireT: 0, spawnT: 1.5, nextId: 1, broken: 0,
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

// lane: 귤봇이 지금 있는 길. 돌려주는 것: 이번에 생긴 일 ['shot', 'hit', 'break', 'dead', 'done']
// hit/break 는 { id, lane, z } 를 events.rocks 에 담아 화면에서 터지는 자리로 씀.
export function step2(s, dt, lane) {
  const ev = [];
  ev.rocks = [];
  if (s.over || s.done) return ev;
  s.dist = Math.min(RUN_LEN, s.dist + RUN_SPEED * dt);

  // 나타나기(끝 거리까지)
  if (s.dist < RUN_LEN) {
    s.spawnT -= dt;
    if (s.spawnT <= 0) {
      spawn(s);
      s.spawnT += spawnGap(level2At(s.dist));
    }
  }
  // 귤 쏘기
  s.fireT -= dt;
  if (s.fireT <= 0) {
    s.shots.push({ lane, z: 0.8 });
    s.fireT += FIRE_EVERY;
    ev.push('shot');
  }
  // 굴러오기
  for (const r of s.rocks) r.z -= r.speed * dt;
  // 귤 날아가며 맞히기(같은 길에서 가장 가까운 분화구)
  for (const sh of s.shots) {
    sh.z += SHOT_SPEED * dt;
    let best = null;
    for (const r of s.rocks) {
      if (r.lane !== sh.lane || r.hp <= 0) continue;
      if (sh.z >= r.z - ROCK_R && (!best || r.z < best.z)) best = r;
    }
    if (best) {
      sh.dead = true;
      best.hp -= 1;
      if (best.hp <= 0) {
        s.broken += 1;
        ev.push('break');
      } else ev.push('hit');
      ev.rocks.push({ id: best.id, lane: best.lane, z: best.z, hp: best.hp });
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
  if (s.dist >= RUN_LEN && s.rocks.length === 0) {
    s.done = true;
    ev.push('done');
  }
  return ev;
}
