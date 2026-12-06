import * as THREE from 'three';
import { kenney, drawn, plane } from './sprites.js';
import { H, PHASES, END_T, DOLPHIN_X, BUBBLE_R, gateX, bubbleX, dolphinY } from './logic.js';
import { jejuTewak } from '../../src/title/treasures.js';
import { questionSprite } from '../../src/title/comic-style.js';
import { lowPoly } from '../../src/title/lowpoly.js';

// 협재 바닷속 장면: Kenney Fish Pack 그림체(밝은 하늘색 바다, 모래 바닥, 해초).
//   const sea = buildSea(scene, level)
//   sea.update(dt, t, swimmer, particles)   t: 게임 시간(logic 과 같은 시계)
//   sea.reveal()                             끝: 문어가 물러가고 검게 물든 "?" 테왁이 떠오름 → 원래대로
//   sea.restored, sea.tewakPos               되돌아온 정도(0~1), 테왁 자리
//   sea.lunge()                              상어가 던질 때 움찔
const P = Object.fromEntries(PHASES.map((p) => [p.name, p]));
const speedAt = (t) => (t < P.wave2.t0 ? 4.2 : 5.0); // 바닥이 흘러가는 빠르기(관문과 같게)
const wrap = (v, lo, len) => ((((v - lo) % len) + len) % len) + lo;
const FISH = ['fish_orange_outline', 'fish_red_outline', 'fish_pink_outline', 'fish_grey_outline'];

export function buildSea(scene, level) {
  const root = new THREE.Group();
  scene.add(root);

  // ── 배경: 위는 밝고 아래로 갈수록 짙은 바다 ──────────────
  const bgTex = (() => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#bfeefd');
    gr.addColorStop(0.35, '#7fd0f2');
    gr.addColorStop(1, '#3a9ad8');
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(400, 70), new THREE.MeshBasicMaterial({ map: bgTex, toneMapped: false, fog: false, depthWrite: false }));
  bg.position.set(0, 4, -40);
  root.add(bg);

  // 위에서 비치는 햇살 줄기
  const rayMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const rays = [];
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(1.4 + (i % 3) * 0.7, 16), rayMat);
    r.rotation.z = -0.35;
    r.position.set(-6 + i * 5, 6, -18);
    r.userData.base = r.position.x;
    root.add(r);
    rays.push(r);
  }

  // 먼 해초 그림자(하늘색으로 물들인 해초, 천천히 흐름)
  // 멀리(z=-14) 있어서 원근 때문에 화면에선 위로 떠 보임 → 밑동을 충분히 낮춰(FAR_FLOOR)
  // 앞쪽 모래 뒤로 숨겨, 해초 아래 끝선이 보이지 않고 바닥에 붙어 있게 함
  const far = [];
  const FAR_LEN = 48;
  const FAR_FLOOR = -5.2;
  const weeds = ['seaweed_green_a', 'seaweed_green_c', 'seaweed_grass_a', 'seaweed_pink_a', 'seaweed_green_b', 'rock_a', 'seaweed_pink_c'];
  for (let i = 0; i < 16; i++) {
    const n = weeds[i % weeds.length];
    const s = 3.6 + ((i * 37) % 10) / 5;
    const m = plane(kenney(n), s, s, { tint: 0x8fcdf0, depthWrite: false, opacity: 0.85 });
    m.position.set(i * 3.1, FAR_FLOOR + s / 2, -14);
    m.userData.base = i * 3.1;
    root.add(m);
    far.push(m);
  }

  // ── 바닥: 모래 타일 두 줄(위 줄은 물결 모양 윗면) ─────────────
  const TILE = 1.25;
  const tiles = [];
  const TILE_N = 26;
  const sandTops = ['terrain_sand_top_a', 'terrain_sand_top_b', 'terrain_sand_top_c', 'terrain_sand_top_d', 'terrain_sand_top_e', 'terrain_sand_top_f'];
  for (let i = 0; i < TILE_N; i++) {
    const top = plane(kenney(sandTops[(i * 5) % sandTops.length]), TILE + 0.02, TILE + 0.02);
    top.position.set(0, -TILE / 2 + 0.12, -1);
    const under = plane(kenney(i % 4 === 1 ? 'terrain_sand_b' : 'terrain_sand_a'), TILE + 0.02, TILE + 0.02);
    under.position.set(0, -TILE * 1.5 + 0.12, -1);
    const dirt = plane(kenney('terrain_dirt_top_a'), TILE + 0.02, TILE + 0.02);
    dirt.position.set(0, -TILE * 2.5 + 0.12, -1);
    const col = new THREE.Group();
    col.add(top, under, dirt);
    col.userData.base = i * TILE;
    root.add(col);
    tiles.push(col);
  }
  // 바닥 위 해초·바위(가까운 줄)
  const deco = [];
  const DECO_LEN = 34;
  const near = ['seaweed_green_a_outline', 'rock_a_outline', 'seaweed_pink_b_outline', 'seaweed_grass_a_outline', 'seaweed_orange_a_outline',
    'seaweed_green_c_outline', 'rock_b_outline', 'seaweed_pink_d_outline', 'seaweed_green_b_outline', 'seaweed_grass_b_outline'];
  for (let i = 0; i < 14; i++) {
    const n = near[i % near.length];
    const s = n.startsWith('rock') ? 1.2 : 1.5 + (i % 3) * 0.3;
    const m = plane(kenney(n), s, s);
    m.position.set(0, s / 2 - 0.12, -0.6);
    m.userData.base = i * (DECO_LEN / 14) + (i % 3) * 0.7;
    m.userData.sway = n.startsWith('seaweed');
    root.add(m);
    deco.push(m);
  }

  // 수면: 하얀 물결 줄
  const waveTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, 0, 256, 26);
    g.beginPath();
    g.moveTo(0, 26);
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, 26 + Math.sin((x / 256) * Math.PI * 4) * 7);
    g.lineTo(256, 0);
    g.lineTo(0, 0);
    g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fill();
    g.beginPath();
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, 26 + Math.sin((x / 256) * Math.PI * 4) * 7);
    g.lineWidth = 5;
    g.strokeStyle = '#ffffff';
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(10, 1);
    return t;
  })();
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(60, 1.4), new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, depthWrite: false, toneMapped: false }));
  surface.position.set(4, H + 0.45, -0.5);
  root.add(surface);

  // 거품
  const bubbles = [];
  for (let i = 0; i < 22; i++) {
    const s = 0.18 + Math.random() * 0.3;
    const b = plane(drawn.bubble(), s, s, { depthWrite: false });
    b.position.set(-6 + Math.random() * 22, Math.random() * H, 0.6 + Math.random() * 1.5);
    b.userData.v = 0.6 + Math.random() * 0.9;
    b.userData.phase = Math.random() * 6;
    root.add(b);
    bubbles.push(b);
  }

  // ── 관문: 위아래 물고기(또는 해파리) 기둥, 가운데 틈 ──────────
  const gates = level.gates.map((g, gi) => {
    const grp = new THREE.Group();
    const top = g.gapY + g.gapH / 2;
    const bot = g.gapY - g.gapH / 2;
    const parts = [];
    const add = (y, i) => {
      let m;
      if (g.kind === 'jelly') {
        m = plane(drawn.jelly(), 1.15, 1.44);
      } else {
        m = plane(kenney(FISH[(gi + i) % FISH.length]), 1.5, 1.5, { flip: true });
      }
      m.position.set(((i * 7) % 3 - 1) * 0.08, y, 0);
      m.userData.y = y;
      m.userData.phase = gi * 1.7 + i * 0.9;
      grp.add(m);
      parts.push(m);
    };
    const step = g.kind === 'jelly' ? 1.15 : 0.85;
    let i = 0;
    for (let y = top + step / 2 - 0.1; y < H + 0.8; y += step) add(y, i++);
    for (let y = bot - step / 2 + 0.1; y > -0.8; y -= step) add(y, i++);
    grp.visible = false;
    root.add(grp);
    return { g, grp, parts };
  });

  // ── 쉴드가 든 거품 방울 ─────────────────────────────
  const shieldBubbles = (level.bubbles ?? []).map((b, i) => {
    const m = plane(drawn.shieldBubble(), BUBBLE_R * 2.9, BUBBLE_R * 2.9, { depthWrite: false });
    m.visible = false;
    m.userData = { b, i };
    root.add(m);
    return m;
  });

  // ── 중간보스 회색 돌고래 ───────────────────────────
  const dolphin = plane(drawn.dolphin(), 4.4, 2.2, { depthWrite: false });
  dolphin.visible = false;
  root.add(dolphin);
  let lungeK = 0;

  // ── 미사일 상어(둘째 구간): 몸 + 조준 고리 + 겨누는 줄 ─────
  const sharkMeshes = new Map();
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false });
  const sharkMesh = (k) => {
    if (!sharkMeshes.has(k)) {
      const body = plane(drawn.shark(), 3, 1.5, { depthWrite: false });
      const mark = plane(drawn.reticle(), 1.6, 1.6, { depthWrite: false });
      const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.07), lineMat);
      root.add(body, mark, line);
      sharkMeshes.set(k, { body, mark, line, age: 0 });
    }
    return sharkMeshes.get(k);
  };
  const dropShark = (k) => {
    const m = sharkMeshes.get(k);
    root.remove(m.body, m.mark, m.line);
    sharkMeshes.delete(k);
  };

  // 돌고래가 던진 것(전복·성게·해삼)
  const shotMeshes = new Map();
  const shotMesh = (p) => {
    if (!shotMeshes.has(p)) {
      const tex = drawn[p.kind]();
      const m = p.kind === 'cucumber' ? plane(tex, 1.05, 0.63) : plane(tex, p.r * 2.4, p.r * 2.4);
      root.add(m);
      shotMeshes.set(p, m);
    }
    return shotMeshes.get(p);
  };

  // ── 최종보스 문어 ─────────────────────────────────
  const octo = plane(drawn.octopus(), 4.6, 4.6, { depthWrite: false });
  octo.visible = false;
  root.add(octo);
  const OCTO_X = 11.2;
  // 경고 띠(빨간 빗금) + 다리
  const warnTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,60,60,0.45)';
    g.fillRect(0, 0, 128, 32);
    g.fillStyle = 'rgba(230,20,20,0.8)';
    for (let x = -32; x < 128; x += 24) {
      g.beginPath();
      g.moveTo(x, 32);
      g.lineTo(x + 12, 32);
      g.lineTo(x + 28, 0);
      g.lineTo(x + 16, 0);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(12, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const bands = level.sweeps.map((sw) => sw.bands.map((b) => {
    const warn = new THREE.Mesh(new THREE.PlaneGeometry(22, b.h * 2), new THREE.MeshBasicMaterial({ map: warnTex, transparent: true, depthWrite: false, toneMapped: false }));
    warn.position.set(OCTO_X - 11, b.y, -0.2);
    warn.visible = false;
    const arm = new THREE.Group(); // 뿌리(오른쪽 끝)가 원점
    const tent = plane(drawn.tentacle(), 20, b.h * 2 * 1.2);
    tent.position.x = -10;
    arm.add(tent);
    arm.position.set(OCTO_X - 0.5, b.y, 0.2);
    arm.visible = false;
    root.add(warn, arm);
    return { sw, b, warn, arm };
  })).flat();

  // ── 끝: 검게 물든 "?" 테왁 ────────────────────────────
  const tewak = jejuTewak();
  lowPoly(tewak.root);
  tewak.blacken(1);
  const TEWAK_SCALE = 1.5;
  tewak.root.scale.setScalar(TEWAK_SCALE);
  const tewakRoot = new THREE.Group();
  tewakRoot.add(tewak.root);
  tewakRoot.visible = false;
  root.add(tewakRoot);
  const TEWAK_POS = new THREE.Vector3(6.2, 4.4, 0.5);
  const question = questionSprite();
  question.scale.setScalar(0.001);
  root.add(question);
  const glow = new THREE.PointLight(0x9a4ad0, 0, 10, 1.5);
  root.add(glow);
  const PURPLE = new THREE.Color(0x9a4ad0);
  const WARM = new THREE.Color(0xffd890);
  let reveal = -1;
  let restored = 0;

  let scroll = 0;
  const v3 = new THREE.Vector3();

  return {
    get restored() { return restored; },
    tewakPos: TEWAK_POS,
    reveal() { reveal = 0; tewakRoot.visible = true; },
    lunge() { lungeK = 1; }, // 돌고래가 던질 때 앞으로 움찔
    bubbleAt(i) { return shieldBubbles[i]?.position.clone(); }, // 먹은 거품 자리(터지는 연출)
    get dolphinMouth() { return v3.set(DOLPHIN_X, dolphin.position.y, 0.3).clone(); },
    reset() {
      scroll = 0;
      reveal = -1;
      restored = 0;
      tewak.blacken(1);
      tewakRoot.visible = false;
      question.scale.setScalar(0.001);
      glow.intensity = 0;
      for (const m of shotMeshes.values()) root.remove(m);
      shotMeshes.clear();
      for (const k of [...sharkMeshes.keys()]) dropShark(k);
    },
    update(dt, t, s, particles) {
      const ending = reveal >= 0;
      if (!ending) scroll += speedAt(t) * dt;
      // 배경 흐름(멀수록 느리게)
      for (const r of rays) r.position.x = wrap(r.userData.base - scroll * 0.1, -8, 30);
      rayMat.opacity = 0.1 + Math.sin(t * 0.8) * 0.03;
      for (const m of far) m.position.x = wrap(m.userData.base - scroll * 0.3, -14, FAR_LEN);
      for (const c of tiles) c.position.x = wrap(c.userData.base - scroll, -8, TILE_N * TILE);
      for (const m of deco) {
        m.position.x = wrap(m.userData.base - scroll, -8, DECO_LEN);
        if (m.userData.sway) m.rotation.z = Math.sin(t * 1.6 + m.userData.base) * 0.06;
      }
      waveTex.offset.x = t * 0.03 + scroll * 0.01;
      for (const b of bubbles) {
        b.position.y += b.userData.v * dt;
        b.position.x += Math.sin(t * 2 + b.userData.phase) * 0.004 - (ending ? 0 : speedAt(t) * 0.25 * dt);
        if (b.position.y > H || b.position.x < -8) {
          b.position.set(-4 + Math.random() * 20, -0.2, b.position.z);
        }
      }

      // 관문
      for (const { g, grp, parts } of gates) {
        const x = gateX(g, t);
        grp.visible = x > -9 && x < 19;
        if (!grp.visible) continue;
        grp.position.x = x;
        for (const m of parts) {
          m.position.y = m.userData.y + Math.sin(t * 3 + m.userData.phase) * 0.06;
          if (g.kind === 'fish') m.rotation.z = Math.sin(t * 6 + m.userData.phase) * 0.05;
          else m.scale.y = 1 + Math.sin(t * 4 + m.userData.phase) * 0.06;
        }
      }

      // 쉴드 거품: 관문처럼 흘러오며 둥실둥실, 먹으면 사라짐
      for (const m of shieldBubbles) {
        const { b, i } = m.userData;
        const x = bubbleX(b, t);
        m.visible = !s.got.has(i) && x > -9 && x < 19;
        if (!m.visible) continue;
        m.position.set(x, b.y + Math.sin(t * 2.4 + i) * 0.12, 0.4);
        m.rotation.z = Math.sin(t * 1.7 + i) * 0.12;
        const wob = Math.sin(t * 5 + i) * 0.04;
        m.scale.set(1 + wob, 1 - wob, 1);
      }

      // 돌고래: 들어와서(2초) 위아래로 오가며 던지고, 끝나면 나감
      const dp = P.dolphin;
      dolphin.visible = t > dp.t0 - 0.2 && t < dp.t1 + 1.6;
      if (dolphin.visible) {
        const inK = Math.min(1, (t - dp.t0 + 0.2) / 2);
        const outK = Math.max(0, (t - dp.t1 + 0.5) / 2);
        const ease = (k) => 1 - (1 - k) ** 3;
        dolphin.position.set(DOLPHIN_X + 1.7 + (1 - ease(inK)) * 9 + outK * outK * 12, dolphinY(t), 0);
        lungeK = Math.max(0, lungeK - dt * 4);
        dolphin.position.x -= lungeK * 0.6;
        dolphin.rotation.z = Math.cos((t - dp.t0) * 1.3) * 0.12; // 오르내릴 때 고개 숙이기
        dolphin.scale.y = 1 + Math.sin(t * 8) * 0.025;
      }

      // 미사일 상어: 겨누는 동안 귤봇에 빨간 조준 고리 + 줄, 돌진하면 고리·줄은 사라지고 몸만 일자로
      const liveSharks = new Set(s.sharks);
      for (const k of [...sharkMeshes.keys()]) if (!liveSharks.has(k)) dropShark(k);
      for (const k of s.sharks) {
        const m = sharkMesh(k);
        m.age += dt;
        // 오른쪽 끝에서 미끄러져 들어오며 등장
        const slide = k.dashing ? 0 : (1 - Math.min(1, m.age / 0.35)) ** 2 * 3;
        m.body.position.set(k.x + slide, k.y, 0.35);
        const dx = k.dashing ? k.vx : -k.x;
        const dy = k.dashing ? k.vy : s.y - k.y;
        m.body.rotation.z = Math.atan2(dy, dx) - Math.PI; // 그림은 왼쪽을 봄
        m.body.scale.y = 1 + Math.sin(t * (k.dashing ? 22 : 9)) * 0.04;
        m.mark.visible = m.line.visible = !k.dashing;
        if (!k.dashing) {
          const blink = Math.sin(m.age * 18) > -0.3 ? 1 : 0.45; // 깜빡임
          const tight = 1.5 - Math.min(1, m.age / 0.9) * 0.6; // 점점 좁혀 조임
          m.mark.position.set(0, s.y, 0.6);
          m.mark.scale.setScalar(tight);
          m.mark.rotation.z = m.age * 2.5;
          m.mark.material.opacity = 0.5 * blink; // 반투명 조준
          const len = Math.hypot(k.x, s.y - k.y);
          m.line.position.set(k.x / 2, (k.y + s.y) / 2, 0.3);
          m.line.scale.x = len;
          m.line.rotation.z = Math.atan2(s.y - k.y, -k.x);
          lineMat.opacity = 0.25 * blink;
        }
      }

      // 던진 것
      const alive = new Set(s.shots);
      for (const [p, m] of shotMeshes) if (!alive.has(p)) { root.remove(m); shotMeshes.delete(p); }
      for (const p of s.shots) {
        const m = shotMesh(p);
        m.position.set(p.x, p.y, 0.3);
        m.rotation.z += dt * (p.kind === 'cucumber' ? 2 : 5);
      }

      // 문어: 아래에서 솟아 들어와 오른쪽에 자리, 끝나면 가라앉음
      const oc = P.octopus;
      octo.visible = t > oc.t0 - 0.2 && (t < END_T + 2.5);
      if (octo.visible) {
        const inK = Math.min(1, (t - oc.t0 + 0.2) / 2.2);
        const outK = ending ? Math.min(1, reveal / 1.6) : 0;
        octo.position.set(OCTO_X + 1.2, -4 + (4.5 + 4) * (1 - (1 - inK) ** 3) - outK * outK * 11 + Math.sin(t * 1.5) * 0.25, -0.3);
        octo.scale.set(1 + Math.sin(t * 3) * 0.03, 1 - Math.sin(t * 3) * 0.03, 1);
      }
      for (const { sw, warn, arm } of bands) {
        const a0 = sw.t + sw.warn;
        const w = t >= sw.t && t < a0;
        warn.visible = w && !ending;
        if (w) {
          warn.material.opacity = 0.7 + Math.sin(t * 22) * 0.3;
          warnTex.offset.x = -t * 2;
        }
        const on = t >= a0 && t < a0 + sw.active && !ending;
        arm.visible = on;
        if (on) {
          const k = t - a0;
          const grow = Math.min(1, k / 0.12);
          const back = Math.max(0, (k - (sw.active - 0.18)) / 0.18);
          arm.scale.x = Math.max(0.001, grow * (1 - back));
          arm.rotation.z = Math.sin(k * 30) * 0.015;
        }
      }

      // 끝: 테왁이 아래에서 떠오름(0~2.2초) → "?" 펑 → "?" 사라지고 원래 색으로(3.2~4.8초)
      if (ending) {
        reveal += dt;
        const k = Math.min(1, reveal / 2.2);
        const e = 1 - (1 - k) ** 3;
        tewakRoot.position.set(TEWAK_POS.x, -2 + (TEWAK_POS.y + 2) * e + Math.sin(t * 2) * 0.12 * e, TEWAK_POS.z);
        tewakRoot.rotation.y = t * 0.6;
        const pop = Math.min(1, Math.max(0, (reveal - 2.3) / 0.35));
        const backK = 1 + 2.7 * (pop - 1) ** 3 + 1.7 * (pop - 1) ** 2;
        const gone = Math.min(1, Math.max(0, (reveal - 3.0) / 0.35));
        question.scale.setScalar(Math.max(0.001, backK * 1.2 * (1 - gone * gone)));
        question.position.copy(tewakRoot.position).add(v3.set(-0.2, 0, 1.6));
        const r = Math.min(1, Math.max(0, (reveal - 3.2) / 1.6));
        restored = r * r * (3 - 2 * r);
        tewak.blacken(1 - restored);
        tewakRoot.scale.setScalar(1 + (r > 0 && r < 1 ? Math.sin(r * Math.PI) * 0.08 : 0));
        glow.position.copy(tewakRoot.position).add(v3.set(-1, 1, 2));
        glow.color.copy(PURPLE).lerp(WARM, restored);
        glow.intensity = 18 * e + (r > 0 && r < 1 ? Math.sin(r * Math.PI) * 25 : 0);
        if (particles && r > 0 && r < 1 && Math.random() < 0.9) {
          const px = TEWAK_POS.x + (Math.random() - 0.5) * 2;
          const py = tewakRoot.position.y + (Math.random() - 0.5) * 2;
          particles.burst(v3.set(px, py, 0.8), { count: 1, color: [0x2a1a3a, 0x5a2a6a], speed: 0.8, up: 2, life: 0.9, size: 1.2, gravity: -2 });
          particles.burst(v3.set(px, py, 1.2), { count: 2, color: [0xffffff, 0xffe08a, 0xffb060], speed: 2, up: 1.2, life: 0.6, size: 0.8, gravity: 0 });
        }
      }
    },
  };
}
