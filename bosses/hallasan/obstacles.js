import * as THREE from 'three';
import { toy, mesh } from '../../src/shared/engine/materials.js';

// 1페이즈 장애물 모양. 둘 다 원점에 놓이고, 귤봇이 오는 쪽(+y)을 바라봄 → 붙일 때 방향을 돌려 씀.
//   makeCrater(): 하늘에 떠 있는 작은 분화구(검은 현무암 덩어리 + 끓는 용암 구멍)
//   makeGhost():  악령(보랏빛 검은 혼, 빛나는 눈, 흐느적거리는 꼬리)
//   둘 다 .userData.update(t) 로 살랑거림. 붙이는 쪽(main.js)에서 +y 를 귤봇 쪽, -z 를 화면 위쪽으로 맞춤
const rockMat = toy(0x1c1618, { flat: true, rough: 0.6 });
const rimMat = toy(0x2a2224, { flat: true, rough: 0.6 }); // 한라산의 밝은 용암 위에서도 또렷하게 어둡게
const lavaMat = new THREE.MeshBasicMaterial({ color: 0xffc23a, toneMapped: false }); // 노란 불빛(한라산 용암의 붉은빛과 구별)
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
  const lava = mesh(new THREE.CircleGeometry(0.7, 7), lavaMat, { cast: false });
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
