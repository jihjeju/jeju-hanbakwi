import * as THREE from 'three';
import { World } from '../shared/engine/world.js';
import { Particles } from '../shared/engine/particles.js';
import { MOODS } from '../shared/stage.js';
import { buildTitleScene, HERO_POS, MOUNT_Z } from './title-scene.js';
import { createVolcanoFlight } from './volcano-flight.js';
import { createVolcanoFx } from './volcano-fx.js';
import { lowPoly } from './lowpoly.js';

// claude.ai 미리보기 전용: 미리보기의 첫 화면 스크립트는 바꿀 수 없어서, 보스 고르기 뒤 장면
// (바다·주상절리·화난 한라산·귤봇, 쉬지 않는 연기·분출)을 같은 모습으로 새로 그려 화면 위에 겹치고, 그 자리에서
// 귤봇이 화산으로 날아가게 합니다(첫 화면 src/title/main.js 와 같은 createVolcanoFlight).
//   playFlyToVolcano({ onDone: () => { location.href = '...'; } });
export function playFlyToVolcano({ onDone } = {}) {
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;z-index:60;opacity:0;transition:opacity .12s;';
  document.body.appendChild(layer);
  const world = new World(layer);
  world.setMood(MOODS.volcano);
  const scene = world.scene;
  const { sea, halla, hero, CRATER_TOP, rnd } = buildTitleScene(scene);
  const particles = new Particles(scene);
  const fx = createVolcanoFx(scene, { halla, crater: CRATER_TOP, particles, rnd, hero }); // 연기·불씨·용암구 분출은 계속
  lowPoly(scene);
  // 보스 고르기 화면과 같은 카메라 자리
  const camera = world.camera;
  camera.position.set(HERO_POS.x + 1.6, 4.5, HERO_POS.z + 9);
  camera.lookAt(0, 5, MOUNT_Z + 12);
  hero.lookAt(CRATER_TOP);
  let shakeAmt = 0;
  const flight = createVolcanoFlight({
    hero, from: HERO_POS, crater: CRATER_TOP, halla, particles, camera,
    shake: (a) => { shakeAmt = Math.max(shakeAmt, a); }, onDone,
  });
  const clock = new THREE.Clock();
  const base = new THREE.Vector3();
  requestAnimationFrame(() => { layer.style.opacity = '1'; });
  (function frame() {
    const dt = Math.min(clock.getDelta(), 1 / 30);
    const t = clock.elapsedTime;
    sea.update(t);
    fx.update(dt, t);
    flight.update(dt, t);
    particles.update(dt);
    base.copy(camera.position);
    if (shakeAmt > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeAmt;
      camera.position.y += (Math.random() - 0.5) * shakeAmt;
      shakeAmt = Math.max(0, shakeAmt - dt * 2.5);
    }
    world.render();
    camera.position.copy(base);
    requestAnimationFrame(frame);
  })();
}
