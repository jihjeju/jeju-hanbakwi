// 「제주도를 지켜라」(한라산) — 다섯째 칸, 마지막 보스. 두 페이즈로 이루어짐. 규칙은 logic.js.
//   1페이즈: 귤봇이 하늘에서 한라산 분화구 속으로 떨어져 내려감. 위에서 한라산을 내려다보며,
//            내려갈수록 한라산과 분화구 입구가 점점 커짐. 밑에서 올라오는 분화구·악령을 왼쪽·오른쪽으로 피함.
//            깊어질수록 한라산 연기가 앞을 가려(그동안 장애물이 안 보임) 외워서 피해야 함. 체력 5, 0 이면 끝.
//   2페이즈: 「안으로」를 누르면 한라산 내부(inside.js, 규칙 logic2.js). 용암 동굴 길을 달리며 귤을 저절로 쏘고,
//            클릭·터치(또는 스페이스)를 누르고 있으면 기를 모으고 떼면 에너지볼 — 1초 동안 3단계(2·5·10 데미지).
//            왼쪽·가운데·오른쪽 길로 굴러오는 분화구(숫자 = 체력)를 부숨. 하나라도 놓치면(닿거나 지나가면) 끝.
//            끝까지 달리면 보라 눈알 화산이 다가와 최후의 화산폭발 — 10초 안에 체력 100 을 깎으면 클리어(recordClear 'hallasan').
//            이때만 3단계에서 4초 더(모두 5초) 누르면 100 데미지 에너지파. (화면에는 '페이즈' 글자를 쓰지 않음)
// 조작: A·D / ←·→ , 휴대폰·앱은 기울기 센서(자이로), 센서가 없으면 화면을 누른 쪽으로.
import * as THREE from 'three';
import { createStage, makeSea } from '../../src/shared/stage.js';
import { createHud } from '../../src/shared/hud.js';
import { createCornerButtons } from '../../src/shared/corner.js';
import { createHero, preloadHero } from '../../src/shared/hero.js';
import { sfx } from '../../src/shared/engine/audio.js';
import { createHallasan } from '../../src/title/hallasan.js';
import { toy, mesh } from '../../src/shared/engine/materials.js';
import { orangeSky } from './sky.js';
import { createSmoke } from './smoke.js';
import { makeCrater, makeGhost, tickMagma } from './obstacles.js';
import { createInside, ORIGIN, FLOOR_Y } from './inside.js';
import { RUN_LEN, CHARGE_DMG, WAVE_HOLD, chargeLevel, newRun2, step2, startFinal } from './logic2.js';
import { recordClear, getClear, FIRST_FOUR } from '../../src/shared/logic/clears.js';

const TEST = new URLSearchParams(location.search);
import {
  MAX_HP, DEPTH, makeCourse, newRun, step, laneX, levelAt, smokePlan, nearestLaneX, hopLane, newHopper, hopToward,
} from './logic.js';
import './style.css';

// 주황 하늘: 하늘 그림은 sky.js 가 입히고, 여기 색은 빛·안개(멀리 바다가 주황빛에 녹아듦)
const HALLA_SKY = {
  top: 0xff7a2e, horizon: 0xff9a50, bottom: 0xd8482a, sun: [0.5, 0.7, 0.4],
  sunColor: 0xffb070, sunIntensity: 2.4, hemiSky: 0xffb080, hemiGround: 0x4a2418, hemiIntensity: 1.0,
  fog: [320, 1700], exposure: 0.95, bloom: 0.22,
};
const stage = createStage({ mood: HALLA_SKY });
const { scene, camera, particles, world, input } = stage;
camera.near = 0.5; // 멀리 있는 섬·모래·바다의 앞뒤가 뒤섞여 반짝이지 않게(깊이 정밀도)
camera.far = 4000;
camera.updateProjectionMatrix();
world.sky.scale.setScalar(8); // 하늘 공을 넓혀(반지름 2400) 멀리 있는 바다·한라산이 하늘 밖으로 안 나가게
orangeSky(world);
world.sun.shadow.camera.far = 200;
preloadHero();

// ── 아래: 제주 바다 · 섬 · 화난 한라산(크게) ──
const HALLA_S = 5;
const sea = makeSea({ size: 4000, seg: 80, color: 0x1a9ed0, emissive: 0x0a4a70, y: -0.8, amp: 0.4 });
scene.add(sea);
const island = mesh(new THREE.CylinderGeometry(240, 260, 8, 18), toy(0x5f9c46), { receive: true });
island.position.y = -1.8; // 윗면 2.2
const beach = mesh(new THREE.CylinderGeometry(270, 285, 5, 18), toy(0xe6c98c), { receive: true });
beach.position.y = -1.5; // 윗면 1.0 — 바다 물결(최고 -0.4)·섬 윗면과 넉넉히 떨어뜨려 반짝임 없앰
scene.add(island, beach);
const halla = createHallasan({ anger: 1 });
halla.root.scale.setScalar(HALLA_S);
scene.add(halla.root);
const CRATER = halla.craterTop();
const smoke = createSmoke(scene, CRATER, { count: 90, top: CRATER.y + 420, scale: HALLA_S });
const outside = [sea, island, beach, halla.root];

// ── 한라산 내부(「안으로」를 누르면) ──
const INSIDE_MOOD = {
  top: 0xffc890, horizon: 0xffc08a, bottom: 0xffb070, sun: [0.2, 1, 0.3],
  sunColor: 0xffa060, sunIntensity: 0.7, hemiSky: 0xff9050, hemiGround: 0x2a0e04, hemiIntensity: 0.55,
  fog: [55, 160], exposure: 0.9, bloom: 0.55,
};
const inside = createInside(scene);
const insideSmoke = createSmoke(scene, inside.craterWorld, { count: 40, top: inside.craterWorld.y + 45, scale: 1.6 });

// ── 떨어지는 길: 하늘 높은 곳에서 분화구로 비스듬히 곧게 내려감 ──
// D: 분화구에서 하늘(출발점) 쪽 방향, R: 화면 오른쪽, U: 화면 위쪽
const PITCH = THREE.MathUtils.degToRad(36); // 내려다보는 각도
const D = new THREE.Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
const R = new THREE.Vector3(1, 0, 0);
const U = new THREE.Vector3(0, Math.cos(PITCH), -Math.sin(PITCH));
const END = CRATER.clone().addScaledVector(D, 2); // 분화구 입구 바로 위
const pathAt = (depth, out = new THREE.Vector3()) => out.copy(END).addScaledVector(D, DEPTH - depth);
const FACE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, D, new THREE.Vector3().crossVectors(R, D)));

// ── 귤봇: 배를 아래로, 두 팔을 앞으로 뻗은 슈퍼히어로 낙하 자세 ──
const hero = createHero();
hero.root.scale.setScalar(1.3);
hero.armsUp(1);
scene.add(hero.root);
const heroBase = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + PITCH * 0.4, 0, 0));
const tiltQ = new THREE.Quaternion();
const tiltE = new THREE.Euler();

// ── 장애물(보이는 범위에 있는 줄만 만들어 둠) ──
const VIEW_AHEAD = 95;
const live = new Map(); // 줄 번호 → [{ obj, o }]
function syncObstacles(s, t) {
  const rows = s.course.rows;
  for (let i = Math.max(0, s.next - 2); i < rows.length && rows[i].y < s.depth + VIEW_AHEAD; i++) {
    if (live.has(i)) continue;
    const list = rows[i].obs.map((o) => {
      const obj = o.kind === 'crater' ? makeCrater() : makeGhost();
      obj.quaternion.copy(FACE);
      pathAt(rows[i].y, obj.position).addScaledVector(R, laneX(o.lane));
      scene.add(obj);
      return { obj, o };
    });
    live.set(i, list);
  }
  for (const [i, list] of live) {
    const row = rows[i];
    const ahead = row.y - s.depth;
    if (ahead < -12) {
      for (const { obj } of list) scene.remove(obj);
      live.delete(i);
      continue;
    }
    // 멀리서 나타날 땐 작게 시작해 커지며 등장
    const grow = THREE.MathUtils.smoothstep(VIEW_AHEAD - ahead, 0, 14);
    for (const { obj } of list) {
      obj.scale.setScalar(1.25 * grow);
      obj.userData.update(t);
    }
  }
}
function clearObstacles() {
  for (const list of live.values()) for (const { obj } of list) scene.remove(obj);
  live.clear();
}

// ── 앞을 가리는 화산 연기(깊어질수록 더 자주·오래) ──
const GUST_N = 34;
const gustMesh = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 0),
  toy(0x1c1517, { matte: true, rough: 1, emissive: 0x2a0e06, emissiveIntensity: 0.3 }),
  GUST_N,
);
gustMesh.frustumCulled = false;
gustMesh.castShadow = false;
scene.add(gustMesh);
const gustPuffs = Array.from({ length: GUST_N }, (_, i) => ({
  a: (i / GUST_N) * Math.PI * 2, r: 0.2 + Math.random(), d: 7 + Math.random() * 7, s: 2.6 + Math.random() * 2.2, ph: Math.random() * 6,
}));
const gd = new THREE.Object3D();
const gp = new THREE.Vector3();
let gustT = 0; // 다음 연기까지
let gustLeft = 0; // 가리고 있는 남은 시간
let cover = 0; // 0 맑음 ~ 1 꽉 가림
function updateGust(dt, t, depth, running) {
  const plan = smokePlan(levelAt(depth));
  if (running && plan) {
    gustT -= dt;
    if (gustT <= 0 && gustLeft <= 0) {
      gustLeft = plan.hold;
      gustT = plan.every;
    }
  }
  gustLeft = Math.max(0, gustLeft - dt);
  const want = gustLeft > 0 ? 1 : 0;
  cover += (want - cover) * Math.min(1, dt * (want ? 5 : 2.5));
  for (let i = 0; i < GUST_N; i++) {
    const p = gustPuffs[i];
    const swirl = p.a + t * 0.35;
    pathAt(depth + p.d, gp)
      .addScaledVector(R, Math.cos(swirl) * p.r * 6.5 + Math.sin(t + p.ph) * 0.6)
      .addScaledVector(U, Math.sin(swirl) * p.r * 4.5 - 0.5);
    // 가장자리에서 밀려 들어와 가운데를 덮음
    gp.addScaledVector(R, Math.sign(Math.cos(swirl)) * (1 - cover) * 12);
    gd.position.copy(gp);
    gd.scale.setScalar(p.s * cover);
    gd.rotation.set(p.ph + t * 0.2, p.ph * 2 + t * 0.15, 0);
    gd.updateMatrix();
    gustMesh.setMatrixAt(i, gd.matrix);
  }
  gustMesh.instanceMatrix.needsUpdate = true;
  gustMesh.visible = cover > 0.01;
}

// ── 화면 위: 체력 · 깊이 막대 ──
const hud = createHud();
const meter = document.createElement('div');
meter.className = 'dive-meter';
meter.innerHTML = '<div class="dive-fill"></div><span class="dive-bot">🤖</span><span class="dive-goal">🌋</span>';
document.body.appendChild(meter);
const $fill = meter.querySelector('.dive-fill');
// 기 모으기 단계 막대(누르고 있을 때만, 화면 아래 가운데)
const chargeBar = document.createElement('div');
chargeBar.className = 'charge-bar';
chargeBar.innerHTML = '<div class="charge-fill"></div>'
  + [1, 2, 3, 4].map((lv) => `<span class="charge-pip${lv === 4 ? ' wave' : ''}" data-lv="${lv}">${lv === 4 ? '에너지파 100' : CHARGE_DMG[lv]}</span>`).join('');
document.body.appendChild(chargeBar);
const $cfill = chargeBar.querySelector('.charge-fill');
const $pips = [...chargeBar.querySelectorAll('.charge-pip')];
const $bot = meter.querySelector('.dive-bot');

// ── 조작: 키보드 · 기울기 센서 · 화면 누르기 ──
// 키(A·D·←·→)나 화면 왼쪽·오른쪽을 한 번 누를 때마다 옆 길로 한 칸씩 쏙.
// 기울기 센서: 시작할 때 들고 있던 기울기를 0 으로 잡고, 왼쪽·오른쪽으로 조금(9°쯤) 기울이면 그쪽 길로.
// 어느 쪽이든 한 번에 한 칸만, 옮긴 뒤 0.5초는 쉼(hopToward).
const hop = newHopper(); // 지금 길(-1·0·1)과 쉬는 시간
let pressWant = null; // 키·화면으로 가려는 길(다다르면 null)
let tiltLane = null; // 기울기 센서가 고른 길(센서가 없으면 null)
let tiltZero = null;
let lastPress = -10; // 마지막으로 키·화면을 누른 때(누른 직후엔 기울기보다 누르기가 먼저)
const TILT_ON = 9;
const TILT_OFF = 6;
function onOrient(e) {
  if (e.gamma == null || (mode !== 'play' && mode !== 'inside')) return;
  const ang = screen.orientation?.angle ?? window.orientation ?? 0;
  // 화면이 가로로 돌아가 있으면 좌우 기울기 축이 바뀜
  const raw = ang === 90 ? e.beta : ang === -90 || ang === 270 ? -e.beta : e.gamma;
  if (tiltZero == null) tiltZero = raw;
  const deg = raw - tiltZero;
  const cur = tiltLane ?? 0;
  // 조금 덜 기울여도 그 길에 머무름(왔다 갔다 떨리지 않게)
  if (deg > (cur === 1 ? TILT_OFF : TILT_ON)) tiltLane = 1;
  else if (deg < -(cur === -1 ? TILT_OFF : TILT_ON)) tiltLane = -1;
  else if (Math.abs(deg) < (cur === 0 ? TILT_ON : TILT_OFF)) tiltLane = 0;
}
async function enableTilt() {
  tiltZero = null;
  tiltLane = null;
  try {
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      if ((await DOE.requestPermission()) !== 'granted') return;
    }
    window.removeEventListener('deviceorientation', onOrient);
    window.addEventListener('deviceorientation', onOrient);
  } catch { /* 센서를 못 쓰면 키·화면 누르기로 */ }
}
function press(dir) {
  if (mode !== 'play' && mode !== 'inside') return;
  pressWant = hopLane(pressWant ?? hop.lane, dir);
  lastPress = performance.now() / 1000;
}
// 한라산 내부: 누르고 있으면 기를 모으고, 떼면 에너지볼
let charging = false;
let hold = 0; // 누르고 있는 시간(초)
let release = null; // 이번 프레임에 뗐으면 누른 시간
function chargeStart() {
  if (mode !== 'inside' || charging) return;
  charging = true;
  hold = 0;
}
function chargeEnd() {
  if (!charging) return;
  charging = false;
  if (mode === 'inside') release = hold;
}
window.addEventListener('pointerup', chargeEnd);
window.addEventListener('pointercancel', chargeEnd);
window.addEventListener('blur', () => { charging = false; });
window.addEventListener('keyup', (e) => { if (e.code === 'Space') chargeEnd(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) chargeStart();
  if (e.repeat) return;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') press(-1);
  if (e.code === 'KeyD' || e.code === 'ArrowRight') press(1);
});
window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  if (mode === 'inside') {
    chargeStart(); // 내부에서는 화면 클릭·터치가 기 모으기(길 옮기기는 키·기울이기)
    return;
  }
  if (e.pointerType === 'mouse') return;
  press(e.clientX < window.innerWidth / 2 ? -1 : 1);
});

// ── 화면 흐름 ──
const toSelect = () => { location.href = '../../index.html#select'; };
let mode = 'ready'; // ready → play ⇄ paused → dead | enter(분화구로 쏙) → done → land(내부로 착지) → inside ⇄ paused → dead2 | won
let s = newRun(makeCourse({ seed: 7 }));
let endT = 0;
let pausedFrom = 'play';
function togglePause() {
  if (mode === 'play' || mode === 'inside') {
    pausedFrom = mode;
    mode = 'paused';
    hud.card({
      kicker: '잠깐 멈춤', title: '제주도를 지켜라', sub: '',
      buttons: [{ label: '계속하기', primary: true, onClick: () => { hud.hideCard(); mode = pausedFrom; } }, { label: '홈', onClick: toSelect }],
    });
  } else if (mode === 'paused') {
    hud.hideCard();
    mode = pausedFrom;
  }
}
createCornerButtons({ onPause: togglePause, onHome: toSelect });
// 시험용: 주소 뒤에 ?at=400 을 붙이면 깊이 400 부터
const START_AT = Math.min(DEPTH - 1, Number(new URLSearchParams(location.search).get('at')) || 0);
function reset() {
  clearObstacles();
  s = newRun(makeCourse({ seed: 7 + Math.floor(Math.random() * 1000) }));
  s.depth = START_AT;
  while (s.next < s.course.rows.length && s.course.rows[s.next].y <= START_AT + 12) s.next += 1;
  endT = 0;
  gustT = 4;
  gustLeft = 0;
  cover = 0;
  hero.root.visible = true;
  hud.setHearts(s.hp, MAX_HP);
  hop.lane = 0;
  hop.wait = 0;
  pressWant = null;
}
function start() {
  reset();
  enableTilt();
  hud.hideCard();
  sfx.start();
  sfx.whoosh();
  mode = 'play';
}
function intro() {
  reset();
  hud.card({
    kicker: '한라산',
    title: '제주도를 지켜라',
    sub: '검은 연기를 뿜는 한라산 분화구 속으로 뛰어들어요!<br/>'
      + '<b>A · D</b> 또는 <b>← · →</b>, 휴대폰은 <b>기울여서</b> 왼쪽·오른쪽으로 움직여요.<br/>'
      + '밑에서 올라오는 <b>분화구</b>와 <b>악령</b>을 피해요. 내려갈수록 <b>연기</b>가 앞을 가리니 미리 외워 두세요!',
    buttons: [{ label: '뛰어들기!', primary: true, onClick: start }, { label: '홈', onClick: toSelect }],
  });
}
function gameOver() {
  mode = 'dead';
  sfx.lose();
  hud.card({
    kicker: '앗, 아야!',
    title: '한라산에 들어가지 못했어요',
    sub: `분화구까지 ${Math.round((s.depth / DEPTH) * 100)}% 내려갔어요.`,
    buttons: [{ label: '다시 하기', primary: true, onClick: start }, { label: '홈', onClick: toSelect }],
  });
}
function phaseClear() {
  mode = 'done';
  sfx.win();
  hud.card({
    title: '한라산 내부로',
    buttons: [{ label: '안으로', primary: true, onClick: goInside }, { label: '홈', onClick: toSelect }],
  });
}
// 「안으로」: 바깥 세상을 끄고 한라산 내부 동굴로, 귤봇이 위에서 떨어져 내려와 착지 → 달리기 시작
let s2 = null;
let inT = 0;
let heroX = 0;
let scroll = 0;
function goInside() {
  hud.hideCard();
  clearObstacles();
  for (const o of outside) o.visible = false;
  gustMesh.visible = false;
  world.sky.visible = false;
  scene.background = new THREE.Color(0xffc08a); // 뒷배경: 연한 주황(안개와 같은 색이라 먼 곳이 주황빛에 녹아듦)
  world.setMood(INSIDE_MOOD);
  // 그림자·햇빛이 동굴 쪽을 비추게
  world.sun.target.position.copy(ORIGIN);
  world.sun.position.copy(ORIGIN).add(new THREE.Vector3(...INSIDE_MOOD.sun).normalize().multiplyScalar(60));
  inside.show(true);
  hud.setHearts(0, 0); // 내부에서는 하트 없음(하나라도 놓치면 끝)
  meter.querySelector('.dive-goal').textContent = '🏁';
  meter.classList.add('up');
  $bot.style.top = '';
  hero.armsUp(0);
  hero.root.visible = true;
  hero.root.quaternion.identity();
  s2 = null;
  inT = 0;
  heroX = 0;
  sfx.whoosh();
  mode = 'land';
}
function runInside() {
  hud.hideCard();
  s2 = newRun2({ seed: 11 + Math.floor(Math.random() * 1000) });
  hop.lane = 0;
  hop.wait = 0;
  pressWant = null;
  tiltZero = null;
  tiltLane = null;
  enableTilt();
  sfx.start();
  charging = false;
  release = null;
  hud.hideBoss();
  inside.resetBoss();
  chargeBar.classList.remove('final');
  hud.toast('꾹 눌러 기를 모았다가 떼면 에너지볼!', 2200);
  mode = 'inside';
  if (TEST.has('final')) { startFinal(s2); onFinal(); } // 시험용: 마지막 화산부터
}
// 끝까지 달리면: 보라 눈알 화산이 다가와 최후의 화산폭발
let lastSec = 99;
function onFinal() {
  hud.showBoss('눈알 화산');
  hud.setBossHp(s2.final.hp, s2.final.max);
  chargeBar.classList.add('final');
  sfx.roar();
  stage.shake(0.8);
  lastSec = 99;
  hud.toast('최후의 화산폭발! 10초 안에 쓰러뜨려요 — 5초 꾹 누르면 에너지파!', 3200);
}
// 마지막 폭발부터 다시
function retryFinal() {
  hud.hideCard();
  startFinal(s2);
  inside.resetBoss();
  charging = false;
  release = null;
  tiltZero = null;
  mode = 'inside';
  onFinal();
}
function lostInside() {
  mode = 'dead2';
  sfx.lose();
  hero.run(false);
  if (s2.erupted) {
    hud.card({
      kicker: '쾅!',
      title: '최후의 화산폭발을 막지 못했어요',
      sub: `눈알 화산 체력이 ${s2.final.hp} 남았어요. 5초 꾹 눌러 <b>에너지파</b>를 쏴 보세요!`,
      buttons: [
        { label: '마지막부터 다시', primary: true, onClick: retryFinal },
        { label: '처음부터', onClick: runInside },
        { label: '홈', onClick: toSelect },
      ],
    });
    return;
  }
  hud.card({
    kicker: '앗!',
    title: '분화구를 놓쳤어요',
    sub: `분화구 ${s2.broken}개를 부쉈어요. 끝까지 ${Math.round((s2.dist / RUN_LEN) * 100)}% 달렸어요.`,
    buttons: [{ label: '다시 하기', primary: true, onClick: runInside }, { label: '홈', onClick: toSelect }],
  });
}
function wonInside() {
  mode = 'won';
  hero.run(false);
  recordClear(window.localStorage, 'hallasan'); // 첫 화면 보스 고르기에 「클리어」 띠와 웃는 한라산
  // 눈알 화산이 무너져 가라앉는 걸 잠깐 보여 주고 카드
  sfx.boom();
  stage.shake(1);
  for (let i = 0; i < 4; i++) {
    setTimeout(() => {
      particles.burst(inside.bossWorld().clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, Math.random() * 8, 0)), {
        count: 50, color: [0xb48ae0, 0x6a32a8, 0xffe08a, 0xffffff], speed: 14, up: 10, life: 1.4, size: 3, gravity: 8,
      });
      sfx.boom();
    }, i * 350);
  }
  setTimeout(() => {
    sfx.win();
    hud.hideBoss();
    hud.card({
      kicker: '클리어!',
      title: '제주도를 지켜냈어요!',
      sub: `눈알 화산의 최후의 폭발을 막았어요. 한라산이 다시 웃어요.`,
      buttons: [{ label: '홈', primary: true, onClick: toSelect }],
    });
  }, 1800);
}
// 시험용 주소: ?inside=1 바로 한라산 내부부터, ?final=1 마지막 눈알 화산부터,
// ?cleared=1 앞의 네 칸을 깬 것으로 기록(테스트 앱이 이 페이지로 바로 켜질 때 홈에서 다섯째 칸이 열려 있게)
if (TEST.has('cleared')) for (const b of FIRST_FOUR) if (!getClear(window.localStorage, b)) recordClear(window.localStorage, b);
if (TEST.has('inside') || TEST.has('final')) setTimeout(goInside, 0);
intro();

// ── 매 프레임 ──
let nextErupt = 1;
const pos = new THREE.Vector3();
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
stage.loop((dt, t) => {
  if (input.consume('pause')) togglePause();
  const paused = mode === 'paused';
  const gdt = paused ? 0 : dt;
  if (s2 || mode === 'land' || (paused && pausedFrom === 'inside')) {
    updateInside(gdt, t);
    return;
  }
  sea.update(t);

  // 한라산: 몇 초마다 분출, 검은 연기는 쉬지 않음
  nextErupt -= gdt;
  if (nextErupt <= 0) {
    nextErupt = 2 + Math.random() * 2;
    halla.erupt();
    particles.burst(CRATER, { count: 40, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 22, up: 50, life: 1.8, size: 10, gravity: 30 });
  }
  halla.update(gdt, t);
  smoke.update(gdt, t);

  // 조작 → 규칙 한 걸음
  if (mode === 'play') {
    // 기울기 센서가 있으면 그 길로(방금 키·화면을 눌렀으면 누른 쪽이 먼저)
    let want = hop.lane;
    if (pressWant != null) want = pressWant;
    else if (tiltLane != null && performance.now() / 1000 - lastPress > 1.2) want = tiltLane;
    hopToward(hop, want, dt);
    if (pressWant === hop.lane) pressWant = null;
    const move = { target: laneX(hop.lane) };
    const ev = step(s, dt, move);
    if (ev.includes('hit')) {
      sfx.hurt();
      stage.shake(0.5);
      hero.startle();
      hud.setHearts(s.hp, MAX_HP);
      particles.burst(hero.root.position, { count: 22, color: [0xb46cff, 0xffd23f, 0xffffff], speed: 5, up: 2, life: 0.6, size: 1.2, gravity: 0 });
    }
    if (ev.includes('dead')) gameOver();
    if (ev.includes('done')) {
      mode = 'enter';
      endT = 0;
      sfx.whoosh();
    }
  }
  if (mode === 'enter') {
    // 분화구 속으로 쏙 → 쾅
    endT += dt;
    s.depth = DEPTH + Math.min(1, endT / 0.6) * 10;
    s.x *= 1 - Math.min(1, dt * 6);
    if (endT > 0.6 && hero.root.visible) {
      hero.root.visible = false;
      halla.erupt();
      sfx.boom();
      stage.shake(0.6);
      particles.burst(CRATER, { count: 60, color: [0xffe08a, 0xff8a2a, 0xff3a0a, 0xffffff], speed: 10, up: 20, life: 1.4, size: 5, gravity: 14 });
    }
    if (endT > 1.6) phaseClear();
  }

  // 귤봇 자리·자세
  pathAt(s.depth, pos).addScaledVector(R, s.x);
  hero.root.position.copy(pos);
  const sway = THREE.MathUtils.clamp((s.x - nearestLaneX(s.x)) * 0.25, -0.5, 0.5);
  tiltE.set(0, 0, -sway + Math.sin(t * 2.2) * 0.06);
  tiltQ.setFromEuler(tiltE);
  hero.root.quaternion.copy(heroBase).premultiply(tiltQ);
  if (mode === 'play') hero.root.visible = !(s.inv > 0 && Math.floor(t * 14) % 2 === 0);
  hero.update(gdt, t);

  tickMagma(t);
  syncObstacles(s, t);
  updateGust(gdt, t, s.depth, mode === 'play');

  // 깊이 막대
  const k = s.depth / DEPTH;
  $fill.style.height = `${Math.min(100, k * 100)}%`;
  $bot.style.top = `${Math.min(100, k * 100)}%`;

  // 카메라: 귤봇 뒤 위에서 분화구 쪽을 내려다봄(내려갈수록 한라산·입구가 커짐)
  pathAt(s.depth, camPos).addScaledVector(D, 10).addScaledVector(U, 4.5).addScaledVector(R, s.x * 0.35); // 귤봇은 화면 아래쪽, 분화구는 가운데
  camera.position.copy(camPos);
  pathAt(s.depth + 40, camLook).addScaledVector(R, s.x * 0.2);
  camera.lookAt(camLook);
});

// ── 한라산 내부: 착지 → 달리며 귤 쏘기 ──
const LAND_T = 0.9;
let eruptT = 0;
const inPos = new THREE.Vector3();
function updateInside(dt, t) {
  tickMagma(t);
  inT += dt;
  if (mode === 'land') {
    // 위에서 쏙 떨어져 내려옴 → 쿵 → 달리기
    const k = Math.min(1, inT / LAND_T);
    inPos.copy(ORIGIN).add(new THREE.Vector3(0, FLOOR_Y + (1 - k * k) * 28, 0));
    hero.root.position.copy(inPos);
    if (inT >= LAND_T) {
      sfx.boom();
      stage.shake(0.5);
      hero.startle();
      particles.burst(inPos, { count: 30, color: [0xffe08a, 0xff8a2a, 0x7a4426], speed: 6, up: 4, life: 0.8, size: 1.4, gravity: 12 });
      runInside();
    }
  }
  if (mode === 'inside') {
    let want = hop.lane;
    if (pressWant != null) want = pressWant;
    else if (tiltLane != null && performance.now() / 1000 - lastPress > 1.2) want = tiltLane;
    hopToward(hop, want, dt);
    if (pressWant === hop.lane) pressWant = null;
    // 기 모으기: 단계가 오를 때마다 띠링
    if (charging && dt > 0) {
      const wave = !!s2.final;
      const before = chargeLevel(hold, wave);
      hold += dt;
      const now = chargeLevel(hold, wave);
      if (now > before) {
        if (now === 4) { sfx.roar(); stage.shake(0.4); } else if (now === 3) sfx.heart();
        else sfx.tick();
        particles.burst(hero.root.position.clone().add(new THREE.Vector3(0, 3.4, -0.3)), {
          count: now * 8, color: now >= 3 ? [0x22c8ff, 0xffffff] : [0xffd21a, 0xff6a0a], speed: 3 + now * 1.5, up: 1, life: 0.4, size: 0.7, gravity: 0,
        });
      }
    }
    const ev = step2(s2, dt, hop.lane, release);
    release = null;
    if (ev.includes('shot')) {
      if (ev.level === 4) { sfx.whoosh(); sfx.slam(); stage.shake(0.6); } else if (ev.level === 3) { sfx.whoosh(); stage.shake(0.15); } else sfx.jump();
    }
    if (ev.includes('final')) onFinal();
    if (ev.includes('bosshit')) {
      const big = ev.boss.level === 4;
      hud.setBossHp(ev.boss.hp, s2.final.max);
      inside.flashBoss(big);
      stage.shake(big ? 1 : 0.2);
      if (big) sfx.boom(); else sfx.bossHit();
      particles.burst(inside.bossWorld(), {
        count: big ? 80 : 14, color: big ? [0x9af6ff, 0xffffff, 0xb48ae0] : [0xffd21a, 0xb48ae0], speed: big ? 18 : 6, up: big ? 10 : 3, life: big ? 1.2 : 0.5, size: big ? 3 : 1.4, gravity: 4,
      });
    }
    // 남은 시간: 화산 체력 막대 이름 옆에, 3초 남으면 째깍
    if (s2.final && s2.final.intro <= 0 && !s2.done) {
      const sec = Math.ceil(s2.final.t);
      if (sec !== lastSec) {
        lastSec = sec;
        hud.showBoss(`눈알 화산 · ${sec}초`);
        if (sec <= 3 && sec > 0) sfx.warn();
      }
    }
    for (const r of ev.rocks) {
      const at = inside.rockWorld(r.lane, r.z);
      if (r.hp <= 0) {
        sfx.boom();
        stage.shake(0.25);
        particles.burst(at, { count: 26, color: [0xffe08a, 0xff8a2a, 0xa8582c, 0x3a1406], speed: 8, up: 6, life: 0.9, size: 1.3, gravity: 16 });
      } else {
        inside.flash(r.id);
        sfx.tick();
        particles.burst(at, { count: 5, color: [0xffd23f, 0xff8a2a], speed: 4, up: 2, life: 0.3, size: 0.8, gravity: 0 });
      }
    }
    if (ev.includes('erupt')) {
      // 최후의 화산폭발
      stage.shake(1.4);
      sfx.boom();
      sfx.roar();
      for (let i = 0; i < 5; i++) {
        setTimeout(() => particles.burst(inside.craterNow().clone(), {
          count: 70, color: [0xffe08a, 0xff8a2a, 0xff3a0a, 0x6a32a8], speed: 22, up: 30, life: 2, size: 7, gravity: 12,
        }), i * 200);
      }
      hero.startle();
      setTimeout(lostInside, 1200);
      mode = 'dead2';
    } else if (ev.includes('dead')) {
      sfx.hurt();
      stage.shake(0.7);
      hero.startle();
      lostInside();
    } else if (ev.includes('done')) wonInside();
  }
  if (mode !== 'inside') charging = false;
  const running = mode === 'inside' && !s2?.final; // 마지막엔 멈춰 서서 화산과 맞섬
  hero.armsUp(charging ? 1 : 0);
  const waveOk = !!s2?.final;
  const chargeNow = charging ? { hold, level: chargeLevel(hold, waveOk), wave: waveOk } : null;
  chargeBar.classList.toggle('show', !!chargeNow);
  if (chargeNow) {
    // 1초까지 2·5·10 칸, 마지막엔 그 뒤 4초 동안 '에너지파' 칸
    const k1 = Math.min(1, hold / 1.0);
    const k2 = waveOk ? Math.min(1, Math.max(0, hold - 1) / (WAVE_HOLD - 1)) : 0;
    $cfill.style.width = `${(waveOk ? k1 * 0.6 + k2 * 0.4 : k1) * 100}%`;
    $pips.forEach((p, i) => p.classList.toggle('on', chargeNow.level >= i + 1));
  }
  if (running) scroll += 10 * dt; // 바닥이 뒤로 흘러감(달리는 빠르기와 같게)
  hero.run(running);
  heroX += (laneX(hop.lane) - heroX) * Math.min(1, dt * 14);
  if (mode !== 'land') hero.root.position.set(ORIGIN.x + heroX, ORIGIN.y + FLOOR_Y, ORIGIN.z);
  hero.root.rotation.y = THREE.MathUtils.clamp((laneX(hop.lane) - heroX) * -0.15, -0.4, 0.4);
  hero.update(dt, t);
  const fx = inside.update(dt, t, scroll, s2, heroX, chargeNow);
  insideSmoke.update(dt, t);
  // 배경 눈알 화산: 메인화면 한라산처럼 쉬지 않고 분출, 분화구를 뿜을 땐 크게
  eruptT -= dt;
  if (fx.spat || eruptT <= 0) {
    eruptT = 0.7 + Math.random() * 0.8;
    const big = fx.spat > 0;
    particles.burst(inside.craterNow().clone(), {
      count: big ? 40 : 18, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: big ? 10 : 6, up: big ? 18 : 12, life: 1.5, size: big ? 6 : 4, gravity: 10,
    });
    if (big && dt > 0) sfx.slam();
  }
  for (const at of fx.landed) {
    stage.shake(0.15);
    particles.burst(at, { count: 12, color: [0xffb040, 0x7a4426], speed: 5, up: 3, life: 0.5, size: 1, gravity: 10 });
  }

  // 달린 만큼(막대)
  const k = s2 ? s2.dist / RUN_LEN : 0;
  $fill.style.height = `${k * 100}%`;
  $bot.style.bottom = `${k * 100}%`;

  // 카메라: 귤봇 뒤 위에서 앞쪽 길(굴러오는 분화구)을 봄
  // 세로 화면(휴대폰)은 조금 더 높이서 내려다봐서 앞길이 화면을 채우게
  const tall = camera.aspect < 1;
  camera.position.set(ORIGIN.x + heroX * 0.5, ORIGIN.y + FLOOR_Y + (tall ? 10 : 7.5), ORIGIN.z + (tall ? 12 : 11));
  camera.lookAt(ORIGIN.x + heroX * 0.4, ORIGIN.y + FLOOR_Y, ORIGIN.z - (tall ? 16 : 22));
}
