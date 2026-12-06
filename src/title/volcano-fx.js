import * as THREE from 'three';
import { makeCloud } from '../shared/stage.js';
import { mesh } from '../shared/engine/materials.js';
import { lavaGlow } from '../shared/lava.js';
import { MOUNT_Z } from './title-scene.js';

// 화난 한라산이 쉬지 않고 하는 일: 분화구 연기, 하늘의 붉은 구름, 떠오르는 불씨, 몇 초마다 용암구 분출.
// 첫 화면(main.js)과 claude.ai 미리보기의 「화산으로 날아가기」(fly-volcano.js)가 함께 씁니다.
//   const fx = createVolcanoFx(scene, { halla, crater, particles, rnd, hero });
//   매 프레임 const highest = fx.update(dt, t, { onErupt, onLanded });   // highest: 가장 높이 뜬 용암구(없으면 null)
export function createVolcanoFx(scene, { halla, crater, particles, rnd = Math.random, hero }) {
  // ── 연기 구름 ──────────────────────────────────────
  const smoke = [];
  for (let i = 0; i < 7; i++) {
    const c = makeCloud(1.2, { color: 0x3a2a30, glow: 0xff5a2a, glowIntensity: 0.12 });
    c.userData.life = i / 7;
    c.userData.phase = i * 1.7;
    smoke.push(c);
    scene.add(c);
  }
  const skyClouds = [];
  for (let i = 0; i < 6; i++) {
    const c = makeCloud(2 + rnd() * 1.5, { color: 0x6a3a40, glow: 0xff7a4a, glowIntensity: 0.25 });
    c.position.set(-80 + i * 32, 26 + rnd() * 10, -70 - rnd() * 30);
    skyClouds.push(c);
    scene.add(c);
  }

  // ── 불씨(떠오르는 작은 불티) ────────────────────────
  const EMBERS = 140;
  const emberMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.07, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb060, toneMapped: false }),
    EMBERS,
  );
  emberMesh.frustumCulled = false;
  scene.add(emberMesh);
  const embers = Array.from({ length: EMBERS }, () => ({
    x: (rnd() - 0.5) * 50, y: rnd() * 20, z: 8 - rnd() * 40, s: 0.5 + rnd() * 1.2, v: 0.6 + rnd() * 1.4, p: rnd() * 6,
  }));
  const dummy = new THREE.Object3D();

  // ── 용암구 분출 ─────────────────────────────────────
  const balls = [];
  const ballGeo = new THREE.IcosahedronGeometry(0.85, 0); // 각진 용암 덩어리
  const ballMat = lavaGlow(3.5);
  for (let i = 0; i < 28; i++) {
    const b = mesh(ballGeo, ballMat, { cast: true });
    b.visible = false;
    b.userData = { vx: 0, vy: 0, vz: 0, alive: false };
    scene.add(b);
    balls.push(b);
  }
  let nextErupt = 1.2;

  function launch(count) {
    for (let i = 0; i < count; i++) {
      const b = balls.find((x) => !x.userData.alive);
      if (!b) return;
      b.scale.setScalar(0.45 + Math.random() * 0.6);
      b.position.copy(crater);
      b.position.x += (Math.random() - 0.5) * 3;
      const u = b.userData;
      u.vx = (Math.random() - 0.5) * 14;
      u.vy = 15 + Math.random() * 8;
      u.vz = 3 + Math.random() * 10;
      u.alive = true;
      b.visible = true;
    }
  }

  function landed(b, onLanded) {
    // 바다에 떨어진 용암구: 물보라 + 치익 수증기
    const p = b.position;
    particles.burst(p, { count: 16, color: [0xffffff, 0xbfefff, 0x5cc8ff], speed: 4, up: 9, life: 0.9, size: 1.3 });
    particles.burst(p, { count: 10, color: [0xe8e4ea, 0xc8c0c8], speed: 1.2, up: 3, life: 1.4, size: 2.2, gravity: -2 });
    particles.burst(p, { count: 4, color: [0xffa040], speed: 2, up: 3, life: 0.4, size: 1 });
    if (hero?.root.visible && p.distanceTo(hero.root.position) < 9) onLanded?.(b);
    b.userData.alive = false;
    b.visible = false;
  }

  return {
    update(dt, t, { onErupt, onLanded } = {}) {
      // 분출
      nextErupt -= dt;
      if (nextErupt <= 0) {
        nextErupt = 2.2 + Math.random() * 1.8;
        halla.erupt();
        launch(3 + ((Math.random() * 4) | 0));
        particles.burst(crater, { count: 30, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 5, up: 12, life: 1.2, size: 2, gravity: 10 });
        onErupt?.();
      }
      halla.update(dt, t);

      // 용암구 날리기
      let highest = null;
      for (const b of balls) {
        const u = b.userData;
        if (!u.alive) continue;
        u.vy -= 14 * dt;
        b.position.x += u.vx * dt;
        b.position.y += u.vy * dt;
        b.position.z += u.vz * dt;
        b.rotation.x += dt * 3;
        b.rotation.z += dt * 2;
        if (Math.random() < 0.5) particles.burst(b.position, { count: 1, color: [0xffa040, 0x6a4a4a], speed: 0.6, up: 1, life: 0.6, size: 1.2, gravity: -1 });
        if (!highest || b.position.y > highest.position.y) highest = b;
        if (b.position.y < -0.2) landed(b, onLanded);
      }

      // 연기: 분화구에서 피어올라 커지며 흩어짐
      for (const c of smoke) {
        c.userData.life += dt * 0.09;
        if (c.userData.life > 1) c.userData.life -= 1;
        const k = c.userData.life;
        c.position.set(crater.x + Math.sin(k * 5 + c.userData.phase) * 2 + k * 6, crater.y + 1 + k * 16, MOUNT_Z - 2 - k * 4);
        c.scale.setScalar(0.8 + k * 3.2);
      }
      for (const c of skyClouds) {
        c.position.x += dt * 0.8;
        if (c.position.x > 110) c.position.x = -110;
      }

      // 불씨
      for (let i = 0; i < EMBERS; i++) {
        const e = embers[i];
        e.y += e.v * dt;
        if (e.y > 22) e.y = 0;
        dummy.position.set(e.x + Math.sin(t * 0.8 + e.p) * 0.8, e.y, e.z);
        dummy.scale.setScalar(e.s * (0.6 + 0.4 * Math.sin(t * 4 + e.p)));
        dummy.updateMatrix();
        emberMesh.setMatrixAt(i, dummy.matrix);
      }
      emberMesh.instanceMatrix.needsUpdate = true;
      return highest;
    },
  };
}
