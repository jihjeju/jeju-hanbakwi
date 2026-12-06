// 「감귤을 지켜라」 — 제주 숲길을 등 뒤에서 본 3D 달리기. 규칙은 logic.js, 장면은 forest.js.
import * as THREE from 'three';
import { createStage } from '../../src/shared/stage.js';
import { createHud } from '../../src/shared/hud.js';
import { createCornerButtons } from '../../src/shared/corner.js';
import { createHero, preloadHero } from '../../src/shared/hero.js';
import { sfx, toggleMute } from '../../src/shared/engine/audio.js';
import { recordClear } from '../../src/shared/logic/clears.js';
import { dampAngle } from '../../src/shared/logic/geom.js';
import { makeCourse, newRunner, stepRun, posAt, segAt, right, MAX_HP, GOAL } from './logic.js';
import { buildForest } from './forest.js';
import './style.css';

// 맑은 오후 숲: 부드러운 파스텔 하늘
const FOREST = {
  top: 0x7cc4ee, horizon: 0xfff1d6, bottom: 0xb8e49a, sun: [0.45, 0.75, 0.35],
  sunColor: 0xfff0d0, sunIntensity: 2.3, hemiSky: 0xdff2ff, hemiGround: 0x8aa860, fog: [55, 175],
  bloom: 0.08, exposure: 0.95,
};
const stage = createStage({ mood: FOREST });
const { scene, camera, particles, world, input } = stage;
const hud = createHud();
preloadHero();

let course = makeCourse({ seed: 11 });
const forest = buildForest(scene);
const hero = createHero();
scene.add(hero.root);

// 화면 위: 체력 게이지(왼쪽 위) · 진행 막대와 감귤 수(가운데)
const hpBox = document.createElement('div');
hpBox.className = 'hp-box';
hpBox.innerHTML = `<span class="hp-label">체력</span>
  <div class="hp-track"><div class="hp-lag"></div><div class="hp-fill"></div>
  ${Array.from({ length: MAX_HP - 1 }, (_, i) => `<i style="left:${((i + 1) / MAX_HP) * 100}%"></i>`).join('')}</div>
  <span class="hp-num"></span>`;
document.body.appendChild(hpBox);
const $hpFill = hpBox.querySelector('.hp-fill');
const $hpLag = hpBox.querySelector('.hp-lag');
const $hpNum = hpBox.querySelector('.hp-num');
const info = document.createElement('div');
info.className = 'run-info';
info.innerHTML = `
  <div class="run-progress"><div class="run-fill"></div><span class="run-bot">🤖</span><img class="run-exit" src="../../img/boss-gamgyul.png" alt="숲길 끝: 검게 물든 감귤" /></div>
  <div class="run-nums"><span class="run-tang">🍊 0 / ${GOAL}</span><span class="run-lv">1단계</span></div>`;
document.body.appendChild(info);
const $tang = info.querySelector('.run-tang');
const $fill = info.querySelector('.run-fill');
const $bot = info.querySelector('.run-bot');
const $lv = info.querySelector('.run-lv');

let s = newRunner(course);
let mode = 'ready'; // ready → play ⇄ paused → dead | ending → clear
let endT = 0;
let cheered = false;

// ── 입력: A·D·←·→ 한 번 누르기, 화면 왼쪽/오른쪽 스와이프 ──
let pendingDir = 0;
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') pendingDir = -1;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') pendingDir = 1;
});
const canvas = world.renderer.domElement;
let swipe = null; // { x, y, done }
canvas.addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY, done: false }; });
window.addEventListener('pointermove', (e) => {
  if (!swipe || swipe.done) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    pendingDir = Math.sign(dx);
    swipe.done = true;
  }
});
window.addEventListener('pointerup', () => { swipe = null; });
window.addEventListener('pointercancel', () => { swipe = null; });
input.onAction((a) => {
  if (a === 'pause') togglePause();
  if (a === 'mute') toggleMute();
  if (a === 'confirm' && mode === 'ready') start();
});

// ── 화면 흐름 ────────────────────────────────────────
const toSelect = () => { location.href = '../../index.html#select'; };
const corner = createCornerButtons({ onPause: () => togglePause(), onHome: toSelect });
// 시험용: 주소 뒤에 ?at=500 을 붙이면 코스 500 지점부터
const START_AT = Number(new URLSearchParams(location.search).get('at')) || 0;
// 시험용: ?tang=140 이면 감귤 140개를 든 채로 시작(3칸 길·외길로 돌아가기·끝을 빨리 보려고)
const START_TANG = Number(new URLSearchParams(location.search).get('tang')) || 0;
function reset() {
  course = makeCourse({ seed: 11 });
  s = newRunner(course, { at: START_AT, tangerines: START_TANG });
  endT = 0;
  cheered = false;
  forest.reset(course);
  forest.sync(s);
  hero.land(0);
  hero.armsUp(0);
  hero.root.visible = true;
  snapView();
  updateInfo(true);
}
function start() {
  if (mode === 'play') return;
  if (mode !== 'paused') reset();
  hud.hideCard();
  mode = 'play';
  sfx.start();
  hud.toast('숲길을 달려 감귤을 모아라!', 1800);
}
function togglePause() {
  if (mode === 'play') {
    mode = 'paused';
    hud.card({
      kicker: '잠깐 멈춤',
      title: '쉬는 중',
      sub: `감귤 ${s.tangerines}개를 모았어요.`,
      buttons: [
        { label: '계속 달리기', primary: true, onClick: start },
        { label: '홈', onClick: toSelect },
      ],
    });
  } else if (mode === 'paused') {
    start();
  }
}
function showReady() {
  mode = 'ready';
  hud.card({
    kicker: '특산물',
    title: '감귤을 지켜라',
    sub: `귤봇이 숲길을 저절로 달려요. <b>감귤 ${GOAL}개</b>를 모으면 숲길 끝이 보여요!<br/>`
      + '<b>A · D</b> 또는 <b>← · →</b>, 휴대폰은 화면을 <b>왼쪽 · 오른쪽으로 쓸기</b><br/>'
      + '외길이 꺾이는 곳(주황 꺾쇠 · 화살표 표지판)에선 그쪽으로 <b>틀고</b>,<br/>'
      + '세 갈래 길에선 옆 칸으로 옮겨 <b>흑돼지</b>를 피해요(굽은 길은 저절로 돌아요).<br/>'
      + '못 틀거나 부딪히면 체력이 1 깎여요. 감귤 100개마다 조금씩 어려워져요.',
    buttons: [
      { label: '달리기 시작!', primary: true, onClick: start },
      { label: '홈', onClick: toSelect },
    ],
  });
}
function reachEnd() {
  mode = 'ending';
  endT = 0;
  hero.run(false);
  forest.revealTangerine();
  sfx.roar();
}
function finish(won) {
  mode = won ? 'clear' : 'dead';
  if (won) {
    sfx.win();
    recordClear(window.localStorage, 'gamgyul');
  } else sfx.lose();
  hero.run(false);
  hud.card({
    kicker: won ? '특산물' : '앗, 아야!',
    title: won ? '감귤을 찾았다!' : '숲길에서 지쳤어요',
    sub: won
      ? `검게 물들었던 감귤이 제 빛깔을 되찾았어요.<br/>모은 감귤 🍊 ${s.tangerines}개`
      : `모은 감귤 🍊 ${s.tangerines} / ${GOAL}개`,
    buttons: won
      ? [
        { label: '다음 기억 찾으러 가기 →', primary: true, onClick: toSelect },
        { label: '다시 하기', onClick: () => { mode = 'ready'; start(); } },
      ]
      : [
        { label: '다시 하기', primary: true, onClick: () => { mode = 'ready'; start(); } },
        { label: '홈', onClick: toSelect },
      ],
  });
}
let hpShown = -1;
function updateInfo(force = false) {
  const k = Math.min(1, s.tangerines / GOAL);
  $tang.textContent = `🍊 ${s.tangerines} / ${GOAL}`;
  $lv.textContent = `${s.level + 1}단계`;
  $fill.style.width = `${k * 100}%`;
  $bot.style.left = `${k * 100}%`;
  if (s.hp !== hpShown || force) {
    const pct = `${(s.hp / MAX_HP) * 100}%`;
    $hpFill.style.width = pct;
    hpBox.classList.toggle('low', s.hp <= 3);
    setTimeout(() => { $hpLag.style.width = pct; }, force ? 0 : 300);
    $hpNum.textContent = `${s.hp}`;
    if (hpShown > s.hp && !force) { hpBox.classList.remove('hurt'); void hpBox.offsetWidth; hpBox.classList.add('hurt'); }
    hpShown = s.hp;
  }
}

// ── 보이는 자리: 꺾일 때 순간 이동하지 않게 부드럽게 ──
const view = new THREE.Vector3(); // 귤봇이 보이는 자리
const offset = new THREE.Vector3(); // 꺾일 때 생긴 틈(점점 줄어듦)
const lastTarget = new THREE.Vector3();
let heroYaw = 0;
let camYaw = 0;
function target() {
  const p = posAt(course, s.d, s.laneX);
  return { v: new THREE.Vector3(p.x, 0, p.z), yaw: p.yaw };
}
function snapView() {
  const t = target();
  view.copy(t.v);
  lastTarget.copy(t.v);
  offset.set(0, 0, 0);
  heroYaw = camYaw = t.yaw;
}

// ── 일어난 일에 맞춘 연출 ────────────────────────────
function react(events) {
  for (const e of events) {
    if (e === 'coin') {
      sfx.tick();
    } else if (e === 'lane') {
      sfx.whoosh();
    } else if (e === 'missTurn' || e === 'wrongTurn' || e === 'hit') {
      sfx.hurt();
      stage.shake(0.4);
      stage.hitstop(0.06);
      particles.burst(view.clone().add(new THREE.Vector3(0, 0.9, 0)), { count: 16, color: [0xffffff, 0xff8a3a, 0x7a7484], speed: 4, up: 3, life: 0.55, size: 1 });
      if (e === 'hit') sfx.slam();
      if (s.hp === 3) hud.toast('체력이 얼마 안 남았어요!');
    } else if (e === 'level') {
      sfx.heart();
      $lv.classList.remove('up'); void $lv.offsetWidth; $lv.classList.add('up');
    } else if (e === 'goal') {
      sfx.heart();
      hud.toast(`감귤 ${GOAL}개! 숲길 끝이 보여요`, 2200);
    } else if (e === 'dead') {
      finish(false);
    } else if (e === 'finish') {
      reachEnd();
    }
  }
}

// ── 루프 ─────────────────────────────────────────────
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const sunDir = new THREE.Vector3(...FOREST.sun).normalize();
reset();
showReady();

stage.loop((dt, t) => {
  corner.setPaused(mode === 'paused');
  if (mode === 'play') {
    const got = s.got.size;
    const hits = s.pigHit.size;
    const ev = stepRun(s, { dir: pendingDir }, dt, course);
    if (s.got.size !== got) {
      for (const i of s.got) {
        if (forest.isTaken(i)) continue;
        forest.take(i);
        particles.burst(forest.itemPos(i), { count: 8, color: [0xffb347, 0xffe08a], speed: 2, up: 2, life: 0.4, size: 0.9, gravity: 4 });
      }
    }
    if (s.pigHit.size !== hits) {
      for (const i of s.pigHit) {
        if (forest.pigKnocked(i)) continue;
        const p = course.pigs[i]; // 부딪힌 흑돼지는 귤봇 반대쪽으로 데굴
        forest.hitPig(i, p.lane === 0 ? (s.laneX >= 0 ? -1 : 1) : Math.sign(p.lane));
      }
    }
    react(ev);
    updateInfo();
  }
  pendingDir = 0;

  // 귤봇 자리·방향
  const tg = target();
  const jump = tg.v.distanceTo(lastTarget) > s.speed * Math.max(dt, 1 / 60) * 1.5 + 0.3;
  if (jump) offset.copy(view).sub(tg.v);
  offset.multiplyScalar(Math.exp(-dt * 9));
  view.copy(tg.v).add(offset);
  lastTarget.copy(tg.v);
  heroYaw = dampAngle(heroYaw, tg.yaw, 16, dt);
  camYaw = dampAngle(camYaw, tg.yaw, 6, dt);
  hero.root.position.copy(view);
  hero.root.rotation.y = heroYaw;
  hero.run(mode === 'play');
  hero.armsUp(cheered ? 1 : 0);
  const blink = s.inv > 0 && mode === 'play' && Math.floor(t * 14) % 2 === 0;
  hero.root.visible = !blink;
  hero.update(mode === 'paused' ? 0 : dt, t);

  // 끝 연출: 귤봇이 멈추고 감귤 쪽을 봄 → 감귤이 원래 빛깔로 → 만세 → 카드
  if (mode === 'ending' || mode === 'clear') {
    endT += dt;
    hero.lookAt(forest.gemPos);
    if (!cheered && forest.restored > 0.7) {
      cheered = true;
      sfx.heart();
      hero.startle();
      particles.burst(forest.gemPos, { count: 30, color: [0xffb347, 0xffe08a, 0xffffff], speed: 4, up: 3, life: 0.9, size: 1.1, gravity: 2 });
    }
    if (mode === 'ending' && endT > 4.6) finish(true);
  }

  forest.sync(s);
  forest.update(mode === 'paused' ? 0 : dt, t, s, camera.position);

  // 카메라: 귤봇 등 뒤 위에서 앞을 내다봄. 꺾일 때는 천천히 따라 돌아감
  const fx = -Math.sin(camYaw); // 카메라가 보는 앞(회전 0 이면 -z)
  const fz = -Math.cos(camYaw);
  const end = mode === 'ending' || mode === 'clear' ? Math.min(1, endT / 1.6) : 0;
  const ee = end * end * (3 - 2 * end);
  const back = 7.2 - ee * 2.5;
  camPos.set(view.x - fx * back, 4.3 + ee * 0.6, view.z - fz * back);
  if (ee > 0) {
    // 끝에선 옆으로 돌아가 귤봇과 감귤이 같이 보이게
    const [rx, rz] = right(segAt(course, s.d).h);
    camPos.x += rx * ee * 5;
    camPos.z += rz * ee * 5;
  }
  camera.position.copy(camPos);
  camLook.set(view.x + fx * (6 - ee * 2), 1.3 + ee * 0.8, view.z + fz * (6 - ee * 2));
  camera.lookAt(camLook);
  world.sun.target.position.set(view.x + fx * 8, 0, view.z + fz * 8);
  world.sun.position.copy(world.sun.target.position).addScaledVector(sunDir, 60);
});
