import * as THREE from 'three';
import { toy, mesh } from '../shared/engine/materials.js';
import { Particles } from '../shared/engine/particles.js';
import { sfx } from '../shared/engine/audio.js';
import { createHero } from '../shared/hero.js';
import { createHallasan } from './hallasan.js';
import { makeIsland, glowSprite, questionSprite } from './comic-style.js';
import { lowPoly } from './lowpoly.js';
import { jejuTangerine, jejuCamellia, jejuTewak, jejuHareubang } from './treasures.js';
import './cutscene.css';

// GAME START 뒤에 나오는 오프닝 만화 한 페이지.
// 네모 하나가 사선으로 5칸으로 갈라지고, 칸마다 3D 장면이 차례로 재생됩니다.
//   ① 악령이 씌우면 웃던 한라산이 화나고, 빠져나가면 다시 웃음(반복)  ② 한라산이 불같이 화냄
//   ③ 제주의 보물(감귤·동백꽃·해녀의 테왁·돌하르방)이 검게 물들고 "?"가 뜸
//   ④ 계속 분출하는 한라산을 피해 친구 귤봇들이 마을에서 도망  ⑤ 주인공 등장 → 화산으로 날아감
// 그림체는 첫 화면과 같은 Kenney 풍 로우폴리(lowpoly.js). 귤봇은 Kenney 캐릭터 모델을 로봇으로 꾸민 것(shared/hero.js).
//
// 그리는 방법: 칸마다 장면을 렌더 타깃(텍스처)에 그린 뒤, 사선 칸 모양의 면에 붙여 페이지를 만듭니다.

// 칸 모양(페이지 기준 0~1, y 는 아래로). 칸 사이 틈이 흰 여백이 됩니다.
const PANELS = [
  [[0, 0], [0.545, 0], [0.47, 0.345], [0, 0.37]],
  [[0.565, 0], [1, 0], [1, 0.305], [0.49, 0.343]],
  [[0, 0.39], [0.44, 0.366], [0.53, 0.645], [0, 0.615]],
  [[0.46, 0.365], [1, 0.325], [1, 0.69], [0.55, 0.647]],
  [[0, 0.635], [1, 0.71], [1, 1], [0, 1]],
];
const DURATION = [7.5, 4, 5, 5, 7.2];
// 칸 하늘색: 맑음 / 악령이 올 때 / 화남
const SKY = { calm: [0x8fdcf7, 0xeaf9ff], dusk: [0x8a78c0, 0xe6c8e0], angry: [0xff7a5a, 0xffd2a8] };
const BORDER = 4; // 칸 테두리 두께(px)

const ease = {
  out: (k) => 1 - (1 - k) ** 3,
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (t, a, b) => clamp01((t - a) / (b - a));

// ── 칸 하나의 장면 뼈대 ──────────────────────────────
function gradientTexture() {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const set = (top, bottom) => {
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, `#${new THREE.Color(top).getHexString()}`);
    gr.addColorStop(1, `#${new THREE.Color(bottom).getHexString()}`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 2, 256);
    tex.needsUpdate = true;
  };
  return { tex, set };
}

function makePanelScene(env, bg) {
  const scene = new THREE.Scene();
  const grad = gradientTexture();
  grad.set(...bg);
  scene.background = grad.tex;
  scene.environment = env;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8dce8, 1.0));
  const sun = new THREE.DirectionalLight(0xfff6e8, 1.8);
  sun.position.set(5, 10, 8);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(40, 1.5, 0.1, 300);
  const particles = new Particles(scene, { round: true });
  const c1 = new THREE.Color();
  const c2 = new THREE.Color();
  return {
    scene, camera, particles, sun,
    setBg: (top, bottom) => grad.set(top, bottom),
    // 두 하늘색 사이를 섞기
    lerpBg(a, b, k) {
      c1.set(a[0]).lerp(new THREE.Color(b[0]), k);
      c2.set(a[1]).lerp(new THREE.Color(b[1]), k);
      grad.set(c1, c2);
    },
  };
}

// 검은 안개를 두른 붉은 눈의 악령
function createSpirit() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x140a1c, emissive: 0x2a0a3a, emissiveIntensity: 0.5, roughness: 0.9 });
  const core = mesh(new THREE.SphereGeometry(1.1, 32, 20), dark, { cast: false });
  core.scale.set(1, 1.15, 1);
  g.add(core);
  const blobs = [];
  for (let i = 0; i < 7; i++) {
    const b = mesh(new THREE.SphereGeometry(0.4 + (i % 3) * 0.15, 16, 12), dark, { cast: false });
    g.add(b);
    blobs.push(b);
  }
  // 뾰족한 머리 뿔 두 개
  for (const s of [-1, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.28, 0.9, 12), dark, { cast: false });
    horn.position.set(s * 0.55, 1.15, 0);
    horn.rotation.z = -s * 0.4;
    g.add(horn);
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false });
  for (const s of [-1, 1]) {
    const eye = mesh(new THREE.CapsuleGeometry(0.14, 0.3, 6, 12), eyeMat, { cast: false });
    eye.rotation.z = Math.PI / 2 + s * 0.45;
    eye.position.set(s * 0.38, 0.25, 0.95);
    g.add(eye);
  }
  return {
    root: g,
    update(t) {
      blobs.forEach((b, i) => {
        const a = t * (1.5 + i * 0.2) + i;
        b.position.set(Math.cos(a) * 1.15, Math.sin(a * 1.3) * 0.6 - 0.4, Math.sin(a) * 1.15);
      });
      core.scale.set(1 + Math.sin(t * 6) * 0.06, 1.15 + Math.cos(t * 5) * 0.06, 1);
    },
  };
}

// 검은 안개 꼬리(어두운 공이 커졌다가 사라짐)
function createFog(scene, n = 60) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1a0f22, emissive: 0x1a0626, emissiveIntensity: 0.4, roughness: 1, transparent: true, opacity: 0.85, depthWrite: false });
  const geo = new THREE.SphereGeometry(0.6, 14, 10);
  const items = Array.from({ length: n }, () => {
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    scene.add(m);
    return { m, life: 0 };
  });
  let k = 0;
  return {
    emit(p, spread = 0.6) {
      const it = items[k];
      k = (k + 1) % n;
      it.life = 1;
      it.m.visible = true;
      it.m.position.set(p.x + (Math.random() - 0.5) * spread, p.y + (Math.random() - 0.5) * spread, p.z + (Math.random() - 0.5) * spread);
    },
    update(dt) {
      for (const it of items) {
        if (it.life <= 0) continue;
        it.life -= dt * 0.9;
        it.m.position.y += dt * 0.4;
        const s = Math.sin(clamp01(it.life) * Math.PI) * 1.6;
        it.m.scale.setScalar(Math.max(0.001, s));
        if (it.life <= 0) it.m.visible = false;
      }
    },
  };
}

function hexColumn(scene, x, z, h, r, mat, capMat) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 6);
  const c = mesh(geo, mat);
  c.scale.set(r, h, r);
  c.position.set(x, h / 2 - 1, z);
  scene.add(c);
  const cap = mesh(geo, capMat);
  cap.scale.set(r * 0.98, 0.06, r * 0.98);
  cap.position.set(x, h - 1, z);
  scene.add(cap);
}

function house(x, z, s = 1) {
  const g = new THREE.Group();
  // 제주 초가집: 둥근 돌벽 + 둥근 초가지붕
  const wall = mesh(new THREE.CylinderGeometry(1.1, 1.15, 1.1, 24), toy(0x9a94a4));
  wall.position.y = 0.55;
  const roof = mesh(new THREE.SphereGeometry(1.35, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toy(0xf0c070));
  roof.position.y = 1.05;
  roof.scale.y = 0.7;
  const door = mesh(new THREE.BoxGeometry(0.5, 0.7, 0.1), toy(0x7a4a2e));
  door.position.set(0, 0.35, 1.12);
  g.add(wall, roof, door);
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  return g;
}

// ── 다섯 장면 ────────────────────────────────────────
function buildPanels(env) {
  const panels = [];

  // ① 악령이 씌우면 웃던 한라산이 화나고, 악령이 빠져나가면 다시 웃음 → 계속 반복
  {
    const P = makePanelScene(env, SKY.calm);
    P.scene.add(makeIsland({ radius: 13 }));
    const glow = glowSprite();
    glow.scale.set(26, 26, 1);
    glow.position.set(0, 5, -8);
    P.scene.add(glow);
    const h = createHallasan({ anger: 0 });
    h.root.scale.setScalar(0.35);
    P.scene.add(h.root);
    const spirit = createSpirit();
    P.scene.add(spirit.root);
    const fog = createFog(P.scene);
    const top = h.craterTop();
    const from = new THREE.Vector3(-12, 11, -2);
    const mid = new THREE.Vector3(-5, 12, 5);
    const above = top.clone().add(new THREE.Vector3(0, 2.2, 0));
    const pos = new THREE.Vector3();
    const curve = new THREE.QuadraticBezierCurve3(from, mid, above);
    const CYCLE = 7.5;
    let cycle = -1;
    let dived = false;
    let left = false;
    let nextPuff = 0;
    P.camera.position.set(0, 4.6, 15);
    P.camera.lookAt(0, 5.2, 0);
    panels.push({
      ...P,
      update(dt, T) {
        const c = Math.floor(T / CYCLE);
        const t = T - c * CYCLE;
        if (c !== cycle) { cycle = c; dived = false; left = false; nextPuff = 0; }
        h.update(dt, T);
        spirit.update(T);
        if (t < 1.8) {
          curve.getPoint(ease.inOut(t / 1.8), pos);
          pos.y += Math.sin(t * 5) * 0.4;
        } else if (t < 3.0) {
          const a = (t - 1.8) * 5;
          pos.set(Math.cos(a) * 2.4, above.y - (t - 1.8) * 0.8, Math.sin(a) * 2.4 + top.z);
        } else if (t < 3.5) {
          const k = ease.out(seg(t, 3.0, 3.5));
          pos.lerpVectors(pos.set(0, above.y - 1, top.z), top, k);
        }
        if (t < 3.5) {
          spirit.root.visible = true;
          spirit.root.position.copy(pos);
          spirit.root.scale.setScalar(1 - seg(t, 3.0, 3.5) * 0.95);
          spirit.root.lookAt(P.camera.position);
          if (Math.random() < 0.8) fog.emit(pos);
        } else {
          spirit.root.visible = false;
          if (!dived) {
            dived = true;
            h.erupt();
            P.particles.burst(top, { count: 40, color: [0x1a0f22, 0x3a1a4a, 0xff2a2a], speed: 4, up: 5, life: 1.2, size: 2.2, gravity: 2 });
            sfx.roar();
          }
          if (t < 4.2) fog.emit(top, 1.5);
        }
        // 악령이 빠져나감 → 다시 순한 웃는 얼굴
        if (t >= 6.3 && !left) {
          left = true;
          P.particles.burst(top, { count: 30, color: [0x1a0f22, 0x3a1a4a], speed: 5, up: 7, life: 1, size: 2, gravity: -1 });
          sfx.whoosh();
        }
        if (t > 6.3 && t < 6.9) fog.emit(new THREE.Vector3(top.x, top.y + (t - 6.3) * 8, top.z), 1);
        h.lookDir(t < 3.5 ? THREE.MathUtils.clamp(pos.x / 8, -1, 1) : 0, t < 3.5 ? 0.9 : 0);
        const mad = ease.inOut(seg(t, 3.6, 4.8)) * (1 - ease.inOut(seg(t, 6.3, 7.2)));
        h.setAnger(mad);
        if (t > 4.8 && t < 6.3 && t >= nextPuff) {
          nextPuff = t + 0.75;
          h.erupt();
          P.particles.burst(top, { count: 18, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 2, up: 5, life: 0.9, size: 1.1, gravity: 6 });
        }
        if (t < 3.6) P.lerpBg(SKY.calm, SKY.dusk, ease.inOut(seg(t, 0.4, 3.2)));
        else if (t < 6.3) P.lerpBg(SKY.dusk, SKY.angry, mad);
        else P.lerpBg(SKY.calm, SKY.angry, mad);
        glow.material.opacity = 0.9 - h.anger * 0.7;
        fog.update(dt);
        const shake = t > 3.5 && t < 4.1 ? 0.25 : t > 3.6 && t < 4.8 ? 0.08 : 0;
        P.camera.position.set((Math.random() - 0.5) * shake, 4.6 + (Math.random() - 0.5) * shake, 15);
        P.camera.lookAt(0, 5.2, 0);
      },
    });
  }

  // ② 한라산이 불같이 화냄
  {
    const P = makePanelScene(env, SKY.dusk);
    P.scene.add(makeIsland({ radius: 13, seed: 5 }));
    const h = createHallasan({ anger: 0.3 });
    h.root.scale.setScalar(0.35);
    P.scene.add(h.root);
    const balls = [];
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff3a00, emissiveIntensity: 3, roughness: 0.5 });
    for (let i = 0; i < 16; i++) {
      const b = mesh(new THREE.IcosahedronGeometry(0.35, 2), ballMat, { cast: false });
      b.visible = false;
      b.userData = { v: new THREE.Vector3(), alive: false };
      P.scene.add(b);
      balls.push(b);
    }
    const top = h.craterTop();
    let next = 1.3;
    P.camera.position.set(0, 4.6, 12.5);
    panels.push({
      ...P,
      update(dt, t) {
        const a = ease.out(seg(t, 0.3, 1.3));
        h.setAnger(0.3 + a * 0.7);
        h.lookDir(0, 0);
        if (t >= next) {
          next = t + 0.85;
          h.erupt();
          sfx.boom();
          P.particles.burst(top, { count: 24, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 2.5, up: 6, life: 1, size: 1.2, gravity: 6 });
          for (let i = 0; i < 4; i++) {
            const b = balls.find((x) => !x.userData.alive);
            if (!b) break;
            b.position.copy(top);
            b.userData.v.set((Math.random() - 0.5) * 6, 7 + Math.random() * 3, 1 + Math.random() * 2);
            b.userData.alive = true;
            b.visible = true;
          }
        }
        for (const b of balls) {
          if (!b.userData.alive) continue;
          b.userData.v.y -= 9 * dt;
          b.position.addScaledVector(b.userData.v, dt);
          if (b.position.y < 0) { b.userData.alive = false; b.visible = false; }
        }
        h.update(dt, t);
        P.lerpBg(SKY.dusk, SKY.angry, a);
        const shake = t > 0.3 && t < 1.5 ? 0.18 * (1 - seg(t, 0.3, 1.5)) + 0.05 : 0.02;
        P.camera.position.set((Math.random() - 0.5) * shake, 4.6 + (Math.random() - 0.5) * shake, 12.5);
        P.camera.lookAt(0, 5.2, 0);
      },
    });
  }

  // ③ 제주의 보물들이 둥둥 떠다니다 검은 안개에 물들고, 검게 된 것 가운데에 "?"가 뜸
  {
    const P = makePanelScene(env, SKY.calm);
    const isle = makeIsland({ radius: 7, seed: 9 });
    isle.position.set(0, -2, -8);
    P.scene.add(isle);
    const fog = createFog(P.scene, 70);
    const items = [
      [jejuTangerine(), -3.4, 3.9, 0],
      [jejuCamellia(), -1.1, 2.3, 1],
      [jejuTewak(), 1.2, 4.0, 0],
      [jejuHareubang(), 3.4, 2.6, 0.6],
    ].map(([item, x, y, z], i) => {
      item.root.position.set(x, y, z);
      P.scene.add(item.root);
      const q = questionSprite();
      q.scale.setScalar(0.001);
      P.scene.add(q);
      return { ...item, base: new THREE.Vector3(x, y, z), q, i, done: false };
    });
    P.camera.position.set(0, 3, 9.5);
    P.camera.lookAt(0, 2.8, 0);
    panels.push({
      ...P,
      update(dt, t) {
        let dark = 0;
        for (const it of items) {
          const { root, base, q, i } = it;
          // 둥둥: 위아래로 출렁이며 천천히 흔들림
          root.position.set(base.x + Math.sin(t * 0.9 + i) * 0.2, base.y + Math.sin(t * 1.7 + i * 1.3) * 0.3, base.z);
          root.rotation.y = Math.sin(t * 0.8 + i) * 0.6;
          root.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.12;
          // 차례로 검게 물듦
          const k = ease.inOut(seg(t, 1.4 + i * 0.18, 2.6 + i * 0.18));
          it.blacken(k);
          dark += k / items.length;
          if (k > 0 && k < 1 && Math.random() < 0.7) fog.emit(root.position, 1.4);
          if (k >= 1 && !it.done) {
            it.done = true;
            P.particles.burst(root.position, { count: 10, color: [0x1a0f22, 0x3a1a4a], speed: 2, up: 2, life: 0.7, size: 1.2 });
            if (i === 0) sfx.tick();
          }
          // 검게 된 것 가운데에 "?"
          const pop = ease.back(seg(t, 2.7 + i * 0.18, 3.1 + i * 0.18));
          q.scale.setScalar(Math.max(0.001, pop * 0.8));
          q.position.copy(root.position).add(it.center);
          q.position.y += Math.sin(t * 4 + i) * 0.06;
        }
        P.lerpBg(SKY.calm, SKY.dusk, dark);
        fog.update(dt);
      },
    });
  }

  // ④ 계속 분출하는 한라산을 피해 친구 귤봇들이 마을에서 도망
  {
    const P = makePanelScene(env, [0xff8a6a, 0xffdcb0]);
    const ground = mesh(new THREE.PlaneGeometry(80, 40), toy(0x7ccd5a));
    ground.rotation.x = -Math.PI / 2;
    P.scene.add(ground);
    const path = mesh(new THREE.PlaneGeometry(9, 40), toy(0xf2dcae)); // 앞뒤로 난 마을 길
    path.rotation.x = -Math.PI / 2;
    path.position.set(0.3, 0.01, -6);
    P.scene.add(path);
    for (const [x, z, s] of [[-7, -4, 1.1], [-6.5, -10, 1], [7, -5, 1.15], [6.8, -11, 0.9], [-7.5, 1, 1], [7.5, 0.5, 1.05]]) P.scene.add(house(x, z, s));
    // 돌담
    const stone = toy(0x5a5866);
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1;
      const r = mesh(new THREE.DodecahedronGeometry(0.32, 0), stone);
      r.position.set(side * (5 + (i % 4 > 1 ? 0.12 : 0)), 0.25 + (i % 3) * 0.1, -16 + (i >> 1) * 0.85);
      r.rotation.set(i, i * 2, 0);
      P.scene.add(r);
    }
    const h = createHallasan({ anger: 1, trees: false });
    h.root.scale.setScalar(0.62); // 마을 뒤로 크게 버티고 선 화산
    h.root.position.set(3, 0, -40);
    P.scene.add(h.root);
    const accents = [0x4fc3f7, 0xffd23f, 0x8bc34a, 0xff6f91, 0xb388ff];
    // 마을 깊숙한 곳(뒤)에서 카메라 쪽(앞)으로 달려오고, 화면 앞쪽에서 계속 허둥지둥(화면 밖으로 나가지 않음)
    const LANES = [-2.6, 1.8, -0.6, 3.2, 0.6];
    const STOP = [-1.2, -0.4, 0.4, -2.2, -3];
    const friends = accents.map((c, i) => {
      const f = createHero({ accent: c });
      f.root.rotation.y = Math.PI; // 얼굴이 카메라(+z) 쪽
      f.lane = LANES[i];
      f.delay = i * 0.55;
      f.speed = 4.2 + (i % 3) * 0.6;
      f.stop = STOP[i];
      f.root.position.set(f.lane, 0, -12);
      f.root.visible = false;
      f.run(true);
      P.scene.add(f.root);
      return f;
    });
    const balls = [];
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xff5a00, emissive: 0xff3a00, emissiveIntensity: 3, roughness: 0.5 });
    const crater = h.craterTop();
    for (let i = 0; i < 14; i++) {
      const b = mesh(new THREE.IcosahedronGeometry(0.4, 2), ballMat, { cast: false });
      b.visible = false;
      b.userData = { v: new THREE.Vector3(), alive: false };
      P.scene.add(b);
      balls.push(b);
    }
    let next = 0.4;
    P.camera.position.set(0.3, 2.6, 7.5);
    P.camera.lookAt(0.3, 2.4, -4);
    panels.push({
      ...P,
      update(dt, t) {
        h.update(dt, t);
        for (const f of friends) {
          // 각자 출발 시간이 다르고, 앞쪽 자리(stop)에 오면 제자리에서 계속 허둥지둥 달림
          if (t < f.delay) { f.root.visible = false; continue; }
          const k = t - f.delay;
          f.root.visible = true;
          const z = Math.min(f.stop, -12 + k * f.speed);
          const wob = z >= f.stop ? Math.sin(t * 3 + f.lane) * 0.35 : Math.sin(k * 7 + f.lane) * 0.25;
          f.root.position.set(f.lane + wob, 0, z);
          if (Math.random() < dt * 0.8) f.startle();
          f.update(dt, t + f.speed);
          if (Math.random() < dt * 2.5) P.particles.burst(f.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), { count: 1, color: 0x7fd0ff, speed: 1, up: 2, life: 0.5, size: 0.8 });
          if (Math.random() < dt * 6) P.particles.burst(f.root.position, { count: 1, color: [0xc8b08a, 0xa89070], speed: 0.6, up: 0.8, life: 0.5, size: 0.9 });
        }
        // 뒤의 한라산이 쉬지 않고 분출: 분화구에서 용암 블록이 마을 양옆으로 날아옴
        if (t >= next) {
          next = t + 0.7 + Math.random() * 0.4;
          h.erupt();
          P.particles.burst(crater, { count: 16, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 2, up: 5, life: 0.9, size: 1.4, gravity: 6 });
          for (let n = 0; n < 2; n++) {
            const b = balls.find((x) => !x.userData.alive);
            if (!b) break;
            const T = 1.8 + Math.random() * 0.5;
            const tx = (Math.random() < 0.5 ? -1 : 1) * (5.5 + Math.random() * 4);
            const tz = -3 - Math.random() * 12;
            b.position.copy(crater);
            b.userData.v.set((tx - crater.x) / T, (0.2 - crater.y + 0.5 * 12 * T * T) / T, (tz - crater.z) / T);
            b.userData.alive = true;
            b.visible = true;
          }
        }
        for (const b of balls) {
          if (!b.userData.alive) continue;
          b.userData.v.y -= 12 * dt;
          b.position.addScaledVector(b.userData.v, dt);
          b.rotation.x += dt * 4;
          if (Math.random() < 0.4) P.particles.burst(b.position, { count: 1, color: [0xffa040, 0x6a4a4a], speed: 0.4, up: 0.5, life: 0.5, size: 1, gravity: -1 });
          if (b.position.y < 0.2) {
            b.userData.alive = false;
            b.visible = false;
            P.particles.burst(b.position, { count: 14, color: [0xffd27a, 0xff7a1a, 0x5a4a4a], speed: 3, up: 4, life: 0.7, size: 1 });
          }
        }
      },
    });
  }

  // ⑤ 주인공 등장: 슈퍼히어로 착지
  {
    const P = makePanelScene(env, [0x6a8ad8, 0xffd0a0]);
    const basalt = toy(0x4a4e5a);
    const basaltTop = toy(0x6a6f7c);
    for (let q = -5; q <= 5; q++) {
      for (let r = -2; r <= 1; r++) {
        const d = Math.abs(q) + Math.abs(r);
        hexColumn(P.scene, q * 1.5 + (r % 2) * 0.75, r * 1.3, 1 - Math.min(0.8, d * 0.1), 0.86, basalt, basaltTop);
      }
    }
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1;
      hexColumn(P.scene, s * (4.5 + (i % 6) * 1.7), -7 - (i % 3) * 2, 2.5 + (i % 4) * 1.3, 0.85, basalt, basaltTop);
    }
    const h = createHallasan({ anger: 1, trees: false });
    h.root.scale.setScalar(0.4);
    h.root.position.set(9, -1, -40);
    P.scene.add(h.root);
    const hero = createHero();
    hero.root.rotation.y = Math.PI; // 얼굴이 카메라 쪽으로
    P.scene.add(hero.root);
    // 떨어질 때의 빛 꼬리
    const trailMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const trail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 6, 24, 1, true), trailMat);
    P.scene.add(trail);
    // 착지 충격파 고리
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    P.scene.add(ring);
    const ring2 = ring.clone();
    ring2.material = ringMat.clone();
    P.scene.add(ring2);
    // 땅 갈라짐(빛나는 금)
    const crackMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const cracks = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const len = 1.2 + (i % 3) * 0.7;
      const c = new THREE.Mesh(new THREE.PlaneGeometry(0.09, len), crackMat);
      c.rotation.x = -Math.PI / 2;
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.3;
      c.rotation.z = -a;
      c.position.set(Math.sin(a) * len * 0.5, 0.03, Math.cos(a) * len * 0.5);
      cracks.add(c);
    }
    P.scene.add(cracks);
    // 튀는 바위 파편
    const debris = Array.from({ length: 14 }, () => {
      const d = mesh(new THREE.DodecahedronGeometry(0.12 + Math.random() * 0.12, 0), basaltTop, { cast: false });
      d.visible = false;
      d.userData.v = new THREE.Vector3();
      P.scene.add(d);
      return d;
    });
    // 4) 일어나 만세한 뒤 뒤돌아 화산 분화구로 펄쩍 날아감(4.2초마다 다시 나타나 반복)
    h.root.updateMatrixWorld(true);
    const goal = h.craterTop(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0));
    const home = new THREE.Vector3(0, 0, 0);
    const arc = new THREE.QuadraticBezierCurve3(home, new THREE.Vector3(goal.x * 0.3, 7, goal.z * 0.3), goal);
    let faceYaw = Math.atan2(-goal.x, -goal.z); // 화산 쪽을 보는 방향
    if (faceYaw < 0) faceYaw += Math.PI * 2;
    hero.root.rotation.order = 'YXZ';
    const FLY_AT = 2.6; // 착지 뒤 몇 초에 날아가기 시작
    const FLY_LOOP = 4.2;
    let flyRound = -1;
    let flyStep = 0; // 0 돌아섬 → 1 웅크림 → 2 날아감 → 3 분화구로 쏙
    const flyPos = new THREE.Vector3();
    const IMPACT = 1.0;
    let impacted = false;
    let cheered = false;
    P.fx = { speed: 0, flash: 0, focus: new THREE.Vector3(0, 0.6, 0) };
    panels.push({
      ...P,
      update(dt, t) {
        h.update(dt, t);
        // 1) 하늘에서 내리꽂힘
        const fall = seg(t, 0.45, IMPACT);
        const y = t < IMPACT ? 16 * (1 - fall * fall) : 0;
        hero.root.position.set(0, y, 0);
        trail.visible = t < IMPACT + 0.1;
        trail.position.set(0, y + 3.4, 0);
        trailMat.opacity = t < IMPACT ? 0.55 * seg(t, 0.45, 0.6) : 0;
        if (t > 0.45 && t < IMPACT && Math.random() < 0.9) P.particles.burst(hero.root.position.clone().add(new THREE.Vector3(0, 0.8, 0)), { count: 2, color: [0xffd27a, 0xffffff, 0xff8a1f], speed: 1, up: 2, life: 0.4, size: 1, gravity: -4 });
        // 2) 쾅! 착지
        if (!impacted && t >= IMPACT) {
          impacted = true;
          hero.land(1);
          sfx.slam();
          sfx.boom();
          P.particles.burst(new THREE.Vector3(0, 0.1, 0), { count: 50, color: [0xd8d0d8, 0xb8a8b0, 0xfff0b0], speed: 7, up: 2, life: 1.1, size: 1.8, flat: true });
          P.particles.burst(new THREE.Vector3(0, 0.3, 0), { count: 30, color: [0xffd27a, 0xff8a1f, 0xffffff], speed: 5, up: 6, life: 0.8, size: 1.1 });
          for (const d of debris) {
            d.visible = true;
            d.position.set((Math.random() - 0.5) * 0.6, 0.2, (Math.random() - 0.5) * 0.6);
            const a = Math.random() * Math.PI * 2;
            d.userData.v.set(Math.cos(a) * (2 + Math.random() * 3), 4 + Math.random() * 4, Math.sin(a) * (2 + Math.random() * 3));
          }
        }
        const since = t - IMPACT;
        for (const d of debris) {
          if (!d.visible) continue;
          d.userData.v.y -= 16 * dt;
          d.position.addScaledVector(d.userData.v, dt);
          d.rotation.x += dt * 8;
          if (d.position.y < 0.05) { d.position.y = 0.05; d.userData.v.multiplyScalar(0.3); d.userData.v.y = Math.abs(d.userData.v.y) * 0.4; }
        }
        // 충격파·갈라짐
        if (impacted) {
          const k1 = seg(since, 0, 0.6);
          ring.scale.setScalar(0.5 + ease.out(k1) * 7);
          ringMat.opacity = 0.9 * (1 - k1);
          const k2 = seg(since, 0.12, 0.9);
          ring2.scale.setScalar(0.5 + ease.out(k2) * 5);
          ring2.material.opacity = 0.6 * (1 - k2) * (k2 > 0 ? 1 : 0);
          crackMat.opacity = Math.min(1, since * 8) * (1 - seg(since, 1.5, 3.5));
          cracks.scale.setScalar(ease.out(seg(since, 0, 0.25)));
        }
        // 착지 순간 꾹 눌렸다가 퉁
        let squash = impacted ? Math.exp(-since * 7) * Math.cos(since * 20) * 0.35 : 0;
        let pop = 1;
        let flySpeed = 0;
        // 4) 화산으로 날아가기
        if (impacted && since >= FLY_AT) {
          let k = since - FLY_AT;
          const round = Math.floor(k / FLY_LOOP);
          k -= round * FLY_LOOP;
          if (round === 0) k = Math.max(k, 0.4);
          if (round !== flyRound) {
            // 다시 처음 자리에 톡 나타남
            flyRound = round;
            flyStep = 0;
            hero.root.visible = true;
            hero.root.position.copy(home);
            hero.root.rotation.x = 0;
            hero.root.rotation.y = Math.PI;
            if (round > 0) {
              sfx.tick();
              P.particles.burst(new THREE.Vector3(0, 0.8, 0), { count: 24, color: [0xffd23f, 0xffffff, 0xff8a1f], speed: 3, up: 3, life: 0.6, size: 1.2 });
            }
          }
          pop = round > 0 ? Math.max(0.001, ease.back(seg(k, 0, 0.4))) : 1;
          hero.root.rotation.y = Math.PI + (faceYaw - Math.PI) * ease.inOut(seg(k, 0.4, 1.0));
          hero.armsUp(k < 0.5 ? 1 : 0);
          if (k >= 0.85 && flyStep === 0) { flyStep = 1; hero.land(1); }
          if (k >= 1.15 && flyStep === 1) {
            flyStep = 2;
            hero.land(0);
            hero.startle();
            hero.armsUp(1);
            sfx.whoosh();
            P.particles.burst(new THREE.Vector3(0, 0.1, 0), { count: 26, color: [0xfff6e0, 0xfff0b0], speed: 4, up: 1, life: 0.7, size: 1.4, flat: true });
          }
          if (flyStep === 1) squash = Math.max(squash, ease.out(seg(k, 0.85, 1.1)) * 0.22);
          if (flyStep === 2) {
            const f = seg(k, 1.15, 3.35);
            const e = 1 - (1 - f) ** 2;
            arc.getPoint(e, flyPos);
            hero.root.position.copy(flyPos);
            hero.root.rotation.x = -1.1 * ease.out(seg(k, 1.15, 1.45)); // 앞으로 몸을 눕혀 슈퍼히어로처럼
            flySpeed = 0.4 * (1 - seg(k, 1.3, 2.2));
            P.fx.focus.copy(flyPos).add(new THREE.Vector3(0, 0.5, 0));
            P.particles.burst(flyPos, { count: 2, color: [0xffd23f, 0xffffff, 0xff8a1f], speed: 0.4, up: 0.3, life: 0.7, size: 1 + e * 5, gravity: -0.5 });
            if (f >= 1) {
              flyStep = 3;
              hero.root.visible = false;
              sfx.tick();
              P.particles.burst(goal, { count: 40, color: [0xffffff, 0xffd23f, 0xfff0b0], speed: 5, up: 2, life: 1, size: 6, gravity: 0 });
            }
          }
          if (flyStep !== 2) P.fx.focus.set(0, 0.6, 0);
        }
        hero.root.scale.set(pop * (1 + squash * 0.6), pop * (1 - squash), pop * (1 + squash * 0.6));
        // 3) 천천히 일어나 만세
        if (impacted && since > 1.3 && since < FLY_AT) hero.land(0);
        if (!cheered && since > 2.0) {
          cheered = true;
          hero.armsUp(1);
          sfx.win();
          P.particles.burst(new THREE.Vector3(0, 1.6, 0), { count: 50, color: [0xffd23f, 0xff8a1f, 0xffffff, 0x7fd6ff], speed: 5, up: 6, life: 1.4, size: 1.3, gravity: 5 });
        }
        hero.update(dt, t);
        // 2D 효과(집중선·번쩍임) 세기
        P.fx.speed = Math.max(flySpeed, t < 0.45 ? 0 : t < IMPACT ? 0.9 : 0.9 * (1 - seg(since, 0.3, 1.6)));
        P.fx.flash = impacted ? Math.max(0, 1 - since * 7) : 0;
        // 카메라: 낮은 앵글로 올려다봄, 착지 때 크게 흔들림
        const shake = impacted ? 0.35 * Math.exp(-since * 5) : 0;
        const look = t < IMPACT ? 2.5 + (1 - fall) * 3 : 1.0;
        const push = ease.out(seg(since, 0.2, 4));
        P.camera.position.set((Math.random() - 0.5) * shake, 0.7 + (Math.random() - 0.5) * shake, 5.6 - push * 1.3);
        P.camera.lookAt(0, look, 0);
      },
    });
  }

  // 만화 그림체: 모든 칸의 재질을 단계 음영으로
  for (const p of panels) lowPoly(p.scene);
  return panels;
}

// ── 엔딩 만화(4칸): 한라산을 구한 뒤 ─────────────────────
// ① 보라 연기(악령)가 걷히고 한라산이 다시 웃음  ② 검게 물들었던 제주의 보물이 제 색으로 돌아옴
// ③ 도망갔던 친구 귤봇들이 마을로 돌아와 만세  ④ 주인공 귤봇이 웃는 한라산 앞에서 손 흔들고 「끝」
const END_PANELS = [
  [[0, 0], [0.56, 0], [0.49, 0.47], [0, 0.49]],
  [[0.58, 0], [1, 0], [1, 0.45], [0.51, 0.47]],
  [[0, 0.51], [0.49, 0.49], [0.43, 1], [0, 1]],
  [[0.51, 0.49], [1, 0.47], [1, 1], [0.45, 1]],
];
const END_DURATION = [5.5, 5, 5, 5];
const SPARKLE = [0xffffff, 0xffe08a, 0xfff6c8, 0x9fe8ff];
const CONFETTI = [0xffd23f, 0xff6f91, 0x4fc3f7, 0x8bc34a, 0xffffff, 0xff8a1f];

// 「끝」 글자 판(만화 종이색 동그라미에 굵은 글씨)
function endSprite() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.beginPath();
  g.arc(128, 128, 112, 0, Math.PI * 2);
  g.fillStyle = '#fff3c8';
  g.fill();
  g.lineWidth = 12;
  g.strokeStyle = '#1a1420';
  g.stroke();
  g.font = '900 132px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = '#1a1420';
  g.strokeText('끝', 128, 136);
  g.fillStyle = '#ff8a1f';
  g.fillText('끝', 128, 136);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  sp.renderOrder = 10;
  return sp;
}

function buildEndingPanels(env) {
  const panels = [];

  // ① 악령이 한라산에서 빠져나와 반짝이며 사라지고, 화났던 한라산이 다시 웃음
  {
    const P = makePanelScene(env, SKY.angry);
    P.scene.add(makeIsland({ radius: 13 }));
    const glow = glowSprite();
    glow.scale.set(26, 26, 1);
    glow.position.set(0, 5, -8);
    P.scene.add(glow);
    const h = createHallasan({ anger: 1 });
    h.root.scale.setScalar(0.35);
    P.scene.add(h.root);
    const spirit = createSpirit();
    spirit.root.visible = false;
    P.scene.add(spirit.root);
    const fog = createFog(P.scene);
    const top = h.craterTop();
    let nextPuff = 0;
    let popped = false;
    let smiled = false;
    let nextTwinkle = 3.4;
    P.camera.position.set(0, 4.6, 15);
    P.camera.lookAt(0, 5.2, 0);
    panels.push({
      ...P,
      update(dt, t) {
        h.update(dt, t);
        spirit.update(t);
        // 1) 아직 화난 채 연기를 뿜음
        if (t < 1.2) {
          if (t >= nextPuff) {
            nextPuff = t + 0.5;
            h.erupt();
            P.particles.burst(top, { count: 14, color: [0x1a0f22, 0x3a1a4a, 0xff8a2a], speed: 2, up: 4, life: 0.9, size: 1.2, gravity: 4 });
          }
          if (Math.random() < 0.6) fog.emit(top, 1.4);
        }
        // 2) 악령이 분화구에서 쑥 빠져나와 위로 떠오르며 작아짐
        const rise = seg(t, 1.2, 2.4);
        spirit.root.visible = t >= 1.2 && !popped;
        if (spirit.root.visible) {
          spirit.root.position.set(Math.sin(t * 9) * 0.25, top.y + 0.5 + ease.out(rise) * 5, top.z);
          spirit.root.scale.setScalar(Math.max(0.05, 0.9 - rise * 0.6));
          spirit.root.lookAt(P.camera.position);
          if (Math.random() < 0.7) fog.emit(spirit.root.position, 0.8);
        }
        // 3) 펑! 반짝이 가루가 되어 사라짐
        if (!popped && t >= 2.4) {
          popped = true;
          sfx.whoosh();
          P.particles.burst(spirit.root.position, { count: 60, color: SPARKLE, speed: 6, up: 3, life: 1.3, size: 1.4, gravity: 1 });
          P.particles.burst(spirit.root.position, { count: 20, color: [0x3a1a4a, 0x6a4a8a], speed: 3, up: 1, life: 0.6, size: 1.6, gravity: -1 });
        }
        // 4) 화가 풀리며 하늘이 맑아지고 활짝 웃음
        const calm = ease.inOut(seg(t, 2.2, 3.6));
        h.setAnger(1 - calm);
        P.lerpBg(SKY.angry, SKY.calm, calm);
        glow.material.opacity = 0.2 + calm * 0.7;
        if (!smiled && calm >= 1) {
          smiled = true;
          sfx.win();
          P.particles.burst(top.clone().add(new THREE.Vector3(0, 1, 0)), { count: 40, color: SPARKLE, speed: 4, up: 5, life: 1.2, size: 1.2, gravity: 3 });
        }
        if (smiled && t >= nextTwinkle) {
          nextTwinkle = t + 0.9;
          const at = new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 5, 2 + Math.random() * 2);
          P.particles.burst(at, { count: 6, color: SPARKLE, speed: 1, up: 1, life: 0.8, size: 1, gravity: 0 });
        }
        h.lookDir(t < 2.4 ? 0 : Math.sin(t * 0.9) * 0.5, t < 2.4 ? 0.9 * rise : 0);
        fog.update(dt);
        const shake = t < 1.2 ? 0.06 : 0;
        P.camera.position.set((Math.random() - 0.5) * shake, 4.6 + (Math.random() - 0.5) * shake, 15);
        P.camera.lookAt(0, 5.2, 0);
      },
    });
  }

  // ② 검게 물들었던 제주의 보물이 하나씩 제 색으로 돌아오고 "?"가 사라짐
  {
    const P = makePanelScene(env, SKY.dusk);
    const isle = makeIsland({ radius: 7, seed: 9 });
    isle.position.set(0, -2, -8);
    P.scene.add(isle);
    const items = [
      [jejuTangerine(), -3.4, 3.9, 0],
      [jejuCamellia(), -1.1, 2.3, 1],
      [jejuTewak(), 1.2, 4.0, 0],
      [jejuHareubang(), 3.4, 2.6, 0.6],
    ].map(([item, x, y, z], i) => {
      item.root.position.set(x, y, z);
      item.blacken(1);
      P.scene.add(item.root);
      const q = questionSprite();
      q.scale.setScalar(0.8);
      P.scene.add(q);
      return { ...item, base: new THREE.Vector3(x, y, z), q, i, done: false };
    });
    P.camera.position.set(0, 3, 9.5);
    P.camera.lookAt(0, 2.8, 0);
    panels.push({
      ...P,
      update(dt, t) {
        let back = 0;
        for (const it of items) {
          const { root, base, q, i } = it;
          const k = ease.inOut(seg(t, 0.7 + i * 0.45, 1.3 + i * 0.45));
          // 돌아오면 신나서 더 크게 통통
          const hop = it.done ? Math.abs(Math.sin(t * 4 + i)) * 0.35 : 0;
          root.position.set(base.x + Math.sin(t * 0.9 + i) * 0.2, base.y + Math.sin(t * 1.7 + i * 1.3) * 0.25 + hop, base.z);
          root.rotation.y = Math.sin(t * 0.8 + i) * 0.6 + (it.done ? Math.sin(t * 3 + i) * 0.3 : 0);
          root.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.12;
          it.blacken(1 - k);
          back += k / items.length;
          const gone = ease.inOut(seg(t, 0.5 + i * 0.45, 0.8 + i * 0.45));
          q.scale.setScalar(Math.max(0.001, 0.8 * (1 - gone)));
          q.position.copy(root.position).add(it.center);
          if (k >= 1 && !it.done) {
            it.done = true;
            sfx.tick();
            P.particles.burst(root.position.clone().add(it.center), { count: 28, color: SPARKLE, speed: 4, up: 3, life: 0.9, size: 1.1, gravity: 2 });
          }
        }
        P.lerpBg(SKY.dusk, SKY.calm, back);
      },
    });
  }

  // ③ 도망갔던 친구 귤봇들이 마을로 돌아와 펄쩍펄쩍 만세(뒤에는 웃는 한라산)
  {
    const P = makePanelScene(env, SKY.calm);
    const ground = mesh(new THREE.PlaneGeometry(80, 40), toy(0x7ccd5a));
    ground.rotation.x = -Math.PI / 2;
    P.scene.add(ground);
    const path = mesh(new THREE.PlaneGeometry(9, 40), toy(0xf2dcae));
    path.rotation.x = -Math.PI / 2;
    path.position.set(0.3, 0.01, -6);
    P.scene.add(path);
    for (const [x, z, s] of [[-7, -4, 1.1], [-6.5, -10, 1], [7, -5, 1.15], [6.8, -11, 0.9], [-7.5, 1, 1], [7.5, 0.5, 1.05]]) P.scene.add(house(x, z, s));
    const h = createHallasan({ anger: 0 });
    h.root.scale.setScalar(0.62);
    h.root.position.set(3, 0, -40);
    P.scene.add(h.root);
    const accents = [0x4fc3f7, 0xffd23f, 0x8bc34a, 0xff6f91, 0xb388ff];
    const LANES = [-2.6, 1.8, -0.6, 3.2, 0.6];
    const STOP = [1.4, 2.2, 2.8, 0.6, -0.2];
    const friends = accents.map((c, i) => {
      const f = createHero({ accent: c });
      f.root.rotation.y = Math.PI;
      f.lane = LANES[i];
      f.delay = i * 0.35;
      f.speed = 5 + (i % 3) * 0.6;
      f.stop = STOP[i];
      f.root.position.set(f.lane, 0, -14);
      f.root.visible = false;
      f.run(true);
      f.cheer = false;
      P.scene.add(f.root);
      return f;
    });
    let nextConfetti = 0;
    P.camera.position.set(0.3, 2.6, 7.5);
    P.camera.lookAt(0.3, 2.4, -4);
    panels.push({
      ...P,
      update(dt, t) {
        h.update(dt, t);
        h.lookDir(Math.sin(t * 0.7) * 0.4, -0.2);
        let anyCheer = false;
        for (const [i, f] of friends.entries()) {
          if (t < f.delay) { f.root.visible = false; continue; }
          f.root.visible = true;
          const k = t - f.delay;
          const z = Math.min(f.stop, -14 + k * f.speed);
          if (z >= f.stop && !f.cheer) {
            f.cheer = true;
            f.run(false);
            f.armsUp(1);
            if (i === 0) sfx.win();
          }
          // 도착하면 제자리에서 펄쩍펄쩍
          const jump = f.cheer ? Math.abs(Math.sin(t * 5 + i * 1.3)) * 0.6 : 0;
          f.root.position.set(f.lane, jump, z);
          f.root.rotation.y = Math.PI + (f.cheer ? Math.sin(t * 3 + i) * 0.3 : 0);
          f.update(dt, t + i);
          if (!f.cheer && Math.random() < dt * 6) P.particles.burst(f.root.position, { count: 1, color: [0xc8b08a, 0xa89070], speed: 0.6, up: 0.8, life: 0.5, size: 0.9 });
          anyCheer ||= f.cheer;
        }
        // 꽃가루
        if (anyCheer && t >= nextConfetti) {
          nextConfetti = t + 0.35;
          const at = new THREE.Vector3((Math.random() - 0.5) * 7, 4 + Math.random() * 1.5, -2 - Math.random() * 3);
          P.particles.burst(at, { count: 14, color: CONFETTI, speed: 2.5, up: 2, life: 1.4, size: 0.9, gravity: 3 });
        }
      },
    });
  }

  // ④ 주인공 귤봇이 웃는 한라산 앞에서 신나게 손 흔들고 「끝」
  {
    const P = makePanelScene(env, SKY.calm);
    P.scene.add(makeIsland({ radius: 13, seed: 7 }));
    const glow = glowSprite();
    glow.scale.set(26, 26, 1);
    glow.position.set(0, 5, -8);
    P.scene.add(glow);
    const h = createHallasan({ anger: 0 });
    h.root.scale.setScalar(0.35);
    P.scene.add(h.root);
    const hero = createHero();
    hero.root.position.set(-1.3, 0.2, 10.5);
    hero.root.rotation.y = Math.PI;
    P.scene.add(hero.root);
    const end = endSprite();
    end.position.set(2.1, 3.1, 9);
    end.scale.setScalar(0.001);
    P.scene.add(end);
    let nextFire = 0.6;
    let shown = false;
    P.camera.position.set(0, 1.6, 15);
    P.camera.lookAt(0, 2.6, 0);
    panels.push({
      ...P,
      update(dt, t) {
        h.update(dt, t);
        h.lookDir(0, -0.4);
        // 신나게 두 팔을 흔들며 몸을 좌우로
        hero.armsUp(0.6 + 0.4 * Math.sin(t * 9));
        hero.root.rotation.z = Math.sin(t * 4.5) * 0.12;
        hero.root.position.y = 0.2 + Math.abs(Math.sin(t * 4.5)) * 0.15;
        hero.lookAt(P.camera.position);
        hero.update(dt, t);
        // 한라산 위로 불꽃놀이
        if (t >= nextFire) {
          nextFire = t + 0.7 + Math.random() * 0.4;
          const at = new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3.5), 5.5 + Math.random() * 2.5, -1 + Math.random() * 2);
          P.particles.burst(at, { count: 36, color: [CONFETTI[Math.floor(Math.random() * CONFETTI.length)], 0xffffff], speed: 5, up: 1, life: 1.1, size: 1.2, gravity: 2 });
          sfx.tick();
        }
        // 「끝」이 톡 튀어나옴
        const pop = ease.back(seg(t, 1.6, 2.1));
        end.scale.setScalar(Math.max(0.001, pop * 1.3));
        end.material.rotation = Math.sin(t * 2) * 0.08;
        if (!shown && pop > 0) {
          shown = true;
          sfx.win();
        }
      },
    });
  }

  for (const p of panels) lowPoly(p.scene);
  return panels;
}

// ── 만화 페이지 합성 ────────────────────────────────
function polyGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
function setQuad(geo, pts, bbox) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  pts.forEach(([x, y], i) => {
    pos.setXYZ(i, x, -y, 0);
    if (bbox) uv.setXY(i, (x - bbox.x) / bbox.w, 1 - (y - bbox.y) / bbox.h);
  });
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeBoundingSphere();
}
// 볼록 다각형을 바깥으로 d 만큼 부풀림(시계 방향, y 아래)
function offsetPoly(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const e1 = [p[0] - a[0], p[1] - a[1]];
    const e2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = Math.hypot(...e1);
    const l2 = Math.hypot(...e2);
    const n1 = [e1[1] / l1, -e1[0] / l1];
    const n2 = [e2[1] / l2, -e2[0] / l2];
    const m = [n1[0] + n2[0], n1[1] + n2[1]];
    const ml = Math.hypot(...m);
    const k = d / Math.max(0.3, (m[0] / ml) * n1[0] + (m[1] / ml) * n1[1]);
    return [p[0] + (m[0] / ml) * k, p[1] + (m[1] / ml) * k];
  });
}

// ending: true 면 엔딩 만화(4칸), 아니면 오프닝 만화(5칸)
export function playCutscene(stage, { onDone, ending = false } = {}) {
  const { world } = stage;
  const renderer = world.renderer;
  const panels = ending ? buildEndingPanels(world.scene.environment) : buildPanels(world.scene.environment);
  const SHAPES = ending ? END_PANELS : PANELS;
  const DUR = ending ? END_DURATION : DURATION;
  const lowEnd = world.low;

  // 합성용 장면(화면 픽셀 좌표, y 는 위로 → 점은 -y 로 넣음)
  // 모두 transparent 로 두어 renderOrder 순서대로 그려지게 합니다.
  const comp = new THREE.Scene();
  const compCam = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
  const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const backdrop = new THREE.Mesh(polyGeometry(), flat(0xffffff)); // 만화가 나오는 동안 뒤는 흰 배경
  const pageBorder = new THREE.Mesh(polyGeometry(), flat(0x1a1420));
  const PAPER = 0xfff3c8; // 연한 노란 만화 종이
  const page = new THREE.Mesh(polyGeometry(), flat(PAPER));
  const whole = new THREE.Mesh(polyGeometry(), flat(0x1a1420)); // 갈라지기 전의 큰 네모 테두리
  const wholeIn = new THREE.Mesh(polyGeometry(), flat(PAPER));
  [backdrop, pageBorder, page, whole, wholeIn].forEach((m, i) => { m.renderOrder = i; m.frustumCulled = false; comp.add(m); });
  const views = panels.map((p, i) => {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lowEnd ? 0 : 4 });
    const outline = new THREE.Mesh(polyGeometry(), flat(0x1a1420));
    const fill = new THREE.Mesh(polyGeometry(), new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    outline.renderOrder = 10 + i * 2;
    fill.renderOrder = 11 + i * 2;
    outline.frustumCulled = fill.frustumCulled = false;
    comp.add(outline, fill);
    return { rt, outline, fill, bbox: { x: 0, y: 0, w: 1, h: 1 } };
  });

  // DOM: 말풍선(설명), 외침, 버튼
  const root = document.createElement('div');
  root.className = 'comic';
  root.innerHTML = `
    <div class="comic-fx"><div class="fx-speed"></div><div class="fx-flash"></div></div>
    <button class="comic-skip" type="button">건너뛰기 ▶▶</button>
    <button class="comic-go primary" type="button">${ending ? '돌아가기 ▶' : '모험 시작! ▶'}</button>`;
  document.body.appendChild(root);
  const goBtn = root.querySelector('.comic-go');
  const fxEl = root.querySelector('.comic-fx');
  const fxSpeed = root.querySelector('.fx-speed');
  const fxFlash = root.querySelector('.fx-flash');
  const ndc = new THREE.Vector3();

  let t = 0; // 전체 시간
  const SPLIT = 0.9; // 큰 네모가 5칸으로 갈라지는 시간
  let cur = -1; // 지금 재생 중인 칸
  const startedAt = []; // 칸별 시작 시간
  let running = true;
  let finished = false;

  function advance() {
    if (!running) return;
    if (cur < 0) return;
    if (t - startedAt[cur] < 0.4) return;
    if (cur < panels.length - 1) start(cur + 1);
    else if (t - startedAt[cur] > 2.4) finish();
  }
  function start(i) {
    cur = i;
    startedAt[i] = t;
    sfx.whoosh();
  }
  function finish() {
    if (finished) return;
    finished = true;
    running = false;
    root.classList.add('out');
    stage.setRender(null);
    setTimeout(() => root.remove(), 300);
    for (const v of views) v.rt.dispose();
    onDone?.();
  }
  root.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    advance();
  });
  root.querySelector('.comic-skip').addEventListener('click', finish);
  goBtn.addEventListener('click', finish);
  stage.input.onAction((a) => {
    if (!running) return;
    if (a === 'jump' || a === 'confirm' || a === 'punch') advance();
    if (a === 'pause') finish();
  });

  // 페이지 배치(화면 크기에 맞춤)
  function layout() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const aspect = W >= H ? 1.5 : 0.72;
    let pw = Math.min(W * 0.94, (H - 40) * aspect);
    let ph = pw / aspect;
    if (ph > H - 40) { ph = H - 40; pw = ph * aspect; }
    const px = (W - pw) / 2;
    const py = (H - ph) / 2;
    return { W, H, px, py, pw, ph };
  }

  function draw(dt) {
    if (!running) return;
    t += dt;
    if (cur < 0 && t >= SPLIT) start(0);
    if (cur >= 0 && cur < panels.length - 1 && t - startedAt[cur] >= DUR[cur]) start(cur + 1);
    const last = cur === panels.length - 1;
    if (last && t - startedAt[cur] > DUR[cur]) goBtn.classList.add('show');

    const L = layout();
    compCam.left = 0; compCam.right = L.W; compCam.top = 0; compCam.bottom = -L.H;
    compCam.updateProjectionMatrix();
    setQuad(backdrop.geometry, [[0, 0], [L.W, 0], [L.W, L.H], [0, L.H]]);
    const pg = [[L.px - 12, L.py - 12], [L.px + L.pw + 12, L.py - 12], [L.px + L.pw + 12, L.py + L.ph + 12], [L.px - 12, L.py + L.ph + 12]];
    // 갈라지기 전 큰 네모: 처음에 커지며 나타났다가 칸 테두리가 생기며 사라짐
    const appear = ease.back(seg(t, 0, 0.35));
    const cx = L.px + L.pw / 2;
    const cy = L.py + L.ph / 2;
    const scaleAbout = (pts, s) => pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]);
    const big = [[L.px, L.py], [L.px + L.pw, L.py], [L.px + L.pw, L.py + L.ph], [L.px, L.py + L.ph]];
    setQuad(page.geometry, scaleAbout(pg, appear));
    setQuad(pageBorder.geometry, scaleAbout(offsetPoly(pg, 4), appear));
    const wholeOn = t < SPLIT - 0.25;
    whole.visible = wholeIn.visible = wholeOn;
    if (wholeOn) {
      setQuad(whole.geometry, scaleAbout(offsetPoly(big, BORDER), appear));
      setQuad(wholeIn.geometry, scaleAbout(big, appear));
    }

    const pr = Math.min(renderer.getPixelRatio(), lowEnd ? 1 : 1.5);
    panels.forEach((p, i) => {
      const v = views[i];
      // 갈라짐: 칸 테두리가 차례로 생김
      const split = ease.back(seg(t, 0.35 + i * 0.07, 0.6 + i * 0.07));
      const shown = split > 0;
      v.outline.visible = v.fill.visible = shown;
      if (!shown) return;
      const pts = SHAPES[i].map(([x, y]) => [L.px + x * L.pw, L.py + y * L.ph]);
      const xs = pts.map((q) => q[0]);
      const ys = pts.map((q) => q[1]);
      v.bbox.x = Math.min(...xs);
      v.bbox.y = Math.min(...ys);
      v.bbox.w = Math.max(...xs) - v.bbox.x;
      v.bbox.h = Math.max(...ys) - v.bbox.y;
      // 칸이 시작될 때 톡 튀어나오는 느낌
      const active = cur >= i;
      const pop = active ? ease.back(seg(t, startedAt[i], startedAt[i] + 0.35)) : 1;
      const pcx = xs.reduce((a, b) => a + b) / 4;
      const pcy = ys.reduce((a, b) => a + b) / 4;
      const s = (0.9 + 0.1 * split) * (active ? 0.92 + 0.08 * pop : 1);
      const sp = pts.map(([x, y]) => [pcx + (x - pcx) * s, pcy + (y - pcy) * s]);
      setQuad(v.outline.geometry, offsetPoly(sp, BORDER));
      setQuad(v.fill.geometry, sp, v.bbox);
      if (active) {
        const w = Math.max(4, Math.round(v.bbox.w * pr));
        const h = Math.max(4, Math.round(v.bbox.h * pr));
        if (v.rt.width !== w || v.rt.height !== h) v.rt.setSize(w, h);
        p.camera.aspect = v.bbox.w / v.bbox.h;
        p.camera.updateProjectionMatrix();
        p.update(dt, t - startedAt[i]);
        p.particles.update(dt);
        renderer.setRenderTarget(v.rt);
        renderer.render(p.scene, p.camera);
        renderer.setRenderTarget(null);
        if (v.fill.material.map !== v.rt.texture) {
          v.fill.material.map = v.rt.texture;
          v.fill.material.color.set(0xffffff);
          v.fill.material.needsUpdate = true;
        }
      }
      // 마지막 칸의 2D 효과: 칸 모양으로 잘라 집중선·번쩍임을 겹침
      if (i === SHAPES.length - 1 && p.fx) {
        fxEl.style.clipPath = `polygon(${sp.map(([x, y]) => `${x}px ${y}px`).join(',')})`;
        ndc.copy(p.fx.focus).project(p.camera);
        const fx = v.bbox.x + ((ndc.x + 1) / 2) * v.bbox.w;
        const fy = v.bbox.y + ((1 - ndc.y) / 2) * v.bbox.h;
        fxSpeed.style.setProperty('--fx', `${fx}px`);
        fxSpeed.style.setProperty('--fy', `${fy}px`);
        fxSpeed.style.opacity = active ? p.fx.speed : 0;
        fxFlash.style.opacity = active ? p.fx.flash : 0;
      }
    });
    renderer.render(comp, compCam);
  }

  stage.setRender((dt) => draw(dt));
  return { finish };
}
