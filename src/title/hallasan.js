import * as THREE from 'three';
import { toy, mesh } from '../shared/engine/materials.js';

// 얼굴 달린 한라산(블록 스타일). 첫 화면과 오프닝 만화 컷씬이 같이 씁니다.
// 얇은 네모 층을 계단처럼 쌓아 아래로 갈수록 넓게 퍼지는 화산이고, 앞쪽 경사면에 얼굴이 있습니다.
//   const h = createHallasan({ anger: 0 });   // 0 = 순한 얼굴(웃는 입, 초록 산, 파란 백록담)
//   h.setAnger(1);                             // 1 = 화난 얼굴(찡그린 눈썹·입, 붉은 바위, 끓는 용암)
//   h.erupt();                                 // 분출할 때 움찔 + 눈 질끈
//   h.update(dt, t);
//   h.craterTop(target)                        // 분화구 꼭대기의 월드 좌표

const SY = 1.3; // 키를 키워 우뚝하게
export const FACE_Y = 8.6;

// 산 모양(반지름, 높이): 아래로 갈수록 넓게 퍼지는 화산. 얇은 블록 층을 이 선에 맞춰 계단처럼 쌓습니다.
const PROFILE = [
  [30, -3], [29, -1], [25, 1.5], [19, 5], [13, 9.5], [8.6, 13], [5.8, 15.2], [5, 15.8],
];
const STEP = 0.8; // 계단 한 층 높이
const SQ = 0.8; // 둥근 반지름 → 네모 반폭
function radiusAt(y) {
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [r0, y0] = PROFILE[i];
    const [r1, y1] = PROFILE[i + 1];
    if (y >= y0 && y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return PROFILE[PROFILE.length - 1][0];
}
// 층 목록: [아래 y, 위 y, 반폭]. 반폭은 층 윗면 높이에서 잼(위층이 항상 더 좁음).
const LAYERS = [];
for (let y = -3; y < 14.4 - 0.01; y += STEP) {
  const y1 = Math.min(14.4, y + STEP);
  LAYERS.push([y, y1, radiusAt(y1) * SQ]);
}
const RIM = [14.4, 15.8, radiusAt(15.8) * SQ + 0.4]; // 분화구 테두리
// 얼굴 판: 산 경사면에 맞춰 뒤로 눕힘
const FACE_Z = radiusAt(FACE_Y) * SQ;
const FACE_TILT = -Math.atan(((radiusAt(FACE_Y - 2) - radiusAt(FACE_Y + 2)) * SQ) / 4);

const GENTLE = { rock: new THREE.Color(0x7cc05a), crater: new THREE.Color(0x3ab8f0) };
const ANGRY = { rock: new THREE.Color(0x6a4038), crater: new THREE.Color(0xff5a00) };

function block(w, h, d, mat, x, y, z, opts = {}) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat, { receive: true, ...opts });
  m.position.set(x, y, z);
  return m;
}

export function createHallasan({ anger = 1, trees = true } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const rockMat = toy(0x6a4038, { cache: false });
  const grassMat = toy(0x4fa83a);
  const GRASS_TOP = 1.4; // 이 높이까지는 풀 덮인 밑동

  // 계단식 층(한 번에 그리려고 InstancedMesh 두 개: 풀 / 바위)
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const grassLayers = LAYERS.filter((l) => l[1] <= GRASS_TOP);
  const rockLayers = LAYERS.filter((l) => l[1] > GRASS_TOP);
  const d = new THREE.Object3D();
  for (const [list, mat] of [[grassLayers, grassMat], [rockLayers, rockMat]]) {
    const im = new THREE.InstancedMesh(unit, mat, list.length);
    list.forEach(([y0, y1, hw], i) => {
      d.position.set(0, (y0 + y1) / 2, 0);
      d.rotation.set(0, 0, 0);
      d.scale.set(hw * 2, y1 - y0, hw * 2);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    });
    im.castShadow = true;
    im.receiveShadow = true;
    body.add(im);
  }

  // 분화구: 네 벽, 가운데 구멍에 백록담
  const [r0, r1, rw] = RIM;
  const hole = 2.6;
  const wallT = rw - hole;
  for (const s of [-1, 1]) {
    body.add(block(rw * 2, r1 - r0, wallT, rockMat, 0, (r0 + r1) / 2, s * (hole + wallT / 2)));
    body.add(block(wallT, r1 - r0, hole * 2, rockMat, s * (hole + wallT / 2), (r0 + r1) / 2, 0));
  }
  const craterMat = new THREE.MeshStandardMaterial({ color: 0x3ab8f0, emissive: 0xff3a00, emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  body.add(block(hole * 2, 0.3, hole * 2, craterMat, 0, r0 + 0.5, 0, { cast: false }));
  const craterLight = new THREE.PointLight(0xff6a1a, 0, 60, 1.6);
  craterLight.position.set(0, 17, 0);
  body.add(craterLight);

  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // 네모 층 둘레 위의 한 점(면 0=앞,1=뒤,2=오른쪽,3=왼쪽)
  const onRing = (face, along, dist) => [
    face === 0 || face === 1 ? along : face === 2 ? dist : -dist,
    face === 0 ? dist : face === 1 ? -dist : along,
  ];

  // 블록 나무: 갈색 기둥 + 초록 상자 잎. 아래쪽 계단 위에 심음.
  if (trees) {
    const N = 170;
    const trunks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.7, 0.4), toy(0x7a4a2a), N);
    const leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 1.2, 1.3), toy(0xffffff), N);
    const c = new THREE.Color();
    const low = LAYERS.filter((l) => l[1] > -1 && l[1] < 6);
    for (let i = 0; i < N; i++) {
      const li = Math.floor(rnd() * (low.length - 1));
      const [, y, hw] = low[li];
      const inner = low[li + 1][2];
      const face = Math.floor(rnd() * 4);
      let along = (rnd() * 2 - 1) * hw;
      // 얼굴 아래 앞쪽 가운데는 비워 둠
      if (face === 0 && y > 2 && Math.abs(along) < 8) along = Math.sign(along || 1) * (8 + rnd() * (hw - 8));
      const [x, z] = onRing(face, along, inner + rnd() * (hw - inner));
      const s = 0.7 + rnd() * 0.5;
      d.rotation.set(0, Math.floor(rnd() * 4) * (Math.PI / 2), 0);
      d.scale.set(s, s / SY, s);
      d.position.set(x, y + (0.35 * s) / SY, z);
      d.updateMatrix();
      trunks.setMatrixAt(i, d.matrix);
      d.position.set(x, y + (1.25 * s) / SY, z);
      d.updateMatrix();
      leaves.setMatrixAt(i, d.matrix);
      leaves.setColorAt(i, c.set(rnd() > 0.5 ? 0x3e9a3a : 0x5cb84a));
    }
    for (const m of [trunks, leaves]) {
      m.castShadow = true;
      m.receiveShadow = true;
      body.add(m);
    }
  }

  // 흘러내리는 용암 줄기(화날수록 진하게): 계단 옆면과 윗면을 타고 내려오는 납작한 블록
  const streamMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff3a00, emissiveIntensity: 1.5, roughness: 0.6, flatShading: true });
  // [면, 면 위 가로 위치, 이 높이부터 아래로]
  const PATHS = [[2, 1.5, 15.8], [2, -2.5, 14], [3, 2, 15.8], [3, -1.5, 14], [1, 0.5, 15.8], [1, -2.5, 14], [0, 7.5, 12], [0, -7.5, 12], [0, 2.8, 15.8], [0, -2.8, 15.8]];
  const pieces = [];
  for (const [face, off, from] of PATHS) {
    for (let i = LAYERS.length - 1; i >= 1; i--) {
      const [y0, y1, hw] = LAYERS[i];
      if (y0 > from || y1 <= 0) continue;
      if (face === 0 && Math.abs(off) < 4 && y0 < 13) continue; // 얼굴 위는 지나지 않음(머리 위에서만 흐름)
      const below = LAYERS[i - 1][2];
      pieces.push([face, off, hw + 0.06, (y0 + y1) / 2, 0.9, y1 - y0, 0.14]); // 옆면
      pieces.push([face, off, (hw + below) / 2, y0 + 0.04, 0.9, 0.1, below - hw]); // 윗면
    }
  }
  const streams = new THREE.InstancedMesh(unit, streamMat, pieces.length);
  pieces.forEach(([face, off, dist, y, w, h, dep], i) => {
    const [x, z] = onRing(face, off, dist);
    d.position.set(x, y, z);
    d.rotation.set(0, face >= 2 ? Math.PI / 2 : 0, 0);
    d.scale.set(w, h, dep);
    d.updateMatrix();
    streams.setMatrixAt(i, d.matrix);
  });
  body.add(streams);

  // 얼굴: 경사면에 맞춰 눕힌 판. 블록을 깊게 만들어 계단 사이로 튀어나오게.
  const face = new THREE.Group();
  face.position.set(0, FACE_Y, FACE_Z);
  face.rotation.x = FACE_TILT;
  body.add(face);
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.8, flatShading: true });
  const pupilMat = toy(0x1a1020);
  const browMat = toy(0x241818);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 3.1, 0, 0);
    const ball = block(3.4, 3.6, 2.2, eyeWhite, 0, 0, -0.2, { cast: false });
    const pupil = block(1.5, 1.7, 0.3, pupilMat, -s * 0.25, -0.25, 1.0, { cast: false });
    const shine = block(0.42, 0.42, 0.1, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.32, 0.4, 0.16, { cast: false });
    pupil.add(shine);
    const brow = block(3.0, 0.7, 2.0, browMat, -s * 0.15, 2.5, 0.2, { cast: false });
    eye.add(ball, pupil, brow);
    face.add(eye);
    eyes.push({ g: eye, pupil, brow, side: s });
  }
  // 입: 블록 세 개로 ∩(화남) / ∪(웃음)
  const mouthMat = toy(0x2a1010);
  const frown = new THREE.Group();
  frown.add(block(2.8, 0.8, 2.0, mouthMat, 0, 0.45, -0.2, { cast: false }));
  for (const s of [-1, 1]) frown.add(block(0.85, 1.4, 2.0, mouthMat, s * 1.8, -0.15, -0.2, { cast: false }));
  frown.position.set(0, -3.1, 0.3);
  face.add(frown);
  const smile = new THREE.Group();
  smile.add(block(3.0, 0.8, 2.0, mouthMat, 0, -0.4, -0.2, { cast: false }));
  for (const s of [-1, 1]) smile.add(block(0.85, 1.3, 2.0, mouthMat, s * 1.9, 0.2, -0.2, { cast: false }));
  smile.position.set(0, -2.4, 0.3);
  face.add(smile);
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff6a5a, emissive: 0xff2a1a, emissiveIntensity: 0.35, flatShading: true });
  for (const s of [-1, 1]) face.add(block(1.9, 0.7, 1.6, cheekMat, s * 4.9, -1.9, -0.15, { cast: false, receive: false }));

  let level = anger;
  let pulse = 0;
  let blink = 0;
  let nextBlink = 2;
  let possessed = 0; // 악령이 씌웠을 때 눈이 붉게 번쩍
  const look = { x: 0, y: 0 };

  function apply() {
    const a = level;
    rockMat.color.copy(GENTLE.rock).lerp(ANGRY.rock, a);
    craterMat.color.copy(GENTLE.crater).lerp(ANGRY.crater, a);
    craterMat.emissiveIntensity = a * 3.2;
    streamMat.emissiveIntensity = a * 1.5;
    streams.visible = a > 0.05;
    frown.scale.setScalar(Math.max(0.0001, a));
    smile.scale.setScalar(Math.max(0.0001, 1 - a));
    frown.visible = a > 0.02;
    smile.visible = a < 0.98;
  }
  apply();

  return {
    root,
    get anger() { return level; },
    setAnger(a) { level = THREE.MathUtils.clamp(a, 0, 1); apply(); },
    erupt() { pulse = 1; },
    possess() { possessed = 1; },
    // 눈동자가 보는 방향(-1~1)
    lookDir(x, y) { look.x = x; look.y = y; },
    craterTop(target = new THREE.Vector3()) {
      return root.localToWorld(target.set(0, 15.8 * SY, 0));
    },
    update(dt, t) {
      pulse = Math.max(0, pulse - dt * 1.8);
      possessed = Math.max(0, possessed - dt * 0.8);
      const p = Math.sin(pulse * Math.PI);
      // 분출: 위로만 늘어남(밑바닥 높이는 그대로)
      body.scale.set(1, SY * (1 + p * 0.06), 1);
      body.position.y = (body.scale.y - SY) * 3;
      craterLight.intensity = level * (380 + p * 900 + Math.sin(t * 13) * 40);
      nextBlink -= dt;
      if (nextBlink <= 0) { blink = 1; nextBlink = 2.5 + Math.random() * 3; }
      blink = Math.max(0, blink - dt * 7);
      const squint = Math.max(Math.sin(blink * Math.PI), p * 0.7);
      for (const e of eyes) {
        e.g.scale.y = 1 - squint * 0.8;
        // 순할 땐 눈썹이 살짝 올라가고, 화나면 가운데로 내려옴
        e.brow.rotation.z = e.side * THREE.MathUtils.lerp(-0.18, 0.42, level);
        e.brow.position.y = THREE.MathUtils.lerp(2.6, 2.1, level) - p * 0.45 + Math.sin(t * 3) * 0.05 * level;
        e.pupil.position.x = -e.side * 0.25 * level + look.x * 0.5 + Math.sin(t * 0.7) * 0.15 * level;
        e.pupil.position.y = -0.25 * level + look.y * 0.55;
      }
      eyeWhite.emissive.setRGB(1, 0.05, 0.05);
      eyeWhite.emissiveIntensity = possessed * 1.4;
    },
  };
}
