import * as THREE from 'three';
import { toy, mesh } from './engine/materials.js';

// 주인공 "귤봇": 네모난 블록으로 만든 작은 장난감 로봇. 제주 표시는
//   - 머리 위 감귤 꼭지 + 잎 안테나
//   - 등에 멘 주황색 테왁(해녀 부표) 배낭
//   - 감귤빛 눈
// 키 약 1.3m. 발이 원점(y=0), 앞쪽이 -z.
//   const hero = createHero(); scene.add(hero.root);
//   hero.update(dt, t)          // 숨쉬기·안테나 흔들림
//   hero.startle()              // 깜짝 놀라 팔을 듦
//   hero.lookAt(worldPos)       // 고개를 그쪽으로
//   hero.armsUp(1)              // 두 팔 번쩍(만세) 유지, 0 이면 내림
//   hero.run(true)              // 허둥지둥 달리기 모션
//   hero.land(1)                // 슈퍼히어로 착지 자세(웅크리고 한 주먹은 땅에), 0 이면 일어섬
//   createHero({ accent: 0x4fc3f7 }) // 귀·신발·배낭 색을 바꾼 친구 귤봇

export function createHero({ accent = 0xff8a1f } = {}) {
  const root = new THREE.Group();
  const white = toy(0xf6f7fa);
  const orange = toy(accent);
  const dark = toy(0x1e2236);
  const leafMat = toy(0x4cc24a);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff9a1f, emissiveIntensity: 2.2, flatShading: true });
  const box = (w, h, d, mat, x = 0, y = 0, z = 0, cast = true) => {
    const m = mesh(new THREE.BoxGeometry(w, h, d), mat, { cast });
    m.position.set(x, y, z);
    return m;
  };

  const body = new THREE.Group();
  root.add(body);

  // 몸통(블록) + 주황 벨트
  body.add(box(0.5, 0.42, 0.4, white, 0, 0.54, 0));
  body.add(box(0.53, 0.07, 0.43, orange, 0, 0.36, 0));

  // 머리(크게, 네모)
  const head = new THREE.Group();
  head.position.y = 1.0;
  body.add(head);
  head.add(box(0.8, 0.66, 0.72, white));
  // 얼굴 바이저(앞쪽 -z) + 감귤빛 눈
  head.add(box(0.64, 0.38, 0.06, dark, 0, -0.02, -0.37));
  for (const x of [-0.14, 0.14]) head.add(box(0.09, 0.15, 0.03, eyeMat, x, 0, -0.405, false));
  // 귀(양옆 주황 블록)
  for (const s of [-1, 1]) head.add(box(0.1, 0.24, 0.24, orange, s * 0.44, 0, 0));
  // 감귤 꼭지 + 잎 안테나
  const antenna = new THREE.Group();
  antenna.position.y = 0.33;
  head.add(antenna);
  antenna.add(box(0.07, 0.2, 0.07, toy(0x6a8a2a), 0, 0.1, 0));
  const leaf = box(0.24, 0.05, 0.13, leafMat, 0.12, 0.22, 0);
  leaf.rotation.z = 0.45;
  antenna.add(leaf);

  // 팔(어깨 축에 매달린 블록)
  const arms = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.33, 0.68, 0);
    shoulder.add(box(0.13, 0.26, 0.13, white, 0, -0.15, 0));
    shoulder.add(box(0.17, 0.15, 0.17, white, 0, -0.34, 0));
    shoulder.rotation.z = s * 0.25;
    body.add(shoulder);
    arms.push({ g: shoulder, side: s });
  }

  // 다리 + 주황 신발
  for (const s of [-1, 1]) {
    body.add(box(0.15, 0.2, 0.15, white, s * 0.13, 0.22, 0));
    body.add(box(0.2, 0.12, 0.28, orange, s * 0.13, 0.06, -0.04));
  }

  // 테왁 배낭(등 = +z 쪽): 주황 블록 + 하얀 띠
  const pack = new THREE.Group();
  pack.position.set(0, 0.56, 0.32);
  pack.add(box(0.38, 0.38, 0.22, orange));
  pack.add(box(0.4, 0.06, 0.24, white));
  pack.add(box(0.06, 0.4, 0.24, white));
  body.add(pack);

  // 발밑 네모 그림자(점프할 때 위치 감 잡기용)
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.01;
  root.add(blob);

  let startle = 0;
  let hop = 0;
  let up = 0;
  let upTarget = 0;
  let running = false;
  let landV = 0;
  let landTarget = 0;
  const lookTarget = new THREE.Vector3();
  let looking = false;
  const tmp = new THREE.Vector3();

  return {
    root,
    head,
    startle() {
      startle = 1;
      hop = 1;
    },
    armsUp(v = 1) {
      upTarget = v;
    },
    run(on = true) {
      running = on;
    },
    land(v = 1) {
      landTarget = v;
    },
    lookAt(worldPos) {
      lookTarget.copy(worldPos);
      looking = true;
    },
    update(dt, t) {
      startle = Math.max(0, startle - dt * 1.6);
      hop = Math.max(0, hop - dt * 3.2);
      // 숨쉬기 + 깜짝 점프
      up += (upTarget - up) * Math.min(1, dt * 8);
      const breathe = Math.sin(t * 2.4) * 0.015;
      const stride = running ? Math.abs(Math.sin(t * 14)) * 0.12 : 0;
      body.position.y = breathe + Math.sin(hop * Math.PI) * 0.22 + stride;
      landV += (landTarget - landV) * Math.min(1, dt * (landTarget > landV ? 30 : 3));
      body.rotation.x = (running ? -0.28 : 0) - landV * 0.55;
      body.position.y -= landV * 0.3;
      body.scale.set(1 + breathe * 0.6, 1 - breathe * 0.6, 1 + breathe * 0.6);
      // 팔: 평소엔 살랑, 놀라면 번쩍
      for (const a of arms) {
        const idle = a.side * (0.25 + Math.sin(t * 2.4 + a.side) * 0.05);
        const raise = Math.max(startle, up);
        a.g.rotation.z = THREE.MathUtils.lerp(idle, a.side * 2.6, raise) + (up > 0.5 ? Math.sin(t * 6 + a.side) * 0.08 : 0);
        a.g.rotation.x = -startle * 0.4 + (running ? Math.sin(t * 14 + a.side * 1.6) * 0.9 : 0);
        if (landV > 0.01) {
          // 오른팔: 앞으로 뻗어 주먹을 땅에 / 왼팔: 뒤로 쭉
          const fist = a.side > 0;
          a.g.rotation.x = THREE.MathUtils.lerp(a.g.rotation.x, fist ? 0.75 : -1.1, landV);
          a.g.rotation.z = THREE.MathUtils.lerp(a.g.rotation.z, fist ? 0.15 : a.side * 1.1, landV);
        }
      }
      // 안테나 잎 흔들림
      antenna.rotation.z = Math.sin(t * 5) * 0.12 + startle * Math.sin(t * 30) * 0.3;
      // 고개 돌리기
      if (looking) {
        head.getWorldPosition(tmp);
        const dx = lookTarget.x - tmp.x;
        const dy = lookTarget.y - tmp.y;
        const dz = lookTarget.z - tmp.z;
        const yaw = Math.atan2(-dx, -dz) - root.rotation.y;
        const pitch = Math.atan2(dy, Math.hypot(dx, dz));
        head.rotation.y += (THREE.MathUtils.clamp(yaw, -0.9, 0.9) - head.rotation.y) * Math.min(1, dt * 4);
        head.rotation.x += (THREE.MathUtils.clamp(pitch, -0.3, 0.6) - head.rotation.x) * Math.min(1, dt * 4);
      }
    },
  };
}
