import * as THREE from 'three';

// 하늘 배경: Kenney Skyboxes(CC0)의 skybox-morning.png 를 주황빛으로 물들여 world 의 하늘 공에 입힘.
// public/models/hallasan/ 위치: 개발 서버에선 /models/, 빌드 후엔 assets/ 옆의 models/
const BASE = new URL(import.meta.env?.DEV ? '/models/hallasan/' : '../models/hallasan/', import.meta.url);

// 밝기에 따라 주황 계열로 다시 칠함: 밝은 하늘 → 환한 주황, 그림 속 구름(조금 어두운 곳) → 붉은 주황.
// 구름 모양이 살아 있도록 밝기 차이를 키움. 위로 갈수록 살짝 진하게.
const DARK = [196, 62, 36];
const LIGHT = [255, 168, 78];
function recolor(g, w, h) {
  const im = g.getImageData(0, 0, w, h);
  const d = im.data;
  for (let y = 0; y < h; y++) {
    const up = 1 - Math.min(1, y / (h * 0.5)); // 1 = 맨 위, 0 = 지평선 아래
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      let k = Math.min(1, Math.max(0, (l - 175) / 62));
      k = k * k * (3 - 2 * k) * (1 - up * 0.25);
      d[i] = DARK[0] + (LIGHT[0] - DARK[0]) * k;
      d[i + 1] = DARK[1] + (LIGHT[1] - DARK[1]) * k;
      d[i + 2] = DARK[2] + (LIGHT[2] - DARK[2]) * k;
    }
  }
  g.putImageData(im, 0, 0);
}

export function orangeSky(world, file = 'skybox-morning.png') {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const w = Math.min(2048, img.width);
    const h = Math.round((w * img.height) / img.width);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0, w, h);
    recolor(g, w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    world.sky.material = new THREE.MeshBasicMaterial({
      map: tex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    });
    world.sky.scale.set(-1, 1, 1); // 안쪽에서 볼 때 좌우가 뒤집히지 않게
  };
  img.src = new URL(file, BASE).href;
}
