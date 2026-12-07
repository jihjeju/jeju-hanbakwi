// 한라산 내부(2페이즈 무대) — 용암 동굴 길을 달리며 굴러오는 분화구를 귤로 부숨. 규칙은 logic2.js.
// 바깥 세상과 멀리 떨어진 곳(ORIGIN)에 지어서 서로 안 보이게 함.
// 귤봇은 ORIGIN 에 서 있고(앞은 -z), 바닥·벽이 뒤로 흘러가서 달리는 것처럼 보임.
// 그래픽(GLB)은 public/models/hallasan/phase2/ 에 올리면 여기서 바꿔 끼움.
import * as THREE from 'three';
import { toy, mesh } from '../../src/shared/engine/materials.js';
import { mulberry32 } from '../../src/shared/logic/scheduler.js';
import { magmaMats } from './obstacles.js';
import { laneX } from './logic.js';
import { ROCK_R } from './logic2.js';

export const ORIGIN = new THREE.Vector3(0, -3000, 0);
export const FLOOR_Y = 0; // 귤봇이 서는 바닥 높이(ORIGIN 기준)

const SEG = 12; // 길 한 토막 길이
const NSEG = 12; // 토막 수(앞으로 약 120 까지 보임)
const HALF_W = 6.4; // 길 반쪽 너비
const SHOT_N = 80;
const VS = 9; // 배경 화산 크기
const VZ = 100; // 배경 화산까지 거리
const CRATER_Y = FLOOR_Y + VS - 5 + VS * 1.0; // 배경 화산 꼭대기 높이
const SPIT_T = 0.8; // 분화구가 화산에서 튀어나와 길에 떨어지기까지

export function createInside(scene) {
  const g = new THREE.Group();
  g.position.copy(ORIGIN);
  g.visible = false;
  scene.add(g);
  const rnd = mulberry32(5);

  // ── 길 토막: Modular Cave Kit 처럼 둥근 바위벽(세로 기둥 홈) · 돌 깔린 바닥 — 주황·갈색, 용암은 빛남 ──
  const floorMat = toy(0x5a2e16, { matte: true, emissive: 0x2a0a02, emissiveIntensity: 0.3 });
  const stoneMat = toy(0x74401e, { matte: true, emissive: 0x2a0a02, emissiveIntensity: 0.25 });
  const wallMat = toy(0x8a4620, { matte: true, emissive: 0x3a1004, emissiveIntensity: 0.3 });
  const ridgeMat = toy(0x4e2410, { matte: true, emissive: 0x1a0602, emissiveIntensity: 0.25 });
  const capMat = toy(0xa0582a, { matte: true, emissive: 0x3a1004, emissiveIntensity: 0.25 });
  const lavaGlow = new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.55, toneMapped: false });
  const stoneGeo = new THREE.CylinderGeometry(1, 1.05, 0.14, 7);
  const ridgeGeo = new THREE.CylinderGeometry(0.55, 0.7, 1, 7);
  const capGeo = new THREE.IcosahedronGeometry(1, 0);
  const segs = [];
  for (let i = 0; i < NSEG; i++) {
    const s = new THREE.Group();
    const floor = mesh(new THREE.BoxGeometry(HALF_W * 2, 1, SEG), floorMat, { cast: false, receive: true });
    floor.position.y = FLOOR_Y - 0.5;
    s.add(floor);
    // 납작한 돌(바닥 무늬)
    for (let k = 0; k < 9; k++) {
      const st = mesh(stoneGeo, stoneMat, { cast: false, receive: true });
      const r = 0.5 + rnd() * 0.7;
      st.scale.set(r, 1, r * (0.7 + rnd() * 0.5));
      st.rotation.y = rnd() * 3;
      st.position.set((rnd() - 0.5) * (HALF_W * 2 - 1), FLOOR_Y + 0.02 + k * 0.001, (rnd() - 0.5) * SEG);
      s.add(st);
    }
    // 길 사이 희미한 빛 줄(왼쪽·가운데·오른쪽 길이 보이게)
    for (const x of [-1.6, 1.6]) {
      const ln = mesh(new THREE.PlaneGeometry(0.12, SEG * 0.7), lineMat, { cast: false });
      ln.rotation.x = -Math.PI / 2;
      ln.position.set(x, FLOOR_Y + 0.05, 0);
      s.add(ln);
    }
    for (const side of [-1, 1]) {
      // 빛나는 용암 도랑
      const lava = mesh(new THREE.PlaneGeometry(2.2, SEG), magmaMats.lava, { cast: false });
      lava.rotation.x = -Math.PI / 2;
      lava.position.set(side * (HALF_W + 1.1), FLOOR_Y - 0.4, 0);
      const edge = mesh(new THREE.BoxGeometry(0.25, 0.3, SEG), lavaGlow, { cast: false });
      edge.position.set(side * (HALF_W + 0.1), FLOOR_Y - 0.1, 0);
      s.add(lava, edge);
      // 둥근 바위벽 + 세로 기둥 홈 + 위에 얹힌 바위
      const h = 7 + rnd() * 3;
      const wall = mesh(new THREE.BoxGeometry(2.6, h, SEG), wallMat, { cast: false, receive: true });
      wall.position.set(side * (HALF_W + 3.5), FLOOR_Y + h / 2 - 0.6, 0);
      s.add(wall);
      for (let k = 0; k < 4; k++) {
        const rh = h * (0.75 + rnd() * 0.3);
        const ridge = mesh(ridgeGeo, ridgeMat, { cast: false });
        ridge.scale.set(1, rh, 1);
        ridge.position.set(side * (HALF_W + 2.25), FLOOR_Y + rh / 2 - 0.6, -SEG / 2 + (k + 0.5) * (SEG / 4) + (rnd() - 0.5));
        s.add(ridge);
      }
      for (let k = 0; k < 3; k++) {
        const cap = mesh(capGeo, capMat, { cast: false });
        const r = 0.8 + rnd() * 0.7;
        cap.scale.set(r * 1.3, r * 0.7, r);
        cap.rotation.y = rnd() * 3;
        cap.position.set(side * (HALF_W + 3.2 + rnd()), FLOOR_Y + h - 0.6, -SEG / 2 + (k + 0.5) * (SEG / 3));
        s.add(cap);
      }
      // 벽 앞 작은 돌기둥(키트의 기둥 조각처럼)
      if (rnd() < 0.6) {
        const ph = 1.5 + rnd() * 2.5;
        const p = mesh(new THREE.CylinderGeometry(0.3, 0.45, ph, 6), ridgeMat);
        p.position.set(side * (HALF_W - 0.2 - rnd() * 0.4), FLOOR_Y + ph / 2, (rnd() - 0.5) * SEG);
        s.add(p);
      }
    }
    g.add(s);
    segs.push(s);
  }

  // 용암 빛(귤봇 둘레 · 앞쪽)
  const glow = new THREE.PointLight(0xff7a2a, 500, 60, 1.6);
  glow.position.set(0, 6, -10);
  const glow2 = new THREE.PointLight(0xff7a3a, 300, 40, 1.6);
  glow2.position.set(0, 4, 4);
  g.add(glow, glow2);

  // ── 떠다니는 불티 ──
  const EN = 50;
  const embers = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.1, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false }),
    EN,
  );
  embers.frustumCulled = false;
  g.add(embers);
  const seeds = Array.from({ length: EN }, () => ({ x: (rnd() - 0.5) * 14, z: -rnd() * 80, s: 0.5 + rnd(), ph: rnd() * 12 }));

  // ── 길 끝에 크게 서 있는 눈알 화산(배경) — 메인화면 한라산처럼 눈·눈썹, 보라·연보라 얼룩, 위에 빛나는 용암 ──
  // 귤봇과 함께 움직여서(늘 같은 거리) 달리는 동안 계속 길 끝에서 내려다봄. 안개에 묻히지 않게 fog 끔.
  const PURPLE = [new THREE.Color(0x5a2a8a), new THREE.Color(0xb48ae0), new THREE.Color(0x7a46b0)];
  const noFog = (m) => { m.fog = false; return m; };
  const bodyGeo = new THREE.CylinderGeometry(0.62, 1.55, 2.0, 12, 3).toNonIndexed();
  {
    const n = bodyGeo.attributes.position.count;
    const col = new Float32Array(n * 3);
    const cr = mulberry32(21);
    for (let i = 0; i < n; i += 6) {
      // 네모 한 칸(삼각형 둘)씩 보라·연보라를 섞어 칠함
      const c = PURPLE[Math.floor(cr() * 3)];
      for (let k = i; k < Math.min(n, i + 6); k++) c.toArray(col, k * 3);
    }
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const bodyMat = noFog(toy(0xffffff, { cache: false, emissive: 0x2a0a40, emissiveIntensity: 0.35 }));
  bodyMat.vertexColors = true;
  bodyMat.flatShading = true;
  const volcano = new THREE.Group();
  {
    volcano.add(mesh(bodyGeo, bodyMat, { cast: false }));
    const rim = mesh(new THREE.TorusGeometry(0.55, 0.16, 6, 12), noFog(toy(0x3e1a66, { rough: 0.5, cache: false })), { cast: false });
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.0;
    const poolMat = magmaMats.lava.clone();
    poolMat.fog = false;
    const pool = mesh(new THREE.CircleGeometry(0.5, 12), poolMat, { cast: false });
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 1.02;
    volcano.add(rim, pool);
    const eyeWhite = noFog(toy(0xfffaf0, { rough: 0.2, clearcoat: 1, cache: false }));
    const pupilMat = noFog(toy(0x1a1020, { rough: 0.1, clearcoat: 1, cache: false }));
    const browMat = noFog(toy(0x241818, { rough: 0.5, cache: false }));
    const shineMat = noFog(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const face = new THREE.Group();
    face.position.set(0, 0.1, 1.1);
    face.rotation.x = -0.45; // 화산 경사만큼 뒤로 눕힘
    volcano.userData.pupils = [];
    for (const sd of [-1, 1]) {
      const eye = mesh(new THREE.SphereGeometry(0.42, 24, 16), eyeWhite, { cast: false });
      eye.scale.set(1, 1.15, 0.5);
      eye.position.set(sd * 0.45, 0, 0);
      const pupil = mesh(new THREE.SphereGeometry(0.2, 16, 12), pupilMat, { cast: false });
      pupil.scale.set(1, 1.1, 0.5);
      pupil.position.set(sd * 0.45, -0.06, 0.2);
      const shine = mesh(new THREE.SphereGeometry(0.06, 8, 6), shineMat, { cast: false });
      shine.position.set(0.06, 0.07, 0.09);
      pupil.add(shine);
      const brow = mesh(new THREE.CapsuleGeometry(0.09, 0.5, 4, 8), browMat, { cast: false });
      brow.rotation.z = Math.PI / 2 + sd * 0.45; // 화난 눈썹
      brow.position.set(sd * 0.42, 0.55, 0.12);
      face.add(eye, pupil, brow);
      volcano.userData.pupils.push({ pupil, base: sd * 0.45 });
    }
    volcano.add(face);
    volcano.scale.setScalar(VS);
    volcano.position.set(0, FLOOR_Y + VS - 5, -VZ);
    g.add(volcano);
  }

  // ── 굴러오는 분화구(마그마 바위 공, 번호 = 남은 체력) ──
  const rocks = new Map(); // id → obj
  function makeRock(r) {
    const o = new THREE.Group();
    const ball = new THREE.Group();
    ball.add(mesh(new THREE.IcosahedronGeometry(ROCK_R, 1), magmaMats.rock));
    for (const dir of [1, -1]) {
      const rim = mesh(new THREE.TorusGeometry(0.62, 0.22, 5, 8), magmaMats.rock, { cast: false });
      rim.position.z = dir * (ROCK_R - 0.05);
      const pool = mesh(new THREE.CircleGeometry(0.6, 8), magmaMats.lava, { cast: false });
      pool.position.z = dir * (ROCK_R + 0.02);
      if (dir < 0) pool.rotation.y = Math.PI;
      ball.add(rim, pool);
    }
    ball.position.y = FLOOR_Y + ROCK_R;
    o.add(ball);
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 64;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false }));
    label.scale.set(2.4, 1.2, 1);
    label.position.y = FLOOR_Y + ROCK_R * 2 + 1;
    label.renderOrder = 5;
    o.add(label);
    o.userData = { ball, cv, tex, label, shown: -1, flash: 0, age: 0 };
    o.position.x = laneX(r.lane);
    g.add(o);
    return o;
  }
  function drawHp(o, hp) {
    if (o.userData.shown === hp) return;
    o.userData.shown = hp;
    const { cv, tex } = o.userData;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 64);
    c.fillStyle = 'rgba(30, 10, 8, 0.75)';
    c.beginPath();
    c.roundRect(24, 6, 80, 52, 18);
    c.fill();
    c.font = 'bold 40px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 6;
    c.strokeStyle = '#2a0a06';
    c.strokeText(String(hp), 64, 34);
    c.fillStyle = '#ffe08a';
    c.fillText(String(hp), 64, 34);
    tex.needsUpdate = true;
  }

  // ── 귤 ──
  const shotMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.26, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa21f, toneMapped: false }),
    SHOT_N,
  );
  shotMesh.frustumCulled = false;
  g.add(shotMesh);

  const d = new THREE.Object3D();
  const out = new THREE.Vector3();
  return {
    group: g,
    show(on) { g.visible = on; },
    // 배경 화산 꼭대기(세상 좌표) — 분출 효과용
    craterWorld: new THREE.Vector3(0, CRATER_Y + 0.5, -VZ).add(ORIGIN),
    // 그 길·거리의 분화구 자리(세상 좌표) — 터지는 효과용
    rockWorld(lane, z) {
      return out.set(laneX(lane), FLOOR_Y + ROCK_R, -z).add(ORIGIN);
    },
    flash(id) {
      const o = rocks.get(id);
      if (o) o.userData.flash = 0.12;
    },
    // scroll: 달린 거리, run: 규칙 상태(logic2) 또는 null
    update(dt, t, scroll, run, heroX = 0) {
      const span = NSEG * SEG;
      for (let i = 0; i < NSEG; i++) {
        // 앞(-z)에서 뒤(+z)로 흘러감, 귤봇 뒤로 2토막까지
        const z = ((i * SEG + scroll) % span) - span + SEG * 2;
        segs[i].position.z = z;
      }
      volcano.rotation.z = Math.sin(t * 0.8) * 0.02;
      for (const { pupil, base } of volcano.userData.pupils) pupil.position.x = base + THREE.MathUtils.clamp(heroX / 40, -0.08, 0.08);
      glow.intensity = 450 + Math.sin(t * 3.1) * 80 + Math.sin(t * 7.3) * 40;
      for (let i = 0; i < EN; i++) {
        const e = seeds[i];
        const y = ((t * e.s * 1.5 + e.ph) % 12);
        d.position.set(e.x + Math.sin(t + e.ph) * 0.6, FLOOR_Y + y, ((e.z + scroll * 0.6) % 80) - 70 + 10);
        d.scale.setScalar(1 - y / 12);
        d.updateMatrix();
        embers.setMatrixAt(i, d.matrix);
      }
      embers.instanceMatrix.needsUpdate = true;

      // 분화구
      const seen = new Set();
      const landed = [];
      let spat = 0;
      for (const r of run?.rocks ?? []) {
        seen.add(r.id);
        let o = rocks.get(r.id);
        if (!o) {
          o = makeRock(r);
          rocks.set(r.id, o);
          spat += 1;
        }
        // 처음엔 배경 화산 분화구에서 뿜어져 나와 포물선으로 날아와 길에 떨어짐
        o.userData.age += dt;
        const k = Math.min(1, o.userData.age / SPIT_T);
        const land = -r.z;
        o.position.x = THREE.MathUtils.lerp(0, laneX(r.lane), k);
        o.position.z = THREE.MathUtils.lerp(-VZ, land, k);
        o.position.y = k < 1 ? THREE.MathUtils.lerp(CRATER_Y - FLOOR_Y - ROCK_R, 0, k) + Math.sin(k * Math.PI) * 10 : 0;
        const { ball } = o.userData;
        ball.rotation.x += (r.speed * dt) / ROCK_R; // 앞으로 굴러옴
        drawHp(o, r.hp);
        o.userData.flash = Math.max(0, o.userData.flash - dt);
        const pop = 1 + o.userData.flash * 1.4;
        // 멀리서 나타날 땐 작게 시작
        const grow = 0.5 + 0.5 * k;
        ball.scale.setScalar(pop * grow);
        o.userData.label.visible = k >= 1;
        if (o.userData.age - dt <= SPIT_T && o.userData.age > SPIT_T) landed.push(o.position.clone().add(ORIGIN));
      }
      for (const [id, o] of rocks) {
        if (seen.has(id)) continue;
        g.remove(o);
        o.userData.tex.dispose();
        rocks.delete(id);
      }

      // 귤
      const shots = run?.shots ?? [];
      const n = Math.min(SHOT_N, shots.length);
      for (let i = 0; i < n; i++) {
        const sh = shots[i];
        d.position.set(laneX(sh.lane), FLOOR_Y + 1.5, -sh.z);
        d.scale.setScalar(1);
        d.rotation.set(0, 0, 0);
        d.updateMatrix();
        shotMesh.setMatrixAt(i, d.matrix);
      }
      shotMesh.count = n;
      shotMesh.instanceMatrix.needsUpdate = true;
      return { spat, landed };
    },
  };
}
