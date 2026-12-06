import * as THREE from 'three';
import { mesh } from '../shared/engine/materials.js';

// 오프닝 만화 전용 소품(그림체는 lowpoly.js 의 Kenney 풍 로우폴리).
//   makeIsland({...})   초록 섬 + 모래 해변 + 하늘색 바다(섬 모형)
//   glowSprite()        산 뒤의 하얀 빛 번짐
//   questionSprite()    "?" 말풍선

// 둥글고 울퉁불퉁한 섬 모형. 바다 원판 위에 모래 해변, 그 위에 초록 섬.
export function makeIsland({ radius = 14, seaRadius = 80, wobble = 0.12, seed = 3 } = {}) {
  const g = new THREE.Group();
  const shape = (geo, r) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + Math.sin(a * 3 + seed) * wobble + Math.sin(a * 5 + seed * 2) * wobble * 0.5;
      const d = Math.hypot(x, z);
      if (d > 0.01) {
        pos.setX(i, (x / d) * d * k);
        pos.setZ(i, (z / d) * d * k);
      }
    }
    geo.computeVertexNormals();
    geo.userData.keep = true;
    return geo;
  };
  const sea = mesh(new THREE.CircleGeometry(seaRadius, 64), new THREE.MeshStandardMaterial({ color: 0x4fd2ee }), { cast: false });
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.55;
  const sand = mesh(shape(new THREE.CylinderGeometry(radius + 1.4, radius + 1.8, 0.7, 20), radius), new THREE.MeshStandardMaterial({ color: 0xf6dfa4 }));
  sand.position.y = -0.35;
  const grass = mesh(shape(new THREE.CylinderGeometry(radius, radius + 0.3, 0.8, 20), radius), new THREE.MeshStandardMaterial({ color: 0x7ccd5a }));
  grass.position.y = -0.2;
  // 바다 물결 줄(하얀 선 몇 개)
  const waveMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const r = radius + 4 + (i % 3) * 2.5;
    const w = mesh(new THREE.TorusGeometry(r, 0.07, 4, 24, 0.35), waveMat, { cast: false });
    w.rotation.x = -Math.PI / 2;
    w.rotation.z = a;
    w.position.y = -0.5;
    g.add(w);
  }
  g.add(sea, sand, grass);
  return g;
}

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function glowSprite(color = '#ffffff') {
  const tex = canvasTexture(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, color);
    gr.addColorStop(0.45, color);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.renderOrder = -1;
  return sp;
}

let questionTex = null;
export function questionSprite() {
  questionTex ??= canvasTexture(128, (g, s) => {
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2);
    g.fillStyle = '#fffbe8';
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = '#1a1420';
    g.stroke();
    g.fillStyle = '#1a1420';
    g.font = `900 ${s * 0.62}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', s / 2, s * 0.54);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: questionTex, transparent: true, depthTest: false, depthWrite: false }));
  sp.renderOrder = 10;
  return sp;
}
