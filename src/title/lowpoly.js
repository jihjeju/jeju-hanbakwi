import * as THREE from 'three';

// Kenney 에셋처럼 면이 각진 로우폴리 그림체로 바꾸기.
//   lowPoly(root)  root 안의 기본 도형(공·원기둥·원뿔·고리…)을 면 수가 적은 것으로 다시 만들고,
//                  빛 받는 재질은 면마다 밝기가 갈리도록(flatShading) 바꿉니다.
// 정점을 직접 고친 도형(섬 모양, 산 몸통 등)은 geometry.userData.keep = true 로 두면 건드리지 않습니다.
// 나중에 불러오는 모델(Kenney 귤봇)은 이미 로우폴리라 그대로 둡니다.

const cap = (v, max, min = 3) => Math.max(min, Math.min(v ?? max, max));

const REBUILD = {
  SphereGeometry: (p) => new THREE.SphereGeometry(p.radius, cap(p.widthSegments, 10), cap(p.heightSegments, 7, 2), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength),
  CylinderGeometry: (p) => new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, cap(p.radialSegments, 10), 1, p.openEnded, p.thetaStart, p.thetaLength),
  ConeGeometry: (p) => new THREE.ConeGeometry(p.radius, p.height, cap(p.radialSegments, 8), 1, p.openEnded, p.thetaStart, p.thetaLength),
  CapsuleGeometry: (p) => new THREE.CapsuleGeometry(p.radius, p.height, cap(p.capSegments, 2, 1), cap(p.radialSegments, 8)),
  TorusGeometry: (p) => new THREE.TorusGeometry(p.radius, p.tube, cap(p.radialSegments, 5), cap(p.tubularSegments, 14), p.arc),
  IcosahedronGeometry: (p) => new THREE.IcosahedronGeometry(p.radius, Math.min(p.detail, 0)),
  DodecahedronGeometry: (p) => new THREE.DodecahedronGeometry(p.radius, 0),
  CircleGeometry: (p) => new THREE.CircleGeometry(p.radius, cap(p.segments, 18), p.thetaStart, p.thetaLength),
  TubeGeometry: (p) => new THREE.TubeGeometry(p.path, cap(p.tubularSegments, 20), p.radius, cap(p.radialSegments, 5), p.closed),
};

const rebuilt = new WeakMap();
function simpler(geo) {
  if (geo.userData.keep || geo.userData.lowPoly) return geo;
  if (rebuilt.has(geo)) return rebuilt.get(geo);
  const make = REBUILD[geo.type];
  const out = make && geo.parameters ? make(geo.parameters) : geo;
  out.userData.lowPoly = true;
  rebuilt.set(geo, out);
  return out;
}

function flatten(m) {
  if ((m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial) && !m.flatShading) {
    m.flatShading = true;
    m.needsUpdate = true;
  }
}

export function lowPoly(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = simpler(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) flatten(m);
  });
  return root;
}
