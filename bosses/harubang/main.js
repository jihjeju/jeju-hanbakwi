// 「용암을 피해라」 — 만장굴 횡스크롤 런. 규칙은 logic.js, 장면은 cave.js.
import * as THREE from 'three';
import { createStage } from '../../src/shared/stage.js';
import { createHud } from '../../src/shared/hud.js';
import { createHero, preloadHero } from '../../src/shared/hero.js';
import { sfx, toggleMute } from '../../src/shared/engine/audio.js';
import { makeCourse, newRunner, stepRunner, MAX_HP, LENGTH, DISPLAY_LENGTH, displayDist } from './logic.js';
import { buildCave } from './cave.js';
import './style.css';

// 동굴 분위기: 어두운 보라빛, 용암 쪽에서 오는 주황빛
const CAVE = {
  top: 0x1a1220, horizon: 0x3a2028, bottom: 0x120c14, sun: [0.3, 0.8, 0.6], sunColor: 0xffe2c0, sunIntensity: 2.2,
  hemiSky: 0xd8c8e8, hemiGround: 0x4a2a20, hemiIntensity: 1.0, fog: [30, 90], exposure: 1.05, bloom: 0.5,
};
const stage = createStage({ mood: CAVE });
const { scene, camera, particles, world, input } = stage;
const hud = createHud();
preloadHero();

const course = makeCourse({ seed: 7 });
const cave = buildCave(scene, course);
const hero = createHero();
hero.root.rotation.y = -Math.PI / 2; // 오른쪽(+x)으로 달림
// 슬라이드 때 몸을 뒤로 눕히려고: 먼저 오른쪽을 보게 돌린 뒤(y) 화면 기준(z)으로 눕힘
hero.root.rotation.order = 'ZYX';
scene.add(hero.root);
const heroBlob = hero.root.children.find((o) => o.isMesh); // 발밑 둥근 그림자(누우면 숨김)
const LIE = 1.32; // 슬라이드 때 뒤로 눕는 각도(라디안, 약 76°)

// 화면 위: 거리·감귤·진행 막대
const info = document.createElement('div');
info.className = 'run-info';
info.innerHTML = `
  <div class="run-progress"><div class="run-fill"></div><span class="run-bot">🤖</span><img class="run-exit" src="../../img/boss-harubang.png" alt="동굴 끝: 검게 물든 돌하르방" /></div>
  <div class="run-nums"><span class="run-dist">0 m</span><span class="run-tang">🍊 0</span></div>`;
document.body.appendChild(info);
const $dist = info.querySelector('.run-dist');
const $tang = info.querySelector('.run-tang');
const $fill = info.querySelector('.run-fill');
const $bot = info.querySelector('.run-bot');

let s = newRunner();
let mode = 'ready'; // ready → play ⇄ paused → dead | ending(동굴 끝 연출) → clear
let endT = 0; // 동굴 끝 연출이 시작된 뒤 지난 시간
let lie = 0; // 슬라이드 자세(0 서 있음 ~ 1 누움)
let cheered = false; // 돌하르방이 돌아왔을 때 만세 했는지

// ── 입력: 점프(Space·↑·W·클릭·점프 버튼), 슬라이드(↓·S·J·K·슬라이드 버튼, 누르고 있기) ──
let jumpPressed = false;
let slidePressed = false;
let touchSlide = false;
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') jumpPressed = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') slidePressed = true;
});
// 마우스: 왼쪽 클릭 = 점프, 오른쪽 클릭(누르고 있기) = 슬라이드
let rightHeld = false;
const canvas = world.renderer.domElement;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button === 2) {
    slidePressed = true;
    rightHeld = true;
    return;
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  jumpPressed = true;
});
window.addEventListener('pointerup', (e) => { if (e.button === 2) rightHeld = false; });
window.addEventListener('blur', () => { rightHeld = false; });
input.onAction((a) => {
  if (a === 'jump') jumpPressed = true;
  if (a === 'punch') slidePressed = true; // J·K, 게임패드 X·B, 터치 슬라이드 버튼
  if (a === 'pause') togglePause();
  if (a === 'mute') toggleMute();
  if (a === 'confirm' && mode === 'ready') start();
});
const slideBtn = document.getElementById('btn-punch');
slideBtn.textContent = '슬라이드';
slideBtn.addEventListener('touchstart', () => { touchSlide = true; });
slideBtn.addEventListener('touchend', () => { touchSlide = false; });
slideBtn.addEventListener('touchcancel', () => { touchSlide = false; });
const slideHeld = () => input.keys.has('ArrowDown') || input.keys.has('KeyS') || input.keys.has('KeyJ') || input.keys.has('KeyK')
  || touchSlide || rightHeld || !!input.pad?.buttons[1]?.pressed || !!input.pad?.buttons[2]?.pressed;

// ── 화면 흐름 ────────────────────────────────────────
const toSelect = () => { location.href = '../../index.html#select'; };
// 시험용: 주소 뒤에 ?at=120 을 붙이면 120m 지점부터 시작
const START_AT = Number(new URLSearchParams(location.search).get('at')) || 0;
function reset() {
  s = newRunner();
  endT = 0;
  if (START_AT) s.x = START_AT;
  cave.reset();
  lie = 0;
  cheered = false;
  hero.land(0);
  hero.armsUp(0);
  hero.root.visible = true;
  hero.root.rotation.z = 0;
  hud.setHearts(s.hp, MAX_HP);
  updateInfo();
}
function start() {
  if (mode === 'play') return;
  if (mode !== 'paused') reset();
  hud.hideCard();
  mode = 'play';
  sfx.start();
  hud.toast(`달려라 귤봇! 용암을 피해 ${DISPLAY_LENGTH} M 끝까지!`, 1800);
}
function togglePause() {
  if (mode === 'play') {
    mode = 'paused';
    hud.card({
      kicker: '잠깐 멈춤',
      title: '쉬는 중',
      sub: `${displayDist(s.x)} M 달렸어요.`,
      buttons: [
        { label: '계속 달리기', primary: true, onClick: start },
        { label: '← 보스 고르기', onClick: toSelect },
      ],
    });
  } else if (mode === 'paused') {
    start();
  }
}
function showReady() {
  mode = 'ready';
  hud.card({
    kicker: '만장굴',
    title: '용암을 피해라',
    sub: '귤봇이 저절로 달려요. 용암이 뒤쫓아 와요!<br/>'
      + '<b>점프</b> Space · ↑ · 왼쪽 클릭<br/>'
      + '<b>슬라이드</b> 오른쪽 클릭 · ↓ · S 누르고 있기 — 누워서 매달린 바위 밑으로<br/>'
      + `감귤을 모으며 ${DISPLAY_LENGTH} M, 동굴 끝까지 살아남으세요.`,
    buttons: [
      { label: '달리기 시작!', primary: true, onClick: start },
      { label: '← 보스 고르기', onClick: toSelect },
    ],
  });
}
// 동굴 끝에 닿음: 귤봇이 멈추고, 용암도 멈추고, 검게 물든 "?" 돌하르방이 솟아오름
// → 검은 기운이 빠지며 원래 돌하르방으로 돌아옴 → 귤봇 만세 → 카드
function reachEnd() {
  mode = 'ending';
  endT = 0;
  hero.run(false);
  hero.land(0);
  cave.revealStatue();
  sfx.roar();
  stage.shake(0.5);
  hud.toast(`${DISPLAY_LENGTH} M · 동굴의 끝`, 2000);
}
function finish(won) {
  mode = won ? 'clear' : 'dead';
  if (won) sfx.win();
  else sfx.lose();
  const best = Math.max(Number(localStorage.getItem('manjang-best') || 0), s.tangerines);
  if (won) localStorage.setItem('manjang-best', String(best));
  hud.card({
    kicker: won ? `${DISPLAY_LENGTH} M · 동굴의 끝` : '앗, 뜨거워!',
    title: won ? '돌하르방을 찾았다!' : '용암에 잡혔어요',
    sub: won
      ? `검게 물들었던 돌하르방이 제 모습을 되찾았어요.<br/>모은 감귤 <b>${s.tangerines}</b>개 · 남은 하트 ${'♥'.repeat(s.hp)} · 최고 기록 감귤 ${best}개`
      : `${displayDist(s.x)} M 까지 달렸어요 (끝까지 ${DISPLAY_LENGTH - displayDist(s.x)} M)<br/>모은 감귤 ${s.tangerines}개`,
    buttons: won
      ? [
        { label: '다음 기억 찾으러 가기 →', primary: true, onClick: toSelect },
        { label: '다시 하기', onClick: () => { mode = 'ready'; start(); } },
      ]
      : [
        { label: '다시 하기', primary: true, onClick: () => { mode = 'ready'; start(); } },
        { label: '← 보스 고르기', onClick: toSelect },
      ],
  });
}
function updateInfo() {
  const k = Math.min(1, s.x / LENGTH);
  $dist.textContent = `${displayDist(s.x)} M`;
  $tang.textContent = `🍊 ${s.tangerines}`;
  $fill.style.width = `${k * 100}%`;
  $bot.style.left = `${k * 100}%`;
}

// ── 일어난 일에 맞춘 연출 ────────────────────────────
const at = (dy = 0) => new THREE.Vector3(s.x, s.y + dy, 0);
function react(events) {
  for (const e of events) {
    if (e === 'jump') {
      sfx.jump();
      hero.startle();
      particles.burst(at(0.1), { count: 6, color: [0xc8a080, 0x9a7a60], speed: 1.5, up: 1.5, life: 0.4, size: 0.9 });
    } else if (e === 'land') {
      sfx.land();
      particles.burst(at(0.05), { count: 8, color: [0xc8a080, 0x9a7a60], speed: 2, up: 1, life: 0.35, size: 0.9, flat: true });
    } else if (e === 'slideStart') {
      sfx.whoosh();
      particles.burst(at(0.05), { count: 10, color: [0xc8a080, 0x9a7a60], speed: 2.2, up: 0.8, life: 0.35, size: 0.9, flat: true });
    } else if (e === 'hurt') {
      sfx.hurt();
      stage.shake(0.35);
      stage.hitstop(0.07);
      cave.surge();
      hud.setHearts(Math.max(0, s.hp), MAX_HP);
      particles.burst(at(0.7), { count: 18, color: [0xffffff, 0xff8a3a, 0x8a8494], speed: 4, up: 3, life: 0.6, size: 1.1 });
      if (s.hp === 1) hud.toast('하트가 하나 남았어요!');
    } else if (e === 'fall') {
      sfx.splash();
      particles.burst(at(0.2), { count: 26, color: [0xffdc5a, 0xff8c1e, 0xc83c14], speed: 3.5, up: 7, life: 0.8, size: 1.3, gravity: 12 });
    } else if (e === 'pickup') {
      sfx.tick();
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
const sunDir = new THREE.Vector3(...CAVE.sun).normalize();
let camY = 2.5;
let runDust = 0;
reset();
showReady();

stage.loop((dt, t) => {
  if (mode === 'play') {
    const before = s.got.size;
    const ev = stepRunner(s, { jump: jumpPressed, slide: slidePressed, slideHeld: slideHeld() }, dt, course);
    if (s.got.size !== before) {
      for (const i of s.got) {
        if (!cave.tangerines[i].visible) continue;
        cave.take(i);
        particles.burst(cave.tangerines[i].position, { count: 8, color: [0xffb347, 0xffe08a], speed: 2, up: 2, life: 0.4, size: 0.9, gravity: 4 });
      }
    }
    react(ev);
    updateInfo();
    runDust -= dt;
    if (s.grounded && runDust <= 0) {
      runDust = s.sliding ? 0.03 : 0.12;
      // 슬라이드 중엔 등이 바닥을 쓸며 흙먼지가 더 많이 일어남
      const p = s.sliding ? new THREE.Vector3(s.x - 0.5, 0.08, 0) : at(0.05);
      particles.burst(p, { count: s.sliding ? 2 : 1, color: [0xb09070, 0x8a7060], speed: s.sliding ? 1.2 : 0.6, up: s.sliding ? 1.2 : 0.6, life: 0.35, size: 0.8 });
    }
  }
  jumpPressed = false;
  slidePressed = false;

  // 귤봇 모습
  hero.root.position.set(s.x, s.y, 0);

  // 슬라이드: 쪼그려 앉지 않고 발을 앞으로 뻗은 채 뒤로 누워 미끄러짐(팔은 머리 위로)
  const sliding = mode === 'play' && s.sliding;
  lie += ((sliding ? 1 : 0) - lie) * Math.min(1, dt * (sliding ? 18 : 10));
  hero.run(mode === 'play' && s.grounded && !sliding);
  hero.land(0);
  hero.armsUp(sliding ? 0.75 : cheered ? 1 : 0);
  hero.root.rotation.z = lie * LIE; // +z 로 돌리면 머리가 뒤(-x)로 넘어감, 발끝이 회전축
  hero.root.position.y = s.y + lie * 0.22 + (sliding ? Math.sin(t * 40) * 0.01 : 0); // 등이 바닥에 묻히지 않게
  if (heroBlob) heroBlob.visible = lie < 0.3;
  hero.root.visible = !(s.inv > 0 && mode === 'play' && Math.floor(t * 14) % 2 === 0);
  hero.update(mode === 'paused' ? 0 : dt, t);

  cave.update(mode === 'paused' ? 0 : dt, t, s.x, mode === 'paused' ? null : particles);
  if (mode === 'ending') {
    endT += dt;
    hero.lookAt(cave.statueHead());
    if (!cheered && cave.restored > 0.6) {
      // 돌하르방이 돌아오면 만세
      cheered = true;
      sfx.heart();
      hero.startle();
    }
    if (endT > 5.8) finish(true);
  }

  // 카메라: 귤봇 오른쪽 앞을 넓게 보며 따라감, 높이 뛰면 살짝 따라 올라감
  camY += (2.5 + Math.max(0, s.y - 1.4) * 0.5 - camY) * Math.min(1, dt * 4);
  // 동굴 끝에선 귤봇과 돌하르방이 함께 보이게 뒤로 물러남
  const end = mode === 'ending' || (mode === 'clear' && s.finished) ? Math.min(1, endT / 1.5) : 0;
  const ee = end * end * (3 - 2 * end);
  camPos.set(s.x + 2.6 + ee * 0.8, camY + ee * 0.9, 7.6 + ee * 3.4);
  camera.position.copy(camPos);
  camLook.set(s.x + 3.6 + ee * 0.6, camY - 0.55 + ee * 1.0, 0);
  camera.lookAt(camLook);
  // 그림자가 귤봇 주변에 생기도록 햇빛도 따라감
  world.sun.target.position.set(s.x + 4, 0, 0);
  world.sun.position.copy(world.sun.target.position).addScaledVector(sunDir, 60);
});
