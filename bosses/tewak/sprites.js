import * as THREE from 'three';

// 그림(스프라이트) 모음.
//   kenney(name)        Kenney "Fish Pack"(CC0) 그림 public/models/tewak/<name>.png
//   drawn.<이름>()       묶음에 없는 것(해파리·돌고래·상어·문어·전복·성게·해삼·거품·쉴드 거품·조준)을 같은 그림체로 직접 그림
//   plane(tex, w, h)    그림을 붙인 납작한 판(카메라가 정면에서 보므로 그대로 보임)
const BASE = new URL(import.meta.env?.DEV ? '/models/tewak/' : '../models/tewak/', import.meta.url);
const loader = new THREE.TextureLoader();
const cache = new Map();

function prep(t) {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function kenney(name) {
  if (!cache.has(name)) cache.set(name, prep(loader.load(new URL(`${name}.png`, BASE).href)));
  return cache.get(name);
}

const mats = new Map();
// flip: 좌우 뒤집기(Kenney 물고기는 오른쪽을 봄 → 왼쪽으로 헤엄칠 땐 뒤집음), tint: 색 곱하기, opacity
export function plane(tex, w, h, { flip = false, tint = 0xffffff, opacity = 1, depthWrite = true } = {}) {
  const key = [tex.uuid, tint, opacity, depthWrite].join();
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshBasicMaterial({
      map: tex, color: tint, transparent: true, opacity, alphaTest: opacity < 1 ? 0 : 0.05,
      depthWrite, toneMapped: false, side: THREE.DoubleSide,
    }));
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.get(key));
  if (flip) m.scale.x = -1;
  return m;
}

// ── 직접 그린 그림(Kenney 그림체: 단색 + 진한 테두리 + 밝은 배) ───────
const INK = '#2b3a55';
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.lineJoin = 'round';
  g.lineCap = 'round';
  draw(g, w, h);
  return prep(new THREE.CanvasTexture(c));
}
const fillStroke = (g, fill, lw = 8, stroke = INK) => {
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = lw;
  g.strokeStyle = stroke;
  g.stroke();
};
const memo = (fn) => { let v; return () => (v ??= fn()); };

export const drawn = {
  // 해파리: 분홍 갓 + 구불구불 다리
  jelly: memo(() => canvasTex(128, 160, (g) => {
    g.lineWidth = 7;
    g.strokeStyle = '#d27bc7';
    for (const x of [36, 52, 68, 84, 96]) {
      g.beginPath();
      g.moveTo(x, 70);
      g.bezierCurveTo(x - 12, 100, x + 12, 120, x - 4, 152);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(14, 74);
    g.bezierCurveTo(14, 8, 114, 8, 114, 74);
    g.quadraticCurveTo(98, 84, 82, 74);
    g.quadraticCurveTo(64, 86, 46, 74);
    g.quadraticCurveTo(30, 84, 14, 74);
    g.closePath();
    fillStroke(g, '#f4a6e6', 7, '#8a3f86');
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.ellipse(46, 40, 14, 9, -0.5, 0, Math.PI * 2);
    g.fill();
  })),
  // 거품(묶음에 거품 그림이 덜 올라와서 직접): 하얀 고리 + 반짝
  bubble: memo(() => canvasTex(64, 64, (g) => {
    g.beginPath();
    g.arc(32, 32, 24, 0, Math.PI * 2);
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.arc(23, 22, 5, 0, Math.PI * 2);
    g.fill();
  })),
  // 회색 돌고래(왼쪽을 봄): 회색 몸 + 밝은 배 + 주둥이 + 휘어진 등지느러미 + 가로 꼬리
  dolphin: memo(() => canvasTex(512, 256, (g) => {
    const grey = '#8d99a8';
    const dark = '#76838f';
    // 꼬리(옆에서 본 초승달 꼬리지느러미)
    g.beginPath();
    g.moveTo(410, 120);
    g.quadraticCurveTo(450, 70, 498, 52);
    g.quadraticCurveTo(476, 104, 470, 128);
    g.quadraticCurveTo(480, 160, 500, 202);
    g.quadraticCurveTo(450, 180, 410, 138);
    g.closePath();
    fillStroke(g, dark, 10);
    // 휘어진 등지느러미
    g.beginPath();
    g.moveTo(228, 82);
    g.quadraticCurveTo(262, 50, 268, 14);
    g.quadraticCurveTo(300, 50, 312, 92);
    g.closePath();
    fillStroke(g, dark, 10);
    // 몸(둥근 이마 + 길쭉한 몸)
    g.beginPath();
    g.moveTo(26, 142);
    g.quadraticCurveTo(50, 128, 86, 124);
    g.bezierCurveTo(100, 82, 170, 70, 250, 78);
    g.bezierCurveTo(340, 86, 400, 108, 430, 128);
    g.bezierCurveTo(400, 150, 350, 172, 280, 178);
    g.bezierCurveTo(190, 188, 110, 180, 80, 162);
    g.quadraticCurveTo(48, 160, 26, 142);
    g.closePath();
    fillStroke(g, grey, 10);
    // 밝은 배
    g.beginPath();
    g.moveTo(40, 150);
    g.quadraticCurveTo(70, 156, 96, 158);
    g.bezierCurveTo(170, 176, 260, 172, 340, 160);
    g.bezierCurveTo(270, 184, 150, 190, 92, 168);
    g.quadraticCurveTo(60, 164, 40, 150);
    g.closePath();
    g.fillStyle = '#e4e9ef';
    g.fill();
    // 반짝임
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(170, 100, 46, 10, -0.12, 0, Math.PI * 2);
    g.fill();
    // 가슴지느러미
    g.beginPath();
    g.moveTo(150, 160);
    g.quadraticCurveTo(160, 214, 200, 230);
    g.quadraticCurveTo(200, 190, 188, 162);
    g.closePath();
    fillStroke(g, dark, 9);
    // 눈, 웃는 입, 숨구멍
    g.fillStyle = INK;
    g.beginPath();
    g.arc(112, 122, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(109, 119, 3.5, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(34, 146);
    g.quadraticCurveTo(70, 156, 102, 146);
    g.stroke();
    g.beginPath();
    g.moveTo(150, 84);
    g.quadraticCurveTo(160, 78, 170, 84);
    g.stroke();
  })),
  // 거품 방울에 갇힌 하늘색 방패(닿으면 쉴드)
  shieldBubble: memo(() => canvasTex(256, 256, (g) => {
    // 방울 속 옅은 물빛
    const in_ = g.createRadialGradient(100, 96, 10, 128, 128, 112);
    in_.addColorStop(0, 'rgba(255,255,255,0.45)');
    in_.addColorStop(0.7, 'rgba(190,240,255,0.22)');
    in_.addColorStop(1, 'rgba(140,220,255,0.35)');
    g.beginPath();
    g.arc(128, 128, 112, 0, Math.PI * 2);
    g.fillStyle = in_;
    g.fill();
    // 방패: 위는 평평, 아래는 뾰족
    g.beginPath();
    g.moveTo(84, 74);
    g.lineTo(172, 74);
    g.lineTo(172, 124);
    g.quadraticCurveTo(170, 168, 128, 196);
    g.quadraticCurveTo(86, 168, 84, 124);
    g.closePath();
    fillStroke(g, '#4fc3ff', 10, '#14558f');
    g.beginPath();
    g.moveTo(128, 86);
    g.lineTo(128, 182);
    g.moveTo(96, 112);
    g.lineTo(160, 112);
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.ellipse(104, 92, 12, 7, -0.4, 0, Math.PI * 2);
    g.fill();
    // 방울 테두리 + 반짝
    g.beginPath();
    g.arc(128, 128, 112, 0, Math.PI * 2);
    g.lineWidth = 9;
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.stroke();
    g.lineWidth = 12;
    g.beginPath();
    g.arc(128, 128, 88, Math.PI * 1.1, Math.PI * 1.45);
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(70, 92, 9, 0, Math.PI * 2);
    g.fill();
  })),
  // 락온 조준(빨간 고리 + 십자)
  reticle: memo(() => canvasTex(128, 128, (g) => {
    g.strokeStyle = '#ff3b30';
    g.lineWidth = 9;
    g.beginPath();
    g.arc(64, 64, 44, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 8;
    for (const [x0, y0, x1, y1] of [[64, 4, 64, 34], [64, 94, 64, 124], [4, 64, 34, 64], [94, 64, 124, 64]]) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    g.fillStyle = '#ff3b30';
    g.beginPath();
    g.arc(64, 64, 6, 0, Math.PI * 2);
    g.fill();
  })),
  // 상어(왼쪽을 봄)
  shark: memo(() => canvasTex(512, 256, (g) => {
    // 꼬리
    g.beginPath();
    g.moveTo(400, 128);
    g.lineTo(492, 40);
    g.quadraticCurveTo(470, 128, 496, 214);
    g.closePath();
    fillStroke(g, '#7d93b5', 10);
    // 등지느러미
    g.beginPath();
    g.moveTo(220, 84);
    g.quadraticCurveTo(262, 18, 300, 22);
    g.quadraticCurveTo(286, 60, 300, 92);
    g.closePath();
    fillStroke(g, '#7d93b5', 10);
    // 몸
    g.beginPath();
    g.moveTo(30, 132);
    g.bezierCurveTo(60, 70, 200, 66, 300, 86);
    g.bezierCurveTo(370, 98, 410, 116, 420, 128);
    g.bezierCurveTo(400, 150, 360, 176, 300, 180);
    g.bezierCurveTo(200, 196, 70, 190, 30, 132);
    g.closePath();
    fillStroke(g, '#93a8c8', 10);
    // 흰 배
    g.beginPath();
    g.moveTo(44, 142);
    g.bezierCurveTo(110, 150, 220, 160, 330, 168);
    g.bezierCurveTo(250, 192, 100, 192, 44, 142);
    g.closePath();
    g.fillStyle = '#eef3fa';
    g.fill();
    // 가슴지느러미
    g.beginPath();
    g.moveTo(170, 160);
    g.quadraticCurveTo(190, 222, 238, 236);
    g.quadraticCurveTo(232, 196, 222, 166);
    g.closePath();
    fillStroke(g, '#7d93b5', 9);
    // 아가미, 눈, 입
    g.lineWidth = 6;
    g.strokeStyle = INK;
    for (const x of [140, 156, 172]) {
      g.beginPath();
      g.moveTo(x, 112);
      g.quadraticCurveTo(x - 8, 132, x, 150);
      g.stroke();
    }
    g.fillStyle = INK;
    g.beginPath();
    g.arc(86, 112, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(83, 109, 3.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(44, 146);
    g.quadraticCurveTo(80, 160, 116, 150);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) {
      const x = 56 + i * 12;
      g.beginPath();
      g.moveTo(x, 151 + i * 0.6);
      g.lineTo(x + 5, 160);
      g.lineTo(x + 10, 151 + i * 0.6);
      g.fill();
    }
  })),
  // 문어 머리(정면에 가깝게, 짧은 다리들)
  octopus: memo(() => canvasTex(512, 512, (g) => {
    const red = '#e8604c';
    for (let i = 0; i < 6; i++) {
      const x = 110 + i * 58;
      g.beginPath();
      g.moveTo(x - 24, 300);
      g.bezierCurveTo(x - 40, 400, x + 40, 420, x + (i % 2 ? 50 : -50), 490);
      g.lineTo(x + (i % 2 ? 70 : -30), 480);
      g.bezierCurveTo(x + 50, 400, x + 30, 360, x + 26, 300);
      g.closePath();
      fillStroke(g, '#d9533f', 10);
    }
    g.beginPath();
    g.moveTo(80, 300);
    g.bezierCurveTo(40, 40, 472, 40, 432, 300);
    g.bezierCurveTo(400, 350, 112, 350, 80, 300);
    g.closePath();
    fillStroke(g, red, 12);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(190, 130, 40, 24, -0.5, 0, Math.PI * 2);
    g.fill();
    // 무서운 눈
    for (const x of [196, 316]) {
      g.beginPath();
      g.ellipse(x, 240, 36, 40, 0, 0, Math.PI * 2);
      fillStroke(g, '#fff6d8', 9);
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(x + (x < 256 ? 8 : -8), 248, 14, 20, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.lineWidth = 12;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(150, 186);
    g.lineTo(236, 210);
    g.moveTo(362, 186);
    g.lineTo(276, 210);
    g.stroke();
  })),
  // 문어 다리 한 가닥(가로로 길게, 오른쪽이 뿌리, 왼쪽이 끝)
  tentacle: memo(() => canvasTex(1024, 128, (g) => {
    g.beginPath();
    g.moveTo(1024, 22);
    g.bezierCurveTo(700, 10, 300, 40, 40, 58);
    g.quadraticCurveTo(6, 64, 40, 74);
    g.bezierCurveTo(300, 92, 700, 120, 1024, 108);
    g.closePath();
    fillStroke(g, '#e8604c', 10);
    g.fillStyle = '#ffd2b8';
    for (let i = 0; i < 16; i++) {
      const x = 90 + i * 58;
      const y = 70 + (x / 1024) * 24;
      const r = 6 + (x / 1024) * 9;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#b8402e';
      g.stroke();
    }
  })),
  // 전복: 타원 껍데기 + 숨구멍 줄
  abalone: memo(() => canvasTex(128, 128, (g) => {
    g.beginPath();
    g.ellipse(64, 66, 52, 38, -0.3, 0, Math.PI * 2);
    fillStroke(g, '#8a7a5a', 8);
    g.beginPath();
    g.ellipse(70, 70, 34, 22, -0.3, 0, Math.PI * 2);
    g.fillStyle = '#b6a27a';
    g.fill();
    g.fillStyle = '#4a3f2e';
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(26 + i * 16, 50 - i * 5, 4, 0, Math.PI * 2);
      g.fill();
    }
  })),
  // 성게: 보라 가시 공
  urchin: memo(() => canvasTex(128, 128, (g) => {
    g.lineWidth = 6;
    g.strokeStyle = '#3c2450';
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      g.beginPath();
      g.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20);
      g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60);
      g.stroke();
    }
    g.beginPath();
    g.arc(64, 64, 32, 0, Math.PI * 2);
    fillStroke(g, '#6a3d8a', 8, '#2a1838');
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.arc(52, 52, 9, 0, Math.PI * 2);
    g.fill();
  })),
  // 해삼: 길쭉하고 오돌토돌
  cucumber: memo(() => canvasTex(160, 96, (g) => {
    g.beginPath();
    g.moveTo(20, 48);
    g.bezierCurveTo(20, 14, 140, 10, 144, 46);
    g.bezierCurveTo(146, 80, 24, 84, 20, 48);
    g.closePath();
    fillStroke(g, '#9a4a3a', 8);
    g.fillStyle = '#c86a50';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.arc(36 + i * 16, 30 + (i % 2) * 6, 6, 0, Math.PI * 2);
      g.fill();
    }
  })),
};
