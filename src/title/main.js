import * as THREE from 'three';
import { createStage, MOODS } from '../shared/stage.js';
import { FACE_Y } from './hallasan.js';
import { buildTitleScene, HERO_POS, MOUNT_Z } from './title-scene.js';
import { playCutscene } from './cutscene.js';
import { createVolcanoFlight } from './volcano-flight.js';
import { createVolcanoFx } from './volcano-fx.js';
import { lowPoly } from './lowpoly.js';
import { getClear, allCleared, recordClear, FIRST_FOUR } from '../shared/logic/clears.js';
import { sfx } from '../shared/engine/audio.js';
import { createPaintedTitle } from './painted-title.js';

// 첫 화면 왼쪽 아래(휴대폰 앱 안에서만): 만든 시각 + 어디서 불러왔는지(인터넷 최신 / 인터넷이 안 돼서 앱 안에 든 버전)
{
  const tag = document.getElementById('build-tag');
  const inApp = !!window.Capacitor?.isNativePlatform?.();
  const web = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (tag && inApp) tag.textContent = `${__BUILD_TIME__} · ${web ? '인터넷 최신' : '앱 안 버전'}`;
}

// 첫 화면: 화가 난 한라산이 용암구를 뿜고, 주인공 귤봇이 주상절리 바위 위에서 뒤돌아 구경합니다.
const stage = createStage({ mood: MOODS.volcano });
const { scene, camera, particles } = stage;

const { sea, halla, hero, rnd } = buildTitleScene(scene);

const CRATER_TOP = halla.craterTop();
const fx = createVolcanoFx(scene, { halla, crater: CRATER_TOP, particles, rnd, hero });

lowPoly(scene); // 공·원기둥 등을 각진 로우폴리로

// ── 화면 전환 ───────────────────────────────────────
const titleEl = document.getElementById('title-screen');
const selectEl = document.getElementById('select-screen');
const painted = createPaintedTitle(titleEl); // 그림 타이틀(번개·물결·반짝임)
let mode = 'title';

// GAME START → 오프닝 만화 → 보스 고르기
function startGame() {
  if (mode !== 'title') return;
  mode = 'cutscene';
  sfx.start();
  // 그림 타이틀이 살짝 다가오며 사라진 뒤 오프닝 만화
  painted.leave(() => {
    titleEl.classList.add('hidden');
    titleEl.classList.remove('leaving');
    playCutscene(stage, { onDone: showSelect });
  });
}
function showSelect() {
  if (mode === 'select') return;
  mode = 'select';
  painted.stop();
  titleEl.classList.add('hidden');
  selectEl.classList.remove('hidden');
  setHash('#select');
  focusPage();
}
function showTitle() {
  mode = 'title';
  document.documentElement.classList.remove('to-select');
  setHash('');
  titleEl.classList.remove('hidden');
  painted.start();
  selectEl.classList.add('hidden');
  document.getElementById('start-btn').focus();
}
// 주소 끝(#select)을 화면에 맞춰 둠: 보스 페이지에서 '뒤로'를 눌러도 고르기 화면으로 돌아오게
function setHash(h) {
  try { history.replaceState(null, '', location.pathname + location.search + h); } catch { /* 막힘 */ }
}
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('back-btn').addEventListener('click', showTitle);
stage.input.onAction((a) => {
  if (mode === 'title' && (a === 'confirm' || a === 'jump')) startGame();
  if (mode === 'select' && a === 'pause') showTitle();
});
// 시험용: ?cleared=1 이면 앞의 네 칸을 깬 것으로 기록(시험용 앱이 다섯째 칸부터 해 볼 수 있게)
if (new URLSearchParams(location.search).has('cleared')) {
  for (const b of FIRST_FOUR) if (!getClear(window.localStorage, b)) recordClear(window.localStorage, b);
}
// 깬 보스 칸: 왼쪽 위에 빨간 띠 「클리어」, 그림은 data-clear-img(되돌아온 모습)로
for (const card of selectEl.querySelectorAll('.boss-card[data-boss]')) {
  if (!getClear(window.localStorage, card.dataset.boss)) continue;
  card.classList.add('cleared');
  const img = card.querySelector('.boss-img');
  if (img && card.dataset.clearImg) img.src = card.dataset.clearImg;
  const ribbon = document.createElement('span');
  ribbon.className = 'clear-ribbon';
  ribbon.textContent = '클리어';
  card.prepend(ribbon);
}
// ── 보스 고르기 두 쪽 ──
// 앞의 네 칸을 다 깨면 오른쪽에 빨간 세모 화살표가 생김. 누르거나, 화면을 왼쪽으로 밀거나, → 키로
// 두 번째 쪽(다섯째 칸 「제주도를 지켜라」)으로. 돌아올 땐 왼쪽 화살표 · 오른쪽으로 밀기 · ← 키.
// 시험용: 주소에 ?unlock=1 이면 깬 기록 없이도 열림(보스 페이지에 갔다 와도 그 창에선 계속 열려 있음).
const pagesEl = selectEl.querySelector('.select-pages');
const nextBtn = selectEl.querySelector('.page-next');
const prevBtn = selectEl.querySelector('.page-prev');
if (new URLSearchParams(location.search).has('unlock')) sessionStorage.setItem('jeju-unlock', '1');
const unlocked = allCleared(window.localStorage) || sessionStorage.getItem('jeju-unlock') === '1';
const PAGE_KEY = 'jeju-select-page';
let page = 1;
function focusPage() {
  pagesEl.querySelector(`.select-page[data-page="${page}"] .boss-card`)?.focus({ preventScroll: true });
}
function setPage(n, { focus = true, sound = true } = {}) {
  if ((n === 2 && !unlocked) || n === page) return;
  page = n;
  pagesEl.dataset.page = String(n);
  for (const el of pagesEl.querySelectorAll('.select-page')) {
    const on = el.dataset.page === String(n);
    el.setAttribute('aria-hidden', String(!on));
    for (const c of el.querySelectorAll('.boss-card')) {
      if (on) c.removeAttribute('tabindex');
      else c.setAttribute('tabindex', '-1');
    }
  }
  nextBtn.classList.toggle('hidden', n !== 1);
  prevBtn.classList.toggle('hidden', n !== 2);
  try { window.sessionStorage.setItem(PAGE_KEY, String(n)); } catch { /* 저장 막힘 */ }
  if (sound) sfx.whoosh();
  if (focus) setTimeout(focusPage, 80); // 숨김(visibility)이 풀린 뒤에야 칸에 초점이 감
}
if (unlocked) {
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('appear');
}
nextBtn.addEventListener('click', () => setPage(2));
prevBtn.addEventListener('click', () => setPage(1));
window.addEventListener('keydown', (e) => {
  if (mode !== 'select' || e.repeat) return;
  if (e.key === 'ArrowRight') setPage(2);
  else if (e.key === 'ArrowLeft') setPage(1);
});
// 밀어서 넘기기(터치·마우스): 옆으로 50px 넘게, 위아래보다 옆으로 더 많이
let swipe = null;
let swiped = 0;
selectEl.addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY }; });
selectEl.addEventListener('pointerup', (e) => {
  if (!swipe || mode !== 'select') return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
  const before = page;
  setPage(dx < 0 ? 2 : 1);
  if (page !== before) swiped = performance.now();
});
selectEl.addEventListener('pointercancel', () => { swipe = null; });
// 밀다가 손을 뗀 자리가 칸이면 그 칸으로 들어가 버리지 않게
selectEl.addEventListener('click', (e) => {
  if (performance.now() - swiped < 400) { e.preventDefault(); e.stopPropagation(); }
}, true);
selectEl.addEventListener('dragstart', (e) => e.preventDefault());

// ── 다섯째 칸: 악한 기운 · 누르면 귤봇이 화산으로 날아감 ──
// 마우스를 올리면(터치는 손을 대고 있는 동안) 칸이 부르르 떨리며 보라색 기운(title.css).
// 누르면 보라 칸이 번쩍 터지며 고르기 화면이 걷히고, 뒤 장면의 귤봇이 오프닝 만화처럼 바로
// 한라산 분화구로 날아감(volcano-flight.js, 이 화면 그대로) → 다섯째 칸 페이지로.
const finalSlot = selectEl.querySelector('.final-slot');
const finalCard = finalSlot?.querySelector('.boss-card');
if (finalSlot) {
  let off = 0;
  finalSlot.addEventListener('pointerdown', () => { clearTimeout(off); finalSlot.classList.add('aura'); });
  const release = () => { off = setTimeout(() => finalSlot.classList.remove('aura'), 500); };
  finalSlot.addEventListener('pointerup', release);
  finalSlot.addEventListener('pointercancel', release);
  finalSlot.addEventListener('pointerleave', release);
}
let flight = null;
finalCard?.addEventListener('click', (e) => {
  e.preventDefault();
  if (flight) return;
  const go = () => { location.href = finalCard.href; };
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { go(); return; }
  mode = 'launch';
  selectEl.classList.add('launching');
  finalSlot.classList.add('aura');
  // 이 화면 그대로, 뒤 장면의 귤봇이 바로 화산으로 날아감
  flight = createVolcanoFlight({
    hero, from: HERO_POS, crater: CRATER_TOP, halla, particles, camera,
    shake: (a) => stage.shake(a), onDone: go,
  });
});
// 뒤로 가기로 돌아왔을 때(페이지가 그대로 되살아나면) 처음 상태로
window.addEventListener('pageshow', (e) => { if (e.persisted && flight) location.reload(); });

// 보스 페이지에서 돌아왔을 때(#select) 바로 고르기 화면으로.
if (location.hash === '#ending') {
  // 한라산을 깨고 「엔딩 보기」 → 엔딩 만화 → 보스 고르기(두 번째 쪽)
  mode = 'cutscene';
  titleEl.classList.add('hidden');
  setHash('');
  playCutscene(stage, {
    ending: true,
    onDone: () => {
      document.documentElement.classList.remove('to-ending');
      setPage(2, { focus: false, sound: false });
      showSelect();
    },
  });
} else if (location.hash === '#select') {
  mode = 'select';
  titleEl.classList.add('hidden');
  selectEl.classList.remove('hidden');
  // 다섯째 칸에서 돌아왔으면 두 번째 쪽 그대로
  let last = null;
  try { last = window.sessionStorage.getItem(PAGE_KEY); } catch { /* 저장 막힘 */ }
  if (last === '2') setPage(2, { focus: false, sound: false });
} else painted.start(); // 처음 켰을 때는 그림 타이틀부터

// ── 루프 ───────────────────────────────────────────
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const faceTarget = new THREE.Vector3(0, FACE_Y * 1.3, MOUNT_Z);
let first = true;

stage.loop((dt, t) => {
  sea.update(t);

  // 분출·용암구·연기·불씨는 날아가는 동안에도 계속
  const highest = fx.update(dt, t, {
    onErupt: () => {
      if (mode !== 'cutscene' && !flight) {
        sfx.boom();
        stage.shake(0.12);
      }
    },
    onLanded: () => {
      if (flight) return;
      hero.startle();
      stage.shake(0.25);
    },
  });
  if (flight) flight.update(dt, t); // 날아가는 동안은 귤봇·카메라를 flight 가 움직임
  else {
    hero.lookAt(highest ? highest.position : faceTarget);
    hero.update(dt, t);
  }


  if (flight) return;
  // 카메라: 주인공 등 뒤에서 산을 올려다봄(살짝 흔들리는 핸드헬드 느낌)
  const sel = mode !== 'title';
  camPos.set(
    HERO_POS.x + 1.6 + Math.sin(t * 0.25) * 0.5,
    (sel ? 4.5 : 2.9) + Math.sin(t * 0.4) * 0.12,
    HERO_POS.z + (sel ? 9 : 6.2),
  );
  camLook.set(0, sel ? 5 : 7.6, MOUNT_Z + 12);
  if (first) { camera.position.copy(camPos); first = false; }
  camera.position.lerp(camPos, Math.min(1, dt * 2.5));
  camera.lookAt(camLook);
});
