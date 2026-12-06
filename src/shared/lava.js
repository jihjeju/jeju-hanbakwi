import * as THREE from 'three';
import { mesh } from './engine/materials.js';

// 흐르는 용암 바다. 굳은 껍질(어두운 얼룩) 사이로 밝은 용암이 빛나고 천천히 흘러갑니다.
// 첫 화면과 3번 보스(한라산 용암 거인)가 같이 씁니다.
//   const lava = makeLava({ size: 300 }); scene.add(lava); 매 프레임 lava.update(t)

function lavaTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  // 밝은 용암 바탕
  const bg = g.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#ffb070');
  bg.addColorStop(0.5, '#ff7a5a');
  bg.addColorStop(1, '#ffa060');
  g.fillStyle = bg;
  g.fillRect(0, 0, size, size);
  // 굳은 현무암 껍질 조각(가장자리도 이어지게 9칸에 같이 그림)
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 95; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 6 + rnd() * 22;
    const pts = Array.from({ length: 7 }, (_, k) => {
      const a = (k / 7) * Math.PI * 2;
      const rr = r * (0.6 + rnd() * 0.6);
      return [Math.cos(a) * rr, Math.sin(a) * rr];
    });
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        g.beginPath();
        pts.forEach(([px, py], k) => (k ? g.lineTo : g.moveTo).call(g, x + px + ox, y + py + oy));
        g.closePath();
        g.fillStyle = rnd() > 0.5 ? '#6a5470' : '#7c6280'; // 연보랏빛 굳은 껍질
        g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeLava({ size = 300, seg = 90, y = -0.5, repeat = 18, amp = 0.18, speed = 0.012 } = {}) {
  const tex = lavaTexture();
  tex.repeat.set(repeat, repeat);
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x000000, // 빛을 받지 않고 스스로 빛나는 색만(햇빛·반사에 바래지 않게)
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 1.1, // 밝은 곳만 살짝 빛 번짐(bloom)
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0,
  });
  const m = mesh(geo, mat, { cast: false, receive: true });
  m.position.y = y;
  m.update = (t) => {
    tex.offset.set(t * speed, t * speed * 0.6);
    mat.emissiveIntensity = 1.05 + Math.sin(t * 2.3) * 0.1;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      pos.array[i * 3 + 1] = Math.sin(x * 0.25 + t * 0.8) * amp + Math.cos(z * 0.3 + t * 0.6) * amp;
    }
    pos.needsUpdate = true;
  };
  return m;
}

// 빛나는 용암 재질(용암구, 흘러내리는 용암 줄기).
export function lavaGlow(intensity = 2.5) {
  return new THREE.MeshStandardMaterial({ color: 0xff9a70, emissive: 0xff6a4a, emissiveIntensity: intensity * 0.8, roughness: 0.5, envMapIntensity: 0.2 });
}
