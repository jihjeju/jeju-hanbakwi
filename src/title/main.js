import * as THREE from 'three';
import { createStage, MOODS, makeCloud, makeSea } from '../shared/stage.js';
import { toy, mesh } from '../shared/engine/materials.js';
import { lavaGlow } from '../shared/lava.js';
import { createHallasan, FACE_Y } from './hallasan.js';
import { playCutscene } from './cutscene.js';
import { createHero } from '../shared/hero.js';
import { lowPoly } from './lowpoly.js';
import { getClear, allCleared } from '../shared/logic/clears.js';
import { sfx } from '../shared/engine/audio.js';

// 첫 화면: 화가 난 한라산이 용암구를 뿜고, 주인공 귤봇이 주상절리 바위 위에서 뒤돌아 구경합니다.
const stage = createStage({ mood: MOODS.volcano });
const { scene, camera, particles } = stage;

// ── 제주 바다 ──────────────────────────────────────
const sea = makeSea({ size: 320, seg: 90, color: 0x12b0e0, emissive: 0x0a5a8a, y: -0.4, amp: 0.22 }); // 붉은 노을빛에 묻히지 않게 살짝 자체 발광
scene.add(sea);

// ── 화난 한라산 ────────────────────────────────────
const MOUNT_Z = -42;
const halla = createHallasan({ anger: 1 });
halla.root.position.set(0, 0, MOUNT_Z);
scene.add(halla.root);

// ── 주상절리 바위 기둥(육각) ─────────────────────────
const basalt = toy(0x2e2a33, { flat: true, rough: 0.45, clearcoat: 0.5 });
const basaltTop = toy(0x45404c, { flat: true, rough: 0.5, clearcoat: 0.4 });
const hexGeo = new THREE.CylinderGeometry(0.98, 0.98, 1, 6);
function column(x, z, h, r = 0.9) {
  const c = mesh(hexGeo, basalt, { receive: true });
  c.scale.set(r, h, r);
  c.position.set(x, h / 2 - 0.6, z);
  scene.add(c);
  const cap = mesh(hexGeo, basaltTop, { receive: true });
  cap.scale.set(r * 0.98, 0.08, r * 0.98);
  cap.position.set(x, h - 0.6, z);
  scene.add(cap);
}
let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// 주인공이 선 바위: 높이가 비슷한 육각 기둥을 벌집처럼
const HERO_POS = new THREE.Vector3(-2.3, 1.2, 4.2);
for (let q = -2; q <= 2; q++) {
  for (let r = -2; r <= 2; r++) {
    if (Math.abs(q + r) > 2) continue;
    const edge = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 2;
    column(HERO_POS.x + 1.7 * (q + r / 2), HERO_POS.z + 1.47 * r, 1.8 - (edge ? Math.round(rnd() * 2) * 0.25 : 0), 1);
  }
}
// 양옆 높은 기둥 숲(화면 테두리)
for (let i = 0; i < 26; i++) {
  const side = i % 2 ? 1 : -1;
  const x = side * (9 + rnd() * 9);
  const z = -2 - rnd() * 22;
  column(x, z, 2 + rnd() * 7, 0.8 + rnd() * 0.5);
}
// 용암 위 징검돌
for (const [x, z] of [[1.5, -2], [3.4, -6], [1, -10.5], [4.5, -14], [-3, -12], [6, -20]]) column(x, z, 0.9 + rnd() * 0.4, 1.1);

// ── 주인공 ─────────────────────────────────────────
const hero = createHero();
hero.root.position.copy(HERO_POS);
hero.root.rotation.y = 0.12; // 산 쪽을 바라봄(카메라에는 등이 보임)
scene.add(hero.root);
const heroGlow = new THREE.PointLight(0x7fd0ff, 8, 10, 2); // 바다빛이 주인공을 살짝 비춤
heroGlow.position.set(HERO_POS.x + 1, 0.5, HERO_POS.z - 2.5);
scene.add(heroGlow);

// ── 연기 구름 ──────────────────────────────────────
const smoke = [];
for (let i = 0; i < 7; i++) {
  const c = makeCloud(1.2, { color: 0x3a2a30, glow: 0xff5a2a, glowIntensity: 0.12 });
  c.userData.life = i / 7;
  c.userData.phase = i * 1.7;
  smoke.push(c);
  scene.add(c);
}
const skyClouds = [];
for (let i = 0; i < 6; i++) {
  const c = makeCloud(2 + rnd() * 1.5, { color: 0x6a3a40, glow: 0xff7a4a, glowIntensity: 0.25 });
  c.position.set(-80 + i * 32, 26 + rnd() * 10, -70 - rnd() * 30);
  skyClouds.push(c);
  scene.add(c);
}

// ── 불씨(떠오르는 작은 불티) ────────────────────────
const EMBERS = 140;
const emberMesh = new THREE.InstancedMesh(
  new THREE.OctahedronGeometry(0.07, 0),
  new THREE.MeshBasicMaterial({ color: 0xffb060, toneMapped: false }),
  EMBERS,
);
emberMesh.frustumCulled = false;
scene.add(emberMesh);
const embers = Array.from({ length: EMBERS }, () => ({
  x: (rnd() - 0.5) * 50, y: rnd() * 20, z: 8 - rnd() * 40, s: 0.5 + rnd() * 1.2, v: 0.6 + rnd() * 1.4, p: rnd() * 6,
}));
const dummy = new THREE.Object3D();

// ── 용암구 분출 ─────────────────────────────────────
const balls = [];
const ballGeo = new THREE.IcosahedronGeometry(0.85, 0); // 각진 용암 덩어리
const ballMat = lavaGlow(3.5);
for (let i = 0; i < 28; i++) {
  const b = mesh(ballGeo, ballMat, { cast: true });
  b.visible = false;
  b.userData = { vx: 0, vy: 0, vz: 0, alive: false };
  scene.add(b);
  balls.push(b);
}
const CRATER_TOP = halla.craterTop();
let nextErupt = 1.2;

function launch(count) {
  for (let i = 0; i < count; i++) {
    const b = balls.find((x) => !x.userData.alive);
    if (!b) return;
    b.scale.setScalar(0.45 + Math.random() * 0.6);
    b.position.copy(CRATER_TOP);
    b.position.x += (Math.random() - 0.5) * 3;
    const u = b.userData;
    u.vx = (Math.random() - 0.5) * 14;
    u.vy = 15 + Math.random() * 8;
    u.vz = 3 + Math.random() * 10;
    u.alive = true;
    b.visible = true;
  }
}

function landed(b) {
  // 바다에 떨어진 용암구: 물보라 + 치익 수증기
  const p = b.position;
  particles.burst(p, { count: 16, color: [0xffffff, 0xbfefff, 0x5cc8ff], speed: 4, up: 9, life: 0.9, size: 1.3 });
  particles.burst(p, { count: 10, color: [0xe8e4ea, 0xc8c0c8], speed: 1.2, up: 3, life: 1.4, size: 2.2, gravity: -2 });
  particles.burst(p, { count: 4, color: [0xffa040], speed: 2, up: 3, life: 0.4, size: 1 });
  if (p.distanceTo(hero.root.position) < 9) {
    hero.startle();
    stage.shake(0.25);
  }
  b.userData.alive = false;
  b.visible = false;
}

lowPoly(scene); // 공·원기둥 등을 각진 로우폴리로

// ── 화면 전환 ───────────────────────────────────────
const titleEl = document.getElementById('title-screen');
const selectEl = document.getElementById('select-screen');
let mode = 'title';

// GAME START → 오프닝 만화 → 보스 고르기
function startGame() {
  if (mode !== 'title') return;
  mode = 'cutscene';
  sfx.start();
  titleEl.classList.add('hidden');
  playCutscene(stage, { onDone: showSelect });
}
function showSelect() {
  if (mode === 'select') return;
  mode = 'select';
  titleEl.classList.add('hidden');
  selectEl.classList.remove('hidden');
  focusPage();
}
function showTitle() {
  mode = 'title';
  titleEl.classList.remove('hidden');
  selectEl.classList.add('hidden');
  document.getElementById('start-btn').focus();
}
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('back-btn').addEventListener('click', showTitle);
stage.input.onAction((a) => {
  if (mode === 'title' && (a === 'confirm' || a === 'jump')) startGame();
  if (mode === 'select' && a === 'pause') showTitle();
});
// 깬 보스 칸: 왼쪽 위에 빨간 띠 「클리어」, 그림은 data-clear-img(되돌아온 모습)로
for (const card of selectEl.querySelectorAll('.boss-card[data-boss]')) {
  if (!getClear(window.localStorage, card.dataset.boss)) continue;
  card.classList.add('cleared');
  const img = card.querySelector('.boss-img');
  if (img && card.dataset.clearImg) img.src = card.dataset.clearImg;
  const ribbon = document.createElement('span');
  ribbon.className = 'clear-ribbon';
  ribbon.textContent = '클리어';
  card.prepend(ribbon);
}
// ── 보스 고르기 두 쪽 ──
// 앞의 네 칸을 다 깨면 오른쪽에 빨간 세모 화살표가 생김. 누르거나, 화면을 왼쪽으로 밀거나, → 키로
// 두 번째 쪽(다섯째 칸 「제주도를 지켜라」)으로. 돌아올 땐 왼쪽 화살표 · 오른쪽으로 밀기 · ← 키.
// 시험용: 주소에 ?unlock=1 이면 깬 기록 없이도 열림.
const pagesEl = selectEl.querySelector('.select-pages');
const nextBtn = selectEl.querySelector('.page-next');
const prevBtn = selectEl.querySelector('.page-prev');
const unlocked = allCleared(window.localStorage) || new URLSearchParams(location.search).has('unlock');
const PAGE_KEY = 'jeju-select-page';
let page = 1;
function focusPage() {
  pagesEl.querySelector(`.select-page[data-page="${page}"] .boss-card`)?.focus({ preventScroll: true });
}
function setPage(n, { focus = true, sound = true } = {}) {
  if ((n === 2 && !unlocked) || n === page) return;
  page = n;
  pagesEl.dataset.page = String(n);
  for (const el of pagesEl.querySelectorAll('.select-page')) {
    const on = el.dataset.page === String(n);
    el.setAttribute('aria-hidden', String(!on));
    for (const c of el.querySelectorAll('.boss-card')) {
      if (on) c.removeAttribute('tabindex');
      else c.setAttribute('tabindex', '-1');
    }
  }
  nextBtn.classList.toggle('hidden', n !== 1);
  prevBtn.classList.toggle('hidden', n !== 2);
  try { window.sessionStorage.setItem(PAGE_KEY, String(n)); } catch { /* 저장 막힘 */ }
  if (sound) sfx.whoosh();
  if (focus) setTimeout(focusPage, 80); // 숨김(visibility)이 풀린 뒤에야 칸에 초점이 감
}
if (unlocked) {
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('appear');
}
nextBtn.addEventListener('click', () => setPage(2));
prevBtn.addEventListener('click', () => setPage(1));
window.addEventListener('keydown', (e) => {
  if (mode !== 'select' || e.repeat) return;
  if (e.key === 'ArrowRight') setPage(2);
  else if (e.key === 'ArrowLeft') setPage(1);
});
// 밀어서 넘기기(터치·마우스): 옆으로 50px 넘게, 위아래보다 옆으로 더 많이
let swipe = null;
let swiped = 0;
selectEl.addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY }; });
selectEl.addEventListener('pointerup', (e) => {
  if (!swipe || mode !== 'select') return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
  const before = page;
  setPage(dx < 0 ? 2 : 1);
  if (page !== before) swiped = performance.now();
});
selectEl.addEventListener('pointercancel', () => { swipe = null; });
// 밀다가 손을 뗀 자리가 칸이면 그 칸으로 들어가 버리지 않게
selectEl.addEventListener('click', (e) => {
  if (performance.now() - swiped < 400) { e.preventDefault(); e.stopPropagation(); }
}, true);
selectEl.addEventListener('dragstart', (e) => e.preventDefault());

// ── 다섯째 칸: 악한 기운 · 누르면 귤봇이 화산으로 날아감 ──
const finalSlot = selectEl.querySelector('.final-slot');
const finalCard = finalSlot?.querySelector('.boss-card');
const aura = finalSlot?.querySelector('.evil-aura');
if (aura) {
  // 칸 둘레를 따라 보랏빛 연기 방울을 흩뿌림(위로 피어오르며 사라짐)
  const N = 30;
  for (let i = 0; i < N; i++) {
    const w = document.createElement('i');
    const k = i / N;
    // 둘레(네모)를 따라 한 바퀴: 위 → 오른쪽 → 아래 → 왼쪽
    const e = k * 4;
    const side = Math.floor(e);
    const f = e - side;
    const [x, y] = [[f, 0], [1, f], [1 - f, 1], [0, 1 - f]][side];
    w.style.setProperty('--x', `${8 + x * 84}%`);
    w.style.setProperty('--y', `${10 + y * 80}%`);
    w.style.setProperty('--s', `${34 + ((i * 37) % 34)}px`);
    w.style.setProperty('--dx', `${(x - 0.5) * 50 + Math.sin(i * 2.3) * 14}px`);
    w.style.setProperty('--dy', `${-40 - ((i * 53) % 40) + (y - 0.5) * 20}px`);
    w.style.setProperty('--t', `${1.3 + ((i * 29) % 10) / 10}s`);
    w.style.setProperty('--d', `${-((i * 0.37) % 1.6).toFixed(2)}s`);
    aura.appendChild(w);
  }
  // 터치: 손을 올리고 있는 동안에도 기운이 보이게
  let off = 0;
  finalSlot.addEventListener('pointerdown', () => { clearTimeout(off); finalSlot.classList.add('aura'); });
  const release = () => { off = setTimeout(() => finalSlot.classList.remove('aura'), 500); };
  finalSlot.addEventListener('pointerup', release);
  finalSlot.addEventListener('pointercancel', release);
  finalSlot.addEventListener('pointerleave', release);
}

// 누르면: 보라 칸이 번쩍 터지며 고르기 화면이 걷히고, 뒤 장면에서 귤봇이 웅크렸다가
// 만화 마지막 칸처럼 포물선을 그리며 한라산 분화구로 날아 들어감 → 번쩍 → 다섯째 칸 페이지로.
const LAUNCH = { crouch: 0.75, jump: 1.05, arrive: 3.0, leave: 3.55 };
let flight = null;
const flashEl = document.createElement('div');
flashEl.className = 'launch-flash';
document.body.appendChild(flashEl);
const flyCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());
const flyPos = new THREE.Vector3();
const flyNext = new THREE.Vector3();
function startLaunch(href) {
  if (flight) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { location.href = href; return; }
  mode = 'launch';
  flight = { t: 0, href, jumped: false, arrived: false, gone: false, left: false };
  selectEl.classList.add('launching');
  finalSlot?.classList.add('aura');
  sfx.whoosh();
  stage.shake(0.15);
  flashEl.style.opacity = '0.55';
  const target = CRATER_TOP.clone().add(new THREE.Vector3(0, 1.5, 0));
  flyCurve.v0.copy(HERO_POS);
  flyCurve.v1.set((HERO_POS.x + target.x) * 0.5, target.y + 9, (HERO_POS.z + target.z) * 0.45);
  flyCurve.v2.copy(target);
  hero.root.rotation.order = 'YXZ';
}
finalCard?.addEventListener('click', (e) => {
  e.preventDefault();
  startLaunch(finalCard.href);
});
// 뒤로 가기로 돌아왔을 때(페이지가 그대로 되살아나면) 처음 상태로
window.addEventListener('pageshow', (e) => { if (e.persisted && flight) location.reload(); });

function updateLaunch(dt, t) {
  const L = flight;
  L.t += dt;
  const k = L.t;
  flashEl.style.opacity = String(L.arrived ? Math.max(0, 1 - (k - LAUNCH.arrive) * 2.2) : Math.max(0, 0.55 - k * 2));
  // 1) 산 쪽으로 돌아서 웅크림
  if (k < LAUNCH.jump) {
    hero.lookAt(CRATER_TOP);
    hero.land(k > 0.25 ? 1 : 0);
    hero.armsUp(0);
    const squash = THREE.MathUtils.smoothstep(k, 0.25, LAUNCH.crouch) * 0.18;
    hero.root.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    if (k > 0.3 && Math.random() < 0.6) particles.burst(HERO_POS, { count: 1, color: [0xb46cff, 0x6a1ab0, 0xffd27a], speed: 1.5, up: 1.5, life: 0.5, size: 0.9, flat: true });
  }
  // 2) 펄쩍! 포물선을 그리며 분화구로(점점 빨라짐)
  if (!L.jumped && k >= LAUNCH.jump) {
    L.jumped = true;
    hero.land(0);
    hero.armsUp(1);
    hero.startle();
    sfx.jump();
    sfx.whoosh();
    stage.shake(0.2);
    particles.burst(HERO_POS, { count: 36, color: [0xffe9a8, 0xd9b3ff, 0x9a4aff], speed: 6, up: 2, life: 0.8, size: 1.4, flat: true });
    particles.burst(HERO_POS, { count: 20, color: [0xffd27a, 0xffffff, 0xb46cff], speed: 3, up: 6, life: 0.7, size: 1 });
  }
  if (L.jumped && !L.gone) {
    const u = THREE.MathUtils.clamp((k - LAUNCH.jump) / (LAUNCH.arrive - LAUNCH.jump), 0, 1);
    const p = 1 - (1 - u) ** 1.6; // 처음엔 힘차게, 끝으로 갈수록 빨려 들어가듯
    flyCurve.getPoint(Math.min(1, p), flyPos);
    flyCurve.getPoint(Math.min(1, p + 0.02), flyNext);
    hero.root.position.copy(flyPos);
    // 날아가는 쪽으로 몸을 숙임(슈퍼히어로 자세)
    hero.root.rotation.y = Math.atan2(-(flyNext.x - flyPos.x), -(flyNext.z - flyPos.z));
    hero.root.rotation.x = -1.1 * THREE.MathUtils.smoothstep(u, 0, 0.2);
    const sc = 1 + u * 0.6;
    hero.root.scale.setScalar(sc);
    // 빛 꼬리(점점 굵어짐)
    particles.burst(flyPos, { count: 2, color: [0xffd27a, 0xffffff, 0xb46cff], speed: 0.4, up: 0.3, life: 0.6, size: 0.6 + u * 1.6, gravity: -0.5 });
    if (u >= 1) {
      L.arrived = true;
      L.gone = true;
      hero.root.visible = false;
      halla.erupt();
      sfx.boom();
      sfx.tick();
      stage.shake(0.4);
      particles.burst(CRATER_TOP, { count: 50, color: [0xffffff, 0xffd27a, 0xd9b3ff, 0x9a4aff], speed: 6, up: 4, life: 1.1, size: 4, gravity: 0 });
      flashEl.style.opacity = '1';
    }
  }
  hero.update(dt, t);
  // 카메라: 귤봇 뒤를 따라가며 산을 올려다봄
  const hp = hero.root.visible ? hero.root.position : CRATER_TOP;
  const follow = THREE.MathUtils.smoothstep(k, LAUNCH.jump, LAUNCH.jump + 0.6);
  camPos.set(
    THREE.MathUtils.lerp(HERO_POS.x + 1.6, hp.x + 0.9, follow),
    THREE.MathUtils.lerp(4.5, hp.y + 1.1, follow),
    THREE.MathUtils.lerp(HERO_POS.z + 9, hp.z + 3.6, follow),
  );
  camLook.set(
    THREE.MathUtils.lerp(0, hp.x, follow),
    THREE.MathUtils.lerp(5, hp.y + 0.3, follow),
    THREE.MathUtils.lerp(MOUNT_Z + 12, hp.z - 4, follow),
  );
  camera.position.lerp(camPos, Math.max(Math.min(1, dt * 4), follow)); // 날기 시작하면 바짝 따라붙음
  camera.lookAt(camLook);
  if (k >= LAUNCH.leave && !L.left) {
    L.left = true;
    location.href = L.href;
  }
}

// 보스 페이지에서 돌아왔을 때(#select) 바로 고르기 화면으로.
if (location.hash === '#select') {
  mode = 'select';
  titleEl.classList.add('hidden');
  selectEl.classList.remove('hidden');
  // 다섯째 칸에서 돌아왔으면 두 번째 쪽 그대로
  let last = null;
  try { last = window.sessionStorage.getItem(PAGE_KEY); } catch { /* 저장 막힘 */ }
  if (last === '2') setPage(2, { focus: false, sound: false });
}

// ── 루프 ───────────────────────────────────────────
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const faceTarget = new THREE.Vector3(0, FACE_Y * 1.3, MOUNT_Z);
let first = true;

stage.loop((dt, t) => {
  sea.update(t);

  // 분출
  nextErupt -= dt;
  if (nextErupt <= 0) {
    nextErupt = 2.2 + Math.random() * 1.8;
    halla.erupt();
    launch(3 + ((Math.random() * 4) | 0));
    particles.burst(CRATER_TOP, { count: 30, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 5, up: 12, life: 1.2, size: 2, gravity: 10 });
    if (mode !== 'cutscene') {
      sfx.boom();
      stage.shake(0.12);
    }
  }
  halla.update(dt, t);

  // 용암구 날리기
  let highest = null;
  for (const b of balls) {
    const u = b.userData;
    if (!u.alive) continue;
    u.vy -= 14 * dt;
    b.position.x += u.vx * dt;
    b.position.y += u.vy * dt;
    b.position.z += u.vz * dt;
    b.rotation.x += dt * 3;
    b.rotation.z += dt * 2;
    if (Math.random() < 0.5) particles.burst(b.position, { count: 1, color: [0xffa040, 0x6a4a4a], speed: 0.6, up: 1, life: 0.6, size: 1.2, gravity: -1 });
    if (!highest || b.position.y > highest.position.y) highest = b;
    if (b.position.y < -0.2) landed(b);
  }
  if (flight) updateLaunch(dt, t);
  else {
    hero.lookAt(highest ? highest.position : faceTarget);
    hero.update(dt, t);
  }

  // 연기: 분화구에서 피어올라 커지며 흩어짐
  for (const c of smoke) {
    c.userData.life += dt * 0.09;
    if (c.userData.life > 1) c.userData.life -= 1;
    const k = c.userData.life;
    c.position.set(CRATER_TOP.x + Math.sin(k * 5 + c.userData.phase) * 2 + k * 6, CRATER_TOP.y + 1 + k * 16, MOUNT_Z - 2 - k * 4);
    c.scale.setScalar(0.8 + k * 3.2);
  }
  for (const c of skyClouds) {
    c.position.x += dt * 0.8;
    if (c.position.x > 110) c.position.x = -110;
  }

  // 불씨
  for (let i = 0; i < EMBERS; i++) {
    const e = embers[i];
    e.y += e.v * dt;
    if (e.y > 22) e.y = 0;
    dummy.position.set(e.x + Math.sin(t * 0.8 + e.p) * 0.8, e.y, e.z);
    dummy.scale.setScalar(e.s * (0.6 + 0.4 * Math.sin(t * 4 + e.p)));
    dummy.updateMatrix();
    emberMesh.setMatrixAt(i, dummy.matrix);
  }
  emberMesh.instanceMatrix.needsUpdate = true;

  if (flight) return; // 날아가는 동안은 updateLaunch 가 카메라를 움직임
  // 카메라: 주인공 등 뒤에서 산을 올려다봄(살짝 흔들리는 핸드헬드 느낌)
  const sel = mode !== 'title';
  camPos.set(
    HERO_POS.x + 1.6 + Math.sin(t * 0.25) * 0.5,
    (sel ? 4.5 : 2.9) + Math.sin(t * 0.4) * 0.12,
    HERO_POS.z + (sel ? 9 : 6.2),
  );
  camLook.set(0, sel ? 5 : 7.6, MOUNT_Z + 12);
  if (first) { camera.position.copy(camPos); first = false; }
  camera.position.lerp(camPos, Math.min(1, dt * 2.5));
  camera.lookAt(camLook);
});
