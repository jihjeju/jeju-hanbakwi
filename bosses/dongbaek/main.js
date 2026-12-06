// 「오름을 오르다」 — 성산일출봉을 오르는 정밀 플랫포머. 규칙은 logic.js, 장면은 oreum.js.
import * as THREE from 'three';
import { createStage } from '../../src/shared/stage.js';
import { createHud } from '../../src/shared/hud.js';
import { createCornerButtons } from '../../src/shared/corner.js';
import { createHero, preloadHero } from '../../src/shared/hero.js';
import { toy } from '../../src/shared/engine/materials.js';
import { sfx, toggleMute } from '../../src/shared/engine/audio.js';
import { recordClear } from '../../src/shared/logic/clears.js';
import {
  makeLevel, newClimber, stepClimb, respawn, chargeLevel, heightM, platX, WOOD_TIME, SEA_GAP,
  LANE_H, TOP, LEDGES, LEVELS, MAX_HP,
} from './logic.js';
import { buildOreum } from './oreum.js';
import './style.css';

// 맑은 바닷가 오후: 파란 하늘, 바다가 환하게
const OREUM_SKY = {
  top: 0x3f9ae6, horizon: 0xdff4ff, bottom: 0x8fd4f0, sun: [0.5, 0.7, 0.6], sunColor: 0xfff0d0, sunIntensity: 2.8,
  hemiSky: 0xd8eeff, hemiGround: 0x7a6a45, fog: [70, 260],
};
const stage = createStage({ mood: OREUM_SKY });
const { scene, camera, particles, world, input } = stage;
const hud = createHud();
preloadHero();

const level = makeLevel({ seed: 5 });
const oreum = buildOreum(scene, level);
const hero = createHero();
hero.root.rotation.y = Math.PI; // 화면 쪽을 봄
const HERO_SCALE = 1.15;
scene.add(hero.root);

// 귤봇 머리 위: 힘 모으기 5칸(누를수록 한 칸씩 켜짐)
const gauge = new THREE.Group();
const GAUGE_ON = [0x7dffb0, 0xc8ff6a, 0xffe14a, 0xffa53a, 0xff5a3a];
const gaugeCells = [];
for (let i = 0; i < LEVELS; i++) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), toy(0xffffff, { cache: false, emissive: 0x000000 }));
  m.position.x = (i - (LEVELS - 1) / 2) * 0.42;
  gauge.add(m);
  gaugeCells.push(m);
}
const gaugeBack = new THREE.Mesh(new THREE.BoxGeometry(LEVELS * 0.42 + 0.12, 0.46, 0.2), toy(0x2b2233, { cache: false }));
gaugeBack.position.z = -0.12;
gauge.add(gaugeBack);
gauge.traverse((o) => { if (o.isMesh) { o.material.depthTest = false; o.renderOrder = o === gaugeBack ? 5 : 6; } }); // 발판에 가려지지 않게
gauge.visible = false;
scene.add(gauge);

// 나무 발판 앞면: 부서지기까지 남은 시간 게이지(초록 → 노랑 → 빨강으로 부드럽게 줄어듦)
const woodBar = new THREE.Group();
const woodBack = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.08), toy(0x2b2233, { cache: false }));
const woodFill = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1), toy(0x5ee87a, { cache: false, emissive: 0x5ee87a, emissiveIntensity: 0.35 }));
woodFill.position.z = 0.02;
woodBar.add(woodBack, woodFill);
woodBar.traverse((o) => { if (o.isMesh) { o.material.depthTest = false; o.renderOrder = o === woodBack ? 5 : 6; } });
woodBar.visible = false;
scene.add(woodBar);
const BAR_GREEN = new THREE.Color(0x5ee87a);
const BAR_YELLOW = new THREE.Color(0xffd23a);
const BAR_RED = new THREE.Color(0xff4a3a);
let woodShown = 1; // 화면에 보이는 남은 양(부드럽게 따라감)
let woodKey = '';
function updateWoodBar(dt, t) {
  const p = !s.air && s.plat >= 0 ? level.lanes[s.lane].plats[s.plat] : null;
  if ((mode !== 'play' && mode !== 'paused') || !p || p.kind !== 'wood') {
    woodBar.visible = false;
    woodKey = '';
    return;
  }
  const lane = level.lanes[s.lane];
  if (woodKey !== `${s.lane}`) { woodKey = `${s.lane}`; woodShown = 1; } // 새 나무 발판에 올라섬
  const left = Math.max(0, 1 - s.standT / WOOD_TIME);
  woodShown += (left - woodShown) * Math.min(1, dt * 10);
  const W = p.w * 0.8;
  const H = 0.2;
  woodBar.visible = true;
  woodBar.position.set(platX(lane, p, s.t), lane.y - 0.2, 1.25);
  woodBack.scale.set(W + 0.1, H + 0.1, 1);
  const fw = Math.max(0.001, W * woodShown);
  woodFill.scale.set(fw, H, 1);
  woodFill.position.x = -W / 2 + fw / 2;
  const c = woodShown > 0.5 ? BAR_YELLOW.clone().lerp(BAR_GREEN, (woodShown - 0.5) * 2) : BAR_RED.clone().lerp(BAR_YELLOW, woodShown * 2);
  woodFill.material.color.copy(c);
  woodFill.material.emissive.copy(c);
  // 얼마 안 남으면 깜빡
  woodFill.material.emissiveIntensity = woodShown < 0.3 ? 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 18)) : 0.35;
}

// 화면 왼쪽: 높이 막대(맨 위는 검게 물든 동백꽃), 몇 m 올랐는지
hud.setHearts(MAX_HP, MAX_HP);
const info = document.createElement('div');
info.className = 'climb-info';
const markAt = (lane) => `${(lane / TOP) * 100}%`;
info.innerHTML = `
  <img class="climb-goal" src="../../img/boss-dongbaek.png" alt="정상: 검게 물든 동백꽃" />
  <div class="climb-bar"><div class="climb-fill"></div>
    ${LEDGES.slice(1, -1).map((i) => `<i class="climb-mark" style="bottom:${markAt(i)}"></i>`).join('')}
    <span class="climb-bot">🤖</span></div>
  <div class="climb-m">0m</div>`;
document.body.appendChild(info);
const $fill = info.querySelector('.climb-fill');
const $bot = info.querySelector('.climb-bot');
const $m = info.querySelector('.climb-m');

let s = newClimber(level);
let mode = 'ready'; // ready → play ⇄ paused → dead | ending(동백꽃 연출) → clear
let endT = 0;
let cheered = false;

// ── 입력: Space·↑·W·마우스·화면 터치를 누르고 있기 → 떼면 점프 ─────────
let pointerHeld = false;
let needRelease = false; // 시작 버튼을 누른 그 손으로 바로 힘 모으지 않게
const canvas = world.renderer.domElement;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  pointerHeld = true;
});
const up = () => { pointerHeld = false; };
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);
window.addEventListener('blur', up);
input.onAction((a) => {
  if (a === 'pause') togglePause();
  if (a === 'mute') toggleMute();
  if (a === 'confirm' && mode === 'ready') start();
});
const heldNow = () => pointerHeld || input.jumpHeld() || input.keys.has('ArrowUp') || input.keys.has('KeyW');

// ── 화면 흐름 ────────────────────────────────────────
const toSelect = () => { location.href = '../../index.html#select'; };
const corner = createCornerButtons({ onPause: () => togglePause(), onHome: toSelect });
// 시험용: 주소 뒤에 ?lane=132 를 붙이면 132층(정상 구간 시작)부터
const START_LANE = Math.min(TOP - 1, Number(new URLSearchParams(location.search).get('lane')) || 0);
function reset() {
  s = newClimber(level);
  if (START_LANE > 0) {
    // 그 층에서 시작
    const li = START_LANE;
    const lane = level.lanes[li];
    s.from = { lane: li, plat: lane.ledge ? -1 : 0 };
    s.best = li;
    respawn(s, level);
    s.sea = lane.y - SEA_GAP; // 그 층 아래에서 바다 시작
  }
  endT = 0;
  cheered = false;
  camY = s.y;
  oreum.reset();
  hero.armsUp(0);
  hero.root.visible = true;
  updateInfo();
}
function start() {
  if (mode === 'play') return;
  if (mode !== 'paused') reset();
  hud.hideCard();
  mode = 'play';
  needRelease = true;
  sfx.start();
  hud.toast('점프로 정상을 올라라!', 1800);
}
function togglePause() {
  if (mode === 'play') {
    mode = 'paused';
    hud.card({
      kicker: '잠깐 멈춤',
      title: '쉬는 중',
      sub: '',
      buttons: [
        { label: '계속 오르기', primary: true, onClick: start },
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
    kicker: '성산일출봉',
    title: '오름을 오르다',
    sub: '<b>꾹 누르기</b> Space · ↑ · 클릭 · 화면 터치 — 누른 시간만큼 높이 뛰어요(1.2초 동안 5단계)<br/>'
      + '층마다 하나씩 <b>왔다 갔다 하는 발판</b>을 타고, 위층 발판이 머리 위로 올 때 <b>위로만</b> 뛰어 정상까지!<br/>'
      + '<b>돌</b> 보통 · <b>진흙</b> 한 단계 덜 뛰어요 · <b>나무</b> 3초 안에 안 뛰면 부서져요(3초 뒤 다시 생겨요)<br/>'
      + '발판을 놓치면 아래로 떨어져요. 차오르는 <b>바다</b>에 빠지거나 <b>맨 밑 흙길 바닥</b>까지 떨어지면<br/>체력이 1 깎이고 뛰었던 발판에서 다시 시작해요.',
    buttons: [
      { label: '오르기 시작!', primary: true, onClick: start },
      { label: '홈', onClick: toSelect },
    ],
  });
}
function reachTop() {
  mode = 'ending';
  endT = 0;
  oreum.reveal(s.x);
  sfx.whoosh();
}
function finish(won) {
  mode = won ? 'clear' : 'dead';
  gauge.visible = false;
  if (won) {
    sfx.win();
    recordClear(window.localStorage, 'dongbaek'); // 첫 화면 보스 고르기에 「클리어」 표시
  } else sfx.lose();
  hud.card({
    kicker: won ? '성산일출봉' : '앗, 아야!',
    title: won ? '동백꽃을 찾았다!' : '체력이 다 떨어졌어요',
    sub: won ? '검게 물들었던 동백꽃이 제 모습을 되찾았어요.' : '',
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
function updateInfo() {
  const k = Math.min(1, Math.max(0, s.y) / (TOP * LANE_H));
  $fill.style.height = `${k * 100}%`;
  $bot.style.bottom = `${k * 100}%`;
  $m.textContent = `${heightM(s.y)}m`;
  hud.setHearts(s.hp, MAX_HP);
}

// ── 일어난 일에 맞춘 연출 ────────────────────────────
const feet = (dy = 0) => new THREE.Vector3(s.x, s.y + dy, 0.6);
const DUST = { stone: [0xdfe3e6, 0xb0b6bb], mud: [0x8e6038, 0x5a3a22], wood: [0xd8a868, 0x8a5a30], ground: [0xe0c08a, 0xb08850] };
const kindNow = () => (s.plat < 0 ? 'ground' : level.lanes[s.lane].plats[s.plat].kind);
function react(events) {
  for (const e of events) {
    if (e.startsWith('charge:')) {
      const n = Number(e.slice(7));
      if (n > 1) sfx.tick();
      gaugeCells[n - 1].scale.setScalar(1.5);
    } else if (e === 'jump') {
      sfx.jump();
      hero.startle();
      particles.burst(feet(0.1), { count: 6, color: DUST[kindNow()], speed: 1.6, up: 1, life: 0.4, size: 0.8, gravity: 6 });
    } else if (e === 'mud') {
      sfx.splash();
      particles.burst(feet(0.1), { count: 8, color: DUST.mud, speed: 2, up: 2, life: 0.5, size: 0.9, gravity: 12 });
    } else if (e === 'land') {
      sfx.land();
      landFlash = 0.15; // 내려앉을 때 잠깐 웅크림
      particles.burst(feet(0.05), { count: 6, color: DUST[kindNow()], speed: 1.8, up: 0.6, life: 0.35, size: 0.8, gravity: 6 });
    } else if (e === 'crack') {
      sfx.warn();
    } else if (e === 'break') {
      sfx.boom();
      stage.shake(0.15);
      particles.burst(feet(-0.1), { count: 16, color: DUST.wood, speed: 3.5, up: 1.5, life: 0.8, size: 1.1, gravity: 14 });
    } else if (e === 'drop') {
      sfx.whoosh();
    } else if (e === 'fall') {
      sfx.hurt();
      stage.shake(0.25);
      stage.hitstop(0.05);
      if (s.hp === 3) hud.toast('체력이 얼마 안 남았어요!');
    } else if (e === 'splash') {
      sfx.splash();
      particles.burst(new THREE.Vector3(s.splashAt.x, s.splashAt.y, 0.6), { count: 18, color: [0xffffff, 0x9ef0ff, 0x2bb6c9], speed: 3, up: 4, life: 0.7, size: 1.1, gravity: 12 });
    } else if (e === 'respawn') {
      particles.burst(feet(0.6), { count: 12, color: [0xffffff, 0xffe08a], speed: 2, up: 1, life: 0.5, size: 0.9, gravity: 0 });
    } else if (e === 'dead') {
      finish(false);
    } else if (e === 'finish') {
      reachTop();
    }
  }
}

// ── 루프 ─────────────────────────────────────────────
const sunDir = new THREE.Vector3(...OREUM_SKY.sun).normalize();
const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
let camY = s.y;
let crouch = 0;
let landFlash = 0;
reset();
showReady();

stage.loop((dt, t) => {
  corner.setPaused(mode === 'paused');
  let held = heldNow();
  if (needRelease) {
    if (!held) needRelease = false;
    held = false;
  }
  if (mode === 'play') {
    react(stepClimb(s, { held }, dt, level));
    updateInfo();
  }

  // 귤봇: 힘을 모으는 동안 웅크림, 공중에선 팔을 위로
  const charging = mode === 'play' && s.charging;
  crouch += ((charging ? 0.35 + (chargeLevel(s.charge) / LEVELS) * 0.25 : 0) - crouch) * Math.min(1, dt * 10);
  hero.root.position.set(s.x, s.y + (mode === 'ready' ? Math.abs(Math.sin(t * 3)) * 0.15 : 0), 0);
  hero.root.scale.set(HERO_SCALE * (1 + crouch * 0.08), HERO_SCALE * (1 - crouch * 0.15), HERO_SCALE * (1 + crouch * 0.08));
  hero.run(false);
  // 힘 모으는 동안은 웅크린 자세로 가만히(서 있는 동작의 팔 흔들기 대신)
  landFlash = Math.max(0, landFlash - dt);
  hero.land(charging || landFlash > 0 ? 1 : 0);
  hero.armsUp(cheered ? 1 : s.air && s.vy > 0 ? 0.6 : 0);
  hero.update(mode === 'paused' ? 0 : dt, t);

  // 힘 모으기 칸
  gauge.visible = charging;
  if (charging) {
    const n = chargeLevel(s.charge);
    gauge.position.set(s.x, s.y + 2.1 - crouch * 0.7, 1.2);
    gaugeCells.forEach((m, i) => {
      const on = i < n;
      m.material.color.setHex(on ? GAUGE_ON[i] : 0x5a5060);
      m.material.emissive.setHex(on ? GAUGE_ON[i] : 0x000000);
      m.material.emissiveIntensity = on ? 0.35 : 0;
      m.scale.setScalar(THREE.MathUtils.lerp(m.scale.x, 1, Math.min(1, dt * 12)));
    });
  }

  oreum.update(mode === 'paused' ? 0 : dt, t, s, mode === 'paused' ? null : particles, camY);
  updateWoodBar(mode === 'paused' ? 0 : dt, t);
  if (mode === 'ending' || mode === 'clear') {
    endT += mode === 'ending' ? dt : 0;
    hero.lookAt(oreum.flowerPos);
    if (mode === 'ending' && !cheered && oreum.restored > 0.6) {
      cheered = true;
      sfx.heart();
      hero.startle();
    }
    if (mode === 'ending' && endT > 4.2) finish(true);
  }

  // 카메라: 귤봇을 화면 아래쪽 1/3 에 두고 위쪽(올라갈 곳)을 넓게, 양옆 발판 길이가 다 보이게
  const aspect = camera.aspect || 1.6;
  const dist = THREE.MathUtils.clamp(10.5 / (aspect * tanHalf), 13, 24);
  const wantY = mode === 'ending' || mode === 'clear' ? TOP * LANE_H + 0.8 : s.y;
  camY += (wantY - camY) * Math.min(1, dt * (s.air ? (s.vy < -12 ? 6 : 2.5) : 4)); // 빨리 떨어질 땐 빨리 따라감
  camera.position.set(0, camY + 3.4, dist);
  camera.lookAt(0, camY + 2.9, 0);
  world.sun.target.position.set(0, camY, 0);
  world.sun.position.copy(world.sun.target.position).addScaledVector(sunDir, 60);
});
