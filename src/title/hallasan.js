import * as THREE from 'three';
import { toy, mesh } from '../shared/engine/materials.js';

// 얼굴 달린 한라산(블록 스타일). 첫 화면과 오프닝 만화 컷씬이 같이 씁니다.
// 네모난 층을 계단처럼 쌓은 산이고, 가장 큰 가운데 층 앞면에 얼굴이 있습니다.
//   const h = createHallasan({ anger: 0 });   // 0 = 순한 얼굴(웃는 입, 초록 산, 파란 백록담)
//   h.setAnger(1);                             // 1 = 화난 얼굴(찡그린 눈썹·입, 붉은 바위, 끓는 용암)
//   h.erupt();                                 // 분출할 때 움찔 + 눈 질끈
//   h.update(dt, t);
//   h.craterTop(target)                        // 분화구 꼭대기의 월드 좌표

const SY = 1.3; // 키를 키워 우뚝하게
export const FACE_Y = 8.6;

// 층: [아래 y, 위 y, 반폭]. 0번은 풀 덮인 밑동, 3번이 얼굴 층, 5번이 분화구 테두리.
const LAYERS = [
  [-3, 0.6, 19],
  [0.6, 3.2, 15],
  [3.2, 4.6, 12],
  [4.6, 12.6, 9.4],
  [12.6, 14.4, 6.6],
  [14.4, 15.8, 4.6],
];
const FACE_Z = LAYERS[3][2];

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
  const dirtMat = toy(0x5a3c2c);

  // 밑동: 흙 블록 위에 얇은 풀
  const [b0, b1, bw] = LAYERS[0];
  body.add(block(bw * 2, b1 - b0 - 0.5, bw * 2, dirtMat, 0, (b0 + b1 - 0.5) / 2, 0));
  body.add(block(bw * 2 + 0.1, 0.5, bw * 2 + 0.1, grassMat, 0, b1 - 0.25, 0));
  // 바위 층
  for (let i = 1; i < LAYERS.length - 1; i++) {
    const [y0, y1, hw] = LAYERS[i];
    body.add(block(hw * 2, y1 - y0, hw * 2, rockMat, 0, (y0 + y1) / 2, 0));
  }
  // 분화구: 바닥 블록 + 네 벽, 가운데 구멍에 백록담
  const [r0, r1, rw] = LAYERS[5];
  const hole = 3.2;
  const floorY = 15.0;
  body.add(block(rw * 2, floorY - r0, rw * 2, rockMat, 0, (r0 + floorY) / 2, 0));
  const wallT = rw - hole;
  const wallH = r1 - floorY;
  for (const s of [-1, 1]) {
    body.add(block(rw * 2, wallH, wallT, rockMat, 0, floorY + wallH / 2, s * (hole + wallT / 2)));
    body.add(block(wallT, wallH, hole * 2, rockMat, s * (hole + wallT / 2), floorY + wallH / 2, 0));
  }
  const craterMat = new THREE.MeshStandardMaterial({ color: 0x3ab8f0, emissive: 0xff3a00, emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  body.add(block(hole * 2, 0.3, hole * 2, craterMat, 0, floorY + 0.25, 0, { cast: false }));
  const craterLight = new THREE.PointLight(0xff6a1a, 0, 60, 1.6);
  craterLight.position.set(0, 17, 0);
  body.add(craterLight);

  // 블록 나무: 갈색 기둥 + 초록 상자 잎. 계단 위 테라스에 심음.
  if (trees) {
    const N = 150;
    const trunks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.7, 0.4), toy(0x7a4a2a), N);
    const leaves = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 1.2, 1.3), toy(0xffffff), N);
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      // 0번 층 테라스(15~19)에 많이, 1번 층 테라스(12~15)에 조금
      const upper = i % 4 === 0;
      const inner = upper ? 12.6 : 15.6;
      const outer = upper ? 14.5 : 18.5;
      const y = upper ? LAYERS[1][1] : LAYERS[0][1];
      const side = Math.floor(rnd() * 4);
      const along = (rnd() * 2 - 1) * outer;
      const out = inner + rnd() * (outer - inner);
      let x = side === 0 ? along : side === 1 ? along : side === 2 ? out : -out;
      let z = side === 0 ? out : side === 1 ? -out : along;
      if (upper && side === 0 && Math.abs(x) < 7) x = Math.sign(x || 1) * (7 + rnd() * 6); // 얼굴 앞은 비워 둠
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

  // 흘러내리는 용암 줄기(화날수록 진하게): 층 옆면을 타고 내려오는 납작한 블록
  const streamMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff3a00, emissiveIntensity: 1.5, roughness: 0.6, flatShading: true });
  const streams = [];
  // [면(0=앞,1=뒤,2=오른쪽,3=왼쪽), 면 위 가로 위치, 시작 층]
  const PATHS = [[2, 1.5, 5], [2, -3, 4], [3, 2, 5], [3, -1.5, 4], [1, 0.5, 5], [1, -3.5, 4], [0, 7.6, 3], [0, -7.6, 3]];
  for (const [face, off, from] of PATHS) {
    for (let i = from; i >= 1; i--) {
      const [y0, y1, hw] = LAYERS[i];
      const below = LAYERS[i - 1][2];
      const place = (m, dist) => {
        if (face === 0) m.position.set(off, m.position.y, dist);
        if (face === 1) m.position.set(off, m.position.y, -dist);
        if (face === 2) { m.position.set(dist, m.position.y, off); m.rotation.y = Math.PI / 2; }
        if (face === 3) { m.position.set(-dist, m.position.y, off); m.rotation.y = Math.PI / 2; }
      };
      const top = i === 5 ? 15.8 : y1;
      const v = block(0.9, top - y0, 0.2, streamMat, 0, (y0 + top) / 2, 0, { cast: false, receive: false });
      place(v, hw + 0.08);
      body.add(v);
      streams.push(v);
      // 아래 층 위(테라스)를 가로지르는 줄기
      const len = below - hw;
      const hz = block(0.9, 0.16, len, streamMat, 0, y0 + 0.06, 0, { cast: false, receive: false });
      place(hz, hw + len / 2);
      body.add(hz);
      streams.push(hz);
    }
  }

  // 얼굴: 얼굴 층 앞면에 붙인 네모 눈·눈썹·입
  const face = new THREE.Group();
  face.position.set(0, FACE_Y, FACE_Z + 0.02);
  body.add(face);
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.8, flatShading: true });
  const pupilMat = toy(0x1a1020);
  const browMat = toy(0x241818);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 3.1, 0, 0);
    const ball = block(3.4, 3.6, 0.4, eyeWhite, 0, 0, 0.2, { cast: false });
    const pupil = block(1.5, 1.7, 0.3, pupilMat, -s * 0.25, -0.25, 0.45, { cast: false });
    const shine = block(0.42, 0.42, 0.1, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.32, 0.4, 0.16, { cast: false });
    pupil.add(shine);
    const brow = block(3.0, 0.7, 0.5, browMat, -s * 0.15, 2.5, 0.5, { cast: false });
    eye.add(ball, pupil, brow);
    face.add(eye);
    eyes.push({ g: eye, pupil, brow, side: s });
  }
  // 입: 블록 세 개로 ∩(화남) / ∪(웃음)
  const mouthMat = toy(0x2a1010);
  const frown = new THREE.Group();
  frown.add(block(2.8, 0.8, 0.5, mouthMat, 0, 0.45, 0, { cast: false }));
  for (const s of [-1, 1]) frown.add(block(0.85, 1.4, 0.5, mouthMat, s * 1.8, -0.15, 0, { cast: false }));
  frown.position.set(0, -3.1, 0.3);
  face.add(frown);
  const smile = new THREE.Group();
  smile.add(block(3.0, 0.8, 0.5, mouthMat, 0, -0.4, 0, { cast: false }));
  for (const s of [-1, 1]) smile.add(block(0.85, 1.3, 0.5, mouthMat, s * 1.9, 0.2, 0, { cast: false }));
  smile.position.set(0, -2.4, 0.3);
  face.add(smile);
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff2a1a, emissiveIntensity: 0.6, transparent: true, opacity: 0.6 });
  for (const s of [-1, 1]) face.add(block(1.9, 0.7, 0.2, cheekMat, s * 4.9, -1.9, 0.12, { cast: false, receive: false }));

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
    for (const t of streams) t.visible = a > 0.05;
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
