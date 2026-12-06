import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toy, mesh } from '../shared/engine/materials.js';
import { Particles } from '../shared/engine/particles.js';
import { createHero } from '../shared/hero.js';
import { sfx } from '../shared/engine/audio.js';
import { createHallasan } from './hallasan.js';
import { lowPoly } from './lowpoly.js';

// 다섯째 칸 「제주도를 지켜라」를 누르면 나오는 짧은 만화 장면(화면 전체를 덮는 만화 칸).
// 오프닝 만화 마지막 칸처럼: 주상절리 바위 위의 귤봇이 화난 한라산 쪽으로 돌아서서 웅크렸다가
// 펄쩍 뛰어 포물선을 그리며 분화구로 날아 들어감(카메라는 제자리에서 지켜봄) → 번쩍 → onDone.
//   playFlyToVolcano({ onDone: () => { location.href = '...'; } });
// 첫 화면(src/title/main.js)과 claude.ai 미리보기가 함께 씁니다.

const T = { turn: 0.35, crouch: 0.95, jump: 1.25, arrive: 3.25, end: 3.85 };
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

const CSS = `
.fly-panel { position: fixed; inset: 0; z-index: 60; background: #fff3c8; display: grid; place-items: center;
  opacity: 0; transition: opacity 0.25s; pointer-events: auto; }
.fly-panel.on { opacity: 1; }
.fly-panel canvas { position: absolute; inset: 14px; width: calc(100% - 28px); height: calc(100% - 28px);
  border: 6px solid #1a1420; border-radius: 6px; box-sizing: border-box; display: block; }
.fly-fx { position: absolute; inset: 14px; pointer-events: none; overflow: hidden; border-radius: 6px; }
.fly-speed { position: absolute; inset: -50%; opacity: 0;
  background: repeating-conic-gradient(from 0deg at var(--fx, 50%) var(--fy, 50%), rgba(255,255,255,0.0) 0deg 3deg, rgba(255,255,255,0.85) 3.6deg 4.4deg, rgba(255,255,255,0) 5deg 9deg);
  -webkit-mask: radial-gradient(circle at var(--fx, 50%) var(--fy, 50%), transparent 0 18%, #000 42%);
  mask: radial-gradient(circle at var(--fx, 50%) var(--fy, 50%), transparent 0 18%, #000 42%); }
.fly-flash { position: absolute; inset: 0; opacity: 0;
  background: radial-gradient(circle at var(--fx, 50%) var(--fy, 50%), #fff 0 20%, rgba(230, 200, 255, 0.9) 45%, rgba(150, 70, 230, 0.75)); }
`;

function sky(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function playFlyToVolcano({ onDone } = {}) {
  if (!document.getElementById('fly-volcano-css')) {
    const st = document.createElement('style');
    st.id = 'fly-volcano-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const panel = document.createElement('div');
  panel.className = 'fly-panel';
  panel.innerHTML = '<canvas></canvas><div class="fly-fx"><div class="fly-speed"></div><div class="fly-flash"></div></div>';
  document.body.appendChild(panel);
  const canvas = panel.querySelector('canvas');
  const speedEl = panel.querySelector('.fly-speed');
  const flashEl = panel.querySelector('.fly-flash');
  const fxEl = panel.querySelector('.fly-fx');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.background = sky('#5a2a8a', '#ffb07a'); // 악한 기운이 번진 보랏빛 저녁 하늘
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8dce8, 1.0));
  const sun = new THREE.DirectionalLight(0xfff0e0, 1.8);
  sun.position.set(5, 10, 8);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(42, 1.5, 0.1, 400);
  const particles = new Particles(scene, { round: true });

  // 바다와 주상절리 바위
  const sea = mesh(new THREE.PlaneGeometry(400, 400), toy(0x2aa8e0, { matte: true }), { cast: false, receive: false });
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -1.3;
  scene.add(sea);
  const basalt = toy(0x4a4e5a);
  const basaltTop = toy(0x6a6f7c);
  const hexGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
  const column = (x, z, h, r) => {
    const c = mesh(hexGeo, basalt);
    c.scale.set(r, h, r);
    c.position.set(x, h / 2 - 1.3, z);
    scene.add(c);
    const cap = mesh(hexGeo, basaltTop);
    cap.scale.set(r * 0.98, 0.06, r * 0.98);
    cap.position.set(x, h - 1.3, z);
    scene.add(cap);
  };
  for (let q = -5; q <= 5; q++) {
    for (let r = -3; r <= 1; r++) {
      const d = Math.abs(q) + Math.abs(r);
      column(q * 1.5 + (r % 2) * 0.75, r * 1.3, 1.3 - Math.min(0.9, d * 0.12), 0.86);
    }
  }
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    column(s * (5 + (i % 6) * 1.8), -8 - (i % 3) * 2.5, 2.8 + (i % 4) * 1.4, 0.85);
  }

  // 화난 한라산(멀리 오른쪽)
  const halla = createHallasan({ anger: 1, trees: false });
  halla.root.scale.setScalar(0.5);
  halla.root.position.set(9, -1.3, -46);
  scene.add(halla.root);
  halla.root.updateMatrixWorld(true);
  const crater = halla.craterTop(new THREE.Vector3());
  const target = crater.clone().add(new THREE.Vector3(0, 1.2, 0));

  // 귤봇: 처음엔 얼굴이 카메라 쪽
  const hero = createHero();
  const HERO_S = 1.5; // 조금 크게(날아가는 모습이 잘 보이게)
  hero.root.scale.setScalar(HERO_S);
  hero.root.rotation.order = 'YXZ';
  hero.root.rotation.y = Math.PI;
  scene.add(hero.root);
  const start = new THREE.Vector3(0, 0, 0);
  const curve = new THREE.QuadraticBezierCurve3(start, new THREE.Vector3(target.x * 0.3, 8, target.z * 0.3), target);
  let face = Math.atan2(-target.x, -target.z); // 산을 바라보는 방향
  if (face < 0) face += Math.PI * 2;

  // 뛰어오를 때 발밑 충격파
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xe8d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  scene.add(ring);

  lowPoly(scene); // 만화 그림체

  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 세로 화면에선 화각을 넓혀 산이 잘리지 않게
    camera.fov = camera.aspect < 1 ? 62 : 42;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const pos = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const camFollow = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const camOff = new THREE.Vector3();
  const clock = new THREE.Clock();
  let t = 0;
  let jumped = false;
  let arrived = false;
  let finished = false;
  requestAnimationFrame(() => panel.classList.add('on'));

  function frame() {
    if (finished) return;
    const dt = Math.min(clock.getDelta(), 1 / 30);
    t += dt;
    halla.update(dt, t);

    // 1) 산 쪽으로 돌아서서 웅크림
    if (!jumped) {
      const turn = easeInOut(seg(t, T.turn, T.crouch));
      hero.root.rotation.y = Math.PI + (face - Math.PI) * turn;
      hero.land(t > T.crouch - 0.15 ? 1 : 0);
      const squash = seg(t, T.crouch - 0.15, T.jump) * 0.2;
      hero.root.scale.set(HERO_S * (1 + squash * 0.5), HERO_S * (1 - squash), HERO_S * (1 + squash * 0.5));
      if (t > T.crouch && Math.random() < 0.7) particles.burst(new THREE.Vector3(0, 0.1, 0), { count: 1, color: [0xd9b3ff, 0x9a4aff, 0xfff0c0], speed: 1.5, up: 0.6, life: 0.4, size: 0.8, flat: true });
    }
    // 2) 펄쩍!
    if (!jumped && t >= T.jump) {
      jumped = true;
      hero.land(0);
      hero.startle();
      hero.armsUp(1);
      hero.root.scale.setScalar(HERO_S);
      sfx.whoosh();
      particles.burst(new THREE.Vector3(0, 0.1, 0), { count: 30, color: [0xfff0e0, 0xe8d0ff, 0xb46cff], speed: 5, up: 1, life: 0.7, size: 1.4, flat: true });
      particles.burst(new THREE.Vector3(0, 0.4, 0), { count: 16, color: [0xffd23f, 0xffffff, 0xb46cff], speed: 3, up: 5, life: 0.6, size: 1 });
    }
    if (jumped) {
      const k = seg(t, T.jump, T.jump + 0.6);
      ring.scale.setScalar(0.5 + (1 - (1 - k) ** 3) * 5);
      ringMat.opacity = 0.9 * (1 - k);
    }
    // 3) 포물선을 그리며 분화구로(카메라는 제자리, 점점 멀어짐)
    if (jumped && !arrived) {
      const u = seg(t, T.jump, T.arrive);
      const p = 1 - (1 - u) ** 2;
      curve.getPoint(p, pos);
      curve.getPoint(Math.min(1, p + 0.02), ahead);
      hero.root.position.copy(pos);
      hero.root.rotation.y = Math.atan2(-(ahead.x - pos.x), -(ahead.z - pos.z));
      hero.root.rotation.x = -1.1 * seg(u, 0, 0.15); // 슈퍼히어로처럼 몸을 앞으로
      // 멀어질수록 크게 남는 빛 꼬리(멀리서도 어디로 가는지 보이게)
      particles.burst(pos, { count: 2, color: [0xffd23f, 0xffffff, 0xd9b3ff], speed: 0.4, up: 0.3, life: 0.7, size: 0.8 + u * 2, gravity: -0.5 });
      if (u >= 1) {
        arrived = true;
        hero.root.visible = false;
        halla.erupt();
        sfx.boom();
        sfx.tick();
        particles.burst(target, { count: 46, color: [0xffffff, 0xffd23f, 0xd9b3ff, 0x9a4aff], speed: 5, up: 2, life: 1, size: 7, gravity: 0 });
      }
    }
    hero.update(dt, t);
    particles.update(dt);

    // 카메라: 처음엔 귤봇 가까이 낮은 앵글, 뛰어오르면 등 뒤에 바짝 붙어 따라가며 산이 점점 다가옴.
    // 분화구 바로 앞에서 멈춰 귤봇이 쏙 들어가는 걸 지켜봄.
    const f = easeInOut(seg(t, T.jump, T.jump + 0.5));
    if (jumped) curve.getPoint(Math.min(1 - (1 - seg(t, T.jump, T.arrive)) ** 2, 0.8), camFollow);
    else camFollow.copy(start);
    camPos.set(-0.9, 1.2, 4.2).lerp(camOff.copy(camFollow).add(new THREE.Vector3(1.1, 1.0, 3.6)), f);
    camLook.set(0.8, 1.5, -6).lerp(camOff.copy(camFollow).lerp(target, 0.2), f);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    // 2D 효과: 집중선은 날아가는 귤봇에, 번쩍임은 분화구에
    const focus = arrived ? target : hero.root.position;
    ndc.copy(focus).project(camera);
    fxEl.style.setProperty('--fx', `${((ndc.x + 1) / 2) * 100}%`);
    fxEl.style.setProperty('--fy', `${((1 - ndc.y) / 2) * 100}%`);
    speedEl.style.opacity = String(jumped && !arrived ? 0.75 : arrived ? Math.max(0, 0.75 - (t - T.arrive) * 3) : 0);
    flashEl.style.opacity = String(arrived ? Math.min(1, (t - T.arrive) * 5) : 0);

    renderer.render(scene, camera);
    if (t >= T.end) {
      finished = true;
      window.removeEventListener('resize', resize);
      onDone?.();
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
