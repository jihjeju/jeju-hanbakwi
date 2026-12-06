import * as THREE from 'three';

// 아스트로봇풍 장난감 재질을 파스텔 톤에 맞게 부드럽게(반짝임은 은은한 공단 느낌).
//  - 기본: 매끈한 플라스틱(투명 코팅 + 주변 반사)
//  - matte: 흙·풀처럼 덜 반짝이는 큰 바닥
//  - flat: 각진 면(바위, 바다 물결)
const cache = new Map();

export function toy(color, opts = {}) {
  const key = opts.cache === false ? null : JSON.stringify([color, opts]);
  if (key && cache.has(key)) return cache.get(key);
  const common = {
    color,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    flatShading: !!opts.flat,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
  };
  const m = opts.matte
    ? new THREE.MeshStandardMaterial({ ...common, roughness: opts.rough ?? 0.85, metalness: 0 })
    : new THREE.MeshPhysicalMaterial({
        ...common,
        roughness: opts.rough ?? 0.5,
        metalness: opts.metal ?? 0,
        clearcoat: opts.clearcoat ?? 0.45,
        clearcoatRoughness: 0.35,
        sheen: opts.sheen ?? 0,
        sheenColor: new THREE.Color(0xffffff),
      });
  if (key) cache.set(key, m);
  return m;
}

// 예전 이름도 그대로 쓸 수 있게.
export const toon = toy;

export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}

// 뒤집힌 껍데기로 그리는 외곽선(만화 같은 테두리).
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2b2233, side: THREE.BackSide });
export function addOutline(mesh, thickness = 0.06) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  const s = mesh.geometry.boundingSphere ?? (mesh.geometry.computeBoundingSphere(), mesh.geometry.boundingSphere);
  const k = 1 + thickness / Math.max(0.2, s.radius);
  o.scale.setScalar(k);
  o.castShadow = false;
  o.receiveShadow = false;
  o.userData.isOutline = true;
  mesh.add(o);
  return o;
}

// 메시를 만들고 그림자 설정까지 한 번에.
export function mesh(geometry, material, { cast = true, receive = false, outline = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (outline) addOutline(m, outline);
  return m;
}

// 그룹 안의 모든 재질에 하얀 번쩍임(피격 표시)을 줄 수 있게 기억해 둡니다.
export function collectFlashables(root) {
  const list = [];
  root.traverse((o) => {
    if (o.isMesh && !o.userData.isOutline && o.material && 'emissive' in o.material) {
      if (!o.userData.ownMat) {
        o.material = o.material.clone();
        o.userData.ownMat = true;
      }
      list.push({ mat: o.material, base: o.material.emissive.clone(), baseI: o.material.emissiveIntensity });
    }
  });
  return list;
}

export function setFlash(list, amount) {
  for (const f of list) {
    if (amount > 0) {
      f.mat.emissive.setRGB(1, 1, 1);
      f.mat.emissiveIntensity = amount;
    } else {
      f.mat.emissive.copy(f.base);
      f.mat.emissiveIntensity = f.baseI;
    }
  }
}
