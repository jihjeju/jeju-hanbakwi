import { sfx } from '../shared/engine/audio.js';
import { spiritSvg, faceSvg, camelliaSvg, tewakSvg, friendSvg, boltSvg } from './comic-art.js';
import './painted-comic.css';

// GAME START 뒤에 나오는 오프닝 만화 — 첫 화면 그림 타이틀과 같은 그림체.
// 네모 하나가 사선으로 5칸으로 갈라지고, 칸마다 그림이 차례로 움직입니다(이야기는 3D 만화와 같음).
//   ① 악령이 씌우면 웃던 한라산이 화나고, 빠져나가면 다시 웃음(반복)  ② 한라산이 불같이 화냄
//   ③ 제주의 보물(감귤·동백꽃·해녀의 테왁·돌하르방)이 검게 물들고 "?"가 뜸
//   ④ 계속 분출하는 한라산을 피해 친구 귤봇들이 도망  ⑤ 주인공 등장(슈퍼히어로 착지)
// 배경은 첫 화면 일러스트(public/img/title/bg.webp)를 칸마다 다른 곳을 잘라 쓰고,
// 귤봇·로봇·감귤·돌하르방은 그 그림에서 오려 낸 것(public/img/comic/),
// 그림에 없는 악령·한라산 얼굴·동백꽃·테왁·앞모습 친구 귤봇은 그 그림체를 따라 새로 그린 SVG(comic-art.js).
// 움직임은 거의 CSS(painted-comic.css): 칸에 .on 이 붙는 순간부터 재생됩니다.

const ART_W = 1673; // 일러스트 크기(px). 아래 좌표는 모두 이 그림 기준
const ART_H = 940;
const CRATER = [1370, 278]; // 보라 화산 분화구
// 칸 모양(페이지 기준 0~1, y 는 아래로) — 3D 만화와 같은 배치
const PANELS = [
  [[0, 0], [0.545, 0], [0.47, 0.345], [0, 0.37]],
  [[0.565, 0], [1, 0], [1, 0.305], [0.49, 0.343]],
  [[0, 0.39], [0.44, 0.366], [0.53, 0.645], [0, 0.615]],
  [[0.46, 0.365], [1, 0.325], [1, 0.69], [0.55, 0.647]],
  [[0, 0.635], [1, 0.71], [1, 1], [0, 1]],
];
const DURATION = [7.5, 4, 5, 5, 5.5];
const SPLIT = 0.9; // 큰 네모가 5칸으로 갈라지는 시간
// 칸마다 보여 줄 그림 부분(가운데를 맞춰 칸을 꽉 채움). 제목 글씨·시작 버튼이 그려진 곳은 피함.
// tall: 세로 화면용(없으면 wide 를 씀)
const VIEWS = [
  { wide: { x: 1185, y: 185, w: 488, h: 230 }, tall: { x: 1215, y: 150, w: 330, h: 310 } },
  { wide: { x: 1196, y: 252, w: 352, h: 160 } },
  { wide: { x: 730, y: 657, w: 640, h: 225 } },
  { wide: { x: 1185, y: 262, w: 488, h: 222 }, tall: { x: 1240, y: 150, w: 400, h: 374 } },
  { wide: { x: 525, y: 690, w: 700, h: 190 }, tall: { x: 525, y: 660, w: 470, h: 240 } },
];
const LAND = [820, 858]; // ⑤ 주인공이 내려앉는 자리(발끝)
const HERO_H = 118; // ⑤ 주인공 키(그림 px)
const HERO_RATIO = 217 / 519; // hero.webp 가로/세로

const url = (p) => new URL(p, document.baseURI).href;
const IMG = {
  bg: url('./img/title/bg.webp'),
  sprout: url('./img/title/sprout.webp'),
  hero: url('./img/comic/hero.webp'),
  robot: url('./img/comic/robot.webp'),
  tangerine: url('./img/comic/tangerine.webp'),
  harubang: url('./img/comic/harubang.webp'),
};

// 같은 그림이 매번 나오게 하는 작은 난수
function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const px = (v) => `${Math.round(v * 10) / 10}px`;

// 분화구에서 포물선으로 튀는 용암 덩어리들
function lava(n, seed, { spread = 160, rise = [60, 130], fall = [80, 160], size = [7, 15], dur = [1.1, 1.8], cls = 'lava' } = {}) {
  const r = rand(seed);
  const between = ([a, b]) => a + (b - a) * r();
  let out = '';
  for (let i = 0; i < n; i++) {
    const d = between(dur);
    const style = [
      `left:${px(CRATER[0] + (r() - 0.5) * 16)}`, `top:${px(CRATER[1] + 2)}`,
      `--dx:${px((r() - 0.5) * 2 * spread)}`, `--h:${px(between(rise))}`, `--dy:${px(between(fall))}`,
      `--sz:${px(between(size))}`, `--dur:${d.toFixed(2)}s`, `--del:${(-r() * d).toFixed(2)}s`,
    ].join(';');
    out += `<i class="${cls}" style="${style}"><b></b></i>`;
  }
  return out;
}
// 피어오르는 연기
function puffs(n, seed, { x = CRATER[0], y = CRATER[1], size = [40, 80], rise = 120, dur = 2.4 } = {}) {
  const r = rand(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const style = [
      `left:${px(x + (r() - 0.5) * 30)}`, `top:${px(y)}`, `--dx:${px((r() - 0.5) * 120)}`, `--rise:${px(rise * (0.7 + r() * 0.6))}`,
      `--sz:${px(size[0] + r() * (size[1] - size[0]))}`, `--dur:${dur}s`, `--del:${(-r() * dur).toFixed(2)}s`,
    ].join(';');
    out += `<i class="puff" style="${style}"></i>`;
  }
  return out;
}
// 보라 화산 몸통(빨갛게 물들이는 덮개의 모양)
const MOUNTAIN_CLIP = 'polygon(990px 452px, 1180px 380px, 1300px 312px, 1345px 280px, 1395px 278px, 1450px 305px, 1560px 360px, 1673px 400px, 1673px 470px, 990px 470px)';
const bolt = (x, y, w, h, pts, cls = '') => `<div class="bolt ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${boltSvg(pts)}</div>`;

// ── 칸마다의 그림 ────────────────────────────────────
function panelHTML(i) {
  const bg = `<img class="pc-bg" src="${IMG.bg}" alt="" draggable="false">`;
  const face = (cls = '') => `<div class="face ${cls}" style="left:1296px;top:308px;width:152px">${faceSvg(`fc${i}`)}</div>`;
  const tint = (cls = '') => `<div class="tint ${cls}" style="clip-path:${MOUNTAIN_CLIP}"></div>`;
  const glow = `<i class="crater-glow" style="left:${CRATER[0]}px;top:${CRATER[1]}px"></i>`;
  if (i === 0) {
    return {
      world: `${bg}${tint()}${glow}${face()}
        ${bolt(1215, 168, 150, 110, [[80, 0], [62, 30], [74, 38], [48, 70], [60, 76], [30, 100]], 'b1')}
        ${bolt(1420, 160, 170, 110, [[20, 0], [40, 28], [28, 36], [58, 66], [46, 72], [74, 100]], 'b2')}
        <div class="spirit" style="left:${CRATER[0]}px;top:${CRATER[1]}px">${spiritSvg('sp0')}</div>`,
      layer: '',
    };
  }
  if (i === 1) {
    return {
      world: `${bg}${tint('hot')}${glow}${face('mad')}
        ${puffs(10, 21, { size: [36, 70], rise: 110 })}
        ${lava(32, 7, { spread: 160, rise: [50, 120], fall: [90, 150], size: [8, 17] })}
        ${bolt(1205, 236, 110, 90, [[90, 0], [70, 30], [82, 36], [50, 66], [62, 72], [24, 100]], 'b1')}
        ${bolt(1450, 236, 110, 90, [[10, 0], [32, 30], [20, 36], [52, 64], [40, 70], [80, 100]], 'b2')}`,
      layer: '<div class="redsky"></div><div class="flash red"></div>',
    };
  }
  if (i === 2) {
    const treasures = [
      ['tangerine', `<img src="${IMG.tangerine}" alt="">`],
      ['camellia', camelliaSvg('cm2')],
      ['tewak', tewakSvg('tw2')],
      ['harubang', `<img src="${IMG.harubang}" alt="">`],
    ];
    const fog = [0, 1, 2, 3, 4, 5].map((k) => `<i class="fog" style="--k:${k};top:${15 + ((k * 37) % 70)}%"></i>`).join('');
    return {
      world: `${bg}`,
      layer: `<div class="treasures">${treasures.map(([name, art], k) => `
        <div class="tr ${name}" style="--k:${k};left:${13 + k * 20.5}%">
          <div class="tr-bob"><div class="tr-art">${art}</div></div><b class="q">?</b>
        </div>`).join('')}</div>${fog}`,
    };
  }
  if (i === 3) {
    // 멀리 화산 밑에서 앞으로 달려나온 뒤 제자리에서 허둥지둥
    const runners = [
      { x: 1300, w: 54, art: friendSvg('fa', '#ff8c1a'), sx: 90, del: 0.2 },
      { x: 1395, w: 62, art: `<img src="${IMG.robot}" alt="">`, sx: 60, del: 0.55, robot: true },
      { x: 1490, w: 58, art: friendSvg('fb', '#ffb21a'), sx: -40, del: 0.35 },
      { x: 1590, w: 50, art: friendSvg('fc', '#ff6a2a'), sx: -150, del: 0.8 },
    ];
    return {
      world: `${bg}${tint('hot')}${glow}
        ${puffs(9, 33, { size: [34, 64], rise: 100 })}
        ${lava(20, 11, { spread: 230, rise: [40, 90], fall: [130, 200], size: [6, 12], dur: [1.3, 2.1] })}
        ${runners.map((r, k) => `<div class="run${r.robot ? ' robot' : ''}" style="left:${r.x - r.w / 2}px;top:${478 - r.w * (r.robot ? 1.15 : 1.5)}px;width:${r.w}px;--sx:${r.sx}px;--del:${r.del}s;--k:${k}">
          <div class="run-jit"><div class="run-bob">${r.art}</div></div></div>`).join('')}`,
      layer: '<div class="redsky soft"></div>',
    };
  }
  // ⑤ 주인공 등장
  const hw = HERO_H * HERO_RATIO;
  const r = rand(5);
  const debris = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * Math.PI + (r() - 0.5) * 0.3;
    return `<i class="debris" style="left:${LAND[0]}px;top:${LAND[1] - 4}px;--dx:${px(-Math.cos(a) * (60 + r() * 70))};--h:${px(30 + r() * 50)};--dy:${px(20 + r() * 20)};--sz:${px(5 + r() * 7)};--rot:${Math.round(r() * 720 - 360)}deg"><b></b></i>`;
  }).join('');
  const dust = Array.from({ length: 6 }, (_, k) => `<i class="dust" style="left:${LAND[0]}px;top:${LAND[1] - 6}px;--dx:${px((k - 2.5) * 34)};--sz:${px(30 + (k % 3) * 10)}"></i>`).join('');
  return {
    world: `${bg}
      <i class="beam" style="left:${LAND[0] - 14}px;top:${LAND[1] - 320}px;height:${320 - HERO_H * 0.3}px"></i>
      <i class="aura" style="left:${LAND[0]}px;top:${LAND[1] - HERO_H / 2}px"></i>
      <svg class="cracks" style="left:${LAND[0] - 80}px;top:${LAND[1] - 12}px" width="160" height="30" viewBox="0 0 160 30" aria-hidden="true">
        <path d="M80 10 L60 14 L44 12 L26 18 L8 16 M80 10 L98 15 L116 12 L132 19 L152 17 M70 12 L64 24 M92 13 L100 26" />
      </svg>
      <i class="ring" style="left:${LAND[0]}px;top:${LAND[1]}px"></i>
      ${debris}${dust}
      <div class="hero" style="left:${px(LAND[0] - hw / 2)};top:${px(LAND[1] - HERO_H)};width:${px(hw)};height:${HERO_H}px">
        <div class="hero-squash">
          <img class="sprout" src="${IMG.sprout}" alt="" draggable="false">
          <img class="body" src="${IMG.hero}" alt="" draggable="false">
          <i class="shine" style="--mask:url('${IMG.hero}')"></i>
        </div>
      </div>`,
    layer: '<div class="speed"></div><div class="flash"></div>',
  };
}

// 칸 크기에 맞춰 그림 부분(view)이 칸을 꽉 채우도록: 배율과 위치
function fitView(v, bw, bh) {
  let s = Math.max(bw / v.w, bh / v.h, bw / ART_W, bh / ART_H);
  let tx = bw / 2 - (v.x + v.w / 2) * s;
  let ty = bh / 2 - (v.y + v.h / 2) * s;
  tx = Math.min(0, Math.max(bw - ART_W * s, tx));
  ty = Math.min(0, Math.max(bh - ART_H * s, ty));
  return { s, tx, ty };
}

export function playPaintedComic(stage, { onDone } = {}) {
  const root = document.createElement('div');
  root.className = 'pcomic';
  root.innerHTML = `
    <div class="pc-page"><div class="pc-whole"></div>
      ${PANELS.map((_, i) => {
        const { world, layer } = panelHTML(i);
        return `<div class="pc-panel p${i + 1}" style="--i:${i};--dur:${DURATION[i]}s">
          <div class="pc-cam"><div class="pc-kb"><div class="pc-shake">
            <div class="pc-world">${world}</div>
            <div class="pc-layer">${layer}</div>
          </div></div></div>
          <svg class="pc-outline" aria-hidden="true"><polygon /></svg>
        </div>`;
      }).join('')}
    </div>
    <button class="comic-skip" type="button">건너뛰기 ▶▶</button>
    <button class="comic-go primary" type="button">모험 시작! ▶</button>`;
  document.body.appendChild(root);
  const pageEl = root.querySelector('.pc-page');
  const panelEls = [...root.querySelectorAll('.pc-panel')];
  const goBtn = root.querySelector('.comic-go');

  // 페이지 배치(화면 크기에 맞춤)
  function layout() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const tall = W < H;
    const aspect = tall ? 0.72 : 1.5;
    let pw = Math.min(W * 0.94, (H - 40) * aspect);
    let ph = pw / aspect;
    if (ph > H - 40) { ph = H - 40; pw = ph * aspect; }
    const px0 = (W - pw) / 2;
    const py0 = (H - ph) / 2;
    const PAD = 12;
    Object.assign(pageEl.style, { left: `${px0 - PAD}px`, top: `${py0 - PAD}px`, width: `${pw + PAD * 2}px`, height: `${ph + PAD * 2}px` });
    panelEls.forEach((el, i) => {
      const pts = PANELS[i].map(([x, y]) => [PAD + x * pw, PAD + y * ph]);
      const xs = pts.map((q) => q[0]);
      const ys = pts.map((q) => q[1]);
      const bx = Math.min(...xs);
      const by = Math.min(...ys);
      const bw = Math.max(...xs) - bx;
      const bh = Math.max(...ys) - by;
      const local = pts.map(([x, y]) => [x - bx, y - by]);
      Object.assign(el.style, { left: `${bx}px`, top: `${by}px`, width: `${bw}px`, height: `${bh}px` });
      el.style.clipPath = `polygon(${local.map(([x, y]) => `${x}px ${y}px`).join(',')})`;
      el.style.setProperty('--ph', `${bh}px`);
      el.style.setProperty('--pw', `${bw}px`);
      el.querySelector('.pc-outline polygon').setAttribute('points', local.map((q) => q.join(',')).join(' '));
      const v = (tall && VIEWS[i].tall) || VIEWS[i].wide;
      const f = fitView(v, bw, bh);
      el.querySelector('.pc-world').style.transform = `translate(${f.tx}px, ${f.ty}px) scale(${f.s})`;
      el.style.setProperty('--s', f.s);
      if (i === PANELS.length - 1) {
        // 집중선 가운데 = 주인공
        el.style.setProperty('--fx', `${f.tx + LAND[0] * f.s}px`);
        el.style.setProperty('--fy', `${f.ty + (LAND[1] - HERO_H * 0.55) * f.s}px`);
      }
    });
  }
  layout();
  window.addEventListener('resize', layout);

  // ── 진행 ──
  let cur = -1;
  let running = true;
  let finished = false;
  const t0 = performance.now();
  const startedAt = [];
  const timers = [];
  const later = (sec, fn) => timers.push(setTimeout(() => running && fn(), sec * 1000));
  let roarLoop = 0;
  const now = () => (performance.now() - t0) / 1000;

  function start(i) {
    cur = i;
    startedAt[i] = now();
    panelEls[i].classList.add('on');
    sfx.whoosh();
    clearInterval(roarLoop);
    if (i === 0) {
      // 악령이 씌울 때마다(3.6초에 한 번) 으르렁
      later(1.55, () => {
        if (cur === 0) sfx.roar();
        roarLoop = setInterval(() => { if (running && cur === 0) sfx.roar(); }, 3600);
      });
    }
    if (i === 1) { later(0.15, () => { sfx.boom(); sfx.roar(); }); later(2.0, () => sfx.boom()); }
    if (i === 2) [0, 1, 2, 3].forEach((k) => later(1.3 + k * 0.65, () => sfx.tick()));
    if (i === 3) { later(0.4, () => sfx.boom()); later(2.6, () => sfx.boom()); }
    if (i === 4) {
      later(0.2, () => sfx.whoosh());
      later(1.05, () => { sfx.slam(); sfx.boom(); });
      later(2.2, () => sfx.win());
    }
  }
  function advance() {
    if (!running || cur < 0) return;
    if (now() - startedAt[cur] < 0.4) return;
    if (cur < PANELS.length - 1) start(cur + 1);
    else if (now() - startedAt[cur] > 2.4) finish();
  }
  function finish() {
    if (finished) return;
    finished = true;
    running = false;
    timers.forEach(clearTimeout);
    clearInterval(roarLoop);
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', layout);
    root.classList.add('out');
    setTimeout(() => root.remove(), 300);
    onDone?.();
  }
  root.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    advance();
  });
  root.querySelector('.comic-skip').addEventListener('click', finish);
  goBtn.addEventListener('click', finish);
  stage?.input?.onAction((a) => {
    if (!running) return;
    if (a === 'jump' || a === 'confirm' || a === 'punch') advance();
    if (a === 'pause') finish();
  });

  let raf = 0;
  function tick() {
    if (!running) return;
    const t = now();
    if (cur < 0 && t >= SPLIT) start(0);
    if (cur >= 0 && cur < PANELS.length - 1 && t - startedAt[cur] >= DURATION[cur]) start(cur + 1);
    if (cur === PANELS.length - 1 && t - startedAt[cur] > DURATION[cur]) goBtn.classList.add('show');
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  return { finish };
}
