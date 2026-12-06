import * as THREE from 'three';

// 터지는 효과(먼지, 별, 불꽃)를 InstancedMesh 하나로 그립니다. 오래된 것부터 재사용.
const MAX = 400;

export class Particles {
  // round: true 면 동그란 알갱이(만화 컷씬처럼 매끈한 그림체용), 기본은 네모 블록 파편
  constructor(scene, { round = false } = {}) {
    const geo = round ? new THREE.IcosahedronGeometry(0.13, 1) : new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.count = MAX;
    scene.add(this.mesh);
    this.items = Array.from({ length: MAX }, () => ({
      life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, size: 1, spin: 0,
    }));
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    for (let i = 0; i < MAX; i++) {
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
  }

  // opts: { count, color, speed, up, life, gravity, size, spread }
  burst(pos, opts = {}) {
    const n = opts.count ?? 12;
    const colors = Array.isArray(opts.color) ? opts.color : [opts.color ?? 0xffffff];
    for (let i = 0; i < n; i++) {
      const p = this.items[this.cursor];
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speed ?? 5) * (0.4 + Math.random() * 0.8);
      const flat = opts.flat ?? false;
      p.x = pos.x + (Math.random() - 0.5) * (opts.spread ?? 0.2);
      p.y = pos.y + (Math.random() - 0.5) * (opts.spread ?? 0.2);
      p.z = pos.z + (Math.random() - 0.5) * (opts.spread ?? 0.2);
      p.vx = Math.cos(a) * sp;
      p.vz = Math.sin(a) * sp;
      p.vy = flat ? Math.random() * 1.5 : (opts.up ?? 4) * (0.5 + Math.random());
      p.g = opts.gravity ?? 14;
      p.max = p.life = (opts.life ?? 0.7) * (0.6 + Math.random() * 0.6);
      p.size = (opts.size ?? 1) * (0.6 + Math.random() * 0.8);
      p.spin = Math.random() * 6;
      this.color.set(colors[(Math.random() * colors.length) | 0]);
      this.mesh.instanceColor.setXYZ(idx, this.color.r, this.color.g, this.color.b);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    const d = this.dummy;
    for (let i = 0; i < MAX; i++) {
      const p = this.items[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05 && p.g > 0) {
        p.y = 0.05;
        p.vy *= -0.3;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const k = Math.max(0, p.life / p.max);
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.spin * k, p.spin * 1.3 * k, 0);
      d.scale.setScalar(p.life > 0 ? p.size * (0.3 + 0.7 * k) : 0);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    for (const p of this.items) p.life = 0;
    this.update(0);
  }
}
