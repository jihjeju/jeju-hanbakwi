// 한라산 내부(2페이즈 무대) — 지금은 자리만 잡아 둔 용암 동굴.
// 그래픽(GLB·그림)은 public/models/hallasan/phase2/ 에 올리면 여기서 불러와 바꿈.
// 바깥 세상과 멀리 떨어진 곳(ORIGIN)에 지어서 서로 안 보이게 함.
import * as THREE from 'three';
import { toy, mesh } from '../../src/shared/engine/materials.js';
import { mulberry32 } from '../../src/shared/logic/scheduler.js';
import { magmaMats } from './obstacles.js';

export const ORIGIN = new THREE.Vector3(0, -3000, 0);
export const FLOOR_Y = 0; // 귤봇이 서는 바닥 높이(ORIGIN 기준)
export const WALK_X = 9; // 왼쪽·오른쪽으로 걸을 수 있는 거리

export function createInside(scene) {
  const g = new THREE.Group();
  g.position.copy(ORIGIN);
  g.visible = false;
  scene.add(g);

  // 둥근 동굴 벽(안쪽 면) — 어두운 마그마 바위
  const wallMat = magmaMats.rock.clone();
  wallMat.side = THREE.BackSide;
  wallMat.emissiveIntensity = 0.55;
  const wall = mesh(new THREE.CylinderGeometry(42, 30, 90, 14, 3, true), wallMat, { cast: false, receive: true });
  wall.position.y = 30;
  g.add(wall);

  // 발밑: 용암 호수 한가운데 떠 있는 바위 발판
  const lake = mesh(new THREE.CircleGeometry(40, 28), magmaMats.lava, { cast: false });
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = -2.2;
  g.add(lake);
  const ledge = mesh(new THREE.CylinderGeometry(13, 11, 4, 9), toy(0x3a2622, { matte: true, emissive: 0x2a0a04, emissiveIntensity: 0.3 }), { receive: true });
  ledge.position.y = FLOOR_Y - 2;
  g.add(ledge);

  // 둘레에 솟은 바위 기둥
  const rnd = mulberry32(5);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.3;
    const r = 22 + rnd() * 10;
    const h = 6 + rnd() * 18;
    const p = mesh(new THREE.ConeGeometry(2 + rnd() * 2.5, h, 6), magmaMats.rock);
    p.position.set(Math.cos(a) * r, h / 2 - 2.5, Math.sin(a) * r);
    p.rotation.y = rnd() * 3;
    g.add(p);
  }

  // 아래에서 올라오는 용암 빛
  const glow = new THREE.PointLight(0xff5a1a, 900, 90, 1.6);
  glow.position.set(0, 4, -6);
  g.add(glow);

  // 떠다니는 불티
  const N = 60;
  const embers = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.12, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false }),
    N,
  );
  embers.frustumCulled = false;
  g.add(embers);
  const seeds = Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * 50, z: (rnd() - 0.5) * 50, s: 0.5 + rnd(), ph: rnd() * 40 }));
  const d = new THREE.Object3D();

  return {
    group: g,
    show(on) { g.visible = on; },
    update(t) {
      glow.intensity = 800 + Math.sin(t * 3.1) * 120 + Math.sin(t * 7.3) * 60;
      for (let i = 0; i < N; i++) {
        const e = seeds[i];
        const y = ((t * e.s * 2 + e.ph) % 40) - 2;
        d.position.set(e.x + Math.sin(t + e.ph) * 0.8, y, e.z);
        d.scale.setScalar(1 - y / 40);
        d.updateMatrix();
        embers.setMatrixAt(i, d.matrix);
      }
      embers.instanceMatrix.needsUpdate = true;
    },
  };
}

