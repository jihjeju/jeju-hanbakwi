// 한라산 내부(2페이즈 무대) — 용암 동굴 길을 달리며 기를 모아 쏜 에너지볼로 굴러오는 분화구를 부숨. 규칙은 logic2.js.
// 바깥 세상과 멀리 떨어진 곳(ORIGIN)에 지어서 서로 안 보이게 함.
// 귤봇은 ORIGIN 에 서 있고(앞은 -z), 바닥·벽이 뒤로 흘러가서 달리는 것처럼 보임.
// 그래픽(GLB)은 public/models/hallasan/phase2/ 에 올리면 여기서 바꿔 끼움.
import * as THREE from 'three';
import { toy, mesh } from '../../src/shared/engine/materials.js';
import { mulberry32 } from '../../src/shared/logic/scheduler.js';
import { magmaMats } from './obstacles.js';
import { laneX } from './logic.js';
import { ROCK_R, BOSS_Z, FINAL_INTRO, WAVE_HOLD } from './logic2.js';

export const ORIGIN = new THREE.Vector3(0, -3000, 0);
export const FLOOR_Y = 0; // 귤봇이 서는 바닥 높이(ORIGIN 기준)

const SEG = 12; // 길 한 토막 길이
const NSEG = 12; // 토막 수(앞으로 약 120 까지 보임)
const HALF_W = 6.4; // 길 반쪽 너비
const SHOT_N = 80;
const ROCK_VIS = 1.4; // 굴러오는 분화구를 그림에서만 크게(판정은 ROCK_R)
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

  // ── 뒷배경: 연한 주황 위로 반투명한 용암이 천천히 흘러내림 ──
  const flowTex = new THREE.CanvasTexture(lavaFlowCanvas());
  flowTex.colorSpace = THREE.SRGBColorSpace;
  flowTex.wrapS = flowTex.wrapT = THREE.RepeatWrapping;
  flowTex.repeat.set(3, 1);
  const flowMat = new THREE.MeshBasicMaterial({ map: flowTex, transparent: true, opacity: 0.7, depthWrite: false, fog: false, toneMapped: false });
  const flowTex2 = flowTex.clone();
  flowTex2.repeat.set(2, 0.7);
  const flowMat2 = flowMat.clone();
  flowMat2.map = flowTex2;
  flowMat2.opacity = 0.3;
  const backdrop = new THREE.Group();
  for (const [m, z] of [[flowMat, 0], [flowMat2, 4]]) {
    const pl = mesh(new THREE.PlaneGeometry(420, 200), m, { cast: false });
    pl.position.set(0, 60, z);
    pl.renderOrder = -1;
    backdrop.add(pl);
  }
  backdrop.position.z = -VZ - 40;
  g.add(backdrop);

  // ── 길 끝에 크게 서 있는 눈알 화산(배경) — 메인화면 한라산처럼 눈·눈썹, 보라·연보라 얼룩, 위에 빛나는 용암 ──
  // 귤봇과 함께 움직여서(늘 같은 거리) 달리는 동안 계속 길 끝에서 내려다봄. 안개에 묻히지 않게 fog 끔.
  const LIGHT = new THREE.Color(0xc8a8f0); // 몸통: 연보라
  const DEEP = new THREE.Color(0x6a32a8); // 윗부분: 보라
  const noFog = (m) => { m.fog = false; return m; };
  const bodyGeo = new THREE.CylinderGeometry(0.62, 1.55, 2.0, 12, 6).toNonIndexed();
  {
    const n = bodyGeo.attributes.position.count;
    const col = new Float32Array(n * 3);
    const pos = bodyGeo.attributes.position;
    const c = new THREE.Color();
    for (let i = 0; i < n; i += 3) {
      // 삼각형 한 장씩: 위로 갈수록 보라(몸통 연보라 → 윗부분 보라)
      const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3; // -1 ~ 1
      c.copy(LIGHT).lerp(DEEP, THREE.MathUtils.smoothstep(y, 0.1, 0.55));
      for (let k = i; k < i + 3; k++) c.toArray(col, k * 3);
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
    ball.position.y = FLOOR_Y + ROCK_R * ROCK_VIS;
    o.add(ball);
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 64;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false }));
    label.scale.set(2.4, 1.2, 1);
    label.position.y = FLOOR_Y + ROCK_R * ROCK_VIS * 2 + 1.1;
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

  // ── 에너지볼(단계마다 크기·색이 다름: 1 노랑 · 2 주황 · 3 하늘빛 큰 볼) ──
  // 4단계 = 에너지파(마지막 화산 앞에서만). 색은 진하게, 겉빛도 반투명이 아니라 또렷하게
  const SHOT_SIZE = [0, 0.34, 0.58, 0.95, 1.5];
  const SHOT_COLOR = [0, 0xffd21a, 0xff6a0a, 0x22c8ff, 0x9af6ff].map((c) => new THREE.Color(c));
  const shotMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    SHOT_N,
  );
  const haloMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
    SHOT_N,
  );
  for (const m of [shotMesh, haloMesh]) {
    m.frustumCulled = false;
    m.setColorAt(0, SHOT_COLOR[1]);
    g.add(m);
  }

  // ── 기 모으기: 귤봇 앞에 커지는 빛 구슬 ──
  const orb = mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffe25a, toneMapped: false }), { cast: false });
  const orbHalo = mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xffe25a, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }),
    { cast: false },
  );
  orb.add(orbHalo);
  orbHalo.scale.setScalar(1.45);
  orb.visible = false;
  g.add(orb);

  // ── 에너지파 광선(4단계): 귤봇에서 화산까지 굵은 빛줄기, 맞은 뒤 잠깐 남았다 사라짐 ──
  const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xeaffff, toneMapped: false });
  const beamGlowMat = new THREE.MeshBasicMaterial({ color: 0x22c8ff, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false });
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5); // 앞(-z)으로 길이 1
  const beam = new THREE.Group();
  const beamCore = mesh(beamGeo, beamCoreMat, { cast: false });
  beamCore.scale.set(0.8, 0.8, 1);
  beamCore.renderOrder = 2;
  const beamGlow = mesh(beamGeo, beamGlowMat, { cast: false });
  beamGlow.scale.set(1.5, 1.5, 1);
  beam.add(beamCore, beamGlow);
  beam.visible = false;
  g.add(beam);
  let beamLen = 0;
  let fullT = 0; // 에너지파를 다 모은 뒤 구슬이 커지는 정도(0~1)
  const BEAM_W = 1.6; // 에너지파 굵기(멀리 있는 화산까지 굵게 보이게)
  let beamFade = 0;
  let beamX = 0;

  // 마지막 화산: 있던 자리(배경, VZ)에서 그대로 부풀며 꾹 참고 기를 모음 → 맞으면 움찔, 쓰러지면 가라앉음
  const V_FAR = { s: VS, y: FLOOR_Y + VS - 5, z: VZ };
  // 화산 체력: 막대 없이 머리 위 숫자만(굴러오는 분화구처럼)
  const bossCv = document.createElement('canvas');
  bossCv.width = 256;
  bossCv.height = 128;
  const bossTex = new THREE.CanvasTexture(bossCv);
  bossTex.colorSpace = THREE.SRGBColorSpace;
  const bossLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: bossTex, depthTest: false, fog: false, toneMapped: false }));
  bossLabel.scale.set(9, 4.5, 1);
  bossLabel.renderOrder = 6;
  bossLabel.visible = false;
  g.add(bossLabel);
  let bossShown = -1;
  function drawBossHp(hp) {
    if (bossShown === hp) return;
    bossShown = hp;
    const c = bossCv.getContext('2d');
    c.clearRect(0, 0, 256, 128);
    c.fillStyle = 'rgba(40, 12, 60, 0.85)';
    c.beginPath();
    c.roundRect(28, 10, 200, 108, 36);
    c.fill();
    c.font = 'bold 80px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 10;
    c.strokeStyle = '#2a0a3a';
    c.strokeText(String(hp), 128, 68);
    c.fillStyle = '#ffe08a';
    c.fillText(String(hp), 128, 68);
    bossTex.needsUpdate = true;
  }
  // 볼·광선은 판정 거리(BOSS_Z)에서 맞지만, 그림에선 화산 얼굴까지 날아가 맞게 늘려 그림
  const FACE_Z = V_FAR.z - 1.1 * VS;
  const HIT_VIS = FACE_Z / BOSS_Z;
  // 화산 쪽으로 빨려 들어가는 기(빛 알갱이)
  const CN = 40;
  const chargeOrbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.7, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
    CN,
  );
  chargeOrbs.frustumCulled = false;
  chargeOrbs.count = 0;
  const ORB_COLORS = [0xd8a8ff, 0xffb04a, 0xff6a2a, 0xffffff].map((c) => new THREE.Color(c));
  const orbs = Array.from({ length: CN }, (_, i) => ({ ph: i / CN, dir: new THREE.Vector3(), col: ORB_COLORS[i % ORB_COLORS.length] }));
  for (const o of orbs) o.dir.set(rnd() - 0.5, rnd() * 0.9 - 0.2, rnd() * 0.6 - 0.1).normalize();
  for (let i = 0; i < CN; i++) chargeOrbs.setColorAt(i, orbs[i].col);
  g.add(chargeOrbs);
  let vk = 0; // 0 그대로 ~ 1 기를 다 모음(모습 드러내는 시간 동안)
  let vFlash = 0;
  let vSink = 0;

  const d = new THREE.Object3D();
  const out = new THREE.Vector3();
  return {
    group: g,
    show(on) { g.visible = on; },
    // 배경 화산 꼭대기(세상 좌표) — 분출 효과용
    craterWorld: new THREE.Vector3(0, CRATER_Y + 0.5, -VZ).add(ORIGIN),
    // 그 길·거리의 분화구 자리(세상 좌표) — 터지는 효과용
    rockWorld(lane, z) {
      return out.set(laneX(lane), FLOOR_Y + ROCK_R * ROCK_VIS, -z).add(ORIGIN);
    },
    flash(id) {
      const o = rocks.get(id);
      if (o) o.userData.flash = 0.12;
    },
    flashBoss(big = false) { vFlash = big ? 0.5 : 0.15; },
    // 다가온 화산의 얼굴 자리(세상 좌표) — 맞는 효과용
    bossWorld() {
      return out.set(volcano.position.x, volcano.position.y + volcano.scale.y * 0.1, volcano.position.z + volcano.scale.z * 1.1).add(ORIGIN);
    },
    // 화산 꼭대기(지금 자리, 세상 좌표)
    craterNow() {
      return out.set(volcano.position.x, volcano.position.y + volcano.scale.y * 1.05, volcano.position.z).add(ORIGIN);
    },
    resetBoss() { vk = 0; vFlash = 0; vSink = 0; beamFade = 0; beam.visible = false; },
    // scroll: 달린 거리, run: 규칙 상태(logic2) 또는 null
    update(dt, t, scroll, run, heroX = 0, charge = null) {
      const span = NSEG * SEG;
      for (let i = 0; i < NSEG; i++) {
        // 앞(-z)에서 뒤(+z)로 흘러감, 귤봇 뒤로 2토막까지
        const z = ((i * SEG + scroll) % span) - span + SEG * 2;
        segs[i].position.z = z;
      }
      // 마지막 화산: 있던 자리에서 그대로 꾹 참으며 부풀고 떪(시간이 얼마 안 남으면 더 세게) · 맞으면 움찔 · 쓰러지면 가라앉기
      const fin = run?.final;
      const want = fin ? 1 - fin.intro / FINAL_INTRO : 0;
      vk += (want - vk) * Math.min(1, dt * 4);
      if (run?.done && fin) vSink = Math.min(30, vSink + dt * 9);
      vFlash = Math.max(0, vFlash - dt);
      const live = !!fin && !run.done;
      const gather = live ? THREE.MathUtils.smoothstep(vk, 0, 1) : 0; // 기를 모은 정도
      const rage = live && fin.intro <= 0 ? 1 + (fin.t < 3 ? 3 : 1) * (1 - fin.t / 10) : 0;
      // 숨을 꾹 참듯 부풀었다 오그라들기를 되풀이(남은 시간이 줄수록 빨라짐)
      const beat = live ? 5 + rage * 2 : 0;
      const breath = live ? (0.5 + 0.5 * Math.sin(t * beat)) * (0.03 + 0.02 * rage) : 0;
      volcano.scale.setScalar(V_FAR.s * (1 + gather * 0.1 + breath + vFlash * 0.25));
      volcano.position.set(0, V_FAR.y - vSink, -V_FAR.z);
      const tremble = live ? Math.max(gather * 1.2, rage) : 0;
      volcano.rotation.z = Math.sin(t * 0.8) * 0.02 + Math.sin(t * 37) * 0.012 * tremble + (run?.done ? vSink * 0.01 : 0);
      volcano.position.x = Math.sin(t * 29) * 0.18 * tremble;
      bodyMat.emissiveIntensity = 0.35 + (live ? gather * (0.5 + 0.35 * Math.sin(t * beat)) : 0);
      bossLabel.visible = live && vk > 0.9;
      if (bossLabel.visible) {
        drawBossHp(fin.hp);
        bossLabel.scale.set(14, 7, 1);
        bossLabel.position.set(0, volcano.position.y + volcano.scale.y * 1.05 + 5, volcano.position.z + 2);
      }
      // 기 알갱이: 화산 둘레에서 분화구로 빨려 들어감(모으는 동안 많이, 그 뒤엔 조금)
      const nOrb = live ? Math.round(CN * (fin.intro > 0 ? 1 : 0.5)) : 0;
      chargeOrbs.count = nOrb;
      if (nOrb) {
        const top = new THREE.Vector3(volcano.position.x, volcano.position.y + volcano.scale.y * 1.05, volcano.position.z);
        const R = volcano.scale.x * 2.2;
        for (let i = 0; i < nOrb; i++) {
          const o = orbs[i];
          const k = (t * 1.1 + o.ph) % 1; // 0 바깥 → 1 분화구
          const e = k * k;
          d.position.copy(top).addScaledVector(o.dir, R * (1 - e));
          d.rotation.set(0, 0, 0);
          d.scale.setScalar((0.6 + 1.2 * (1 - e)) * (0.6 + gather));
          d.updateMatrix();
          chargeOrbs.setMatrixAt(i, d.matrix);
        }
        chargeOrbs.instanceMatrix.needsUpdate = true;
      }
      flowTex.offset.y = t * 0.035; // 위에서 아래로 흘러내림
      flowTex2.offset.y = t * 0.022;
      flowTex2.offset.x = Math.sin(t * 0.2) * 0.05;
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
        ball.rotation.x += (r.speed * dt) / (ROCK_R * ROCK_VIS); // 앞으로 굴러옴
        drawHp(o, r.hp);
        o.userData.flash = Math.max(0, o.userData.flash - dt);
        const pop = 1 + o.userData.flash * 1.4;
        // 멀리서 나타날 땐 작게 시작
        const grow = 0.5 + 0.5 * k;
        ball.scale.setScalar(pop * grow * ROCK_VIS);
        o.userData.label.visible = k >= 1;
        if (o.userData.age - dt <= SPIT_T && o.userData.age > SPIT_T) landed.push(o.position.clone().add(ORIGIN));
      }
      for (const [id, o] of rocks) {
        if (seen.has(id)) continue;
        g.remove(o);
        o.userData.tex.dispose();
        rocks.delete(id);
      }

      // 에너지파(4단계)는 광선으로
      const wave = (run?.shots ?? []).find((sh) => sh.level === 4);
      if (wave) {
        beamLen = wave.z * (run?.final ? HIT_VIS : 1);
        beamX = laneX(wave.lane);
        beamFade = 0.45;
      } else beamFade = Math.max(0, beamFade - dt);
      beam.visible = beamFade > 0;
      if (beam.visible) {
        const w = Math.min(1, beamFade / 0.45) * (1 + Math.sin(t * 50) * 0.08);
        beam.position.set(beamX, FLOOR_Y + 1.7, -0.8);
        beam.scale.set(w * BEAM_W, w * BEAM_W, Math.max(0.1, beamLen));
      }

      // 에너지볼
      const shots = (run?.shots ?? []).filter((sh) => sh.level !== 4 || sh === wave);
      const n = Math.min(SHOT_N, shots.length);
      for (let i = 0; i < n; i++) {
        const sh = shots[i];
        const lv = sh.level ?? 1;
        const wob = 1 + Math.sin(t * 30 + i) * 0.08;
        d.position.set(laneX(sh.lane), FLOOR_Y + 1.5, -sh.z * (run?.final ? HIT_VIS : 1));
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(SHOT_SIZE[lv] * wob);
        d.updateMatrix();
        shotMesh.setMatrixAt(i, d.matrix);
        shotMesh.setColorAt(i, SHOT_COLOR[lv]);
        d.scale.setScalar(SHOT_SIZE[lv] * 2 * wob);
        d.updateMatrix();
        haloMesh.setMatrixAt(i, d.matrix);
        haloMesh.setColorAt(i, SHOT_COLOR[lv]);
      }
      for (const m of [shotMesh, haloMesh]) {
        m.count = n;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }

      // 기 모으기 구슬(charge: { hold 초, level 1~4, wave } 또는 null). 마지막엔 5초까지 계속 커짐
      orb.visible = !!charge;
      if (charge) {
        const k = Math.min(1, charge.hold / 1.0) * 0.5
          + (charge.wave ? Math.min(1, Math.max(0, charge.hold - 1) / (WAVE_HOLD - 1)) * 0.75 : 0);
        const lv = charge.level;
        orb.material.color.copy(SHOT_COLOR[lv]);
        orbHalo.material.color.copy(SHOT_COLOR[lv]);
        // 에너지파(100)를 다 모으면 구슬이 훨씬 커짐
        fullT = lv >= 4 ? Math.min(1, fullT + dt * 4) : 0;
        const full = 1 + 0.4 * fullT;
        orb.position.set(heroX, FLOOR_Y + 3.4 + k * 0.4 + fullT * 0.3, -0.3); // 두 팔을 든 머리 위
        orb.scale.setScalar((0.18 + k * 0.55) * full * (1 + Math.sin(t * (lv >= 3 ? 40 : 20)) * 0.07));
      }
      return { spat, landed };
    },
  };
}

// 반투명 용암 줄기 그림(세로로 이어지게 위·아래가 맞물림)
function lavaFlowCanvas(w = 256, h = 512) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  const rnd = mulberry32(9);
  for (let i = 0; i < 9; i++) {
    const x0 = rnd() * w;
    const wid = 10 + rnd() * 26;
    const amp = 8 + rnd() * 18;
    const waves = 1 + Math.floor(rnd() * 3); // 정수 번 굽이쳐야 위·아래가 이어짐
    const ph = rnd() * 6.28;
    const grad = g.createLinearGradient(x0 - wid, 0, x0 + wid, 0);
    grad.addColorStop(0, 'rgba(255, 90, 20, 0)');
    grad.addColorStop(0.35, 'rgba(255, 110, 30, 0.7)');
    grad.addColorStop(0.5, 'rgba(255, 220, 120, 0.9)');
    grad.addColorStop(0.65, 'rgba(255, 110, 30, 0.7)');
    grad.addColorStop(1, 'rgba(255, 90, 20, 0)');
    g.fillStyle = grad;
    for (const dx of [-w, 0, w]) {
      g.save();
      g.translate(dx, 0);
      g.beginPath();
      for (let y = 0; y <= h; y += 8) g.lineTo(x0 + Math.sin((y / h) * Math.PI * 2 * waves + ph) * amp - wid, y);
      for (let y = h; y >= 0; y -= 8) g.lineTo(x0 + Math.sin((y / h) * Math.PI * 2 * waves + ph) * amp + wid, y);
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  return cv;
}
