import * as THREE from 'three';
import { mesh } from '../../src/shared/engine/materials.js';
import { tileMat, lavaTexture } from './tiles.js';
import { CEIL, HANG_Y } from './logic.js';

// 코스 데이터(logic.js 의 makeCourse)로 만장굴 3D 장면을 짓습니다.
//   const cave = buildCave(scene, course);
//   cave.update(dt, t, heroX)   용암 흐름·감귤 회전·뒤쫓는 용암 벽
//   cave.take(i)                i 번째 감귤 숨기기
//   cave.reset()                감귤 다시 보이기
//   cave.surge()                뒤쫓는 용암 벽이 확 다가옴(맞았을 때)
const box = new THREE.BoxGeometry(1, 1, 1);

// 같은 재질의 블록 여러 개를 한 번에 그리기
function blocks(scene, mat, cells, { geo = box, cast = true, receive = true } = {}) {
  if (!cells.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, cells.length);
  const d = new THREE.Object3D();
  cells.forEach(([x, y, z], i) => {
    d.position.set(x, y, z);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  });
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}

export function buildCave(scene, course) {
  const { length } = course;
  const X0 = -24;
  const X1 = length + 40;
  const solid = (i) => !course.pits.some((p) => p.x0 <= i && i + 1 <= p.x1);

  // 바닥: 갈색 블록 두 층(윗면은 무늬 세 가지를 번갈아)
  const top = [[], [], []];
  const under = [];
  for (let i = X0; i < X1; i++) {
    if (!solid(i)) continue;
    for (let z = -2; z <= 1; z++) {
      top[(i % 3 + 3) % 3].push([i + 0.5, -0.5, z]);
      under.push([i + 0.5, -1.5, z]);
    }
  }
  top.forEach((cells, k) => blocks(scene, tileMat('stone', k, 6), cells));
  blocks(scene, tileMat('stone', 1, 7, { color: 0xb0a098 }), under, { cast: false });

  // 천장(어두운 갈색)
  const ceil = [];
  for (let i = X0; i < X1; i++) for (let z = -2; z <= 1; z++) ceil.push([i + 0.5, CEIL + 0.5, z]);
  blocks(scene, tileMat('stone', 1, 4, { color: 0x8a7a72 }), ceil, { cast: false });

  // 뒤 동굴 벽: 회색 큰 블록(3×3 무늬)을 어둡게
  const wallGeo = new THREE.BoxGeometry(3, 3, 1);
  const wallA = [];
  const wallB = [];
  for (let x = X0; x < X1; x += 3) {
    for (const y of [1.5, 4.5, 7.5]) ((x / 3 + y / 3) & 1 ? wallA : wallB).push([x + 1.5, y - 1, -3]);
  }
  blocks(scene, tileMat('rock', 0, 3, { color: 0x4a4250, w: 3, h: 3 }), wallA, { geo: wallGeo, cast: false });
  blocks(scene, tileMat('rock', 3, 6, { color: 0x443c4a, w: 3, h: 3 }), wallB, { geo: wallGeo, cast: false });

  // 땅 위 블록(회색): 1칸은 네모 무늬, 2칸은 X 무늬 상자
  const low = [];
  const tall = [];
  for (const b of course.blocks) {
    for (let x = b.x0; x < b.x1; x++) {
      for (let y = 0; y < b.h; y++) for (const z of [-1, 0]) (b.h === 2 ? tall : low).push([x + 0.5, y + 0.5, z]);
    }
  }
  blocks(scene, tileMat('rock', 4, 0), low);
  blocks(scene, tileMat('rock', 0, 0), tall);

  // 천장에 매달린 블록(갈색 줄무늬) → 슬라이드
  const hang = [];
  const hangEnd = [];
  for (const g of course.hangs) {
    for (let x = g.x0; x < g.x1; x++) {
      for (let y = HANG_Y + 0.5; y < CEIL; y++) for (const z of [-1, 0, 1]) (y === HANG_Y + 0.5 ? hangEnd : hang).push([x + 0.5, y, z]);
    }
  }
  // 귤봇이 밑을 지나갈 땐 반투명(앞에 가려 안 보이지 않게)
  const hangMats = [tileMat('stone', 3, 1), tileMat('stone', 7, 1, { color: 0xffd0a0 })];
  for (const m of hangMats) m.transparent = true;
  blocks(scene, hangMats[0], hang);
  blocks(scene, hangMats[1], hangEnd);
  let hangFade = 1;

  // 공중 발판(모래색, 양 끝은 둥근 무늬)
  const plat = [[], [], []];
  for (const p of course.platforms) {
    for (let x = p.x0; x < p.x1; x++) {
      const k = x === p.x0 ? 0 : x === p.x1 - 1 ? 2 : 1;
      for (const z of [-1, 0]) plat[k].push([x + 0.5, p.y - 0.5, z]);
    }
  }
  plat.forEach((cells, k) => blocks(scene, tileMat('sand', k, 3), cells));

  // 구덩이 속 용암
  const lavaTex = lavaTexture();
  lavaTex.repeat.set(1, 1);
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex, toneMapped: false });
  for (const p of course.pits) {
    const w = p.x1 - p.x0;
    const geo = new THREE.BoxGeometry(w, 0.4, 4);
    // 칸마다 무늬 한 번(도트 크기를 블록과 맞춤)
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * 4);
    const l = mesh(geo, lavaMat, { cast: false });
    l.position.set((p.x0 + p.x1) / 2, -1.25, -0.5);
    scene.add(l);
  }

  // 감귤
  const tangMat = new THREE.MeshStandardMaterial({ color: 0xff9a1f, roughness: 0.55, flatShading: true, emissive: 0xff6a00, emissiveIntensity: 0.15 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3fae4a, flatShading: true });
  const tangGeo = new THREE.IcosahedronGeometry(0.26, 1);
  const leafGeo = new THREE.ConeGeometry(0.09, 0.2, 4);
  const tangerines = course.tangerines.map((t, i) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(tangGeo, tangMat);
    b.scale.y = 0.88;
    b.castShadow = true;
    const l = new THREE.Mesh(leafGeo, leafMat);
    l.position.set(0.07, 0.26, 0);
    l.rotation.z = -0.6;
    g.add(b, l);
    g.position.set(t.x, t.y, 0);
    g.userData.phase = i * 0.7;
    scene.add(g);
    return g;
  });

  // 출구: 동굴 끝의 밝은 빛
  const exitMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false });
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(10, CEIL), exitMat);
  exit.rotation.y = -Math.PI / 2;
  exit.position.set(length + 8, CEIL / 2, -0.5);
  scene.add(exit);
  const exitLight = new THREE.PointLight(0xfff0c8, 60, 30, 1.4);
  exitLight.position.set(length + 4, 3.5, 1);
  scene.add(exitLight);
  // 출구 앞 바닥에 "출구" 표시 블록(흰 대리석)
  for (const y of [0.5, 1.5, 2.5]) for (const s of [-1, 1]) {
    const b = mesh(box, tileMat('marble', 3, 1));
    b.position.set(length + 7.5, y, s * 2.5 - 0.5);
    scene.add(b);
  }

  // 뒤쫓는 용암 벽(화면 왼쪽 가장자리에서 끓어오름)
  const chaseTex = lavaTexture();
  chaseTex.repeat.set(2, 6);
  const chase = mesh(new THREE.BoxGeometry(3, CEIL + 2, 5), new THREE.MeshBasicMaterial({ map: chaseTex, toneMapped: false }), { cast: false });
  chase.position.y = CEIL / 2 - 1;
  scene.add(chase);
  const chaseLight = new THREE.PointLight(0xff5a10, 50, 14, 1.5);
  chaseLight.position.set(0, 2.5, 1.5);
  scene.add(chaseLight);
  const GAP = 3.4; // 귤봇 뒤 거리(화면 왼쪽 끝에 살짝 보임)
  let gap = GAP;
  let surge = 0;

  return {
    tangerines,
    take(i) { tangerines[i].visible = false; },
    reset() { for (const g of tangerines) g.visible = true; surge = 0; gap = GAP; },
    surge() { surge = 1; },
    update(dt, t, heroX) {
      lavaTex.offset.set(t * 0.12, t * 0.07);
      chaseTex.offset.set(t * 0.05, -t * 0.25);
      surge = Math.max(0, surge - dt * 0.6);
      const want = GAP - surge * 1.3;
      gap += (want - gap) * Math.min(1, dt * 4);
      chase.position.x = heroX - gap - 1.5;
      chaseLight.position.x = heroX - gap + 0.8;
      chaseLight.intensity = 40 + Math.sin(t * 9) * 8 + surge * 40;
      // 매달린 바위 밑을 지나는 중이면 바위를 반투명하게
      const under = course.hangs.some((g) => heroX > g.x0 - 1.2 && heroX < g.x1 + 0.6);
      hangFade += ((under ? 0.35 : 1) - hangFade) * Math.min(1, dt * 12);
      for (const m of hangMats) { m.opacity = hangFade; m.depthWrite = hangFade > 0.99; }
      // 화면 근처 감귤만 빙글
      for (const g of tangerines) {
        if (!g.visible || Math.abs(g.position.x - heroX) > 20) continue;
        g.rotation.y = t * 2.5 + g.userData.phase;
      }
    },
    chaseX: () => chase.position.x + 1.5,
  };
}
