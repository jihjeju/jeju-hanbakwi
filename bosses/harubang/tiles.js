import * as THREE from 'three';

// Kenney "Pixel Platformer Blocks"(CC0) 타일을 3D 블록 겉면에 입히는 재질.
// 시트(*_packed.png)는 18px 타일이 9×9 로 붙어 있습니다. 색별로 네 장:
//   rock(회색) · stone(갈색) · sand(모래색) · marble(흰색)
// 타일 자리(c 열, r 행):
//   0행 0~2: X 무늬 상자, 3~6: 작은 네모 무늬, 7~8: 비탈
//   1~2행: 작은 블록 여러 무늬
//   3~5행: 큰 블록 세 개(각 3×3), 6~8행: 점박이 큰 블록 세 개(각 3×3)
const BASE = new URL(import.meta.env?.DEV ? '/models/harubang/' : '../models/harubang/', import.meta.url);
const loader = new THREE.TextureLoader();
const sheets = {};
function sheet(name) {
  if (!sheets[name]) {
    const t = loader.load(new URL(`${name}_packed.png`, BASE).href);
    t.magFilter = THREE.NearestFilter; // 도트가 번지지 않게
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    sheets[name] = t;
  }
  return sheets[name];
}

const cache = new Map();
// 시트 name 의 (c, r) 에서 w×h 칸을 잘라 입힌 재질. color 를 곱해 어둡게/물들일 수 있음.
export function tileMat(name, c, r, { color = 0xffffff, w = 1, h = 1, emissive = 0x000000 } = {}) {
  const key = [name, c, r, color, w, h, emissive].join();
  if (cache.has(key)) return cache.get(key);
  const t = sheet(name).clone();
  t.repeat.set(w / 9, h / 9);
  t.offset.set(c / 9, 1 - (r + h) / 9);
  t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: t, color, emissive, roughness: 0.9, metalness: 0, envMapIntensity: 0.3 });
  cache.set(key, m);
  return m;
}

// 도트 용암(직접 그린 36×36 무늬). offset 을 움직이면 흘러가는 것처럼 보임.
export function lavaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 36;
  const g = c.getContext('2d');
  for (let y = 0; y < 36; y++) {
    for (let x = 0; x < 36; x++) {
      const v = Math.sin((x / 36) * Math.PI * 8 + (y / 36) * Math.PI * 14) + Math.sin((x / 36) * Math.PI * 4 - (y / 36) * Math.PI * 6);
      g.fillStyle = v > 1.1 ? '#ffdc5a' : v > -0.2 ? '#ff8c1e' : '#c83c14';
      g.fillRect(x, y, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
