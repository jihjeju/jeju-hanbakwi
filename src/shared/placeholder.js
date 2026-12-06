import * as THREE from 'three';
import { createStage, makeCloud, makeSea } from './stage.js';
import { createHud } from './hud.js';
import { toy, mesh } from './engine/materials.js';

// 아직 만들지 않은 보스 페이지가 보여 주는 임시 화면.
// 각 보스 세션에서 bosses/<보스>/main.js 를 진짜 게임으로 바꾸면 이 파일은 더 쓰이지 않습니다.
export function showPlaceholder({ mood, floor, sea = false, bossColor, bossName, place, type }) {
  const stage = createStage({ mood });
  const { scene, camera } = stage;
  const ground = mesh(new THREE.CylinderGeometry(14, 14.6, 1, 48), toy(floor, { matte: true }), { receive: true });
  ground.position.y = -0.5;
  scene.add(ground);
  const water = sea ? makeSea({ y: -1 }) : null;
  if (water) scene.add(water);
  const boss = mesh(new THREE.IcosahedronGeometry(2.6, 6), toy(bossColor));
  boss.position.y = 3;
  scene.add(boss);
  for (let i = 0; i < 6; i++) {
    const c = makeCloud(1 + Math.random());
    c.position.set(-50 + i * 20, 12 + Math.random() * 6, -40 - Math.random() * 20);
    scene.add(c);
  }
  const hud = createHud();
  hud.card({
    kicker: place,
    title: bossName,
    sub: `${type}<br/>이 보스는 준비 중이에요.`,
    buttons: [{ label: '← 보스 고르기', primary: true, onClick: () => { location.href = '../../index.html?select'; } }],
  });
  stage.loop((dt, t) => {
    water?.update(t);
    boss.rotation.y += dt * 0.6;
    boss.position.y = 3 + Math.sin(t * 2) * 0.3;
    camera.position.set(Math.sin(t * 0.1) * 20, 9, Math.cos(t * 0.1) * 20);
    camera.lookAt(0, 2, 0);
  });
}
