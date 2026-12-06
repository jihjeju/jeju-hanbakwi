import * as THREE from 'three';
import { mesh } from '../../src/shared/engine/materials.js';
import { tileMat, lavaTexture } from './tiles.js';
import { CEIL, HANG_Y } from './logic.js';
import { jejuHareubang } from '../../src/title/treasures.js';
import { questionSprite } from '../../src/title/comic-style.js';
import { lowPoly } from '../../src/title/lowpoly.js';

// 코스 데이터(logic.js 의 makeCourse)로 만장굴 3D 장면을 짓습니다.
//   const cave = buildCave(scene, course);
//   cave.update(dt, t, heroX, particles)   용암 흐름·감귤 회전·뒤쫓는 용암·돌하르방 등장
//   cave.take(i)                i 번째 감귤 숨기기
//   cave.reset()                감귤 다시 보이기
//   cave.surge()                뒤쫓는 용암이 확 다가옴(맞았을 때)
//   cave.revealStatue()         동굴 끝: 용암이 멈추고 검게 물든 "?" 돌하르방이 솟아오름
//                               → "?" 가 사라지며 검은 기운이 빠지고 원래 돌하르방으로 돌아옴
//   cave.restored               되돌아온 정도(0~1)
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
  const X1 = length + 14; // 동굴 끝 벽(length + 10) 너머까지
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

  // ── 동굴의 끝: 막힌 바위벽 + 검게 물든 "?" 돌하르방 ─────────
  const END_WALL = length + 10;
  const endCells = [];
  for (let y = 0; y < CEIL; y++) for (let z = -2; z <= 1; z++) for (let k = 0; k < 3; k++) endCells.push([END_WALL + k + 0.5, y + 0.5, z]);
  blocks(scene, tileMat('rock', 3, 1, { color: 0x6a6270 }), endCells);
  const STATUE_X = length + 6;
  const statue = jejuHareubang();
  statue.blacken(1);
  lowPoly(statue.root);
  const SCALE = 2.3;
  const STATUE_Y = 1.25 * SCALE; // 발바닥이 바닥(y=0)에 닿는 높이
  const statueRoot = new THREE.Group();
  statueRoot.position.set(STATUE_X, -7, -0.6);
  statue.root.scale.setScalar(SCALE);
  statue.root.rotation.y = -Math.PI / 4; // 귤봇과 화면 사이를 바라봄
  statueRoot.add(statue.root);
  statueRoot.visible = false;
  scene.add(statueRoot);
  const question = questionSprite();
  question.scale.setScalar(0.001);
  scene.add(question);
  const statueGlow = new THREE.PointLight(0x9a4ad0, 0, 14, 1.6);
  statueGlow.position.set(STATUE_X - 1.5, 3, 2);
  scene.add(statueGlow);
  let reveal = -1; // 나타나는 연출 진행(초), -1 이면 아직
  let restored = 0; // 검은 기운이 빠진 정도(0 검음 ~ 1 원래 돌하르방)
  const PURPLE = new THREE.Color(0x9a4ad0);
  const WARM = new THREE.Color(0xffd890);
  // 연출 시간표(초): 솟아오름 0~2.2 → "?" 펑 2.3 → "?" 사라짐 3.0~3.35 → 되돌아옴 3.2~4.8
  const RESTORE_AT = 3.2;
  const RESTORE_LEN = 1.6;

  // ── 뒤쫓는 용암: 천장에서 쏟아져 내려와 바닥을 따라 밀려옴 ─────
  const fallTex = lavaTexture();
  fallTex.repeat.set(2, 7);
  const fallMat = new THREE.MeshBasicMaterial({ map: fallTex, toneMapped: false });
  const lavaFall = mesh(new THREE.BoxGeometry(2.4, CEIL, 4.4), fallMat, { cast: false });
  lavaFall.position.set(0, CEIL / 2, -0.4);
  scene.add(lavaFall);
  const floodTex = lavaTexture();
  floodTex.repeat.set(3, 4);
  const floodMat = new THREE.MeshBasicMaterial({ map: floodTex, toneMapped: false });
  const FLOOD = 1.2; // 쏟아진 곳에서 앞으로 밀려온 길이
  const flood = mesh(new THREE.BoxGeometry(FLOOD, 0.55, 4.4), floodMat, { cast: false });
  flood.position.set(0, 0.22, -0.4);
  scene.add(flood);
  const lip = mesh(new THREE.BoxGeometry(0.7, 0.32, 4.4), floodMat, { cast: false }); // 밀려오는 앞머리
  lip.position.set(0, 0.11, -0.4);
  scene.add(lip);
  const chaseLight = new THREE.PointLight(0xff5a10, 60, 16, 1.5);
  chaseLight.position.set(0, 2.5, 2);
  scene.add(chaseLight);
  const GAP = 1.5; // 귤봇 뒤 앞머리까지 거리(바로 뒤까지 밀려옴)
  let gap = GAP;
  let surge = 0;
  let stopped = false;
  let frontX = 0;

  return {
    tangerines,
    statueX: STATUE_X,
    take(i) { tangerines[i].visible = false; },
    reset() {
      for (const g of tangerines) g.visible = true;
      surge = 0;
      gap = GAP;
      stopped = false;
      reveal = -1;
      restored = 0;
      statue.blacken(1);
      statueGlow.color.copy(PURPLE);
      statue.root.scale.setScalar(SCALE);
      statueRoot.visible = false;
      statueRoot.position.y = -7;
      question.scale.setScalar(0.001);
      statueGlow.intensity = 0;
    },
    surge() { surge = 1; },
    // 동굴 끝: 용암은 멈추고, 돌하르방이 땅에서 솟아오름
    revealStatue() { stopped = true; reveal = 0; statueRoot.visible = true; },
    get revealTime() { return reveal; },
    get restored() { return restored; },
    statueHead: () => new THREE.Vector3(STATUE_X, STATUE_Y + 1.1 * SCALE, -0.6),
    update(dt, t, heroX, particles) {
      lavaTex.offset.set(t * 0.12, t * 0.07);
      fallTex.offset.set(t * 0.05, t * 0.9); // 아래로 쏟아짐
      floodTex.offset.set(-t * 0.6, t * 0.05); // 앞으로 밀려옴
      surge = Math.max(0, surge - dt * 0.6);
      if (!stopped) {
        const want = GAP - surge * 0.9;
        gap += (want - gap) * Math.min(1, dt * 4);
        frontX = heroX - gap;
      }
      lip.position.x = frontX - 0.35 + Math.sin(t * 6) * 0.08;
      flood.position.x = frontX - 0.7 - FLOOD / 2;
      lavaFall.position.x = frontX - 0.7 - FLOOD - 1.0;
      chaseLight.position.x = frontX - 0.5;
      chaseLight.intensity = (stopped ? 30 : 55) + Math.sin(t * 9) * 10 + surge * 40;
      if (particles && Math.random() < (stopped ? 0.2 : 0.6)) {
        // 앞머리에서 튀는 용암 방울, 쏟아지는 곳의 불티
        particles.burst(new THREE.Vector3(frontX - 0.3, 0.4, 0.3 + Math.random()), { count: 1, color: [0xffdc5a, 0xff8c1e], speed: 1.2, up: 3, life: 0.5, size: 0.9, gravity: 10 });
        particles.burst(new THREE.Vector3(lavaFall.position.x + 1.2, 1 + Math.random() * 5, 1.8), { count: 1, color: [0xffb040, 0xff6a1a], speed: 0.6, up: -1, life: 0.6, size: 0.8, gravity: 4 });
      }
      // 돌하르방 등장: 흔들리며 솟아오름(0~2.2초) → "?" 펑
      if (reveal >= 0) {
        reveal += dt;
        const k = Math.min(1, reveal / 2.2);
        const e = 1 - (1 - k) ** 3;
        statueRoot.position.y = -7 + (STATUE_Y + 7) * e;
        statueRoot.position.x = STATUE_X + (k < 1 ? Math.sin(reveal * 40) * 0.06 : 0);
        // 되돌아오기: 검은 기운이 빠지며 보랏빛 → 따뜻한 빛, 반짝이
        const r = Math.min(1, Math.max(0, (reveal - RESTORE_AT) / RESTORE_LEN));
        restored = r * r * (3 - 2 * r);
        statue.blacken(1 - restored);
        statueGlow.color.copy(PURPLE).lerp(WARM, restored);
        const flash = r > 0 && r < 1 ? Math.sin(r * Math.PI) * 30 : 0;
        statueGlow.intensity = 25 * e + Math.sin(t * 3) * 4 * e + flash;
        // 돌아오는 순간 "통" 하고 살짝 커졌다 돌아옴
        const bump = r > 0 && r < 1 ? Math.sin(r * Math.PI) * 0.06 : 0;
        statue.root.scale.setScalar(SCALE * (1 + bump));
        if (particles && r > 0 && r < 1 && Math.random() < 0.9) {
          // 몸에서 빠져나가는 검은 기운 + 반짝이
          const px = STATUE_X + (Math.random() - 0.5) * 2.2;
          const py = 0.5 + Math.random() * 3.2;
          particles.burst(new THREE.Vector3(px, py, -0.6 + (Math.random() - 0.5) * 1.6), { count: 1, color: [0x2a1a3a, 0x5a2a6a], speed: 0.8, up: 2.5, life: 0.9, size: 1.3, gravity: -2 });
          particles.burst(new THREE.Vector3(px, py, 0.6), { count: 2, color: [0xffffff, 0xffe08a, 0xfff2c0], speed: 2.2, up: 1.5, life: 0.6, size: 0.8, gravity: 0 });
        }
        if (particles && k < 1 && Math.random() < 0.8) {
          particles.burst(new THREE.Vector3(STATUE_X + (Math.random() - 0.5) * 3, 0.2, -0.6 + (Math.random() - 0.5) * 2), { count: 2, color: [0x1a0f22, 0x3a1a4a, 0x8a8494], speed: 2.5, up: 4, life: 0.8, size: 1.4, gravity: 3 });
        }
        const pop = Math.min(1, Math.max(0, (reveal - 2.3) / 0.35));
        const back = 1 + 2.7 * (pop - 1) ** 3 + 1.7 * (pop - 1) ** 2;
        const gone = Math.min(1, Math.max(0, (reveal - 3.0) / 0.35)); // "?" 가 쏙 사라짐
        question.scale.setScalar(Math.max(0.001, back * 1.6 * (1 - gone * gone)));
        // 배 앞(귤봇과 화면 쪽)에 "?"
        question.position.copy(statueRoot.position).add(new THREE.Vector3(-1.0, -0.7 + Math.sin(t * 3) * 0.08, 1.5));
      }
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
  };
}
