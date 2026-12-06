import * as THREE from 'three';
import { toy } from '../../src/shared/engine/materials.js';
import { makeCloud } from '../../src/shared/stage.js';
import { jejuCamellia } from '../../src/title/treasures.js';
import { questionSprite } from '../../src/title/comic-style.js';
import { lowPoly } from '../../src/title/lowpoly.js';
import { brickBox, brickRow, plantSprite } from './bricks.js';
import { LANE_H, TOP, LEDGES, SECTIONS, WOOD_TIME, platX, isBroken, woodBack, sectionAt } from './logic.js';

// 「오름을 오르다」 장면: 네모난 블록으로 쌓은 성산일출봉.
//   const oreum = buildOreum(scene, level)
//   oreum.update(dt, t, s, particles, camY)  발판 위치·나무 흔들림·먼 산·구름·바다
//   oreum.reveal() / oreum.restored          끝: "?" 가 사라지고 검게 물든 동백꽃이 원래 빛깔로(0~1)
//   oreum.flowerPos                          동백꽃 자리
//   oreum.reset()
// 구간: 흙길 평지(0~66층) → 바다가 보이는 돌 절벽 사이 계단(66~132층) → 정상(132~176층)
// 움직이지 않는 블록(배경·테두리·쉼터 땅)은 높이 구간마다 InstancedMesh 하나로 묶어 그림(블록이 수천 개라서)
const TOP_Y = TOP * LANE_H;
const unit = new THREE.BoxGeometry(1, 1, 1);
const C = {
  dirt: 0xc89a5a, dirtDark: 0x9a6a3a, grass: 0x7cc456, grassDark: 0x5aa23e, canola: 0xffd83a,
  basalt: 0x4a4650, basaltLight: 0x6a6670, tuff: 0x8a6a52, tuffDark: 0x6e5240, tuffLight: 0xa88466,
  stone: 0x9ea4aa, stoneTop: 0xc4c9ce, stoneDark: 0x7a8086,
  mud: 0x7a5232, mudTop: 0x8e6038, mudWet: 0x5a3a22,
  wood: 0xc08a50, woodDark: 0x8a5a30, leaf: 0x4caf50, leafDark: 0x3a8e3e, trunk: 0x7a5230,
  sea: 0x2bb6c9, seaDeep: 0x1f8fb8, sand: 0xf0dca0,
};

// 블록 하나(가운데 기준). 그림자는 큰 것만.
function box(parent, w, h, d, color, x, y, z, { cast = false, receive = true, mat } = {}) {
  const m = new THREE.Mesh(unit, mat ?? toy(color));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}
const freeze = (g) => g.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });

// 움직이지 않는 블록 모음: 높이 BAND 마다·그림자 여부마다 InstancedMesh 하나(화면 밖 구간은 통째로 안 그림)
const BAND = 24;
function makeStatic() {
  const groups = new Map();
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();
  return {
    add(w, h, d, color, x, y, z, { cast = false } = {}) {
      const key = `${Math.floor(y / BAND)}:${cast ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push([w, h, d, color, x, y, z, cast]);
    },
    build(parent) {
      const mat = toy(0xffffff, { cache: false });
      for (const list of groups.values()) {
        const im = new THREE.InstancedMesh(unit, mat, list.length);
        list.forEach(([w, h, d, color, x, y, z], i) => {
          im.setMatrixAt(i, m4.compose(pos.set(x, y, z), quat, scl.set(w, h, d)));
          im.setColorAt(i, col.setHex(color));
        });
        im.castShadow = list[0][7];
        im.receiveShadow = true;
        im.computeBoundingBox();
        im.computeBoundingSphere();
        parent.add(im);
      }
    },
  };
}

export function buildOreum(scene, level) {
  const root = new THREE.Group();
  scene.add(root);
  const ST = makeStatic();
  const sbox = (parent, ...args) => ST.add(...args);
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ── 바다(멀리 넓게) ─────────────────────────────────
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), toy(C.sea));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, 0, -300);
  // 물결 블록(옅은 줄). 바다는 늘 화면 아래쪽 멀리 보이게 카메라 높이를 따라감
  const waves = new THREE.Group();
  for (let i = 0; i < 70; i++) {
    box(waves, 2 + rnd() * 4, 0.1, 0.5, 0x8fe3ef, (rnd() - 0.5) * 220, 0.1, -20 - rnd() * 160, { receive: false });
  }
  const seaG = new THREE.Group();
  seaG.add(sea, waves);
  root.add(seaG);

  // ── 먼 성산일출봉(블록으로 쌓은 왕관 모양 분화구). 올라갈수록 정상이 보임 ─────
  const far = new THREE.Group();
  {
    const layers = 9;
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1);
      const r = 46 - k * 22; // 아래는 넓고 위로 갈수록 좁게
      const y = -6 + i * 8.4;
      const col = i < 3 ? C.grass : i < 7 ? C.tuff : C.tuffLight;
      box(far, r * 2, 8.6, r * 1.1, col, 0, y + 4.3, 0, { receive: false });
      // 옆으로 튀어나온 바위 결
      for (let j = 0; j < 6; j++) {
        const sx = (j % 2 ? 1 : -1) * (r - 2 + rnd() * 3);
        box(far, 3 + rnd() * 3, 6 + rnd() * 4, r * 0.9, i < 3 ? C.grassDark : C.tuffDark, sx, y + 4, 2, { receive: false });
      }
    }
    // 정상: 둥근 분화구 둘레에 뾰족한 바위 봉우리(왕관)
    const rimY = -6 + layers * 8.4;
    for (let j = 0; j < 14; j++) {
      const x = -22 + j * 3.4;
      const h = 4 + ((j * 7) % 5) * 1.4;
      box(far, 2.6, h, 6, j % 2 ? C.tuff : C.tuffDark, x, rimY + h / 2, 6, { receive: false });
    }
    box(far, 44, 1.2, 20, C.grass, 0, rimY + 0.6, -2, { receive: false }); // 분화구 안 초록 풀밭
  }
  far.position.set(0, 0, -78);
  root.add(far);

  // ── 구름 ───────────────────────────────────────────
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const c = makeCloud(1.4 + rnd() * 1.4);
    c.position.set(-40 + rnd() * 80, 0, -26 - rnd() * 14);
    c.userData.v = 0.4 + rnd() * 0.5;
    c.userData.y = i * 7 + rnd() * 3; // 카메라 높이에 따라 천천히 흘러내림(60 마다 되풀이)
    root.add(c);
    clouds.push(c);
  }

  // ── 뒤 배경(구간별) ─────────────────────────────────
  // 발판과 헷갈리지 않게 멀찍이(z -7 뒤) 두고, 하늘빛을 섞어 옅게
  const HAZE = new THREE.Color(0xd6ecf5);
  const haze = (hex, k = 0.32) => new THREE.Color(hex).lerp(HAZE, k).getHex();
  const yA = SECTIONS[1].from * LANE_H; // 흙길 → 절벽
  const yB = SECTIONS[2].from * LANE_H; // 절벽 → 정상
  const BZ = -7.5;
  // 흙길 평지: 풀 덮인 언덕 비탈 + 지그재그 흙길 + 유채꽃·나무·돌담
  for (let y = -1; y < yA + 0.6; y += 1.2) {
    const px = Math.sin(y * 0.5) * 6; // 흙길이 비탈을 지그재그로
    for (let x = -18; x <= 18; x += 1.6) {
      const d = 0.6 + rnd() * 0.8;
      const onPath = Math.abs(x - px) < 1.7;
      const col = onPath ? (rnd() < 0.7 ? C.dirt : C.dirtDark) : rnd() < 0.12 ? C.canola : rnd() < 0.55 ? C.grass : C.grassDark;
      sbox(null, 1.65, 1.25, d, haze(col), x, y, BZ - d / 2 + rnd() * 0.3);
    }
  }
  // 바닥 풀밭(앞 흙길 땅에서 언덕까지 이어짐: 사이로 바다가 비치지 않게)
  sbox(null, 60, 1, 8, haze(C.grass, 0.15), 0, -0.55, -3.6);
  const tree = (x, y, z, s = 1) => {
    sbox(null, 0.6 * s, 1.6 * s, 0.6 * s, haze(C.trunk, 0.2), x, y + 0.8 * s, z, { cast: true });
    sbox(null, 2.2 * s, 1.6 * s, 2.2 * s, haze(C.leaf, 0.2), x, y + 2.2 * s, z, { cast: true });
    sbox(null, 1.4 * s, 1 * s, 1.4 * s, haze(C.leafDark, 0.2), x, y + 3.3 * s, z, { cast: true });
  };
  for (const [x, z, s] of [[-8.5, -3.6, 1], [8, -4.4, 1.2], [-4.5, -5.6, 0.8], [12.5, -5.2, 1]]) tree(x, -0.05, z, s);
  // 언덕을 오르는 동안: 비탈 앞 작은 풀 턱에 나무·유채꽃 덤불
  for (let y = 6; y < yA - 2; y += 4 + rnd() * 3) {
    const x = (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 9);
    sbox(null, 3.2, 0.6, 1.6, haze(C.grassDark, 0.25), x, y - 0.3, BZ + 0.6);
    if (rnd() < 0.6) tree(x, y, BZ + 0.9, 0.7 + rnd() * 0.3);
    else for (let k = 0; k < 3; k++) sbox(null, 0.7, 0.6, 0.7, haze(C.canola, 0.2), x - 1 + k, y + 0.3, BZ + 1);
  }
  for (let k = 0; k < 22; k++) { // 현무암 돌담
    sbox(null, 1.1, 0.7 + (k % 3) * 0.15, 0.8, haze(k % 2 ? C.basalt : C.basaltLight, 0.15), -20 + k * 1.9, 0.3, -2.6);
  }
  // 돌 절벽: 가운데는 울퉁불퉁한 응회암 벽 + 지그재그 돌계단, 양옆은 트여 바다가 보임
  for (let y = yA + 0.6; y < yB + 0.6; y += 1.2) {
    for (let x = -8; x <= 8; x += 1.6) {
      const d = 0.6 + rnd() * 1.6;
      const r = rnd();
      sbox(null, 1.65, 1.25, d, haze(r < 0.45 ? 0x7a5236 : r < 0.75 ? 0x5e3e2a : 0x946a48, 0.12), x, y, BZ - d / 2 + rnd() * 0.4);
    }
  }
  for (let k = 0; k < 300; k++) { // 지그재그 돌계단(벽에 붙은 장식)
    const y = yA + 0.4 + k * ((yB - yA) / 300);
    const x = ((Math.floor(k / 6) % 2) ? 1 : -1) * (-5 + (k % 6) * 2);
    sbox(null, 2, 0.3, 0.7, haze(0x8c7866, 0.1), x, y, BZ + 0.1);
  }
  for (const side of [-1, 1]) { // 절벽 양옆 멀리 선 바위 기둥
    for (let y = yA - 3; y < yB + 4; y += 3) {
      sbox(null, 3 + rnd() * 2, 3.2, 3, haze(rnd() < 0.5 ? C.tuffDark : C.tuff, 0.45), side * (16 + rnd() * 4), y, -16 - rnd() * 4);
    }
  }
  // 정상: 풀 덮인 비탈 + 분화구 둘레 왕관 바위
  for (let y = yB + 0.6; y < TOP_Y + 1; y += 1.2) {
    const wv = 10 - ((y - yB) / (TOP_Y - yB)) * 4;
    for (let x = -wv; x <= wv; x += 1.6) {
      const d = 0.5 + rnd() * 1.2;
      sbox(null, 1.65, 1.25, d, haze(rnd() < 0.7 ? C.grass : C.grassDark), x, y, BZ - d / 2);
    }
  }
  for (let j = 0; j < 9; j++) {
    const h = 2.5 + ((j * 5) % 4) * 1.1;
    sbox(null, 1.8, h, 1.8, haze(j % 2 ? C.tuff : C.tuffDark, 0.2), -9 + j * 2.25, TOP_Y + 0.4 + h / 2, -4.5, { cast: true });
  }

  // ── 양옆 앞쪽 테두리(바위·돌담) ─────────
  for (const side of [-1, 1]) {
    for (let y = -2; y < TOP_Y + 4; y += 1.4) {
      const sec = sectionAt(Math.max(0, Math.floor(y / LANE_H)));
      const col = sec === 'path' ? (rnd() < 0.5 ? C.basalt : C.basaltLight) : sec === 'cliff' ? (rnd() < 0.5 ? C.tuffDark : C.tuff) : (rnd() < 0.6 ? C.grassDark : C.tuff);
      const w = 3 + rnd() * 2;
      sbox(null, w, 1.45, 3.4, col, side * (11.2 + w / 2 + rnd() * 0.6), y, 0.4);
      if (sec === 'path' && rnd() < 0.25) sbox(null, 1.6, 1.2, 1.6, C.leaf, side * (11 + rnd()), y + 1.2, 1.2);
    }
  }

  // ── 쉼터 땅(움직이지 않는 넓은 땅) ─────────────────────
  // 윗면은 Kenney 블록(풀·돌)을 가로로 이어 붙이고, 그 밑 몸통·장식은 블록 묶음으로
  const ledgeTop = (kind, y, h = 0.5) => {
    const [L, M, R] = { grass: ['grassLeft', 'grassMid', 'grassRight'], stone: ['stoneLeft', 'stoneMid', 'stoneRight'] }[kind];
    const T = 1.3;
    const n = 18; // 가운데 칸 수(26 / 1.3 = 20 칸 중 양 끝 2 칸 빼고)
    const mid = brickBox(M, T * n, h, 3.4, { repeat: n });
    mid.position.set(0, y - h / 2, 0);
    const l = brickBox(L, T, h, 3.4);
    l.position.set(-(n + 1) * T / 2, y - h / 2, 0);
    const r = brickBox(R, T, h, 3.4);
    r.position.set((n + 1) * T / 2, y - h / 2, 0);
    root.add(mid, l, r);
  };
  const plants = (y, name, count) => {
    for (let k = 0; k < count; k++) {
      const sp = plantSprite(name);
      sp.position.set(-11 + rnd() * 22, y, 0.6 + rnd() * 0.8);
      root.add(sp);
    }
  };
  for (const i of LEDGES) {
    const y = i * LANE_H;
    const sec = i === TOP ? 'top' : sectionAt(i);
    if (i === 0) { // 흙길: 풀 덮인 땅 + 아래 흙
      ledgeTop('grass', y, 0.5);
      sbox(null, 26, 3.5, 3.4, C.dirtDark, 0, y - 2.25, 0);
      for (let k = 0; k < 8; k++) sbox(null, 0.4, 0.2, 0.4, C.stoneDark, -10 + rnd() * 20, y + 0.05, -0.8 + rnd() * 1.6);
      plants(y, 'plant', 7);
    } else if (sec === 'cliff') { // 돌계단 쉼터
      ledgeTop('stone', y, 0.6);
      sbox(null, 26, 0.5, 3.2, C.stoneDark, 0, y - 0.85, -0.05);
      for (let k = 0; k < 6; k++) sbox(null, 1.6, 0.35, 1, C.stone, -9 + k * 3.6, y + 0.17, -1.1);
    } else { // 흙길·정상 구간 쉼터, 정상: 풀 덮인 턱
      ledgeTop('grass', y, 0.6);
      sbox(null, 26, i === TOP ? 1 : 0.5, 3.2, sec === 'path' ? C.dirtDark : C.tuff, 0, y - (i === TOP ? 1.1 : 0.85), -0.05);
      for (let k = 0; k < 5; k++) sbox(null, 0.6, 0.4, 0.6, k % 2 ? C.canola : C.grassDark, -9 + k * 4.5 + rnd(), y + 0.2, -1.2);
      plants(y, 'plant', i === TOP ? 6 : 4);
    }
  }
  ST.build(root);

  // ── 움직이는 발판 ───────────────────────────────────
  const plats = [];
  for (const lane of level.lanes) {
    if (lane.ledge) continue;
    lane.plats.forEach((p, k) => {
      const g = new THREE.Group();
      const w = p.w;
      let tint = null;
      if (p.kind === 'stone' || p.kind === 'mud') { // Kenney 돌·진흙 블록 5칸(왼쪽 끝 + 가운데 3 + 오른쪽 끝)
        const row = brickRow(p.kind, w, 0.45, 2.2);
        row.position.y = -0.225;
        g.add(row);
      } else { // 나무: 널빤지 세 장 + 아래 받침
        tint = toy(C.wood, { cache: false });
        const dark = toy(C.woodDark, { cache: false });
        for (let j = 0; j < 3; j++) box(g, w, 0.26, 0.66, j % 2 ? C.woodDark : C.wood, 0, -0.13, -0.72 + j * 0.72, { cast: true, mat: j % 2 ? dark : tint });
        for (const sx of [-0.35, 0.35]) box(g, 0.3, 0.18, 2.2, C.woodDark, sx * w, -0.34, 0, { mat: dark });
        tint = [tint, dark];
      }
      g.position.set(0, lane.y, 0);
      root.add(g);
      plats.push({ g, lane, p, k, tint });
    });
  }
  const WOOD = new THREE.Color(C.wood);
  const WOOD_D = new THREE.Color(C.woodDark);
  const CRACK = new THREE.Color(0x4a2a18);

  // ── 정상의 검게 물든 동백꽃 + "?" ──────────────────────
  const flower = jejuCamellia();
  lowPoly(flower.root);
  flower.blacken(1);
  const flowerRoot = new THREE.Group();
  flower.root.scale.setScalar(1.3);
  flowerRoot.add(flower.root);
  const FLOWER_POS = new THREE.Vector3(3.2, TOP_Y + 1.5, 0.3);
  flowerRoot.position.copy(FLOWER_POS);
  root.add(flowerRoot);
  const stem = box(root, 0.2, 1.3, 0.2, C.leafDark, FLOWER_POS.x, TOP_Y + 0.6, 0.2); // 꽃대
  const question = questionSprite();
  question.scale.setScalar(1.1);
  root.add(question);
  const glow = new THREE.PointLight(0x9a4ad0, 6, 9, 1.5);
  root.add(glow);
  const PURPLE = new THREE.Color(0x9a4ad0);
  const WARM = new THREE.Color(0xffd890);
  let seaTop = -Infinity;
  let reveal = -1;
  let restored = 0;
  const v3 = new THREE.Vector3();

  return {
    flowerPos: FLOWER_POS,
    get restored() { return restored; },
    // 정상에 오른 귤봇(x) 옆 빈자리(가운데 쪽)로 꽃을 옮기고 연출 시작
    reveal(heroX = 0) {
      FLOWER_POS.x = heroX > 0 ? heroX - 3.2 : heroX + 3.2;
      stem.position.x = FLOWER_POS.x;
      flowerRoot.position.x = FLOWER_POS.x;
      reveal = 0;
    },
    reset() {
      seaTop = -Infinity;
      reveal = -1;
      restored = 0;
      flower.blacken(1);
      flowerRoot.scale.setScalar(1);
    },
    update(dt, t, s, particles, camY = s.y) {
      // 바다·먼 성산일출봉·구름: 올라갈수록 산 정상이 화면에 내려와 보임
      const prog = Math.min(1, Math.max(0, camY / TOP_Y));
      // 바다: 귤봇을 따라 정상까지 계속 차오름(내려가지 않음). 잠긴 발판은 사라짐
      seaTop = seaTop === -Infinity ? s.sea : seaTop + (s.sea - seaTop) * Math.min(1, dt * 5);
      seaG.position.y = seaTop;
      far.position.y = camY - 4 - prog * 78;
      for (const c of clouds) c.position.y = camY - 20 + ((((c.userData.y - camY * 0.35) % 60) + 60) % 60);
      // 발판
      for (const it of plats) {
        const { g, lane, p, k, tint } = it;
        const x = platX(lane, p, s.t);
        g.visible = !isBroken(s, level, lane.i) && Math.abs(lane.y - camY) < 24 && lane.y > seaTop; // 화면 근처만, 바다에 잠기면 사라짐
        if (!g.visible) continue;
        g.position.x = x;
        g.position.y = lane.y;
        if (tint) { // 나무: 부서졌다 다시 생기면 톡 튀어나오고, 올라서서 1초가 지나면 금 가며 흔들림
          const pop = woodBack(s, lane.i);
          g.scale.setScalar(pop < 1 ? 0.2 + 0.8 * (1 + 2.2 * (pop - 1) ** 3 + 1.2 * (pop - 1) ** 2) : 1);
          const on = !s.air && s.lane === lane.i && s.plat === k;
          const crack = on ? Math.max(0, (s.standT - (WOOD_TIME - 2)) / 2) : 0;
          tint[0].color.copy(WOOD).lerp(CRACK, crack * 0.7);
          tint[1].color.copy(WOOD_D).lerp(CRACK, crack * 0.7);
          if (crack > 0) {
            g.position.x += Math.sin(t * 60) * 0.05 * crack;
            g.position.y += Math.sin(t * 47) * 0.03 * crack;
          }
        }
      }
      // 구름은 천천히 흘러감
      for (const c of clouds) {
        c.position.x -= c.userData.v * dt;
        if (c.position.x < -50) c.position.x = 50;
      }
      // 동백꽃: 살랑살랑, "?" 는 꽃 위에
      flowerRoot.rotation.y = Math.sin(t * 0.8) * 0.4;
      flowerRoot.position.y = FLOWER_POS.y + Math.sin(t * 2) * 0.08;
      glow.position.copy(FLOWER_POS).add(v3.set(-0.6, 0.8, 1.6));
      if (reveal < 0) {
        question.position.copy(FLOWER_POS).add(v3.set(0, 1.4 + Math.sin(t * 3) * 0.08, 0.8));
        glow.intensity = 6;
        return;
      }
      // 끝: "?" 가 톡 커졌다 사라지고(0~0.9초) → 검은 기운이 빠지며 원래 빛깔로(1.0~2.6초)
      reveal += dt;
      const pop = Math.min(1, reveal / 0.35);
      const gone = Math.min(1, Math.max(0, (reveal - 0.55) / 0.35));
      question.scale.setScalar(Math.max(0.001, 1.1 * (1 + Math.sin(pop * Math.PI) * 0.4) * (1 - gone * gone)));
      question.position.copy(FLOWER_POS).add(v3.set(0, 1.4, 0.8));
      const r = Math.min(1, Math.max(0, (reveal - 1.0) / 1.6));
      restored = r * r * (3 - 2 * r);
      flower.blacken(1 - restored);
      flowerRoot.scale.setScalar(1 + (r > 0 && r < 1 ? Math.sin(r * Math.PI) * 0.15 : 0) + restored * 0.1);
      glow.color.copy(PURPLE).lerp(WARM, restored);
      glow.intensity = 6 + (r > 0 && r < 1 ? Math.sin(r * Math.PI) * 30 : restored * 8);
      if (particles && r > 0 && r < 1 && Math.random() < 0.9) {
        const px = FLOWER_POS.x + (Math.random() - 0.5) * 2;
        const py = FLOWER_POS.y + (Math.random() - 0.5) * 2;
        particles.burst(v3.set(px, py, 0.8), { count: 1, color: [0x2a1a3a, 0x5a2a6a], speed: 0.8, up: 2, life: 0.9, size: 1.2, gravity: -2 });
        particles.burst(v3.set(px, py, 1.2), { count: 2, color: [0xffffff, 0xffe08a, 0xff6a7a], speed: 2, up: 1.2, life: 0.6, size: 0.8, gravity: 0 });
      }
    },
  };
}
