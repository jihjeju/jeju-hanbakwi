import * as THREE from 'three';
import { createStage, MOODS, makeCloud, makeSea } from '../shared/stage.js';
import { toy, mesh } from '../shared/engine/materials.js';
import { sfx } from '../shared/engine/audio.js';

// 첫 화면: 바다 위에 떠 있는 작은 제주 섬을 카메라가 천천히 돌며 보여 줍니다.
const stage = createStage({ mood: MOODS.afternoon });
const { scene, camera } = stage;

// ── 섬 ─────────────────────────────────────────────
const island = new THREE.Group();
scene.add(island);

// 바닥(타원형 초록 섬 + 검은 현무암 해안)
const shore = mesh(new THREE.CylinderGeometry(15.5, 17, 1.6, 64), toy(0x3a3640, { flat: true, rough: 0.7, clearcoat: 0.2 }), { receive: true });
shore.scale.z = 0.62;
shore.position.y = -0.9;
island.add(shore);
const grass = mesh(new THREE.CylinderGeometry(14.6, 15.2, 0.6, 64), toy(0x7cc04a, { matte: true, rough: 0.7, sheen: 0.4 }), { receive: true });
grass.scale.z = 0.6;
grass.position.y = -0.05;
island.add(grass);

// 한라산(가운데 완만한 산 + 꼭대기 백록담)
const halla = mesh(new THREE.ConeGeometry(7.5, 5.2, 48, 4, true), toy(0x5d9b3c, { matte: true, rough: 0.6 }), { receive: true });
halla.scale.z = 0.7;
halla.position.y = 2.6;
island.add(halla);
const crater = mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.2, 20), toy(0x4a6a8a));
crater.scale.z = 0.7;
crater.position.y = 4.9;
island.add(crater);
const snow = mesh(new THREE.ConeGeometry(2.2, 1.2, 48, 1, true), toy(0xf4f1ea));
snow.scale.z = 0.7;
snow.position.y = 4.5;
island.add(snow);

// 성산일출봉(동쪽 끝 왕관 모양)
const seongsan = mesh(new THREE.CylinderGeometry(1.6, 2.4, 1.6, 24, 1, true), toy(0x6a8f3a, { matte: true }), { receive: true });
seongsan.position.set(12.3, 0.7, 1.5);
island.add(seongsan);

// 오름들(작은 언덕)
const oreumMat = toy(0x8fca55, { rough: 0.55, clearcoat: 0.3 });
[[-8, 3.2, 1.3], [-10.5, -1.8, 1.0], [6.5, -3.8, 1.1], [4, 4.5, 0.8], [-4.5, -5, 0.9]].forEach(([x, z, s]) => {
  const o = mesh(new THREE.SphereGeometry(1.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), oreumMat, { receive: true });
  o.position.set(x, 0.2, z);
  o.scale.set(s, s * 0.7, s);
  island.add(o);
});

// 유채꽃 밭(노란 점들)
const canola = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 2), toy(0xffd23f, { emissive: 0x403000 }), 160);
const d = new THREE.Object3D();
for (let i = 0; i < canola.count; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 9 + Math.random() * 4.5;
  d.position.set(Math.cos(a) * r, 0.35, Math.sin(a) * r * 0.58);
  d.scale.setScalar(0.7 + Math.random() * 0.8);
  d.updateMatrix();
  canola.setMatrixAt(i, d.matrix);
}
canola.castShadow = true;
island.add(canola);

// 감귤나무
function tangerineTree() {
  const t = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 6), toy(0x7a5132));
  trunk.position.y = 0.35;
  const leaf = mesh(new THREE.IcosahedronGeometry(0.75, 4), toy(0x2f9d42));
  leaf.position.y = 1.1;
  t.add(trunk, leaf);
  for (let i = 0; i < 6; i++) {
    const f = mesh(new THREE.SphereGeometry(0.13, 16, 12), toy(0xff8a1f, { emissive: 0x552200, clearcoat: 1, rough: 0.2 }));
    const a = (i / 6) * Math.PI * 2;
    f.position.set(Math.cos(a) * 0.65, 1.0 + Math.sin(i * 2) * 0.25, Math.sin(a) * 0.65);
    t.add(f);
  }
  return t;
}
[[-6, -2.5], [-5, -3.6], [-3.6, -2.8], [2.5, -5.2], [3.8, -5.6], [-11, 2], [9, 3.4], [8, 4.4]].forEach(([x, z]) => {
  const t = tangerineTree();
  t.position.set(x, 0.25, z);
  t.rotation.y = Math.random() * 6;
  island.add(t);
});

// 돌하르방(작은 석상)
function harubang() {
  const g = new THREE.Group();
  const stone = toy(0x6b6670, { rough: 0.6, clearcoat: 0.3 });
  const body = mesh(new THREE.CapsuleGeometry(0.35, 0.6, 8, 16), stone);
  body.position.y = 0.6;
  const head = mesh(new THREE.SphereGeometry(0.33, 24, 16), stone);
  head.position.y = 1.35;
  const hat = mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.32, 10), stone);
  hat.position.y = 1.72;
  g.add(body, head, hat);
  return g;
}
const h1 = harubang();
h1.position.set(-1.5, 0.25, 6.5);
h1.rotation.y = 0.3;
island.add(h1);
const h2 = harubang();
h2.position.set(1.3, 0.25, 6.6);
h2.rotation.y = -0.3;
island.add(h2);

// 바다·구름
const sea = makeSea({ y: -1.4 });
scene.add(sea);
const clouds = [];
for (let i = 0; i < 9; i++) {
  const c = makeCloud(0.8 + Math.random() * 1.2);
  const a = (i / 9) * Math.PI * 2;
  c.position.set(Math.cos(a) * (30 + Math.random() * 25), 9 + Math.random() * 8, Math.sin(a) * (30 + Math.random() * 25));
  c.userData.speed = 0.6 + Math.random() * 0.8;
  clouds.push(c);
  scene.add(c);
}

// 테왁(해녀 부표)
const buoys = [];
for (let i = 0; i < 5; i++) {
  const b = mesh(new THREE.SphereGeometry(0.4, 24, 16), toy(0xff7a1a, { clearcoat: 1, rough: 0.2 }));
  const a = -0.6 + i * 0.35;
  b.position.set(Math.cos(a) * 19, -1.1, Math.sin(a) * 13);
  b.userData.phase = i;
  buoys.push(b);
  scene.add(b);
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

// 보스를 깨고 돌아왔을 때(?select) 바로 고르기 화면으로.
if (new URLSearchParams(location.search).has('select')) {
  mode = 'select';
  titleEl.classList.add('hidden');
  selectEl.classList.remove('hidden');
}

// ── 루프 ───────────────────────────────────────────
let camAngle = 0.35;
stage.loop((dt, t) => {
  sea.update(t);
  camAngle += dt * (mode === 'title' ? 0.06 : 0.02);
  const r = mode === 'title' ? 34 : 30;
  camera.position.set(Math.sin(camAngle) * r, mode === 'title' ? 15 : 18, Math.cos(camAngle) * r);
  camera.lookAt(0, mode === 'title' ? 9 : 0.5, 0);
  for (const c of clouds) {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 70) c.position.x = -70;
  }
  for (const b of buoys) b.position.y = -1.1 + Math.sin(t * 1.6 + b.userData.phase) * 0.18;
  island.position.y = Math.sin(t * 0.5) * 0.08;
});
