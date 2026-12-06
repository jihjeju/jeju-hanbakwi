import * as THREE from 'three';
import { createStage, MOODS, makeCloud, makeSea } from '../shared/stage.js';
import { toy, mesh } from '../shared/engine/materials.js';
import { lavaGlow } from '../shared/lava.js';
import { createHero } from '../shared/hero.js';
import { sfx } from '../shared/engine/audio.js';

// 첫 화면: 화가 난 한라산이 용암구를 뿜고, 주인공 귤봇이 주상절리 바위 위에서 뒤돌아 구경합니다.
const stage = createStage({ mood: MOODS.volcano });
const { scene, camera, particles } = stage;

// ── 제주 바다 ──────────────────────────────────────
const sea = makeSea({ size: 320, seg: 90, color: 0x12b0e0, emissive: 0x0a5a8a, y: -0.4, amp: 0.22 }); // 붉은 노을빛에 묻히지 않게 살짝 자체 발광
scene.add(sea);

// ── 화난 한라산 ────────────────────────────────────
const MOUNT_Z = -32;
// 산의 옆모습(반지름, 높이). 꼭대기는 백록담처럼 움푹.
const PROFILE = [
  [24, -1], [21, 1.5], [16, 5], [11, 9.5], [7.5, 13], [5.2, 15.2], [4.4, 15.8],
  [3.9, 15.6], [3.3, 14.8], [0, 14.6],
];
function radiusAt(y) {
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [r0, y0] = PROFILE[i];
    const [r1, y1] = PROFILE[i + 1];
    if (y >= y0 && y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return 0;
}
const mountain = new THREE.Group();
mountain.position.set(0, 0, MOUNT_Z);
const MOUNT_SY = 1.3; // 키를 키워 우뚝하게
scene.add(mountain);

const rock = mesh(
  new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 96),
  toy(0x5b3a36, { rough: 0.55, clearcoat: 0.4 }),
  { receive: true },
);
mountain.add(rock);
// 아랫자락은 제주답게 초록 숲
const skirt = mesh(
  new THREE.LatheGeometry([[24.3, -1], [21.3, 1.5], [19.6, 2.6], [19.0, 3.0]].map(([r, y]) => new THREE.Vector2(r, y)), 96),
  toy(0x3f7a30, { rough: 0.5, clearcoat: 0.3 }),
  { receive: true },
);
mountain.add(skirt);
// 숲: 자락을 따라 둥근 나무들
const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toy(0x2f6a2a, { rough: 0.45, clearcoat: 0.5 }), 180);
{
  const d = new THREE.Object3D();
  for (let i = 0; i < trees.count; i++) {
    const a = (i / trees.count) * Math.PI * 2 + Math.sin(i * 7.3) * 0.05;
    const r = 18.6 + Math.sin(i * 3.7) * 2.6;
    const s = 0.45 + Math.abs(Math.sin(i * 5.1)) * 0.45;
    // 산 경사를 따라 높이를 맞춤(산 전체가 위로 1.3배 늘어나므로 그만큼 납작하게)
    const ground = r > 21.3 ? 1.5 - ((r - 21.3) / 2.7) * 2.5 : 1.5 + ((21.3 - r) / 5.3) * 3.5;
    d.position.set(Math.sin(a) * r, ground + s * 0.5, Math.cos(a) * r);
    d.scale.set(s, (s * 1.15) / 1.3, s);
    d.updateMatrix();
    trees.setMatrixAt(i, d.matrix);
  }
  trees.castShadow = true;
  trees.receiveShadow = true;
}
mountain.add(trees);
// 백록담의 끓는 용암
const crater = mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.3, 40), lavaGlow(3.2), { cast: false });
crater.position.y = 14.9;
mountain.add(crater);
const craterLight = new THREE.PointLight(0xff6a1a, 400, 60, 1.6);
craterLight.position.set(0, 17, 0);
mountain.add(craterLight);

// 흘러내리는 용암 줄기(얼굴은 피해서)
for (const a of [0.75, 1.35, 2.2, -0.8, -1.45, -2.4, 3.1]) {
  const pts = [];
  for (let y = 15.4; y > -0.6; y -= 1.2) {
    const wobble = Math.sin(y * 0.9 + a * 3) * 0.12;
    const r = radiusAt(y) + 0.12;
    pts.push(new THREE.Vector3(Math.sin(a + wobble) * r, y, Math.cos(a + wobble) * r));
  }
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.32, 8), lavaGlow(1.5), { cast: false });
  mountain.add(tube);
}

// 얼굴: 산 앞면(+z)에 붙인 눈·눈썹·입
const FACE_Y = 8.6;
const face = new THREE.Group();
face.position.set(0, FACE_Y, radiusAt(FACE_Y) + 0.2);
face.rotation.x = -0.62; // 산 경사만큼 뒤로 눕힘
mountain.add(face);

// 눈동자 없이 하늘색으로 빛나는 눈
const eyeGlow = new THREE.MeshStandardMaterial({ color: 0x7fd6ff, emissive: 0x3aa8e8, emissiveIntensity: 0.55, roughness: 0.15 });
const browMat = toy(0x241818, { rough: 0.5 });
const eyes = [];
for (const s of [-1, 1]) {
  const eye = new THREE.Group();
  eye.position.set(s * 3.1, 0, 0);
  const ball = mesh(new THREE.SphereGeometry(1.9, 40, 28), eyeGlow, { cast: false });
  ball.scale.set(1, 1.1, 0.45);
  const shine = mesh(new THREE.SphereGeometry(0.35, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), { cast: false });
  shine.scale.set(1, 1.2, 0.3);
  shine.position.set(-0.6, 0.75, 0.8);
  // 화난 눈썹: 가운데로 갈수록 내려감
  const brow = mesh(new THREE.CapsuleGeometry(0.42, 2.6, 8, 16), browMat);
  brow.rotation.z = Math.PI / 2 + s * 0.42;
  brow.position.set(-s * 0.15, 2.0, 0.55);
  eye.add(ball, shine, brow);
  face.add(eye);
  eyes.push({ g: eye, ball, brow, side: s });
}
// 찡그린 입(∩)
const mouth = mesh(new THREE.TorusGeometry(1.5, 0.32, 12, 32, Math.PI), toy(0x2a1010, { rough: 0.4 }));
mouth.position.set(0, -3.4, 0.2);
mouth.scale.set(1.2, 0.6, 1);
face.add(mouth);
// 뜨거워서 빨개진 볼
const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff2a1a, emissiveIntensity: 0.8, transparent: true, opacity: 0.55 });
for (const s of [-1, 1]) {
  const cheek = mesh(new THREE.SphereGeometry(0.8, 20, 12), cheekMat, { cast: false });
  cheek.scale.set(1.2, 0.6, 0.2);
  cheek.position.set(s * 4.8, -1.9, 0.1);
  face.add(cheek);
}

// ── 주상절리(육각 기둥) ─────────────────────────────
const basalt = toy(0x2e2a33, { flat: true, rough: 0.45, clearcoat: 0.5 });
const basaltTop = toy(0x45404c, { flat: true, rough: 0.5, clearcoat: 0.4 });
const hexGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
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
// 주인공이 선 바위: 높이가 비슷한 기둥 묶음
const HERO_POS = new THREE.Vector3(-2.3, 1.2, 4.2);
for (let q = -2; q <= 2; q++) {
  for (let r = -2; r <= 2; r++) {
    if (Math.abs(q + r) > 2) continue;
    const x = HERO_POS.x + 1.55 * (q + r / 2);
    const z = HERO_POS.z + 1.34 * r;
    const edge = Math.abs(q) + Math.abs(r) + Math.abs(q + r) >= 4;
    column(x, z, 1.8 - (edge ? rnd() * 0.6 : 0) + rnd() * 0.08, 0.9);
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
  new THREE.SphereGeometry(0.06, 6, 4),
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
const ballGeo = new THREE.IcosahedronGeometry(1, 3);
const ballMat = lavaGlow(3.5);
for (let i = 0; i < 28; i++) {
  const b = mesh(ballGeo, ballMat, { cast: true });
  b.visible = false;
  b.userData = { vx: 0, vy: 0, vz: 0, alive: false };
  scene.add(b);
  balls.push(b);
}
const CRATER_TOP = new THREE.Vector3(0, 15.8 * 1.3, MOUNT_Z);
let nextErupt = 1.2;
let erupt = 0; // 분출 연출 진행(1 → 0)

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

// ── 화면 전환 ───────────────────────────────────────
const titleEl = document.getElementById('title-screen');
const selectEl = document.getElementById('select-screen');
let mode = 'title';

function showSelect() {
  if (mode === 'select') return;
  mode = 'select';
  sfx.start();
  titleEl.classList.add('hidden');
  selectEl.classList.remove('hidden');
  selectEl.querySelector('.boss-card')?.focus();
}
function showTitle() {
  mode = 'title';
  titleEl.classList.remove('hidden');
  selectEl.classList.add('hidden');
  document.getElementById('start-btn').focus();
}
document.getElementById('start-btn').addEventListener('click', showSelect);
document.getElementById('back-btn').addEventListener('click', showTitle);
stage.input.onAction((a) => {
  if (mode === 'title' && (a === 'confirm' || a === 'jump')) showSelect();
  if (mode === 'select' && a === 'pause') showTitle();
});
// 보스 페이지에서 돌아왔을 때(#select) 바로 고르기 화면으로.
if (location.hash === '#select') {
  mode = 'select';
  titleEl.classList.add('hidden');
  selectEl.classList.remove('hidden');
}

// ── 루프 ───────────────────────────────────────────
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const faceTarget = new THREE.Vector3(0, FACE_Y * MOUNT_SY, MOUNT_Z);
let blink = 0;
let nextBlink = 2;
let first = true;

stage.loop((dt, t) => {
  sea.update(t);

  // 분출
  nextErupt -= dt;
  if (nextErupt <= 0) {
    nextErupt = 2.2 + Math.random() * 1.8;
    erupt = 1;
    launch(3 + ((Math.random() * 4) | 0));
    particles.burst(CRATER_TOP, { count: 30, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 5, up: 12, life: 1.2, size: 2, gravity: 10 });
    sfx.boom();
    stage.shake(0.12);
  }
  erupt = Math.max(0, erupt - dt * 1.8);
  // 분출할 때 산이 움찔(위로 늘었다 돌아옴)
  const pulse = Math.sin(erupt * Math.PI);
  mountain.scale.set(1 - pulse * 0.025, MOUNT_SY * (1 + pulse * 0.06), 1 - pulse * 0.025);
  craterLight.intensity = 380 + pulse * 900 + Math.sin(t * 13) * 40;

  // 눈: 깜빡임 + 분출 때 질끈
  nextBlink -= dt;
  if (nextBlink <= 0) { blink = 1; nextBlink = 2.5 + Math.random() * 3; }
  blink = Math.max(0, blink - dt * 7);
  const squint = Math.max(Math.sin(blink * Math.PI), pulse * 0.7);
  for (const e of eyes) {
    e.g.scale.y = 1 - squint * 0.8;
    e.brow.position.y = 2.0 - pulse * 0.45 + Math.sin(t * 3) * 0.05;
  }
  mouth.scale.y = 0.6 + pulse * 0.5;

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
    if (Math.random() < 0.5) particles.burst(b.position, { count: 1, color: [0xffa040, 0x6a4a4a], speed: 0.6, up: 1, life: 0.6, size: 1.2, gravity: -1 });
    if (!highest || b.position.y > highest.position.y) highest = b;
    if (b.position.y < -0.2) landed(b);
  }
  hero.lookAt(highest ? highest.position : faceTarget);
  hero.update(dt, t);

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

  // 카메라: 주인공 등 뒤에서 산을 올려다봄(살짝 흔들리는 핸드헬드 느낌)
  const sel = mode === 'select';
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
