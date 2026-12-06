import * as THREE from 'three';

// 감귤 100개마다 생기는 하늘색 투명 쉴드(귤봇 몸을 감싸는 각진 유리 방울).
//   const shield = makeShield();  scene.add(shield.root);
//   shield.on() / shield.break(particles)   생김 / 깨짐(조각이 흩어짐)
//   shield.update(dt, t, x, y, curl)        curl: 공으로 변한 정도(0~1) → 공에 맞춰 작아짐
const SKY = 0x8fdcff;
export function makeShield() {
  const root = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({
      color: SKY, emissive: 0x1e9cff, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0,
      transparent: true, opacity: 0.28, depthWrite: false, flatShading: true, side: THREE.DoubleSide,
    }),
  );
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(shell.geometry),
    new THREE.LineBasicMaterial({ color: 0xa8e6ff, transparent: true, opacity: 0.4, depthWrite: false }),
  );
  shell.add(edges);
  root.add(shell);
  root.visible = false;

  let active = false;
  let grow = 0; // 생길 때 톡 커지는 정도
  const pos = new THREE.Vector3();
  return {
    root,
    get active() { return active; },
    on() { active = true; grow = 0; root.visible = true; },
    off() { active = false; root.visible = false; },
    break(particles) {
      if (!active) return;
      active = false;
      root.visible = false;
      particles?.burst(pos, { count: 26, color: [SKY, 0xdff6ff, 0xffffff], speed: 5, up: 2.5, life: 0.6, size: 1.1, gravity: 6 });
    },
    update(dt, t, x, y, curl = 0) {
      if (!active) return;
      grow = Math.min(1, grow + dt * 4);
      const pop = grow < 1 ? grow * (1 + Math.sin(grow * Math.PI) * 0.35) : 1;
      // 서 있을 땐 몸 전체, 공일 땐 공만 감쌈
      const r = THREE.MathUtils.lerp(0.75, 0.42, curl);
      const cy = THREE.MathUtils.lerp(0.7, 0.27, curl);
      pos.set(x, y + cy, 0);
      root.position.copy(pos);
      root.scale.setScalar(Math.max(0.001, r * pop * (1 + Math.sin(t * 6) * 0.025)));
      shell.rotation.set(t * 0.4, t * 0.7, 0);
      shell.material.opacity = 0.32 + Math.sin(t * 5) * 0.05;
    },
  };
}
