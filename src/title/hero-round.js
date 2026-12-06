import * as THREE from 'three';
import { toy, mesh } from '../shared/engine/materials.js';

// 오프닝 만화 전용 "둥근 귤봇"(만화는 매끈한 일러스트 그림체). 첫 화면·보스는 블록 귤봇(src/shared/hero.js).
// 주인공 "귤봇": 작고 둥근 장난감 로봇. 제주 표시는
//   - 머리 위 감귤 꼭지 + 잎 안테나
//   - 등에 멘 주황색 테왁(해녀 부표) 배낭
//   - 감귤빛 눈
// 키 약 1.3m. 발이 원점(y=0), 앞쪽이 -z.
//   const hero = createRoundHero(); scene.add(hero.root);
//   hero.update(dt, t)          // 숨쉬기·안테나 흔들림
//   hero.startle()              // 깜짝 놀라 팔을 듦
//   hero.lookAt(worldPos)       // 고개를 그쪽으로
//   hero.armsUp(1)              // 두 팔 번쩍(만세) 유지, 0 이면 내림
//   hero.run(true)              // 허둥지둥 달리기 모션
//   hero.land(1)                // 슈퍼히어로 착지 자세(웅크리고 한 주먹은 땅에), 0 이면 일어섬
//   createRoundHero({ accent: 0x4fc3f7 }) // 귀·신발·배낭 색을 바꾼 친구 귤봇

export function createRoundHero({ accent = 0xff8a1f } = {}) {
  const root = new THREE.Group();
  const white = toy(0xf6f7fa, { rough: 0.25, clearcoat: 1 });
  const orange = toy(accent, { rough: 0.3, clearcoat: 1 });
  const dark = toy(0x16182a, { rough: 0.12, clearcoat: 1 });
  const leafMat = toy(0x3fae4a, { rough: 0.35 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff9a1f, emissiveIntensity: 2.2 });

  const body = new THREE.Group();
  root.add(body);

  // 몸통
  const torso = mesh(new THREE.CapsuleGeometry(0.26, 0.22, 10, 20), white);
  torso.position.y = 0.52;
  body.add(torso);
  const belt = mesh(new THREE.TorusGeometry(0.265, 0.035, 10, 32), orange);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.42;
  body.add(belt);

  // 머리(크게)
  const head = new THREE.Group();
  head.position.y = 1.0;
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.4, 40, 28), white);
  skull.scale.set(1.08, 0.95, 1);
  head.add(skull);
  // 얼굴 바이저(앞쪽 -z)
  const visor = mesh(new THREE.SphereGeometry(0.33, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), dark);
  visor.rotation.x = -Math.PI / 2;
  visor.scale.set(1.12, 0.86, 0.5);
  visor.position.set(0, -0.01, -0.21);
  head.add(visor);
  for (const x of [-0.12, 0.12]) {
    const eye = mesh(new THREE.CapsuleGeometry(0.04, 0.06, 6, 12), eyeMat, { cast: false });
    eye.position.set(x, 0.02, -0.37);
    head.add(eye);
  }
  // 귀(양옆 주황 원반)
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24), orange);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(s * 0.42, 0, 0);
    head.add(ear);
  }
  // 감귤 꼭지 + 잎 안테나
  const antenna = new THREE.Group();
  antenna.position.y = 0.36;
  head.add(antenna);
  const stem = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.2, 10), toy(0x5a7a2a));
  stem.position.y = 0.1;
  antenna.add(stem);
  const leaf = mesh(new THREE.SphereGeometry(0.13, 20, 12), leafMat);
  leaf.scale.set(1, 0.25, 0.55);
  leaf.position.set(0.1, 0.22, 0);
  leaf.rotation.z = 0.5;
  antenna.add(leaf);

  // 팔
  const arms = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.3, 0.68, 0);
    const arm = mesh(new THREE.CapsuleGeometry(0.07, 0.2, 8, 12), white);
    arm.position.y = -0.16;
    const hand = mesh(new THREE.SphereGeometry(0.1, 20, 14), white);
    hand.position.y = -0.34;
    shoulder.add(arm, hand);
    shoulder.rotation.z = s * 0.25;
    body.add(shoulder);
    arms.push({ g: shoulder, side: s });
  }

  // 다리 + 주황 신발
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CapsuleGeometry(0.08, 0.12, 8, 12), white);
    leg.position.set(s * 0.13, 0.2, 0);
    const shoe = mesh(new THREE.SphereGeometry(0.12, 20, 14), orange);
    shoe.scale.set(1, 0.6, 1.35);
    shoe.position.set(s * 0.13, 0.06, -0.03);
    body.add(leg, shoe);
  }

  // 테왁 배낭(등 = +z 쪽)
  const pack = new THREE.Group();
  pack.position.set(0, 0.58, 0.27);
  const buoy = mesh(new THREE.SphereGeometry(0.2, 32, 20), orange);
  const band = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 32), white);
  band.rotation.y = Math.PI / 2;
  const band2 = mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 32), white);
  band2.rotation.x = Math.PI / 2;
  pack.add(buoy, band, band2);
  body.add(pack);

  // 발밑 둥근 그림자(점프할 때 위치 감 잡기용)
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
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
