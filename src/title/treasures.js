import * as THREE from 'three';

// 제주의 보물(감귤·동백꽃·해녀의 테왁·돌하르방). 오프닝 만화 ③ 장면과 첫째 칸 게임 끝에서 씁니다.
// ── 제주의 보물(③ 장면) ───────────────────────────────
// 각각 { root, center(“?” 자리), blacken(0~1) } 를 돌려줌. blacken 으로 검게 물듦.
const BLACK = new THREE.Color(0x1c1626);
function treasure(build) {
  const root = new THREE.Group();
  const mats = [];
  const part = (geo, color, x = 0, y = 0, z = 0, opts = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: 0x3a0a4a, emissiveIntensity: 0, ...opts });
    mats.push({ m, base: new THREE.Color(color) });
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    root.add(o);
    return o;
  };
  const center = build(part) ?? new THREE.Vector3();
  return {
    root,
    center,
    blacken(k) {
      for (const { m, base } of mats) {
        m.color.copy(base).lerp(BLACK, k);
        m.emissiveIntensity = k * 0.3;
      }
    },
  };
}

// 감귤
export function jejuTangerine() {
  return treasure((part) => {
    part(new THREE.SphereGeometry(0.75, 28, 20), 0xff9a1f).scale.set(1, 0.86, 1);
    part(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 8), 0x5a7a2a, 0, 0.68, 0);
    const leaf = part(new THREE.SphereGeometry(0.28, 16, 10), 0x3fae4a, 0.22, 0.74, 0);
    leaf.scale.set(1, 0.22, 0.5);
    leaf.rotation.z = 0.4;
  });
}

// 동백꽃: 빨간 꽃잎 여섯 장 + 노란 꽃술 + 초록 잎
export function jejuCamellia() {
  return treasure((part) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = part(new THREE.SphereGeometry(0.42, 20, 12), 0xe8283a, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
      p.scale.set(1, 0.75, 0.35);
      p.rotation.z = a;
    }
    part(new THREE.SphereGeometry(0.24, 16, 12), 0xffd23f, 0, 0, 0.12);
    for (const s of [-1, 1]) {
      const l = part(new THREE.SphereGeometry(0.4, 16, 10), 0x2f8a3e, s * 0.75, -0.6, -0.1);
      l.scale.set(1, 0.4, 0.2);
      l.rotation.z = s * 0.6;
    }
  });
}

// 해녀의 테왁(주황 부표)
export function jejuTewak() {
  return treasure((part) => {
    part(new THREE.SphereGeometry(0.6, 28, 20), 0xff7a1a, 0, 0.3, 0);
    part(new THREE.TorusGeometry(0.6, 0.04, 8, 32), 0xffffff, 0, 0.3, 0).rotation.y = Math.PI / 2;
    part(new THREE.TorusGeometry(0.6, 0.035, 8, 32), 0xffffff, 0, 0.3, 0).rotation.x = Math.PI / 2;
    return new THREE.Vector3(0, 0.3, 0);
  });
}

// 돌하르방: 벙거지 모자, 툭 튀어나온 눈, 큰 코, 배 위에 얹은 두 손
export function jejuHareubang() {
  return treasure((part) => {
    const stone = 0x8e8e96;
    part(new THREE.CapsuleGeometry(0.5, 0.6, 8, 20), stone, 0, -0.45, 0);
    part(new THREE.SphereGeometry(0.5, 24, 18), stone, 0, 0.45, 0).scale.set(1, 1.12, 0.95);
    part(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 28), 0x76767e, 0, 0.92, 0);
    part(new THREE.SphereGeometry(0.4, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0x76767e, 0, 0.95, 0).scale.y = 0.9;
    for (const s of [-1, 1]) {
      part(new THREE.SphereGeometry(0.13, 14, 10), 0x6a6a72, s * 0.2, 0.56, 0.41);
      part(new THREE.CapsuleGeometry(0.1, 0.36, 6, 10), 0x7e7e86, s * 0.1, s > 0 ? -0.45 : -0.2, 0.45).rotation.z = Math.PI / 2;
    }
    part(new THREE.SphereGeometry(0.17, 14, 10), 0x7e7e86, 0, 0.35, 0.47).scale.set(1, 1.3, 0.9);
    part(new THREE.BoxGeometry(0.3, 0.05, 0.05), 0x5a5a62, 0, 0.12, 0.46);
    return new THREE.Vector3(0, 0.1, 0);
  });
}
