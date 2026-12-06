import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { toy, mesh } from './engine/materials.js';

// 주인공 "귤봇": Kenney "Animated Characters Protagonists"(CC0) 캐릭터에 로봇 피부를 입힌 것.
//   - 하얀 로봇 몸, 검은 바이저 얼굴, 감귤빛 눈(스스로 빛남)
//   - 머리 위 감귤 꼭지 + 잎 안테나, 등에 멘 주황 테왁 배낭
//   - 동작(서기·달리기·점프·웅크리기)은 Kenney 애니메이션 파일을 씀
// 키 약 1.3m. 발이 원점(y=0), 앞쪽이 -z.
//   const hero = createHero(); scene.add(hero.root);   // 모델은 비동기로 불러와 자동으로 붙음
//   hero.update(dt, t)          // 애니메이션 진행
//   hero.startle()              // 깜짝 놀라 펄쩍(점프 동작)
//   hero.lookAt(worldPos)       // 고개를 그쪽으로
//   hero.armsUp(1)              // 두 팔 번쩍(만세) 유지, 0 이면 내림
//   hero.run(true)              // 달리기 동작
//   hero.land(1)                // 착지 자세(웅크림), 0 이면 일어섬
//   hero.play('punch')          // 그 밖의 Kenney 동작 한 번(punch, kick, attack, shoot, death, walk)
//   createHero({ accent: 0x4fc3f7 }) // 귀·신발·벨트·배낭 색을 바꾼 친구 귤봇

const HEIGHT = 1.3;
const MODEL_HEIGHT = 3.58; // character-small.glb 의 원래 키
const SCALE = HEIGHT / MODEL_HEIGHT;

// public/models 위치: 개발 서버에선 /models/, 빌드 후엔 assets/ 옆의 models/
const BASE = new URL(import.meta.env?.DEV ? '/models/kenney-protagonists/' : '../models/kenney-protagonists/', import.meta.url);
const loader = new GLTFLoader();
const files = new Map();
function load(path) {
  if (!files.has(path)) files.set(path, loader.loadAsync(new URL(path, BASE).href));
  return files.get(path);
}
const clips = new Map();
function loadClip(name) {
  if (!clips.has(name)) {
    clips.set(name, load(`animations/${name}.glb`).then((g) => {
      const clip = g.animations.find((a) => !a.name.startsWith('0.')) ?? g.animations[0];
      clip.name = name;
      return clip;
    }));
  }
  return clips.get(name);
}
const BASE_CLIPS = ['idle', 'run', 'jump', 'crouch'];
// 게임 시작 전에 미리 불러 두고 싶을 때
export function preloadHero(names = BASE_CLIPS) {
  return Promise.all([load('characters/character-small.glb'), ...names.map(loadClip)]);
}

// ── 로봇 피부(캔버스로 그림). Kenney 피부 그림과 같은 배치(1024 기준 좌표). ─────────
const skins = new Map();
function robotSkin(accent) {
  if (skins.has(accent)) return skins.get(accent);
  const S = 512;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.scale(S / 1024, S / 1024);
    return [c, g];
  };
  const acc = `#${new THREE.Color(accent).getHexString()}`;
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const [c, g] = make();
  g.fillStyle = '#f3f4f8';
  g.fillRect(0, 0, 1024, 1024);
  // 머리: 하얀 로봇 머리 + 검은 바이저 + 감귤빛 눈 + 주황 귀
  g.fillStyle = '#e6e8f0';
  g.fillRect(230, 300, 180, 190); // 목
  g.fillStyle = '#1c2034';
  rr(g, 214, 160, 212, 136, 58);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  rr(g, 236, 172, 120, 26, 13);
  g.fillStyle = '#ffb347';
  rr(g, 266, 204, 30, 52, 15);
  rr(g, 344, 204, 30, 52, 15);
  g.fillStyle = acc;
  for (const x of [190, 448]) { g.beginPath(); g.arc(x, 238, 36, 0, Math.PI * 2); g.fill(); }
  // 몸통: 가슴의 감귤 무늬 + 벨트
  g.beginPath(); g.arc(320, 720, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3fae4a';
  g.beginPath(); g.ellipse(340, 668, 22, 10, -0.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = acc;
  g.fillRect(0, 955, 611, 50);
  // 신발
  g.fillRect(639, 134, 185, 390);
  // 손·다리
  g.fillStyle = '#e4e6ee';
  g.fillRect(824, 134, 200, 390);
  g.fillRect(611, 764, 413, 260);
  // 관절
  g.fillStyle = '#d4d7e2';
  rr(g, 776, 630, 84, 80, 18);
  rr(g, 894, 644, 82, 78, 18);
  g.fillRect(611, 890, 413, 14);
  const map = new THREE.CanvasTexture(c);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  // 빛나는 눈(나머지는 검정)
  const [ce, ge] = make();
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, 1024, 1024);
  ge.fillStyle = '#ff9a1f';
  rr(ge, 266, 204, 30, 52, 15);
  rr(ge, 344, 204, 30, 52, 15);
  const glow = new THREE.CanvasTexture(ce);
  glow.flipY = false;
  glow.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 2, roughness: 0.55, metalness: 0, side: THREE.DoubleSide,
  });
  skins.set(accent, mat);
  return mat;
}

// 감귤 꼭지 + 잎 안테나, 테왁 배낭(모델 원래 크기 기준)
function antenna() {
  const g = new THREE.Group();
  const stem = mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 8), toy(0x5a7a2a));
  stem.position.y = 0.25;
  const leaf = mesh(new THREE.SphereGeometry(0.34, 10, 6), toy(0x3fae4a));
  leaf.scale.set(1, 0.24, 0.55);
  leaf.position.set(0.28, 0.5, 0);
  leaf.rotation.z = 0.45;
  g.add(stem, leaf);
  return g;
}
function tewak(accent) {
  const g = new THREE.Group();
  const buoy = mesh(new THREE.IcosahedronGeometry(0.42, 1), toy(accent));
  const band = mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16), toy(0xffffff));
  band.rotation.y = Math.PI / 2;
  const band2 = mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 16), toy(0xffffff));
  band2.rotation.x = Math.PI / 2;
  g.add(buoy, band, band2);
  return g;
}

export function createHero({ accent = 0xff8a1f } = {}) {
  const root = new THREE.Group();
  // Kenney 모델은 +z 가 앞이라 반 바퀴 돌려 -z 가 앞이 되게
  const holder = new THREE.Group();
  holder.rotation.y = Math.PI;
  root.add(holder);
  const placeholder = new THREE.Group(); // 불러오기 전 head 자리

  // 발밑 둥근 그림자(점프할 때 위치 감 잡기용)
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.01;
  root.add(blob);

  let mixer = null;
  const actions = {};
  let current = null;
  let bones = null;
  let running = false;
  let up = 0;
  let upTarget = 0;
  let landTarget = 0;
  let jumpLeft = 0;
  let oneShot = null;
  let oneShotLeft = 0;
  const lookTarget = new THREE.Vector3();
  let looking = false;
  let yaw = 0;
  let pitch = 0;
  const tmp = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const qp = new THREE.Quaternion();
  const axisW = new THREE.Vector3();
  // 뼈를 월드 기준 축(axis)으로 angle 만큼 더 돌림(애니메이션 자세 위에 더하기)
  function turnBone(bone, axis, angle) {
    bone.parent.getWorldQuaternion(qp).invert();
    axisW.copy(axis).applyQuaternion(qp);
    bone.quaternion.premultiply(q.setFromAxisAngle(axisW, angle));
  }
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const rq = new THREE.Quaternion();

  function fadeTo(name, dur = 0.18) {
    const a = actions[name];
    if (!a || current === a) return;
    a.reset().fadeIn(dur).play();
    if (current) current.fadeOut(dur);
    current = a;
  }

  preloadHero().then(([gltf, ...base]) => {
    const model = SkeletonUtils.clone(gltf.scene);
    model.scale.setScalar(SCALE);
    const mat = robotSkin(accent);
    model.traverse((o) => {
      if (o.isMesh) {
        o.material = mat;
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    bones = {
      head: model.getObjectByName('Head'),
      chest: model.getObjectByName('UpperChest'),
      armL: model.getObjectByName('LeftArm'),
      armR: model.getObjectByName('RightArm'),
    };
    holder.add(model);
    model.updateMatrixWorld(true);
    // 장식은 뼈에 붙임. 뼈의 크기(scale)를 되돌려 모델 원래 크기 기준으로 맞춤.
    const attach = (bone, obj, offset) => {
      const s = new THREE.Vector3();
      bone.getWorldScale(s);
      s.divideScalar(SCALE * root.scale.x || 1);
      obj.scale.set(1 / s.x, 1 / s.y, 1 / s.z);
      obj.position.set(offset.x / s.x, offset.y / s.y, offset.z / s.z);
      bone.add(obj);
    };
    attach(bones.head, antenna(), new THREE.Vector3(0, 1.45, 0));
    attach(bones.chest, tewak(accent), new THREE.Vector3(0, 0.2, -0.62));
    mixer = new THREE.AnimationMixer(model);
    for (const clip of base) actions[clip.name] = mixer.clipAction(clip);
    for (const n of ['jump', 'crouch']) {
      actions[n].setLoop(THREE.LoopOnce, 1);
      actions[n].clampWhenFinished = true;
    }
    fadeTo('idle', 0);
  });

  return {
    root,
    get head() { return bones?.head ?? placeholder; },
    // 뼈(head, chest, armL, armR). 불러오기 전엔 null. 직접 자세를 만들 때 씁니다.
    get bones() { return bones; },
    startle() {
      if (!actions.jump) return;
      jumpLeft = actions.jump.getClip().duration * 0.9;
      current = null;
      fadeTo('jump', 0.08);
    },
    armsUp(v = 1) { upTarget = v; },
    run(on = true) { running = on; },
    land(v = 1) { landTarget = v; },
    play(name) {
      loadClip(name).then((clip) => {
        if (!mixer) return;
        actions[name] ??= mixer.clipAction(clip);
        actions[name].setLoop(THREE.LoopOnce, 1);
        oneShot = name;
        oneShotLeft = clip.duration;
        current = null;
        fadeTo(name, 0.1);
      });
    },
    lookAt(worldPos) {
      lookTarget.copy(worldPos);
      looking = true;
    },
    update(dt) {
      if (!mixer) return;
      jumpLeft -= dt;
      oneShotLeft -= dt;
      let want = running ? 'run' : 'idle';
      if (landTarget > 0.5) want = 'crouch';
      else if (jumpLeft > 0) want = 'jump';
      else if (oneShotLeft > 0 && oneShot) want = oneShot;
      fadeTo(want);
      mixer.update(dt);
      // 만세: 애니메이션 위에 두 팔을 위로 더 돌림
      up += (upTarget - up) * Math.min(1, dt * 8);
      root.getWorldQuaternion(rq);
      fwd.set(0, 0, -1).applyQuaternion(rq); // 몸 앞쪽
      right.set(1, 0, 0).applyQuaternion(rq); // 몸 오른쪽(화면 기준)
      if (up > 0.01) {
        // 앞쪽 축으로 팔을 옆으로 쭉 들어 올림(왼팔은 몸 왼쪽 = -right 방향)
        turnBone(bones.armL, fwd, up * ARM_UP);
        turnBone(bones.armR, fwd, -up * ARM_UP);
      }
      // 고개 돌리기(애니메이션 위에 더함)
      if (looking) {
        bones.head.getWorldPosition(tmp);
        const dx = lookTarget.x - tmp.x;
        const dy = lookTarget.y - tmp.y;
        const dz = lookTarget.z - tmp.z;
        // 몸이 보는 쪽과의 각 차이를 -π~π 로 맞춤(화면 쪽을 볼 때 ±π 사이를 오가며 고개가 휙 도는 것 막기)
        let dyaw = Math.atan2(-dx, -dz) - root.rotation.y;
        dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
        const ty = THREE.MathUtils.clamp(dyaw, -0.9, 0.9);
        const tp = THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.3, 0.6);
        yaw += (ty - yaw) * Math.min(1, dt * 4);
        pitch += (tp - pitch) * Math.min(1, dt * 4);
        turnBone(bones.head, upAxis, yaw);
        turnBone(bones.head, right, pitch);
      }
    },
  };
}
const ARM_UP = 2.5;
