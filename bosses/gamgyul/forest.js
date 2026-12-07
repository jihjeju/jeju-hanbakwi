// 「감귤을 지켜라」 장면: 코스 데이터(logic.js)로 숲길을 지음. 코스가 앞으로 늘어나면 따라 짓고, 지나온 뒤쪽은 치움.
//   모래빛 길 · 길 양옆 현무암 돌담 · 숲(나무·귤나무) · 꺾이는 곳 화살표 · 감귤 · 흑돼지 · 멀리 한라산 · 끝의 검게 물든 감귤
// 부드러운 파스텔 블록 느낌(재질은 toy()). 정적인 것들은 InstancedMesh 로 묶어 가볍게.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toy } from '../../src/shared/engine/materials.js';
import { makeCloud } from '../../src/shared/stage.js';
import { jejuTangerine } from '../../src/title/treasures.js';
import { questionSprite } from '../../src/title/comic-style.js';
import { posAt, fwd, right, LANE_W, CURVE_R, turnWindow } from './logic.js';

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

export function buildForest(scene) {
  const root = new THREE.Group();
  scene.add(root);
  let course = null;
  const built = new Map(); // 구간 번호 → { group, items:[번호], fruit, leaf, pigs:[{ i, mesh, knock, kdir }] }
  let gem = null; // 끝의 검게 물든 감귤(마지막 구간이 지어지면)
  let q = null;
  const gemBase = new THREE.Vector3();

  // 풀밭은 카메라를 따라다님(끝없는 코스)
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), toy(GRASS));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  scene.add(grass);

  const roadMat = toy(ROAD);
  const edgeMat = toy(ROAD_EDGE);
  const lineMat = toy(0xffffff);
  const chevMat = toy(0xff8a2a);
  const stoneMat = toy(STONE);
  const trunkMat = toy(TRUNK);
  const crownMat = toy(0xffffff);
  const orangeCrownMat = toy(0x3f9a46);
  const fruitMat = toy(ORANGE);
  const leafMat = toy(0x3fae4a);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const chevGeo = new THREE.ConeGeometry(0.55, 0.9, 3);
  const stoneGeo = new THREE.DodecahedronGeometry(0.5, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.6, 6);
  const crownGeo = new THREE.IcosahedronGeometry(1.25, 0);
  const orangeCrownGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const smallFruitGeo = new THREE.SphereGeometry(0.2, 8, 6);
  const itemGeo = new THREE.SphereGeometry(0.42, 12, 9);
  const itemLeafGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const signGeo = signGeometry();
  const pigGeo = pigGeometry();

  // 길이 깔린 곳인지(나무를 길 위에 심지 않게). 이웃 구간만 보면 됨(계단처럼 북쪽으로 가서 먼 구간과는 안 겹침)
  const onRoad = (x, z, pad, list) => list.some((g) => {
    const w = roadWidth(g.lanes) / 2 + pad;
    const [fx, fz] = fwd(g.h);
    const [rx, rz] = right(g.h);
    const dx = x - g.x; const dz = z - g.z;
    const a = dx * fx + dz * fz; const b = dx * rx + dz * rz;
    return a > -w && a < g.len + w && Math.abs(b) < w;
  });

  const inst = (group, geo, mat, list, fn) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { fn(it, tmpP, tmpS); tmpQ.setFromAxisAngle(UP, it.r ?? 0); tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(i, tmpM); });
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  function buildSeg(g) {
    const segs = course.segs;
    const next = segs[g.i + 1];
    const near = [segs[g.i - 1], g, next].filter(Boolean);
    const group = new THREE.Group();
    const W = roadWidth(g.lanes);
    const CW = next ? Math.max(W, roadWidth(next.lanes)) : W; // 꺾이는 곳 네모 크기
    const [fx, fz] = fwd(g.h);
    const [rx, rz] = right(g.h);
    const at = (a, b) => [g.x + fx * a + rx * b, g.z + fz * a + rz * b];
    let seed = 1000 + g.i * 7919;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const place = (mesh, along, side, y, w, h, l) => {
      const [x, z] = at(along, side);
      mesh.position.set(x, y, z);
      mesh.rotation.y = yawOf(g.h);
      mesh.scale.set(w, h, l);
      return mesh;
    };

    // 길(꺾이는 곳까지 덮게 앞뒤로 반 폭씩 더) + 가장자리 띠 + 3칸 길 칸 선
    // 곧은 길 범위(격자 기준 a): 곡선 뒤면 곡선 끝에서 시작, 곡선 앞이면 곡선 시작에서 끝. 90° 꺾임은 꺾이는 네모까지 덮게 반 폭 더
    const a0 = g.cut0 ? g.cut0 : -W / 2;
    const PC = g.len + 8; // 마지막 구간: 끝의 둥근 광장 가운데(격자 기준 a)
    const PR = 7; // 광장 반지름
    // 끝 연출 때 카메라가 귤봇 뒤 옆(오른쪽)으로 돌아가는 자리: 여기 나무가 있으면 귤봇을 가리므로 비워 둠
    const camClear = (a, b) => g.final && a > g.len - 24 && a < g.len + 4 && Math.abs(b) < W / 2 + 11;
    const a1 = g.final ? g.len + 2 : g.curved ? g.len - g.cut1 : g.len + W / 2;
    const L = a1 - a0;
    const road = place(new THREE.Mesh(unitBox, roadMat), (a0 + a1) / 2, 0, -0.1, W, 0.2, L);
    road.receiveShadow = true;
    group.add(road);
    for (const sd of [-1, 1]) group.add(place(new THREE.Mesh(unitBox, edgeMat), (a0 + a1) / 2, sd * (W / 2 + 0.2), -0.08, 0.4, 0.2, L));
    const dashes = []; // { x, z, yaw }
    if (g.lanes === 3) {
      for (const sd of [-1, 1]) {
        for (let a = g.cut0 + 3; a < g.len - g.cut1 - 3; a += 4) {
          const [x, z] = at(a, sd * LANE_W / 2);
          dashes.push({ x, z, yaw: yawOf(g.h) });
        }
      }
    }
    // 곡선(3칸 길): 길을 따라 띠를 이어 붙임. 다음 구간이 외길이면 폭이 점점 좁아짐
    const arcStones = [];
    if (g.curved) {
      const Wn = roadWidth(next ? next.lanes : g.lanes);
      const N = 18;
      const wAt = (k) => W + (Wn - W) * k * k * (3 - 2 * k);
      const pts = [];
      for (let n = 0; n <= N; n++) {
        const k = n / N;
        const d = g.start + g.straight + g.arc * k - (n === N ? 0.0001 : 0);
        const w = wAt(k);
        pts.push({ k, w, c: posAt(course, d, 0), l: posAt(course, d, -w / 2), r: posAt(course, d, w / 2),
          el: posAt(course, d, -w / 2 - 0.4), er: posAt(course, d, w / 2 + 0.4) });
      }
      const ribbon = (A, B, y, mat) => {
        const pos = [];
        for (let n = 0; n < N; n++) {
          const p0 = pts[n]; const p1 = pts[n + 1];
          const q = [p0[A], p0[B], p1[A], p1[B]].map((v) => [v.x, y, v.z]);
          pos.push(...q[0], ...q[2], ...q[1], ...q[1], ...q[2], ...q[3]);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.computeVertexNormals();
        if (geo.attributes.normal.getY(0) < 0) { // 위를 보게
          const a = geo.attributes.position.array;
          for (let t = 0; t < a.length; t += 9) for (let k = 0; k < 3; k++) { const tmp = a[t + 3 + k]; a[t + 3 + k] = a[t + 6 + k]; a[t + 6 + k] = tmp; }
          geo.computeVertexNormals();
        }
        const m = new THREE.Mesh(geo, mat);
        m.receiveShadow = true;
        group.add(m);
      };
      ribbon('l', 'r', 0, roadMat);
      ribbon('el', 'l', 0.02, edgeMat);
      ribbon('r', 'er', 0.02, edgeMat);
      // 칸 선 · 양옆 돌담도 곡선을 따라
      for (let n = 1; n < N; n += 3) {
        const p0 = pts[n];
        if (p0.k < 0.75 || Wn === W) for (const sd of [-1, 1]) {
          const q = posAt(course, g.start + g.straight + g.arc * p0.k, sd * LANE_W / 2);
          dashes.push({ x: q.x, z: q.z, yaw: q.yaw, len: 1.1 });
        }
      }
      for (const sd of [-1, 1]) {
        const steps = Math.ceil(((Math.PI / 2) * (CURVE_R + sd * g.turn * -1 * (W / 2 + 0.75))) / 0.9);
        for (let n = 0; n <= steps; n++) {
          const k = n / steps;
          const w = wAt(k);
          const q = posAt(course, g.start + g.straight + g.arc * k - (n === steps ? 0.0001 : 0), sd * (w / 2 + 0.75));
          arcStones.push({ x: q.x, z: q.z });
        }
      }
    }
    if (dashes.length) {
      const m = new THREE.InstancedMesh(unitBox, lineMat, dashes.length);
      dashes.forEach((it, i) => {
        tmpP.set(it.x, 0.03, it.z);
        tmpQ.setFromAxisAngle(UP, it.yaw);
        tmpM.compose(tmpP, tmpQ, tmpS.set(0.14, 0.02, it.len ?? 1.8));
        m.setMatrixAt(i, tmpM);
      });
      group.add(m);
    }
    // 외길 90° 꺾기 창: 길 위에 주황 꺾쇠 줄 → 이제 틀 때! + 정면 표지판
    if (g.turn && !g.curved) {
      for (let u = g.pathLen - turnWindow(g) + 1; g.cut0 + u < g.len - W / 2; u += 2.4) {
        const chev = new THREE.Mesh(chevGeo, chevMat);
        chev.rotation.order = 'YXZ';
        chev.rotation.x = -Math.PI / 2;
        const [x, z] = at(g.cut0 + u, 0);
        chev.position.set(x, 0.03, z);
        chev.rotation.y = yawOf(g.h) - g.turn * Math.PI / 2;
        chev.scale.set(1, 1, 0.08);
        group.add(chev);
      }
      const sign = new THREE.Mesh(signGeo, vcMat);
      const [x, z] = at(g.len + CW / 2 + 0.2, 0);
      sign.position.set(x, 0, z);
      sign.rotation.y = yawOf(g.h);
      sign.scale.x = g.turn > 0 ? 1 : -1;
      sign.castShadow = true;
      group.add(sign);
    }

    // 돌담 · 나무 · 귤나무
    const stones = [];
    const trees = [];
    const orangeTrees = [];
    for (const q of arcStones) stones.push({ x: q.x, z: q.z, s: 0.55 + rnd() * 0.35, h: 0.5 + rnd() * 0.4, r: rnd() * 3 });
    for (const sd of [-1, 1]) {
      const end = g.final ? g.len + 1.2 : g.curved ? g.len - g.cut1 : sd === g.turn ? g.len - CW / 2 - 0.4 : g.len + CW / 2 + 0.6;
      const begin = g.i === 0 ? -3 : g.cut0 ? g.cut0 + 0.5 : W / 2 + 0.6;
      for (let a = begin; a < end; a += 0.9 + rnd() * 0.3) {
        const [x, z] = at(a, sd * (W / 2 + 0.75));
        if (onRoad(x, z, 0.3, near)) continue;
        stones.push({ x, z, s: 0.55 + rnd() * 0.35, h: 0.5 + rnd() * 0.4, r: rnd() * 3 });
      }
    }
    if (g.final) {
      // 광장 둘레 돌담(길이 들어오는 쪽은 열어 둠)
      const RR = PR + 0.8;
      const n = Math.round((2 * Math.PI * RR) / 0.9);
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        const a = PC + Math.cos(ang) * RR;
        const b = Math.sin(ang) * RR;
        if (a < PC && Math.abs(b) < W / 2 + 0.5) continue;
        const [x, z] = at(a, b);
        stones.push({ x, z, s: 0.6 + rnd() * 0.3, h: 0.55 + rnd() * 0.35, r: rnd() * 3 });
      }
    }
    if (g.turn && !g.curved) {
      const capA = g.len + CW / 2 + 0.75;
      for (let b = -CW / 2 - 0.6; b <= CW / 2 + 0.6; b += 0.9) {
        const [x, z] = at(capA, b);
        stones.push({ x, z, s: 0.6 + rnd() * 0.3, h: 0.55 + rnd() * 0.35, r: rnd() * 3 });
      }
    }
    if (g.i === 0) {
      for (let b = -W / 2 - 0.6; b <= W / 2 + 0.6; b += 0.9) {
        const [x, z] = at(-3.5, b);
        stones.push({ x, z, s: 0.6 + rnd() * 0.3, h: 0.55 + rnd() * 0.35, r: rnd() * 3 });
      }
    }
    for (const sd of [-1, 1]) {
      for (let a = -6; a < g.len + (g.final ? 22 : 8); a += 2.6 + rnd() * 2) {
        const b = sd * (W / 2 + 2.6 + rnd() * 16);
        const [x, z] = at(a, b);
        if (onRoad(x, z, 2, near)) continue;
        if (g.final && Math.hypot(a - PC, b) < PR + 3) continue; // 광장 자리
        if (camClear(a, b)) continue;
        const close = Math.abs(b) < W / 2 + 7;
        (close && rnd() < 0.35 ? orangeTrees : trees).push({ x, z, s: 0.8 + rnd() * 0.7, c: Math.floor(rnd() * LEAF.length), r: rnd() * 6 });
      }
    }
    if (g.final) {
      // 끝 너머 숲
      for (let k = 0; k < 46; k++) {
        const ang = (rnd() - 0.5) * Math.PI * 1.5; // 광장 뒤쪽 반원
        const r = PR + 3.5 + rnd() * 18;
        if (camClear(PC + Math.cos(ang) * r, Math.sin(ang) * r)) continue;
        const [x, z] = at(PC + Math.cos(ang) * r, Math.sin(ang) * r);
        trees.push({ x, z, s: 0.9 + rnd() * 0.7, c: Math.floor(rnd() * LEAF.length), r: rnd() * 6 });
      }
    }
    inst(group, stoneGeo, stoneMat, stones, (it, p, sc) => { p.set(it.x, it.h * 0.4, it.z); sc.set(it.s, it.h, it.s); });
    const allTrees = [...trees, ...orangeTrees];
    inst(group, trunkGeo, trunkMat, allTrees, (it, p, sc) => { p.set(it.x, 0.8 * it.s, it.z); sc.setScalar(it.s); });
    const crowns = inst(group, crownGeo, crownMat, trees, (it, p, sc) => { p.set(it.x, 2.6 * it.s, it.z); sc.set(it.s, it.s * 1.15, it.s); });
    trees.forEach((it, i) => crowns.setColorAt(i, new THREE.Color(LEAF[it.c])));
    inst(group, orangeCrownGeo, orangeCrownMat, orangeTrees, (it, p, sc) => { p.set(it.x, 1.9 * it.s, it.z); sc.setScalar(it.s); });
    const fruits = [];
    for (const it of orangeTrees) {
      for (let k = 0; k < 5; k++) {
        const a = it.r + k * 1.256;
        fruits.push({ x: it.x + Math.cos(a) * 0.95 * it.s, z: it.z + Math.sin(a) * 0.95 * it.s, y: 1.9 * it.s + (rnd() - 0.4) * it.s });
      }
    }
    inst(group, smallFruitGeo, fruitMat, fruits, (it, p, sc) => { p.set(it.x, it.y, it.z); sc.setScalar(1); });

    // 감귤(줍는 것)
    const items = g.items.map((n) => {
      const it = course.items[n];
      const p = posAt(course, g.start + it.s, it.lane * LANE_W);
      return { n, x: p.x, z: p.z, ph: it.s * 0.7 };
    });
    let fruit = null;
    let leaf = null;
    if (items.length) {
      fruit = new THREE.InstancedMesh(itemGeo, fruitMat, items.length);
      leaf = new THREE.InstancedMesh(itemLeafGeo, leafMat, items.length);
      fruit.castShadow = true;
      group.add(fruit, leaf);
    }
    // 흑돼지
    const pigs = g.pigs.map((n) => {
      const mesh = new THREE.Mesh(pigGeo, vcMat);
      mesh.castShadow = true;
      group.add(mesh);
      return { n, mesh, knock: 0, kdir: 1 };
    });
    // 끝: 받침돌 위 검게 물든 감귤
    if (g.final) {
      // 둥근 광장: 흙바닥 + 둘레 띠
      const [px, pz] = at(PC, 0);
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, 0.2, 40), roadMat);
      plaza.position.set(px, -0.1, pz);
      plaza.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(PR + 0.45, PR + 0.45, 0.2, 40), edgeMat);
      rim.position.set(px, -0.11, pz);
      rim.receiveShadow = true;
      group.add(plaza, rim);
      const [x, z] = at(PC, 0);
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.8, 8), stoneMat);
      pedestal.position.set(x, 0.4, z);
      pedestal.castShadow = true;
      group.add(pedestal);
      gem = jejuTangerine();
      gem.blacken(1);
      gem.root.scale.setScalar(1.7);
      gemBase.set(x, 2.2, z);
      gem.root.position.copy(gemBase);
      q = questionSprite();
      q.scale.setScalar(1.05);
      group.add(gem.root, q);
    }
    root.add(group);
    built.set(g.i, { seg: g, group, items, fruit, leaf, pigs, taken: new Set() });
  }

  function drop(i) {
    const b = built.get(i);
    if (!b) return;
    root.remove(b.group);
    b.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    built.delete(i);
  }

  // ── 멀리 한라산 · 구름 ──
  const halla = makeHalla();
  scene.add(halla);
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const c = makeCloud(1.6 + Math.random() * 1.6);
    c.userData.ox = (Math.random() - 0.5) * 300;
    c.userData.oz = (Math.random() - 0.5) * 300;
    c.position.y = 26 + Math.random() * 14;
    c.userData.v = 0.6 + Math.random() * 0.8;
    scene.add(c);
    clouds.push(c);
  }

  let reveal = -1; // 끝 연출 시작 뒤 지난 시간(-1 이면 아직)
  const api = {
    restored: 0,
    gemPos: gemBase,
    // 새 판: 코스를 바꾸고 다 치움
    reset(c) {
      for (const i of [...built.keys()]) drop(i);
      course = c;
      gem = null;
      q = null;
      reveal = -1;
      api.restored = 0;
    },
    // 코스가 늘어난 만큼 짓고, 지나온 구간은 치움(마지막 구간은 다음 구간이 없어도 지음)
    sync(s) {
      const segs = course.segs;
      // 코스가 바뀐 곳(500개 때 앞쪽을 걷어 낸 곳)은 치우고 다시 지음
      for (const [i, b] of [...built]) if (segs[i] !== b.seg) drop(i);
      for (const g of segs) {
        if (built.has(g.i) || g.i < s.seg - 2) continue;
        if (!segs[g.i + 1] && !g.final) continue; // 다음 구간을 알아야 꺾이는 곳을 지을 수 있음
        if (g.i > s.seg + 4) continue;
        buildSeg(g);
      }
      for (const i of [...built.keys()]) if (i < s.seg - 2) drop(i);
    },
    take(n) {
      const it = course.items[n];
      built.get(it.seg)?.taken.add(n);
    },
    isTaken(n) { return !!built.get(course.items[n].seg)?.taken.has(n); },
    itemPos(n) {
      const it = course.items[n];
      const p = posAt(course, course.segs[it.seg].start + it.s, it.lane * LANE_W);
      return new THREE.Vector3(p.x, 0.9, p.z);
    },
    pigKnocked(n) {
      const pg = built.get(course.pigs[n].seg)?.pigs.find((x) => x.n === n);
      return !pg || pg.knock > 0;
    },
    // 부딪힌 흑돼지: 옆으로 데굴 굴러 날아감
    hitPig(n, side) {
      const pg = built.get(course.pigs[n].seg)?.pigs.find((x) => x.n === n);
      if (pg) { pg.knock = 0.0001; pg.kdir = side || 1; }
    },
    hasEnd() { return !!gem; },
    revealTangerine() { reveal = 0; },
    update(dt, t, s, cam) {
      for (const [i, b] of built) {
        const g = course.segs[i];
        // 감귤: 빙글 돌며 살짝 떠 있음
        if (b.fruit) {
          b.items.forEach((it, k) => {
            const show = !b.taken.has(it.n);
            tmpS.setScalar(show ? 1 : 0);
            tmpP.set(it.x, 0.9 + Math.sin(t * 3 + it.ph) * 0.12, it.z);
            tmpQ.setFromAxisAngle(UP, t * 2 + it.ph);
            tmpM.compose(tmpP, tmpQ, tmpS);
            b.fruit.setMatrixAt(k, tmpM);
            tmpP.y += 0.42;
            tmpP.x += Math.cos(t * 2 + it.ph) * 0.12;
            tmpP.z -= Math.sin(t * 2 + it.ph) * 0.12;
            tmpM.compose(tmpP, tmpQ, tmpS.set(show ? 1.2 : 0, show ? 0.5 : 0, show ? 0.8 : 0));
            b.leaf.setMatrixAt(k, tmpM);
          });
          b.fruit.instanceMatrix.needsUpdate = true;
          b.leaf.instanceMatrix.needsUpdate = true;
        }
        // 흑돼지: 얼굴이 귤봇 쪽, 달려오는 녀석은 통통 뜀, 부딪히면 데굴
        for (const pg of b.pigs) {
          const p = course.pigs[pg.n];
          const along = s.pigS[pg.n] ?? p.s;
          const pos = posAt(course, g.start + along, p.lane * LANE_W);
          pg.mesh.visible = pg.knock < 1.6;
          if (!pg.mesh.visible) continue;
          const moving = p.v > 0 && along < p.s;
          pg.mesh.position.set(pos.x, moving ? Math.abs(Math.sin(t * 14 + pg.n)) * 0.18 : 0, pos.z);
          pg.mesh.rotation.set(0, yawOf(g.h) + Math.PI, moving ? Math.sin(t * 14 + pg.n) * 0.08 : 0);
          if (pg.knock > 0) {
            pg.knock += dt;
            const k = pg.knock;
            const [rx, rz] = right(g.h);
            pg.mesh.position.x += rx * pg.kdir * k * 7;
            pg.mesh.position.z += rz * pg.kdir * k * 7;
            pg.mesh.position.y += 4 * k - 6 * k * k;
            pg.mesh.rotation.z += pg.kdir * k * 9;
          }
        }
      }
      // 풀밭·한라산·구름은 카메라를 따라(멀리 고정된 배경처럼)
      grass.position.x = Math.round(cam.x / 20) * 20;
      grass.position.z = Math.round(cam.z / 20) * 20;
      halla.position.set(cam.x, -12, cam.z - 560);
      for (const c of clouds) {
        c.userData.ox += c.userData.v * dt;
        const wrap = (v) => ((((v + 150) % 300) + 300) % 300) - 150;
        c.position.x = cam.x + wrap(c.userData.ox - cam.x * 0.2);
        c.position.z = cam.z + wrap(c.userData.oz - cam.z * 0.2);
      }
      // 끝 감귤: "?" 가 떠 있다가, 연출이 시작되면 위로 떠오르며 원래 빛깔로
      if (gem) {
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
        q.position.copy(gem.root.position).addScaledVector(tmpP.set(cam.x - gemBase.x, 0, cam.z - gemBase.z).normalize(), 1.6);
      }
    },
  };
  return api;
}
