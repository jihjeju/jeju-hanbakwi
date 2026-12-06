import * as THREE from 'three';

// 쉴드 거품을 먹으면 생기는 쉴드: 하늘색 작은 방패 두 개가 귤봇 허리 둘레를 훌라후프처럼 빙글빙글 돎.
// (「용암을 피해라」 쉴드와 같은 모양. 여기선 귤봇이 누워 헤엄치므로 몸 기울기에 맞춰 고리를 돌림)
//   const shield = makeShield();  scene.add(shield.root);
//   shield.on() / shield.off() / shield.break(particles)   생김 / 없앰 / 깨짐(조각이 흩어짐)
//   shield.update(dt, t, x, y, tilt, scale)   (x, y): 허리 자리, tilt: 몸 기울기(rotation.z), scale: 귤봇 크기
const SKY = 0x4fc3ff; // 물빛 배경에서도 보이게 「용암을 피해라」보다 진한 하늘색

// 위가 평평하고 아래가 뾰족한 방패 모양(높이 약 0.4)
function shieldGeometry() {
  const w = 0.12;
  const s = new THREE.Shape();
  s.moveTo(-w, 0.15);
  s.lineTo(w, 0.15);
  s.lineTo(w, 0.02);
  s.quadraticCurveTo(w, -0.09, 0, -0.16);
  s.quadraticCurveTo(-w, -0.09, -w, 0.02);
  s.lineTo(-w, 0.15);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -0.015);
  g.scale(1.3, 1.3, 1.3); // 잘 보이게 조금 크게
  return g;
}

export function makeShield() {
  const root = new THREE.Group(); // 허리 높이의 가운데
  const hoop = new THREE.Group(); // 훌라후프처럼 살짝 기울어 흔들림
  const spin = new THREE.Group(); // 빙글빙글 도는 판
  root.add(hoop);
  hoop.add(spin);

  const geo = shieldGeometry();
  const mat = new THREE.MeshStandardMaterial({
    color: SKY, emissive: 0x1a7fe0, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.1,
    transparent: true, opacity: 0.95, flatShading: true,
  });
  const rimMat = new THREE.LineBasicMaterial({ color: 0x0f4f8a, transparent: true, opacity: 0.9 });
  const badgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const R = 0.55; // 허리에서 방패까지 거리
  const pieces = [];
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI;
    const p = new THREE.Group();
    p.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
    p.rotation.y = Math.PI / 2 - a; // 바깥쪽을 봄
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), rimMat));
    // 가운데 작은 별 무늬(마름모)
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.045, 4), badgeMat);
    badge.position.z = 0.042;
    badge.scale.setScalar(1.3);
    m.add(badge);
    p.add(m);
    spin.add(p);
    pieces.push(p);
  }
  // 돌고 있는 길을 알려 주는 옅은 고리
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(R, 0.012, 4, 40),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  ring.rotation.x = Math.PI / 2;
  hoop.add(ring);
  root.visible = false;

  let active = false;
  let grow = 0; // 생길 때 톡 커지는 정도
  let angle = 0;
  const pos = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  return {
    root,
    get active() { return active; },
    on() { active = true; grow = 0; root.visible = true; },
    off() { active = false; root.visible = false; },
    break(particles) {
      if (!active) return;
      active = false;
      root.visible = false;
      for (const p of pieces) {
        p.getWorldPosition(tmp);
        particles?.burst(tmp, { count: 14, color: [SKY, 0xdff6ff, 0xffffff], speed: 4, up: 2.5, life: 0.55, size: 1.0, gravity: 6 });
      }
    },
    update(dt, t, x, y, tilt = 0, scale = 1) {
      if (!active) return;
      grow = Math.min(1, grow + dt * 4);
      const pop = grow < 1 ? grow * (1 + Math.sin(grow * Math.PI) * 0.35) : 1;
      pos.set(x, y, 0);
      root.position.copy(pos);
      root.rotation.z = tilt; // 누운 몸을 따라 고리도 기울임
      root.scale.setScalar(Math.max(0.001, scale * pop));
      angle += dt * 6;
      spin.rotation.y = angle;
      // 훌라후프처럼 기울기가 빙글 흔들림
      hoop.rotation.set(Math.sin(t * 6) * 0.18, 0, Math.cos(t * 6) * 0.18);
      for (const p of pieces) p.children[0].position.y = Math.sin(t * 8 + p.position.x) * 0.02;
    },
  };
}
