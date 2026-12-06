import * as THREE from 'three';
import { World } from './engine/world.js';
import { Particles } from './engine/particles.js';
import { Input } from './engine/input.js';
import { unlockAudio } from './engine/audio.js';
import { toy, mesh } from './engine/materials.js';

// 보스 페이지 하나를 띄우는 공통 뼈대: 화면·입력·효과·게임 루프.
// 사용 예)
//   const stage = createStage({ mood: MOODS.afternoon });
//   stage.loop((dt, t) => { ...게임 갱신... });
export function createStage({ mood, container = document.getElementById('app') } = {}) {
  const world = new World(container);
  if (mood) world.setMood(mood);
  world.resize();
  const particles = new Particles(world.scene);
  const input = new Input();
  input.setupTouch(document.body);
  const unlock = () => unlockAudio();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  const clock = new THREE.Clock();
  let timeScale = 1;
  let hitstop = 0;
  let shake = 0;
  let customRender = null;
  const camBase = new THREE.Vector3();

  const stage = {
    world,
    scene: world.scene,
    camera: world.camera,
    particles,
    input,
    // 짧게 멈칫하는 연출(타격감).
    hitstop(sec = 0.08) { hitstop = Math.max(hitstop, sec); },
    shake(amount = 0.4) { shake = Math.max(shake, amount); },
    setTimeScale(v) { timeScale = v; },
    // 기본 그리기(world.render) 대신 직접 그리기(예: 만화 컷씬의 칸별 화면). null 이면 원래대로.
    setRender(fn) { customRender = fn; },
    loop(update) {
      const frame = () => {
        input.poll();
        const raw = Math.min(clock.getDelta(), 1 / 30);
        let dt = raw * timeScale;
        if (hitstop > 0) { hitstop -= raw; dt = 0; }
        const t = clock.elapsedTime;
        update(dt, t, raw);
        particles.update(dt);
        // 카메라 흔들기: 갱신이 정한 위치를 기준으로 잠깐 흔들고 되돌립니다.
        camBase.copy(world.camera.position);
        if (shake > 0) {
          world.camera.position.x += (Math.random() - 0.5) * shake;
          world.camera.position.y += (Math.random() - 0.5) * shake;
          shake = Math.max(0, shake - raw * 2.5);
        }
        if (customRender) customRender(dt, t, raw);
        else world.render();
        world.camera.position.copy(camBase);
        input.endFrame();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
  };
  return stage;
}

// 하늘 분위기 모음. Summer Afternoon 처럼 따뜻한 오후 햇살을 기본으로.
export const MOODS = {
  afternoon: {
    top: 0x4fa3e0, horizon: 0xffe6c4, bottom: 0x9fd6f0, sun: [0.6, 0.45, 0.35],
    sunColor: 0xffe0b0, sunIntensity: 2.7, hemiSky: 0xcfe8ff, hemiGround: 0x7a6a45, fog: [60, 220],
  },
  sea: {
    top: 0x2f8fd8, horizon: 0xd8f4ff, bottom: 0x2bb6c9, sun: [-0.4, 0.6, 0.5],
    sunColor: 0xfff1d6, sunIntensity: 2.8, hemiSky: 0xd6f3ff, hemiGround: 0x2a6f7a, fog: [50, 200],
  },
  sunset: {
    top: 0x4b3a78, horizon: 0xff9a5a, bottom: 0x5a2a3a, sun: [0.8, 0.12, -0.3],
    sunColor: 0xffa060, sunIntensity: 2.6, hemiSky: 0xffc2a0, hemiGround: 0x40202a, fog: [40, 160],
    exposure: 1.1,
  },
  // 화난 한라산: 용광로 분위기를 파스텔로. 보랏빛 하늘 → 복숭아빛 지평선, 옅은 그림자.
  volcano: {
    top: 0x6e58b0, horizon: 0xffb08a, bottom: 0xe08a9a, sun: [-0.5, 0.45, -0.6],
    sunColor: 0xffc8a0, sunIntensity: 2.3, hemiSky: 0xffd8d0, hemiGround: 0x9a6a8a, hemiIntensity: 1.05,
    fog: [90, 260], exposure: 0.95, bloom: 0.35, shadow: 0.5,
  },
};

// 몽글몽글한 구름(공 몇 개를 뭉친 것).
// opts.color / opts.glow 로 연기 구름(어두운 회색 + 아래쪽 용암빛)도 만들 수 있습니다.
export function makeCloud(scale = 1, opts = {}) {
  const g = new THREE.Group();
  const mat = toy(opts.color ?? 0xffffff, {
    matte: true, rough: 1, emissive: opts.glow ?? opts.color ?? 0xffffff, emissiveIntensity: opts.glowIntensity ?? 0.35,
  });
  const blobs = [[0, 0, 0, 1.6], [1.6, -0.2, 0.3, 1.2], [-1.5, -0.3, -0.2, 1.1], [0.6, 0.7, 0, 1.0]];
  for (const [x, y, z, r] of blobs) {
    const m = mesh(new THREE.SphereGeometry(r, 24, 16), mat, { cast: false });
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

// 낮은 폴리곤 바다(출렁이는 면). update(t) 를 매 프레임 불러 주세요.
export function makeSea({ size = 400, seg = 80, color = 0x2bb6c9, y = -1.2, amp = 0.35, emissive = 0x000000 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array);
  const m = mesh(geo, toy(color, { flat: true, rough: 0.28, clearcoat: 0.5, emissive, cache: false }), { cast: false, receive: true });
  m.position.y = y;
  m.update = (t) => {
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      pos.array[i * 3 + 1] = Math.sin(x * 0.18 + t * 1.2) * amp + Math.cos(z * 0.22 + t * 0.9) * amp * 0.8;
    }
    pos.needsUpdate = true;
  };
  return m;
}
