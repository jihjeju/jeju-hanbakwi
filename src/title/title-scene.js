import * as THREE from 'three';
import { makeSea } from '../shared/stage.js';
import { toy, mesh } from '../shared/engine/materials.js';
import { createHallasan } from './hallasan.js';
import { createHero } from '../shared/hero.js';

// 첫 화면·보스 고르기 뒤의 3D 장면 중 움직이지 않는 부분: 제주 바다, 화난 한라산, 주상절리 바위, 주인공 귤봇.
// 첫 화면(main.js)과 claude.ai 미리보기의 「화산으로 날아가기」(fly-volcano.js)가 함께 씁니다.
export const MOUNT_Z = -42;
export const HERO_POS = new THREE.Vector3(-2.3, 1.2, 4.2); // 주인공이 선 바위 위

export function buildTitleScene(scene) {
  // ── 제주 바다 ──────────────────────────────────────
  const sea = makeSea({ size: 320, seg: 90, color: 0x12b0e0, emissive: 0x0a5a8a, y: -0.4, amp: 0.22 }); // 붉은 노을빛에 묻히지 않게 살짝 자체 발광
  scene.add(sea);

  // ── 화난 한라산 ────────────────────────────────────
  const halla = createHallasan({ anger: 1 });
  halla.root.position.set(0, 0, MOUNT_Z);
  scene.add(halla.root);

  // ── 주상절리 바위 기둥(육각) ─────────────────────────
  const basalt = toy(0x2e2a33, { flat: true, rough: 0.45, clearcoat: 0.5 });
  const basaltTop = toy(0x45404c, { flat: true, rough: 0.5, clearcoat: 0.4 });
  const hexGeo = new THREE.CylinderGeometry(0.98, 0.98, 1, 6);
  function column(x, z, h, r = 0.9) {
    const c = mesh(hexGeo, basalt, { receive: true });
    c.scale.set(r, h, r);
    c.position.set(x, h / 2 - 0.6, z);
    scene.add(c);
    const cap = mesh(hexGeo, basaltTop, { receive: true });
    cap.scale.set(r * 0.98, 0.08, r * 0.98);
    cap.position.set(x, h - 0.6, z);
    scene.add(cap);
  }
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // 주인공이 선 바위: 높이가 비슷한 육각 기둥을 벌집처럼
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 2) continue;
      const edge = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 2;
      column(HERO_POS.x + 1.7 * (q + r / 2), HERO_POS.z + 1.47 * r, 1.8 - (edge ? Math.round(rnd() * 2) * 0.25 : 0), 1);
    }
  }
  // 양옆 높은 기둥 숲(화면 테두리)
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (9 + rnd() * 9);
    const z = -2 - rnd() * 22;
    column(x, z, 2 + rnd() * 7, 0.8 + rnd() * 0.5);
  }
  // 용암 위 징검돌
  for (const [x, z] of [[1.5, -2], [3.4, -6], [1, -10.5], [4.5, -14], [-3, -12], [6, -20]]) column(x, z, 0.9 + rnd() * 0.4, 1.1);

  // ── 주인공 ─────────────────────────────────────────
  const hero = createHero();
  hero.root.position.copy(HERO_POS);
  hero.root.rotation.y = 0.12; // 산 쪽을 바라봄(카메라에는 등이 보임)
  scene.add(hero.root);
  const heroGlow = new THREE.PointLight(0x7fd0ff, 8, 10, 2); // 바다빛이 주인공을 살짝 비춤
  heroGlow.position.set(HERO_POS.x + 1, 0.5, HERO_POS.z - 2.5);
  scene.add(heroGlow);
  const CRATER_TOP = halla.craterTop();
  return { sea, halla, hero, heroGlow, CRATER_TOP, rnd };
}
