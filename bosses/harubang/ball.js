import * as THREE from 'three';
import { toy } from '../../src/shared/engine/materials.js';

// 슬라이드할 때 귤봇이 몸을 말아 변하는 흰 로봇 공.
//   const ball = makeBall();  scene.add(ball.root);
//   ball.update(dt, x, y, speed, k)   k: 0 숨김 ~ 1 다 변함. 굴러가는 만큼 돌아감.
export const BALL_R = 0.27; // 슬라이드 판정 높이(0.55)보다 낮게
export function makeBall() {
  const root = new THREE.Group(); // 바닥에 닿는 점(발밑)
  const spin = new THREE.Group(); // 공 가운데, 굴러가며 돌아감
  spin.position.y = BALL_R;
  root.add(spin);
  const add = (geo, mat, setup) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    setup?.(m);
    spin.add(m);
    return m;
  };
  // 흰 몸통(각진 로우폴리 공)
  add(new THREE.IcosahedronGeometry(BALL_R, 1), toy(0xf6f2ea, { flat: true }));
  // 주황 띠 두 줄(구르는 게 보이도록)
  add(new THREE.TorusGeometry(BALL_R * 1.01, 0.028, 5, 18), toy(0xff8a1f));
  add(new THREE.TorusGeometry(BALL_R * 1.01, 0.022, 5, 18), toy(0xff8a1f), (m) => { m.rotation.y = Math.PI / 2; });
  // 까만 얼굴창과 주황 눈 두 개
  add(new THREE.SphereGeometry(BALL_R * 1.02, 10, 6, -0.75, 1.5, 0.95, 1.1), toy(0x1e1a24), (m) => { m.rotation.y = Math.PI; });
  for (const dz of [-0.07, 0.07]) {
    add(new THREE.SphereGeometry(0.035, 6, 4), toy(0xffb03a, { emissive: 0xff8a1f, emissiveIntensity: 1.2 }), (m) => {
      m.position.set(BALL_R * 0.98, 0.04, dz);
    });
  }
  root.scale.setScalar(0.001);
  root.visible = false;

  let roll = 0;
  return {
    root,
    update(dt, x, y, speed, k) {
      root.visible = k > 0.02;
      if (!root.visible) return;
      root.position.set(x, y, 0);
      // 톡 튀어나오듯 살짝 커졌다 돌아옴
      const pop = k < 1 ? k * (1 + Math.sin(k * Math.PI) * 0.25) : 1;
      root.scale.setScalar(Math.max(0.001, pop));
      roll -= (speed * dt) / BALL_R; // +x 로 굴러감(화면에서 시계 방향)
      spin.rotation.z = roll;
    },
  };
}
