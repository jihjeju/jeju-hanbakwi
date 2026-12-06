// 「바다 생물을 넘어서」 — 협재 해수욕장 바닷속 사이드 스크롤 액션. 규칙은 logic.js, 장면은 sea.js.
import * as THREE from 'three';
import { createStage } from '../../src/shared/stage.js';
import { createHud } from '../../src/shared/hud.js';
import { createCornerButtons } from '../../src/shared/corner.js';
import { makeShield } from './shield.js';
import { createHero, preloadHero } from '../../src/shared/hero.js';
import { sfx, toggleMute } from '../../src/shared/engine/audio.js';
import { recordClear } from '../../src/shared/logic/clears.js';
import { makeLevel, newSwimmer, stepSwim, phaseAt, PHASES, END_T, MAX_HP, H, START_Y } from './logic.js';
import { buildSea } from './sea.js';
import './style.css';

// 바닷속 분위기: 위에서 내리쬐는 밝은 빛, 푸른 물빛
const UNDERWATER = {
  top: 0xbfeefd, horizon: 0x7fd0f2, bottom: 0x3a9ad8, sun: [0.2, 1, 0.5], sunColor: 0xfff6e0, sunIntensity: 2.4,
  hemiSky: 0xe0f6ff, hemiGround: 0x3a8ab8, hemiIntensity: 1.2, fog: [40, 120], exposure: 1.0, bloom: 0.25,
};
const stage = createStage({ mood: UNDERWATER });
const { scene, camera, particles, world, input } = stage;
const hud = createHud();
preloadHero();

const level = makeLevel({ seed: 11 });
const sea = buildSea(scene, level);
const hero = createHero();
hero.root.rotation.order = 'ZYX'; // 오른쪽을 본 뒤(y) 화면 기준으로 기울임(z)
hero.root.rotation.y = -Math.PI / 2; // 오른쪽(+x)을 봄
const HERO_SCALE = 1.2;
hero.root.scale.setScalar(HERO_SCALE);
scene.add(hero.root);
const shield = makeShield(); // 쉴드 거품을 먹으면 허리 둘레를 도는 방패 두 개
scene.add(shield.root);
const heroBlob = hero.root.children.find((o) => o.isMesh); // 발밑 그림자(물속에선 숨김)
if (heroBlob) heroBlob.visible = false;

// 화면 위: 체력 게이지 5칸, 진행 막대(돌고래·문어 자리 표시, 끝은 검게 물든 테왁)
const hpEl = document.createElement('div');
hpEl.className = 'swim-hp';
hpEl.innerHTML = `<div class="swim-hp-bar" aria-label="체력">${'<i class="swim-hp-cell"></i>'.repeat(MAX_HP)}</div>`;
document.body.appendChild(hpEl);
const $hpBar = hpEl.querySelector('.swim-hp-bar');
const $cells = [...hpEl.querySelectorAll('.swim-hp-cell')];
const info = document.createElement('div');
info.className = 'swim-info';
const markAt = (name) => `${(PHASES.find((p) => p.name === name).t0 / END_T) * 100}%`;
info.innerHTML = `
  <div class="swim-progress"><div class="swim-fill"></div>
    <span class="swim-mark" style="left:${markAt('dolphin')}">🐬</span><span class="swim-mark" style="left:${markAt('octopus')}">🐙</span>
    <span class="swim-bot">🤖</span><img class="swim-exit" src="../../img/boss-tewak.png" alt="끝: 검게 물든 테왁" /></div>`;
document.body.appendChild(info);
const $fill = info.querySelector('.swim-fill');
const $bot = info.querySelector('.swim-bot');

let s = newSwimmer();
let mode = 'ready'; // ready → play ⇄ paused → dead | ending(테왁 연출) → clear
let endT = 0;
let cheered = false;

// ── 입력: Space·↑·W·클릭·화면 터치 = 위로 솟기 ──────────────
let flapPressed = false;
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') flapPressed = true;
});
const canvas = world.renderer.domElement;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  flapPressed = true;
});
input.onAction((a) => {
  if (a === 'jump') flapPressed = true; // 게임패드 A, 터치 「위로」 버튼
  if (a === 'pause') togglePause();
  if (a === 'mute') toggleMute();
  if (a === 'confirm' && mode === 'ready') start();
});

// ── 화면 흐름 ────────────────────────────────────────
const toSelect = () => { location.href = '../../index.html#select'; };
// 오른쪽 위: [멈춤][홈]. 멈춤은 게임 중에만, 홈은 언제나 보스 고르기로
const corner = createCornerButtons({ onPause: () => togglePause(), onHome: toSelect });
// 시험용: 주소 뒤에 ?at=70 을 붙이면 70초 지점(문어)부터 시작
const START_AT = Number(new URLSearchParams(location.search).get('at')) || 0;
const START_SHIELD = new URLSearchParams(location.search).has('shield'); // 시험용: ?shield=1 이면 쉴드를 들고 시작
function reset() {
  s = newSwimmer();
  s.t = START_AT;
  endT = 0;
  cheered = false;
  sea.reset();
  shield.off();
  if (START_SHIELD) { s.shield = true; shield.on(); }
  hero.armsUp(0);
  hero.root.visible = true;
  hud.hideBoss();
  // 시험용 ?at= 으로 보스 구간에서 시작하면 보스 막대도 바로
  if (phaseAt(s.t) === 'dolphin') hud.showBoss('돌고래');
  if (phaseAt(s.t) === 'octopus') hud.showBoss('문어');
  updateInfo();
}
function start() {
  if (mode === 'play') return;
  if (mode !== 'paused') reset();
  hud.hideCard();
  mode = 'play';
  sfx.start();
  hud.toast('바다 생물을 넘어 끝까지 헤엄쳐라', 1800);
}
function togglePause() {
  if (mode === 'play') {
    mode = 'paused';
    hud.card({
      kicker: '잠깐 멈춤',
      title: '쉬는 중',
      sub: '',
      buttons: [
        { label: '계속 헤엄치기', primary: true, onClick: start },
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
    kicker: '협재 해수욕장',
    title: '바다 생물을 넘어서',
    sub: '<b>위로</b> Space · ↑ · 클릭 · 화면 터치 — 가만히 있으면 가라앉아요<br/>'
      + '물고기·해파리 사이를 지나고, 돌고래가 던지는 전복·성게·해삼,<br/>'
      + '빨간 조준 뒤 돌진하는 상어, 문어의 다리 휘두르기를 피하세요.<br/>'
      + '바닥·수면에 닿아도 체력이 깎여요.<br/><b>거품 속 방패</b>에 닿으면 체력 1칸, 꽉 찼으면 쉴드가 생겨요.',
    buttons: [
      { label: '헤엄치기 시작!', primary: true, onClick: start },
      { label: '홈', onClick: toSelect },
    ],
  });
}
// 끝까지 버팀: 문어가 물러가고 검게 물든 "?" 테왁이 떠올라 원래대로 → 카드
function reachEnd() {
  mode = 'ending';
  endT = 0;
  hud.hideBoss();
  sea.reveal();
  sfx.whoosh();
}
function finish(won) {
  mode = won ? 'clear' : 'dead';
  if (won) {
    sfx.win();
    recordClear(window.localStorage, 'tewak'); // 첫 화면 보스 고르기에 「클리어」 표시
  } else sfx.lose();
  hud.card({
    kicker: won ? '협재 해수욕장' : '앗, 아야!',
    title: won ? '테왁을 찾았다!' : '체력이 다 떨어졌어요',
    sub: won ? '검게 물들었던 테왁이 제 모습을 되찾았어요.' : '',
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
  const k = Math.min(1, s.t / END_T);
  $fill.style.width = `${k * 100}%`;
  $bot.style.left = `${k * 100}%`;
  $cells.forEach((c, i) => c.classList.toggle('empty', i >= s.hp));
  $hpBar.classList.toggle('low', s.hp <= 2);
  $cells.forEach((c, i) => c.classList.toggle('shield', s.shield && i === s.hp - 1)); // 쉴드: 맨 오른쪽 찬 칸이 파란색
}

// ── 일어난 일에 맞춘 연출 ────────────────────────────
const at = (dy = 0) => new THREE.Vector3(0, s.y + dy, 0.5);
function bossBar() {
  const p = phaseAt(s.t);
  if (p === 'dolphin' || p === 'octopus') {
    const ph = PHASES.find((q) => q.name === p);
    hud.setBossHp(ph.t1 - s.t, ph.t1 - ph.t0); // 남은 시간만큼(다 버티면 물러감)
  }
}
function react(events) {
  for (const e of events) {
    if (e === 'flap') {
      sfx.jump();
      hero.startle();
      particles.burst(at(-0.2), { count: 3, color: [0xffffff, 0xd8f6ff], speed: 0.8, up: -0.5, life: 0.5, size: 0.7, gravity: -3 });
    } else if (e === 'hurt') {
      sfx.hurt();
      stage.shake(0.3);
      stage.hitstop(0.06);
      $hpBar.classList.remove('hit');
      void $hpBar.offsetWidth;
      $hpBar.classList.add('hit');
      particles.burst(at(0.3), { count: 14, color: [0xffffff, 0xff8a3a, 0x9ef0ff], speed: 3.5, up: 1.5, life: 0.5, size: 1, gravity: 0 });
      if (s.hp === 2) hud.toast('체력이 얼마 안 남았어요!');
    } else if (e === 'shield') {
      sfx.heart();
      const p = sea.bubbleAt([...s.got].pop()) ?? at();
      particles.burst(p, { count: 18, color: [0xffffff, 0x8fdcff, 0xdff6ff], speed: 3, up: 1, life: 0.6, size: 1, gravity: -2 });
      shield.on();
    } else if (e === 'heal') {
      sfx.heart();
      const p = sea.bubbleAt([...s.got].pop()) ?? at();
      particles.burst(p, { count: 18, color: [0xffffff, 0x7dffb0, 0xdff6ff], speed: 3, up: 1, life: 0.6, size: 1, gravity: -2 });
      const cell = $cells[s.hp - 1];
      cell?.classList.remove('gain');
      void cell?.offsetWidth;
      cell?.classList.add('gain'); // 새로 찬 칸이 톡
    } else if (e === 'shieldBreak') {
      sfx.hurt();
      stage.shake(0.2);
      shield.break(particles);
    } else if (e === 'edge') {
      sfx.splash();
      particles.burst(new THREE.Vector3(0, s.y < H / 2 ? 0.1 : H - 0.1, 0.5), { count: 10, color: [0xf0e0b0, 0xffffff], speed: 2.5, up: s.y < H / 2 ? 2 : -2, life: 0.5, size: 1, gravity: 0 });
    } else if (e === 'throw') {
      sfx.whoosh();
      sea.lunge();
    } else if (e === 'lock') {
      sfx.warn();
    } else if (e === 'dash') {
      sfx.whoosh();
      stage.shake(0.1);
    } else if (e === 'warn') {
      sfx.warn();
    } else if (e === 'sweep') {
      sfx.slam();
      stage.shake(0.15);
    } else if (e === 'phase:dolphin') {
      hud.showBoss('돌고래');
      sfx.roar();
    } else if (e === 'phase:wave2') {
      hud.hideBoss();
    } else if (e === 'phase:octopus') {
      hud.showBoss('문어');
      sfx.roar();
      stage.shake(0.4);
    } else if (e === 'dead') {
      finish(false);
    } else if (e === 'finish') {
      reachEnd();
    }
  }
}

// ── 루프 ─────────────────────────────────────────────
const sunDir = new THREE.Vector3(...UNDERWATER.sun).normalize();
let tilt = 0;
reset();
showReady();

stage.loop((dt, t) => {
  corner.setPaused(mode === 'paused');
  if (mode === 'play') {
    react(stepSwim(s, { flap: flapPressed }, dt, level));
    bossBar();
    updateInfo();
  }
  flapPressed = false;

  // 귤봇: 앞으로 누워 헤엄치는 자세, 오를 땐 고개를 들고 가라앉을 땐 숙임
  const want = mode === 'ending' || mode === 'clear' ? 0 : -0.95 + THREE.MathUtils.clamp(s.vy * 0.06, -0.35, 0.4);
  tilt += (want - tilt) * Math.min(1, dt * 8);
  hero.root.position.set(0, s.y - 0.45 + (mode === 'ready' ? Math.sin(t * 2) * 0.15 : 0), 0);
  hero.root.rotation.z = tilt; // -z 로 기울이면 머리가 앞(+x)으로
  hero.run(mode === 'play' || mode === 'ready'); // 다리를 저어 헤엄
  hero.armsUp(cheered ? 1 : 0);
  hero.root.visible = !(s.inv > 0 && mode === 'play' && Math.floor(t * 14) % 2 === 0);
  hero.update(mode === 'paused' ? 0 : dt, t);
  // 쉴드: 누운 귤봇 허리 둘레(발 쪽 원점에서 몸 방향으로 0.55 × 크기)
  const waist = 0.55 * HERO_SCALE;
  shield.update(mode === 'paused' ? 0 : dt, t, -Math.sin(tilt) * waist, hero.root.position.y + Math.cos(tilt) * waist, tilt, HERO_SCALE * 1.25);

  const gameT = mode === 'ending' || mode === 'clear' ? END_T + endT : s.t;
  sea.update(mode === 'paused' ? 0 : dt, gameT, s, mode === 'paused' ? null : particles);
  if (mode === 'ending' || mode === 'clear') {
    endT += mode === 'ending' ? dt : 0;
    hero.lookAt(sea.tewakPos);
    if (mode === 'ending' && !cheered && sea.restored > 0.6) {
      cheered = true;
      sfx.heart();
      hero.startle();
    }
    if (mode === 'ending' && endT > 5.8) finish(true);
  }

  // 카메라: 귤봇을 화면 왼쪽 1/3 에 두고 바다 전체 높이가 보이게
  const fit = (H + 2.4) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.position.set(4.6, START_Y - 0.1, fit);
  camera.lookAt(4.6, START_Y - 0.1, 0);
  world.sun.target.position.set(3, 0, 0);
  world.sun.position.copy(world.sun.target.position).addScaledVector(sunDir, 60);
});
