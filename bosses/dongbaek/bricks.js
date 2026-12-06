import * as THREE from 'three';
import { toy } from '../../src/shared/engine/materials.js';

// Kenney "Platformer Bricks"(CC0) 블록 그림 public/models/dongbaek/<name>.png 을 상자 겉면에 입힘.
//   그림 한 장(70×105)은 위쪽 70×70 이 블록 윗면, 아래 70×35 가 앞면(풀·흙 무늬 테두리)이라
//   두 조각으로 잘라 상자의 윗면 / 앞·옆면에 따로 붙입니다.
//   brickBox(name, w, h, d, { repeat })  겉면을 입힌 상자(가운데 기준). repeat: 가로로 그림을 몇 번 되풀이할지
//   brickRow(kind, w, h, d)              왼쪽 끝 + 가운데 3칸 + 오른쪽 끝 = 5칸짜리 발판(kind: stone | mud | grass | dirt)
//   plantSprite(name)                    풀 한 포기(plant, plantSand)
const BASE = new URL(import.meta.env?.DEV ? '/models/dongbaek/' : '../models/dongbaek/', import.meta.url);
const TILE_W = 70;
const TOP_H = 70;
const FRONT_H = 35;

const parts = new Map(); // name → { top, front } (잘라 낸 CanvasTexture)
function crop(name) {
  if (parts.has(name)) return parts.get(name);
  const mk = (h) => {
    const c = document.createElement('canvas');
    c.width = TILE_W;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const p = { top: mk(TOP_H), front: mk(FRONT_H), loaded: false };
  const img = new Image();
  img.onload = () => {
    p.top.image.getContext('2d').drawImage(img, 0, 0, TILE_W, TOP_H, 0, 0, TILE_W, TOP_H);
    p.front.image.getContext('2d').drawImage(img, 0, TOP_H, TILE_W, FRONT_H, 0, 0, TILE_W, FRONT_H);
    p.loaded = true;
    // 되풀이 횟수가 다른 복사본(texMat)도 모두 다시 올리게
    for (const t of copies.get(p.top) ?? []) t.needsUpdate = true;
    for (const t of copies.get(p.front) ?? []) t.needsUpdate = true;
  };
  img.src = new URL(`${name}.png`, BASE).href;
  parts.set(name, p);
  return p;
}

const copies = new Map(); // 원본 CanvasTexture → 복사본들
const mats = new Map();
function texMat(tex, rx, ry, tint = 0xffffff) {
  const key = `${tex.uuid}:${rx}:${ry}:${tint}`;
  if (!mats.has(key)) {
    const t = tex.clone(); // 같은 그림, 되풀이 횟수만 다르게
    t.repeat.set(rx, ry);
    if (!copies.has(tex)) copies.set(tex, []);
    copies.get(tex).push(t);
    t.needsUpdate = true;
    const m = toy(tint, { cache: false });
    m.map = t;
    mats.set(key, m);
  }
  return mats.get(key);
}

const unit = new THREE.BoxGeometry(1, 1, 1);
// 상자 겉면 순서: +x, -x, +y(윗면), -y(밑면), +z(앞면), -z(뒷면)
export function brickBox(name, w, h, d, { repeat = 1, frontRows = 1, under = 0x6a6670 } = {}) {
  const p = crop(name);
  const tint = name.startsWith('stone') ? 0xc9ced4 : 0xffffff; // 돌은 햇빛에 너무 하얘 보여 살짝 어둡게
  const side = texMat(p.front, 1, frontRows, tint);
  const plain = toy(under);
  const m = new THREE.Mesh(unit, [side, side, texMat(p.top, repeat, 1, tint), plain, texMat(p.front, repeat, frontRows, tint), plain]);
  m.scale.set(w, h, d);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const NAMES = {
  stone: ['stoneLeft', 'stoneMid', 'stoneRight'],
  mud: ['mudLeft', 'mudMid', 'mudRight'],
  grass: ['grassLeft', 'grassMid', 'grassRight'],
  dirt: ['dirtLeft', 'dirtMid', 'dirtRight'],
};
export function brickRow(kind, w, h, d) {
  const [L, M, R] = NAMES[kind];
  const seg = w / 5;
  const g = new THREE.Group();
  const l = brickBox(L, seg, h, d);
  l.position.x = -2 * seg;
  const mid = brickBox(M, seg * 3, h, d, { repeat: 3 });
  const r = brickBox(R, seg, h, d);
  r.position.x = 2 * seg;
  g.add(l, mid, r);
  return g;
}

const plantMats = new Map();
export function plantSprite(name = 'plant') {
  if (!plantMats.has(name)) {
    const t = new THREE.TextureLoader().load(new URL(`${name}.png`, BASE).href);
    t.colorSpace = THREE.SRGBColorSpace;
    plantMats.set(name, new THREE.SpriteMaterial({ map: t, alphaTest: 0.1 }));
  }
  const sp = new THREE.Sprite(plantMats.get(name));
  sp.scale.set(0.9, 1.35, 1); // 그림 비율 70×105
  sp.center.set(0.5, 0.06); // 발(풀 뿌리)을 기준으로
  return sp;
}
