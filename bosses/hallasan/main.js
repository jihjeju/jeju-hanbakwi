// 「제주도를 지켜라」(한라산) — 다섯째 칸, 마지막 보스. 두 페이즈로 이루어짐.
//   1페이즈: 귤봇이 하늘에서 한라산 안(분화구 속)으로 들어가려 함 — 지금은 장면(배경)만, 게임 방식은 정하는 중
//   2페이즈: 아직 안 정함
import * as THREE from 'three';
import { createStage, makeSea } from '../../src/shared/stage.js';
import { createHud } from '../../src/shared/hud.js';
import { createCornerButtons } from '../../src/shared/corner.js';
import { createHero, preloadHero } from '../../src/shared/hero.js';
import { createHallasan } from '../../src/title/hallasan.js';
import { toy, mesh } from '../../src/shared/engine/materials.js';
import { orangeSky } from './sky.js';
import { createSmoke } from './smoke.js';

// 주황 하늘: 하늘 그림은 sky.js 가 입히고, 여기 색은 빛·안개(멀리 바다가 하늘빛에 녹아듦)
const HALLA_SKY = {
  top: 0xff7a2e, horizon: 0xff9a50, bottom: 0xd8482a, sun: [0.5, 0.55, -0.4],
  sunColor: 0xffb070, sunIntensity: 2.4, hemiSky: 0xffb080, hemiGround: 0x4a2418, hemiIntensity: 0.9,
  fog: [90, 330], exposure: 1.0, bloom: 0.45,
};
const stage = createStage({ mood: HALLA_SKY });
const { scene, camera, particles, world } = stage;
world.camera.far = 900;
world.camera.updateProjectionMatrix();
world.sky.scale.setScalar(2); // 하늘 공(반지름 300)을 넓혀 높이 날아도 바다가 하늘 밖으로 안 삐져나오게
orangeSky(world);
preloadHero();

// ── 아래: 제주 바다 · 섬 · 화난 한라산 ──
const sea = makeSea({ size: 900, seg: 70, color: 0x1a9ed0, emissive: 0x0a4a70, y: -0.6, amp: 0.3 });
scene.add(sea);
const island = mesh(new THREE.CylinderGeometry(50, 56, 4, 14), toy(0x5f9c46), { receive: true });
island.position.y = -2.2;
scene.add(island);
const beach = mesh(new THREE.CylinderGeometry(58, 62, 2, 14), toy(0xe6c98c), { receive: true });
beach.position.y = -1.6;
scene.add(beach);
const halla = createHallasan({ anger: 1 });
halla.root.scale.setScalar(1.6);
scene.add(halla.root);
const CRATER = halla.craterTop();
const smoke = createSmoke(scene, CRATER, { top: CRATER.y + 110 });

// ── 하늘의 귤봇: 분화구를 내려다보며 떠 있음 ──
const SKY_Y = CRATER.y + 36;
const SKY_Z = 64; // 한라산에서 떨어진 거리
const hero = createHero();
hero.root.position.set(0, SKY_Y, SKY_Z);
hero.root.scale.setScalar(1.4);
hero.armsUp(1);
scene.add(hero.root);

// ── 화면 ──
const hud = createHud();
const toSelect = () => { location.href = '../../index.html#select'; };
createCornerButtons({ onPause: () => {}, onHome: toSelect });
hud.card({
  kicker: '한라산 · 1페이즈',
  title: '제주도를 지켜라',
  sub: '검은 연기를 뿜는 한라산 속으로 들어가요!<br/>게임은 아직 만드는 중이에요.',
  buttons: [{ label: '← 보스 고르기', primary: true, onClick: toSelect }],
});

let nextErupt = 1;
const look = new THREE.Vector3();
stage.loop((dt, t) => {
  sea.update(t);
  // 분출: 몇 초마다 움찔 + 용암 불티
  nextErupt -= dt;
  if (nextErupt <= 0) {
    nextErupt = 2 + Math.random() * 2;
    halla.erupt();
    particles.burst(CRATER, { count: 40, color: [0xffe08a, 0xff8a2a, 0xff3a0a], speed: 7, up: 16, life: 1.4, size: 3, gravity: 12 });
  }
  halla.update(dt, t);
  smoke.update(dt, t);

  // 귤봇: 하늘에서 살랑살랑 떠서 분화구를 내려다봄(머리를 아래로 기울인 낙하 자세)
  const p = hero.root.position;
  p.set(Math.sin(t * 0.5) * 1.2, SKY_Y + Math.sin(t * 1.3) * 0.6, SKY_Z);
  hero.root.rotation.set(-0.75, Math.sin(t * 0.7) * 0.08, Math.sin(t * 0.9) * 0.1, 'YXZ'); // 앞(-z, 한라산 쪽)으로 몸을 숙인 낙하 자세
  hero.update(dt, t);

  // 카메라: 귤봇 등 뒤 위에서 귤봇 너머로 한라산·연기 기둥·주황 하늘을 바라봄
  camera.position.set(p.x * 0.5 + 2.2, p.y + 3.2, p.z + 9.5);
  look.set(0, CRATER.y + 20, 0);
  camera.lookAt(look);
});
