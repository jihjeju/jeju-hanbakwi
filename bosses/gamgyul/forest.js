// 「감귤을 지켜라」 장면: 코스 데이터(logic.js)로 숲길을 지음.
//   모래빛 길 · 길 양옆 현무암 돌담 · 숲(나무·귤나무) · 꺾이는 곳 화살표 · 감귤 · 흑돼지 · 멀리 한라산 · 끝의 검게 물든 감귤
// 부드러운 파스텔 블록 느낌(재질은 toy()). 정적인 것들은 InstancedMesh 로 묶어 가볍게.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toy } from '../../src/shared/engine/materials.js';
import { makeCloud } from '../../src/shared/stage.js';
import { jejuTangerine } from '../../src/title/treasures.js';
import { questionSprite } from '../../src/title/comic-style.js';
import { posAt, fwd, right, LANE_W, turnWindow } from './logic.js';

const ROAD = 0xecd39c; // 모래빛 흙길
const ROAD_EDGE = 0xdcb87a;
const GRASS = 0x9fd86e;
const STONE = 0x4f4a58; // 현무암
const TRUNK = 0x9a6a46;
const LEAF = [0x6cc35a, 0x58b44e, 0x82cf62, 0x4fa84a];
const ORANGE = 0xff9a1f;
export const roadWidth = (lanes) => (lanes === 3 ? 7.4 : 3.4);

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const yawOf = (h) => -h * Math.PI / 2; // 방향 h 를 바라보는 회전(귤봇처럼 -z 가 앞)

// 여러 상자를 한 덩어리(색은 꼭짓점 색)로: 흑돼지·표지판처럼 자주 반복되는 모양
function colored(geo, color) {
  const g = geo.toNonIndexed();
  const c = new THREE.Color(color);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const boxAt = (w, h, d, x, y, z, color, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return colored(g, color);
};
const vcMat = (() => { const m = toy(0xffffff, { cache: false }); m.vertexColors = true; return m; })();

// 제주 흑돼지: 까만 몸통, 분홍 코, 작은 귀·다리·꼬리(-z 쪽이 얼굴)
function pigGeometry() {
  const B = 0x2b2630;
  const D = 0x1d1922;
  const P = 0xf3a6b6;
  return mergeGeometries([
    boxAt(1.0, 0.8, 1.5, 0, 0.75, 0, B),
    boxAt(0.8, 0.7, 0.6, 0, 0.9, -0.95, B),
    boxAt(0.5, 0.34, 0.16, 0, 0.82, -1.3, P),
    boxAt(0.1, 0.12, 0.04, -0.11, 0.84, -1.39, D),
    boxAt(0.1, 0.12, 0.04, 0.11, 0.84, -1.39, D),
    boxAt(0.12, 0.12, 0.04, -0.22, 1.07, -1.26, 0xffffff),
    boxAt(0.12, 0.12, 0.04, 0.22, 1.07, -1.26, 0xffffff),
    boxAt(0.22, 0.26, 0.1, -0.28, 1.34, -0.9, D, 0.3),
    boxAt(0.22, 0.26, 0.1, 0.28, 1.34, -0.9, D, -0.3),
    boxAt(0.24, 0.4, 0.24, -0.3, 0.2, -0.5, D),
    boxAt(0.24, 0.4, 0.24, 0.3, 0.2, -0.5, D),
    boxAt(0.24, 0.4, 0.24, -0.3, 0.2, 0.5, D),
    boxAt(0.24, 0.4, 0.24, 0.3, 0.2, 0.5, D),
    boxAt(0.08, 0.2, 0.08, 0, 1.0, 0.8, D),
  ]);
}

// 꺾이는 곳 표지판: 나무 기둥 + 노란 판 + 주황 화살표(오른쪽을 가리킴, 왼쪽은 뒤집어 씀)
function signGeometry() {
  const parts = [
    boxAt(0.22, 2.2, 0.22, -1.1, 1.1, 0, 0x8a5a3a),
    boxAt(0.22, 2.2, 0.22, 1.1, 1.1, 0, 0x8a5a3a),
    boxAt(3.0, 1.3, 0.16, 0, 2.1, 0, 0xffe27a),
  ];
  const shape = new THREE.Shape();
  shape.moveTo(-0.95, 0.18); shape.lineTo(0.2, 0.18); shape.lineTo(0.2, 0.45); shape.lineTo(0.95, 0);
  shape.lineTo(0.2, -0.45); shape.lineTo(0.2, -0.18); shape.lineTo(-0.95, -0.18); shape.closePath();
  const arrow = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  arrow.translate(0, 2.1, 0.08);
  parts.push(colored(arrow, 0xff7a1a));
  return mergeGeometries(parts);
}

// 한라산(코드로 만든 것): 완만한 방패 모양 + 흰 꼭대기 + 백록담. 멀리 가만히 있음(안개 영향 없음)
function makeHalla() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(70, 400, 120, 14, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = 0.92 + 0.16 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
    if (y > -59) { pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); }
  }
  geo.computeVertexNormals();
  const mat = (c) => { const m = toy(c, { cache: false }); m.fog = false; return m; };
  const body = new THREE.Mesh(geo, mat(0x7fae8a));
  body.position.y = 60;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(52, 76, 22, 14), mat(0xf2f4f6));
  cap.position.y = 112;
  const lake = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 2, 14), mat(0x8fb6c8));
  lake.position.y = 123;
  g.add(body, cap, lake);
  g.scale.setScalar(0.75);
  return g;
}

export function buildForest(scene, course) {
  const root = new THREE.Group();
  scene.add(root);
  const { segs } = course;

  // 코스가 차지하는 넓이 → 풀밭
  let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
  for (const g of segs) {
    const [fx, fz] = fwd(g.h);
    for (const [x, z] of [[g.x, g.z], [g.x + fx * g.len, g.z + fz * g.len]]) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
  }
  const M = 140;
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX + M * 2, maxZ - minZ + M * 2), toy(GRASS));
  grass.rotation.x = -Math.PI / 2;
  grass.position.set((minX + maxX) / 2, -0.02, (minZ + maxZ) / 2);
  grass.receiveShadow = true;
  root.add(grass);

  // 길이 깔린 곳인지(나무를 길 위에 심지 않게)
  const onRoad = (x, z, pad) => segs.some((g) => {
    const w = roadWidth(g.lanes) / 2 + pad;
    const [fx, fz] = fwd(g.h);
    const [rx, rz] = right(g.h);
    const dx = x - g.x; const dz = z - g.z;
    const a = dx * fx + dz * fz; const b = dx * rx + dz * rz;
    return a > -w && a < g.len + w && Math.abs(b) < w;
  });

  // ── 길: 구간마다 상자 하나(꺾이는 곳까지 덮게 앞뒤로 반 폭씩 더) + 가장자리 띠 + 3칸 길 칸 선 ──
  const roadMat = toy(ROAD);
  const edgeMat = toy(ROAD_EDGE);
  const lineMat = toy(0xffffff);
  const chevMat = toy(0xff8a2a);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const place = (mesh, g, along, side, y, w, h, l) => {
    const [fx, fz] = fwd(g.h);
    const [rx, rz] = right(g.h);
    mesh.position.set(g.x + fx * along + rx * side, y, g.z + fz * along + rz * side);
    mesh.rotation.y = yawOf(g.h);
    mesh.scale.set(w, h, l);
    return mesh;
  };
  for (const g of segs) {
    const W = roadWidth(g.lanes);
    const L = g.len + W;
    const road = place(new THREE.Mesh(unitBox, roadMat), g, g.len / 2, 0, -0.1, W, 0.2, L);
    road.receiveShadow = true;
    root.add(road);
    for (const sd of [-1, 1]) root.add(place(new THREE.Mesh(unitBox, edgeMat), g, g.len / 2, sd * (W / 2 + 0.2), -0.08, 0.4, 0.2, L));
    if (g.lanes === 3) {
      for (const sd of [-1, 1]) {
        for (let a = 3; a < g.len - 3; a += 4) root.add(place(new THREE.Mesh(unitBox, lineMat), g, a, sd * LANE_W / 2, 0.005, 0.14, 0.02, 1.8));
      }
    }
    // 꺾기 창: 길 위에 주황 꺾쇠(>>) 줄 → 이제 틀 때!
    if (g.turn) {
      const from = g.len - turnWindow(g);
      for (let a = from + 1; a < g.len - W / 2; a += 2.4) {
        const chev = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 3), chevMat);
        chev.rotation.x = -Math.PI / 2;
        chev.rotation.order = 'YXZ';
        const [fx, fz] = fwd(g.h);
        chev.position.set(g.x + fx * a, 0.03, g.z + fz * a);
        chev.rotation.y = yawOf(g.h) - g.turn * Math.PI / 2;
        chev.scale.set(1, 1, 0.08);
        root.add(chev);
      }
    }
  }

  // ── 돌담(현무암 조각) · 나무 · 귤나무: 자리를 모아 한 번에 ──
  const stones = [];
  const trees = [];
  const orangeTrees = [];
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const g of segs) {
    const W = roadWidth(g.lanes);
    const [fx, fz] = fwd(g.h);
    const [rx, rz] = right(g.h);
    const at = (a, b) => [g.x + fx * a + rx * b, g.z + fz * a + rz * b];
    const CW = g.turn ? Math.max(W, roadWidth(segs[g.i + 1].lanes)) : W; // 꺾이는 곳 네모 크기
    // 양옆 돌담(꺾이는 쪽은 꺾이는 곳 앞에서 끊김)
    for (const sd of [-1, 1]) {
      const end = sd === g.turn ? g.len - CW / 2 - 0.4 : g.len + CW / 2 + 0.6;
      for (let a = g.i === 0 ? -3 : W / 2 + 0.6; a < end; a += 0.9 + rnd() * 0.3) {
        const [x, z] = at(a, sd * (W / 2 + 0.75));
        if (onRoad(x, z, 0.3)) continue;
        stones.push({ x, z, s: 0.55 + rnd() * 0.35, h: 0.5 + rnd() * 0.4, r: rnd() * 3 });
      }
    }
    // 앞이 막힌 곳(꺾이는 곳 정면) 돌담
    if (g.turn) {
      for (let b = -CW / 2 - 0.6; b <= CW / 2 + 0.6; b += 0.9) {
        const [x, z] = at(g.len + CW / 2 + 0.75, b);
        stones.push({ x, z, s: 0.8 + rnd() * 0.4, h: 0.7 + rnd() * 0.4, r: rnd() * 3 });
      }
    }
    // 숲: 돌담 바깥 띠
    for (const sd of [-1, 1]) {
      for (let a = -6; a < g.len + 8; a += 2.6 + rnd() * 2) {
        const b = sd * (W / 2 + 2.6 + rnd() * 16);
        const [x, z] = at(a, b);
        if (onRoad(x, z, 2)) continue;
        const near = Math.abs(b) < W / 2 + 7;
        (near && rnd() < 0.35 ? orangeTrees : trees).push({ x, z, s: 0.8 + rnd() * 0.7, c: Math.floor(rnd() * LEAF.length), r: rnd() * 6 });
      }
    }
  }
  const inst = (geo, mat, list, fn) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { fn(it, tmpP, tmpS); tmpQ.setFromAxisAngle(UP, it.r); tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(i, tmpM); });
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  inst(new THREE.DodecahedronGeometry(0.5, 0), toy(STONE), stones, (it, p, s) => { p.set(it.x, it.h * 0.4, it.z); s.set(it.s, it.h, it.s); });
  const allTrees = [...trees, ...orangeTrees];
  inst(new THREE.CylinderGeometry(0.18, 0.26, 1.6, 6), toy(TRUNK), allTrees, (it, p, s) => { p.set(it.x, 0.8 * it.s, it.z); s.setScalar(it.s); });
  const crowns = inst(new THREE.IcosahedronGeometry(1.25, 0), toy(0xffffff), trees, (it, p, s) => { p.set(it.x, (1.6 + 1.0) * it.s, it.z); s.set(it.s, it.s * 1.15, it.s); });
  trees.forEach((it, i) => crowns.setColorAt(i, new THREE.Color(LEAF[it.c])));
  inst(new THREE.IcosahedronGeometry(1.0, 1), toy(0x3f9a46), orangeTrees, (it, p, s) => { p.set(it.x, 1.9 * it.s, it.z); s.setScalar(it.s); });
  // 귤나무 열매(나무마다 다섯 개)
  const fruits = [];
  for (const it of orangeTrees) {
    for (let k = 0; k < 5; k++) {
      const a = it.r + k * 1.256;
      const y = 1.9 * it.s + (rnd() - 0.4) * 1.0 * it.s;
      fruits.push({ x: it.x + Math.cos(a) * 0.95 * it.s, z: it.z + Math.sin(a) * 0.95 * it.s, y, r: 0 });
    }
  }
  inst(new THREE.SphereGeometry(0.2, 8, 6), toy(ORANGE), fruits, (it, p, s) => { p.set(it.x, it.y, it.z); s.setScalar(1); });

  // ── 꺾이는 곳 표지판(정면 돌담 앞, 달려오는 쪽을 봄) ──
  const signGeo = signGeometry();
  for (const g of segs) {
    if (!g.turn) continue;
    const W = roadWidth(g.lanes);
    const sign = new THREE.Mesh(signGeo, vcMat);
    const [fx, fz] = fwd(g.h);
    const cap = Math.max(W, roadWidth(segs[g.i + 1].lanes)) / 2 + 0.2;
    sign.position.set(g.x + fx * (g.len + cap), 0, g.z + fz * (g.len + cap));
    sign.rotation.y = yawOf(g.h); // 앞면(+z)이 달려오는 쪽
    sign.scale.x = g.turn > 0 ? 1 : -1; // 앞에서 볼 때 화살표가 꺾는 쪽을 가리키게
    sign.castShadow = true;
    root.add(sign);
  }

  // ── 감귤(줍는 것): 빙글 돌며 살짝 떠 있음 ──
  const items = course.items.map((it) => {
    const p = posAt(course, segs[it.seg].start + it.s, it.lane * LANE_W);
    return { x: p.x, z: p.z, ph: it.s * 0.7, taken: false };
  });
  const fruitMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 12, 9), toy(ORANGE), items.length);
  const leafMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), toy(0x3fae4a), items.length);
  fruitMesh.castShadow = true;
  root.add(fruitMesh, leafMesh);

  // ── 흑돼지 ──
  const pigGeo = pigGeometry();
  const pigs = course.pigs.map((p) => {
    const mesh = new THREE.Mesh(pigGeo, vcMat);
    mesh.castShadow = true;
    root.add(mesh);
    return { mesh, p, knock: 0, kdir: 1 };
  });

  // ── 멀리 한라산 · 구름 ──
  const halla = makeHalla();
  scene.add(halla);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const c = makeCloud(1.6 + rnd() * 1.6);
    c.position.set(minX - 60 + rnd() * (maxX - minX + 120), 26 + rnd() * 14, minZ - 60 + rnd() * (maxZ - minZ + 120));
    c.userData.v = 0.6 + rnd() * 0.8;
    root.add(c);
    clouds.push(c);
  }

  // ── 끝: 받침돌 위 검게 물든 감귤 ──
  const last = segs[segs.length - 1];
  const endP = posAt(course, course.total + 6, 0);
  const [lfx, lfz] = fwd(last.h);
  const endX = endP.x + lfx * 6;
  const endZ = endP.z + lfz * 6;
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.8, 8), toy(STONE));
  pedestal.position.set(endX, 0.4, endZ);
  pedestal.castShadow = true;
  root.add(pedestal);
  const gem = jejuTangerine();
  gem.root.scale.setScalar(1.7);
  const gemBase = new THREE.Vector3(endX, 2.2, endZ);
  gem.root.position.copy(gemBase);
  root.add(gem.root);
  const q = questionSprite();
  q.scale.setScalar(1.05);
  root.add(q);

  let reveal = -1; // 끝 연출 시작 뒤 지난 시간(-1 이면 아직)
  const api = {
    restored: 0,
    gemPos: gemBase,
    reset() {
      items.forEach((it) => { it.taken = false; });
      for (const pg of pigs) pg.knock = 0;
      reveal = -1;
      api.restored = 0;
      gem.blacken(1);
      q.visible = true;
    },
    take(i) { items[i].taken = true; },
    isTaken(i) { return items[i].taken; },
    pigKnocked(i) { return pigs[i].knock > 0; },
    itemPos(i) { return new THREE.Vector3(items[i].x, 0.9, items[i].z); },
    // 부딪힌 흑돼지: 옆으로 데굴 굴러 날아감
    hitPig(i, side) { pigs[i].knock = 0.0001; pigs[i].kdir = side || 1; },
    revealTangerine() { reveal = 0; },
    update(dt, t, s, cam) {
      // 감귤
      items.forEach((it, i) => {
        const near = !it.taken && Math.abs(it.x - cam.x) < 90 && Math.abs(it.z - cam.z) < 90;
        if (!near) tmpS.setScalar(0); else tmpS.setScalar(1);
        tmpP.set(it.x, 0.9 + Math.sin(t * 3 + it.ph) * 0.12, it.z);
        tmpQ.setFromAxisAngle(UP, t * 2 + it.ph);
        tmpM.compose(tmpP, tmpQ, tmpS);
        fruitMesh.setMatrixAt(i, tmpM);
        tmpP.y += 0.42;
        tmpP.x += Math.cos(t * 2 + it.ph) * 0.12;
        tmpP.z -= Math.sin(t * 2 + it.ph) * 0.12;
        tmpM.compose(tmpP, tmpQ, tmpS.set(near ? 1.2 : 0, near ? 0.5 : 0, near ? 0.8 : 0));
        leafMesh.setMatrixAt(i, tmpM);
      });
      fruitMesh.instanceMatrix.needsUpdate = true;
      leafMesh.instanceMatrix.needsUpdate = true;
      // 흑돼지
      pigs.forEach((pg, i) => {
        const { p, mesh } = pg;
        const g = segs[p.seg];
        const along = s ? s.pigS[i] : p.s;
        const pos = posAt(course, g.start + along, p.lane * LANE_W);
        mesh.visible = Math.abs(pos.x - cam.x) < 110 && Math.abs(pos.z - cam.z) < 110 && pg.knock < 1.6;
        if (!mesh.visible) return;
        const moving = p.v > 0 && s && s.pigS[i] < p.s;
        mesh.position.set(pos.x, moving ? Math.abs(Math.sin(t * 14 + i)) * 0.18 : 0, pos.z);
        mesh.rotation.set(0, yawOf(g.h) + Math.PI, moving ? Math.sin(t * 14 + i) * 0.08 : 0); // 얼굴이 귤봇 쪽
        if (pg.knock > 0) {
          pg.knock += dt;
          const k = pg.knock;
          const [rx, rz] = right(g.h);
          mesh.position.x += rx * pg.kdir * k * 7;
          mesh.position.z += rz * pg.kdir * k * 7;
          mesh.position.y += 4 * k - 6 * k * k + 0.0;
          mesh.rotation.z += pg.kdir * k * 9;
        }
      });
      // 한라산은 카메라와 함께 움직여(멀리 고정된 배경처럼) 늘 북쪽에
      halla.position.set(cam.x, -12, cam.z - 560);
      for (const c of clouds) c.position.x += c.userData.v * dt;
      // 끝 감귤: "?" 가 떠 있다가, 연출이 시작되면 위로 떠오르며 원래 빛깔로
      const bob = Math.sin(t * 2) * 0.15;
      if (reveal >= 0) {
        reveal += dt;
        const k = Math.min(1, Math.max(0, (reveal - 0.8) / 1.6));
        api.restored = k;
        gem.blacken(1 - k);
        q.visible = reveal < 0.8;
        gem.root.position.set(gemBase.x, gemBase.y + bob + Math.min(1, reveal / 1.2) * 1.2, gemBase.z);
        gem.root.rotation.y += dt * (1 + k * 4);
      } else {
        gem.root.position.set(gemBase.x, gemBase.y + bob, gemBase.z);
        gem.root.rotation.y += dt * 0.6;
      }
      q.position.copy(gem.root.position).add(new THREE.Vector3(0, 0, 0)).addScaledVector(tmpP.set(cam.x - gemBase.x, 0, cam.z - gemBase.z).normalize(), 1.6);
    },
  };
  api.reset();
  return api;
}
