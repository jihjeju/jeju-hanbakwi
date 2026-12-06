import * as THREE from 'three';
import { toy, mesh } from '../shared/engine/materials.js';

// 얼굴 달린 한라산. 첫 화면과 오프닝 만화 컷씬이 같이 씁니다.
//   const h = createHallasan({ anger: 0 });   // 0 = 순한 얼굴(웃는 입, 초록 산, 파란 백록담)
//   h.setAnger(1);                             // 1 = 화난 얼굴(찡그린 눈썹·입, 붉은 바위, 끓는 용암)
//   h.erupt();                                 // 분출할 때 움찔 + 눈 질끈
//   h.update(dt, t);
//   h.craterTop(target)                        // 분화구 꼭대기의 월드 좌표

const PROFILE = [
  [24.6, -3], [24, -1], [21, 1.5], [16, 5], [11, 9.5], [7.5, 13], [5.2, 15.2], [4.4, 15.8],
  [3.9, 15.6], [3.3, 14.8], [0, 14.6],
];
const SY = 1.3; // 키를 키워 우뚝하게
export const FACE_Y = 8.6;

function radiusAt(y) {
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [r0, y0] = PROFILE[i];
    const [r1, y1] = PROFILE[i + 1];
    if (y >= y0 && y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return 0;
}

const GENTLE = { rock: new THREE.Color(0x92cc80), crater: new THREE.Color(0x7ad4f0) };
const ANGRY = { rock: new THREE.Color(0x9c6474), crater: new THREE.Color(0xff8a5a) };

export function createHallasan({ anger = 1, trees = true } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const rockMat = toy(0x9c6474, { rough: 0.6, clearcoat: 0.3, cache: false });
  const rock = mesh(new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 96), rockMat, { receive: true });
  body.add(rock);
  const skirt = mesh(
    new THREE.LatheGeometry([[24.9, -3], [24.3, -1], [21.3, 1.5], [19.6, 2.6], [19.0, 3.0]].map(([r, y]) => new THREE.Vector2(r, y)), 96),
    toy(0x78b878, { rough: 0.6, clearcoat: 0.25 }),
    { receive: true },
  );
  body.add(skirt);

  if (trees) {
    const forest = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toy(0x62ae74, { rough: 0.55, clearcoat: 0.35 }), 180);
    const d = new THREE.Object3D();
    for (let i = 0; i < forest.count; i++) {
      const a = (i / forest.count) * Math.PI * 2 + Math.sin(i * 7.3) * 0.05;
      const r = 18.6 + Math.sin(i * 3.7) * 2.6;
      const s = 0.45 + Math.abs(Math.sin(i * 5.1)) * 0.45;
      const ground = r > 21.3 ? 1.5 - ((r - 21.3) / 2.7) * 2.5 : 1.5 + ((21.3 - r) / 5.3) * 3.5;
      d.position.set(Math.sin(a) * r, ground + s * 0.5, Math.cos(a) * r);
      d.scale.set(s, (s * 1.15) / SY, s);
      d.updateMatrix();
      forest.setMatrixAt(i, d.matrix);
    }
    forest.castShadow = true;
    forest.receiveShadow = true;
    body.add(forest);
  }

  // 백록담: 순할 땐 파란 호수, 화나면 끓는 용암
  const craterMat = new THREE.MeshStandardMaterial({ color: 0x3aa8e0, emissive: 0xff3a00, emissiveIntensity: 0, roughness: 0.3 });
  const crater = mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.3, 40), craterMat, { cast: false });
  crater.position.y = 14.9;
  body.add(crater);
  const craterLight = new THREE.PointLight(0xff6a1a, 0, 60, 1.6);
  craterLight.position.set(0, 17, 0);
  body.add(craterLight);

  // 흘러내리는 용암 줄기(화날수록 진하게)
  const streamMat = new THREE.MeshStandardMaterial({ color: 0xff9a70, emissive: 0xff6a4a, emissiveIntensity: 1.2, roughness: 0.5, envMapIntensity: 0.2 });
  const streams = [];
  for (const a of [0.75, 1.35, 2.2, -0.8, -1.45, -2.4, 3.1]) {
    const pts = [];
    for (let y = 15.4; y > -0.6; y -= 1.2) {
      const wobble = Math.sin(y * 0.9 + a * 3) * 0.12;
      const r = radiusAt(y) + 0.12;
      pts.push(new THREE.Vector3(Math.sin(a + wobble) * r, y, Math.cos(a + wobble) * r));
    }
    const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.32, 8), streamMat, { cast: false });
    body.add(tube);
    streams.push(tube);
  }

  // 얼굴
  const face = new THREE.Group();
  face.position.set(0, FACE_Y, radiusAt(FACE_Y) + 0.2);
  face.rotation.x = -0.62; // 산 경사만큼 뒤로 눕힘
  body.add(face);
  const eyeWhite = toy(0xfffaf0, { rough: 0.2, clearcoat: 1, cache: false });
  const pupilMat = toy(0x2a1e3a, { rough: 0.15, clearcoat: 1 });
  const browMat = toy(0x4a3040, { rough: 0.5 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 3.1, 0, 0);
    const ball = mesh(new THREE.SphereGeometry(1.9, 40, 28), eyeWhite);
    ball.scale.set(1, 1.1, 0.45);
    const pupil = mesh(new THREE.SphereGeometry(0.85, 32, 20), pupilMat);
    pupil.scale.set(1, 1.1, 0.4);
    pupil.position.set(-s * 0.25, -0.25, 0.75);
    const shine = mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), { cast: false });
    shine.position.set(0.25, 0.3, 0.32);
    pupil.add(shine);
    const brow = mesh(new THREE.CapsuleGeometry(0.42, 2.6, 8, 16), browMat);
    brow.position.set(-s * 0.15, 2.0, 0.55);
    eye.add(ball, pupil, brow);
    face.add(eye);
    eyes.push({ g: eye, pupil, brow, side: s });
  }
  const mouthMat = toy(0x4a2438, { rough: 0.4 });
  const frown = mesh(new THREE.TorusGeometry(1.5, 0.36, 12, 32, Math.PI), mouthMat); // ∩
  frown.position.set(0, -3.4, 1.0); // 산 경사보다 앞으로 빼서 묻히지 않게
  face.add(frown);
  const smile = mesh(new THREE.TorusGeometry(1.7, 0.4, 12, 32, Math.PI), mouthMat); // ∪
  smile.rotation.z = Math.PI;
  smile.position.set(0, -2.4, 1.1);
  face.add(smile);
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff2a1a, emissiveIntensity: 0.8, transparent: true, opacity: 0.55 });
  for (const s of [-1, 1]) {
    const cheek = mesh(new THREE.SphereGeometry(0.8, 20, 12), cheekMat, { cast: false });
    cheek.scale.set(1.2, 0.6, 0.2);
    cheek.position.set(s * 4.8, -1.9, 0.1);
    face.add(cheek);
  }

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
    craterMat.emissiveIntensity = a * 2.4;
    streamMat.emissiveIntensity = a * 1.2;
    for (const t of streams) t.visible = a > 0.05;
    for (const t of streams) t.scale.setScalar(Math.max(0.01, a));
    frown.scale.set(1.2 * a, 0.6 * a + 0.0001, 1);
    smile.scale.set(1.2 * (1 - a), 0.7 * (1 - a) + 0.0001, 1);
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
      // 분출: 위로만 늘어남(옆으로 줄지 않아 밑동이 드러나지 않음). 밑바닥 높이는 그대로 고정.
      body.scale.set(1, SY * (1 + p * 0.06), 1);
      body.position.y = (body.scale.y - SY) * 3;
      craterLight.intensity = level * (150 + p * 450 + Math.sin(t * 13) * 20);
      nextBlink -= dt;
      if (nextBlink <= 0) { blink = 1; nextBlink = 2.5 + Math.random() * 3; }
      blink = Math.max(0, blink - dt * 7);
      const squint = Math.max(Math.sin(blink * Math.PI), p * 0.7);
      for (const e of eyes) {
        e.g.scale.y = 1 - squint * 0.8;
        // 순할 땐 눈썹이 살짝 둥글게 올라가고, 화나면 가운데로 내려옴
        e.brow.rotation.z = Math.PI / 2 + e.side * THREE.MathUtils.lerp(-0.18, 0.42, level);
        e.brow.position.y = THREE.MathUtils.lerp(2.5, 2.0, level) - p * 0.45 + Math.sin(t * 3) * 0.05 * level;
        e.pupil.position.x = -e.side * 0.25 * level + look.x * 0.5 + Math.sin(t * 0.7) * 0.15 * level;
        e.pupil.position.y = -0.25 * level + look.y * 0.55;
      }
      eyeWhite.emissive.setRGB(1, 0.05, 0.05);
      eyeWhite.emissiveIntensity = possessed * 1.4;
    },
  };
}
