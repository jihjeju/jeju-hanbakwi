import * as THREE from 'three';
import { toy, mesh } from '../../src/shared/engine/materials.js';

// 1페이즈 장애물 모양. 둘 다 원점에 놓이고, 귤봇이 오는 쪽(+y)을 바라봄 → 붙일 때 방향을 돌려 씀.
//   makeCrater(): 하늘에 떠 있는 작은 분화구(빨강·주황 마그마가 흐르는 검은 바위 + 끓는 용암 구멍)
//   makeGhost():  악령(보랏빛 검은 혼, 빛나는 눈, 흐느적거리는 꼬리)
//   둘 다 .userData.update(t) 로 살랑거림. 붙이는 쪽(main.js)에서 +y 를 귤봇 쪽, -z 를 화면 위쪽으로 맞춤
// 마그마 겉면: 검은 바위 사이로 빨강·주황 용암 줄기가 흐르는 무늬(캔버스로 그림). tickMagma(t) 로 흘러내림.
function magmaCanvas(size = 256, seed = 5) {
  let sd = seed;
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  g.fillStyle = '#140c0c';
  g.fillRect(0, 0, size, size);
  // 식은 바위 얼룩
  for (let i = 0; i < 40; i++) {
    g.fillStyle = rnd() < 0.5 ? '#2a1612' : '#1e0e0c';
    g.beginPath();
    g.arc(rnd() * size, rnd() * size, 6 + rnd() * 22, 0, Math.PI * 2);
    g.fill();
  }
  // 흘러내리는 용암 줄기: 위에서 아래로 구불구불(위아래가 이어지게 그려 반복해도 끊기지 않음)
  const streak = (x0, w, col) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    for (let y = -20; y <= size + 20; y += 8) {
      const x = x0 + Math.sin((y / size) * Math.PI * 2 * 2 + x0) * 10;
      if (y === -20) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  };
  for (let i = 0; i < 9; i++) {
    const x = rnd() * size;
    streak(x, 14 + rnd() * 8, '#7a1206'); // 붉은 테두리
    streak(x, 8 + rnd() * 4, '#e8340c'); // 빨강
    streak(x, 3 + rnd() * 2, '#ffa020'); // 주황 심
  }
  // 갈라진 틈
  g.strokeStyle = '#ff5a10';
  g.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    let x = rnd() * size;
    let y = rnd() * size;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (rnd() - 0.5) * 30;
      y += rnd() * 24;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return cv;
}
function poolCanvas(size = 128) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, '#ffd04a');
  grad.addColorStop(0.35, '#ff8a1a');
  grad.addColorStop(0.7, '#e8300c');
  grad.addColorStop(1, '#3a0a06');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // 소용돌이 치는 검은 껍질 조각
  g.fillStyle = 'rgba(30, 10, 8, 0.85)';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.beginPath();
    g.ellipse(r + Math.cos(a) * r * 0.55, r + Math.sin(a) * r * 0.55, r * 0.16, r * 0.07, a + 1, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}
const magmaTex = new THREE.CanvasTexture(magmaCanvas());
magmaTex.colorSpace = THREE.SRGBColorSpace;
magmaTex.wrapS = magmaTex.wrapT = THREE.RepeatWrapping;
const poolTex = new THREE.CanvasTexture(poolCanvas());
poolTex.colorSpace = THREE.SRGBColorSpace;
poolTex.center.set(0.5, 0.5);
// 바위는 어둡게, 용암 줄기만 스스로 빛남(map 과 같은 그림을 빛으로도 씀)
const rockMat = new THREE.MeshStandardMaterial({
  map: magmaTex, emissiveMap: magmaTex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.75, flatShading: true,
});
const rimMat = rockMat;
const lavaMat = new THREE.MeshBasicMaterial({ map: poolTex, toneMapped: false });
export function tickMagma(t) {
  magmaTex.offset.y = -t * 0.18; // 아래로 흘러내림
  poolTex.rotation = t * 0.5; // 분화구 속 용암이 빙글빙글
}
const ghostMat = toy(0x2a0d45, { emissive: 0x5a1a9a, emissiveIntensity: 0.9, rough: 0.4 });
const ghostTailMat = toy(0x1a0830, { emissive: 0x3a0a6a, emissiveIntensity: 0.7, rough: 0.4 });
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe25a, toneMapped: false });
const auraMat = new THREE.MeshBasicMaterial({ color: 0x9a3aff, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });

export function makeCrater() {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(1.75, 0.7, 1.4, 7), rockMat);
  body.position.y = -0.4;
  const rim = mesh(new THREE.TorusGeometry(1.15, 0.6, 5, 7), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.3;
  const lava = mesh(new THREE.CircleGeometry(0.85, 7), lavaMat, { cast: false });
  lava.rotation.x = -Math.PI / 2;
  lava.position.y = 0.32;
  const blob = mesh(new THREE.IcosahedronGeometry(0.35, 0), lavaMat, { cast: false });
  g.add(body, rim, lava, blob);
  const off = Math.random() * 6;
  g.userData.update = (t) => {
    g.rotation.y = t * 0.6 + off;
    // 끓어오르는 용암 방울
    const k = (t * 1.3 + off) % 1;
    blob.position.y = 0.3 + k * 1.6;
    blob.scale.setScalar(1 - k);
  };
  return g;
}

export function makeGhost() {
  const g = new THREE.Group();
  const head = mesh(new THREE.IcosahedronGeometry(1.05, 1), ghostMat);
  head.scale.set(1, 0.95, 1);
  const tail = mesh(new THREE.ConeGeometry(0.85, 2.2, 6), ghostTailMat);
  tail.rotation.x = Math.PI; // 끝이 아래로
  tail.position.y = -1.4;
  const aura = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 1), auraMat);
  const eyes = [-0.38, 0.38].map((x) => {
    const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), eyeMat);
    e.scale.set(1.2, 0.6, 0.6);
    e.position.set(x, 0.9, -0.25); // 귤봇 쪽(+y)을 보는 얼굴, 화면 위쪽(-z)으로 살짝
    return e;
  });
  // 얼굴은 귤봇 쪽(+y), 꼬리는 반대쪽(-y)으로 흐느적
  const body = new THREE.Group();
  body.add(head, tail, aura, ...eyes);
  g.add(body);
  const off = Math.random() * 6;
  g.userData.update = (t) => {
    body.position.x = Math.sin(t * 2.1 + off) * 0.25;
    tail.rotation.z = Math.sin(t * 5 + off) * 0.35;
    aura.scale.setScalar(1 + Math.sin(t * 6 + off) * 0.08);
  };
  return g;
}

// 한라산 내부(inside.js)에서도 같은 마그마 바위·용암 재질을 씀
export const magmaMats = { rock: rockMat, lava: lavaMat };
