import * as THREE from 'three';
import { sfx } from '../shared/engine/audio.js';

// 다섯째 칸 「제주도를 지켜라」를 누르면: 보스 고르기 뒤 3D 장면의 귤봇이 그 자리에서 바로
// 한라산 쪽으로 몸을 돌려 살짝 웅크렸다가 펄쩍 뛰어, 오프닝 만화처럼 슈퍼히어로 자세로 포물선을 그리며
// 분화구로 날아 들어가면 한라산이 쾅 분출 → onDone(보라 번쩍임 없음). 카메라는 귤봇 등 뒤에 바짝 붙어 따라감(귤봇 1.5배).
//   const f = createVolcanoFlight({ hero, from: HERO_POS, crater: CRATER_TOP, halla, particles, camera, shake, onDone });
//   매 프레임 f.update(dt, t)   (hero.update 와 카메라는 이 안에서 처리)
const T = { crouch: 0.12, jump: 0.42, arrive: 2.45, end: 3.5 };
const HERO_S = 1.5;
const ss = THREE.MathUtils.smoothstep;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function createVolcanoFlight({ hero, from, crater, halla, particles, camera, shake = () => {}, onDone }) {
  const target = crater.clone().add(new THREE.Vector3(0, 1.4, 0));
  const curve = new THREE.QuadraticBezierCurve3(
    from.clone(),
    new THREE.Vector3((from.x + target.x) * 0.5, target.y + 9, (from.z + target.z) * 0.45),
    target,
  );
  const startCam = camera.position.clone();
  const startLook = new THREE.Vector3();
  camera.getWorldDirection(startLook);
  startLook.multiplyScalar(30).add(startCam);
  const pos = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const follow = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const yaw0 = hero.root.rotation.y;
  const face = Math.atan2(-(target.x - from.x), -(target.z - from.z));
  hero.root.rotation.order = 'YXZ';
  let t = 0;
  let jumped = false;
  let arrived = false;
  let done = false;
  sfx.whoosh();

  return {
    update(dt, time) {
      if (done) return;
      t += dt;
      // 1) 바로 산 쪽으로 몸을 돌리며 살짝 커지고(잘 보이게) 웅크림
      if (!jumped) {
        const grow = 1 + (HERO_S - 1) * ss(t, 0, 0.3);
        const squash = ss(t, T.crouch, T.jump) * 0.22;
        hero.root.rotation.y = yaw0 + (face - yaw0) * ss(t, 0, 0.3);
        hero.root.scale.set(grow * (1 + squash * 0.5), grow * (1 - squash), grow * (1 + squash * 0.5));
        hero.land(t > T.crouch ? 1 : 0);
        if (Math.random() < 0.7) particles.burst(from, { count: 1, color: [0xffd23f, 0xff8a2a, 0xfff0c0], speed: 1.6, up: 0.6, life: 0.4, size: 0.9, flat: true });
      }
      // 2) 펄쩍!
      if (!jumped && t >= T.jump) {
        jumped = true;
        hero.land(0);
        hero.startle();
        hero.armsUp(1);
        hero.root.scale.setScalar(HERO_S);
        sfx.jump();
        sfx.whoosh();
        shake(0.25);
        particles.burst(from, { count: 36, color: [0xfff0e0, 0xffe08a, 0xff8a2a], speed: 6, up: 1.5, life: 0.8, size: 1.5, flat: true });
        particles.burst(from, { count: 18, color: [0xffd23f, 0xffffff, 0xff8a2a], speed: 3, up: 6, life: 0.7, size: 1.1 });
      }
      // 3) 포물선을 그리며 분화구로(처음엔 힘차게, 끝으로 갈수록 빨려 들어가듯)
      const u = clamp01((t - T.jump) / (T.arrive - T.jump));
      const p = 1 - (1 - u) ** 2;
      if (jumped && !arrived) {
        curve.getPoint(p, pos);
        curve.getPoint(Math.min(1, p + 0.02), ahead);
        hero.root.position.copy(pos);
        hero.root.rotation.y = Math.atan2(-(ahead.x - pos.x), -(ahead.z - pos.z));
        hero.root.rotation.x = -1.1 * ss(u, 0, 0.15); // 슈퍼히어로처럼 몸을 앞으로
        particles.burst(pos, { count: 2, color: [0xffd23f, 0xffffff, 0xffa040], speed: 0.4, up: 0.3, life: 0.6, size: 0.8 + u * 2, gravity: -0.5 });
        if (u >= 1) {
          arrived = true;
          hero.root.visible = false;
          halla?.erupt();
          sfx.boom();
          sfx.tick();
          shake(0.4);
          particles.burst(target, { count: 50, color: [0xffe08a, 0xff8a2a, 0xff3a0a, 0xffffff], speed: 7, up: 14, life: 1.3, size: 3, gravity: 10 });
          particles.burst(target, { count: 14, color: [0x3a2a30, 0x5a4048], speed: 2, up: 5, life: 1.6, size: 4, gravity: -2 });
        }
      }
      hero.update(dt, time);
      // 카메라: 뛰어오르면 등 뒤에 바짝 붙어 따라감, 분화구 바로 앞에서 멈춰 쏙 들어가는 걸 지켜봄
      const f = ss(t, T.jump - 0.1, T.jump + 0.45);
      curve.getPoint(Math.min(jumped ? p : 0, 0.8), follow);
      camPos.copy(startCam).lerp(tmp.copy(follow).add(new THREE.Vector3(1.3, 1.2, 4.3)), f);
      camLook.copy(startLook).lerp(tmp.copy(follow).lerp(target, 0.2), f);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      if (t >= T.end) {
        done = true;
        onDone?.();
      }
    },
  };
}
