import * as THREE from 'three';
import { toy } from '../../src/shared/engine/materials.js';

// 한라산 분화구에서 쉬지 않고 뿜어져 오르는 검은 연기 기둥.
// 각진 덩어리(로우폴리) 여러 개가 분화구에서 태어나 커지며 하늘 높이 올라가고, 꼭대기에서 흩어지면 다시 분화구로.
//   const smoke = createSmoke(scene, craterPos, { top: 95, scale: 1 });   // scale: 한라산 크기에 맞춰 연기 덩어리·퍼짐을 키움
//   매 프레임 smoke.update(dt, t)
export function createSmoke(scene, crater, { count = 70, top = 95, scale = 1 } = {}) {
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    toy(0x1e1719, { matte: true, rough: 1, emissive: 0x3a1408, emissiveIntensity: 0.25 }),
    count,
  );
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  scene.add(mesh);
  const rise = top - crater.y;
  const puffs = Array.from({ length: count }, (_, i) => ({
    life: i / count, // 0 분화구 → 1 꼭대기
    ang: Math.random() * Math.PI * 2,
    spread: 0.4 + Math.random() * 0.8,
    size: 0.8 + Math.random() * 0.7,
    spin: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
    speed: 0.075 + Math.random() * 0.035,
  }));
  const d = new THREE.Object3D();
  const color = new THREE.Color();
  const BLACK = new THREE.Color(0x1e1719);
  const EMBER = new THREE.Color(0x6a2410);
  return {
    // 연기가 지나가는 자리(높이 y 에서 연기 기둥의 가운데·반지름) — 게임 판정에 쓸 수 있게
    columnAt(y) {
      const k = THREE.MathUtils.clamp((y - crater.y) / rise, 0, 1);
      return { x: crater.x + k * k * 10 * scale, z: crater.z - k * 6 * scale, r: (2.5 + k * 9) * scale };
    },
    update(dt, t) {
      for (let i = 0; i < count; i++) {
        const p = puffs[i];
        p.life += dt * p.speed;
        if (p.life > 1) {
          p.life -= 1;
          p.ang = Math.random() * Math.PI * 2;
        }
        const k = p.life;
        const c = this.columnAt(crater.y + k * rise);
        const wob = Math.sin(t * 0.7 + i) * 0.6 * scale;
        d.position.set(
          c.x + Math.cos(p.ang + k * 2) * c.r * p.spread + wob,
          crater.y + k * rise,
          c.z + Math.sin(p.ang + k * 2) * c.r * p.spread,
        );
        // 처음엔 작게 뿜어져 나와 커지고, 꼭대기 근처에서 사그라짐
        const s = scale * p.size * (1.2 + k * 7) * Math.min(1, k * 12) * Math.min(1, (1 - k) * 5);
        d.scale.set(s, s * 0.85, s);
        d.rotation.set(p.spin.x + t * 0.1, p.spin.y + t * 0.07, p.spin.z);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
        // 분화구 가까이는 용암빛이 비쳐 검붉게, 올라갈수록 새까맣게
        mesh.setColorAt(i, color.copy(BLACK).lerp(EMBER, Math.max(0, 1 - k * 5)));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}
