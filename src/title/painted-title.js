// 첫 화면(그림 타이틀)의 움직임: 먹구름 번개, 그림 경로 채우기, 사라지는 확대.
// 모양은 painted-title.css, 그림은 public/img/title/(bg·sea·logo-mask·sprout).
const SVG_NS = 'http://www.w3.org/2000/svg';
// 그림 좌표(1673×940) 기준: 번개는 먹구름 안에서 시작해 가끔 화산 쪽 땅까지 내리침
const CLOUD = { left: 1240, right: 1640, top: 175, bottom: 270 };
const GROUND = { top: 330, bottom: 430 };
const rand = (a, b) => a + Math.random() * (b - a);

export function createPaintedTitle(el) {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const bolts = el.querySelector('.pt-bolt-group');
  const cloudFlash = el.querySelector('.pt-cloud-flash');
  const skyFlash = el.querySelector('.pt-sky-flash');
  const sea = el.querySelector('.pt-sea');
  if (reduceMotion) sea?.pauseAnimations?.();

  // 그림 경로는 페이지 주소 기준으로 만들어 넣음(CSS 파일 기준이 아니게)
  const url = (p) => new URL(p, document.baseURI).href;
  el.querySelector('.pt-backdrop').style.backgroundImage = `url("${url('./img/title/bg.webp')}")`;
  el.querySelector('.pt-title-shine').style.setProperty('--logo', `url("${url('./img/title/logo-mask.png')}")`);

  // (x,y) → (x2,y2) 지그재그. 꺾임이 고르면 가짜 같아서 간격·폭을 매번 흔듦
  function zigzag(x, y, x2, y2, jitter) {
    const pts = [[x, y]];
    const steps = Math.max(4, Math.round(Math.hypot(x2 - x, y2 - y) / 18));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push([x + (x2 - x) * t + rand(-jitter, jitter), y + (y2 - y) * t + rand(-jitter / 2, jitter / 2)]);
    }
    pts.push([x2, y2]);
    return pts;
  }
  function addPath(pts, extra) {
    const d = `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')}`;
    for (const cls of ['glow', 'core']) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', cls + (extra ? ` ${extra}` : ''));
      bolts.appendChild(path);
    }
  }
  function drawBolt() {
    bolts.replaceChildren();
    const x = rand(CLOUD.left + 40, CLOUD.right - 40);
    const y = rand(CLOUD.top, CLOUD.top + 40);
    const toGround = Math.random() < 0.6;
    const x2 = toGround ? x + rand(-70, 70) : x + rand(-160, 160);
    const y2 = toGround ? rand(GROUND.top, GROUND.bottom) : rand(CLOUD.bottom - 30, CLOUD.bottom + 10);
    const main = zigzag(x, y, x2, y2, toGround ? 16 : 22);
    addPath(main);
    const branches = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < branches; i++) {
      const from = main[1 + Math.floor(Math.random() * (main.length - 2))];
      const len = rand(50, 120);
      const angle = rand(0.3, 1.3) * (Math.random() < 0.5 ? -1 : 1) + Math.PI / 2;
      addPath(zigzag(from[0], from[1], from[0] + Math.cos(angle) * len, from[1] + Math.sin(angle) * len, 10), 'branch');
    }
    cloudFlash.style.left = `${((x - 300) / 1673) * 100}%`; // 구름 빛을 번개 시작점 근처로
  }

  let timer = 0;
  let running = false;
  function strike() {
    if (!reduceMotion) {
      drawBolt();
      // 진짜 번개처럼 두 번 깜빡(초당 3번 미만)
      const flicker = [
        { opacity: 0 }, { opacity: 1, offset: 0.05 }, { opacity: 0.15, offset: 0.2 },
        { opacity: 1, offset: 0.32 }, { opacity: 0, offset: 1 },
      ];
      bolts.animate(flicker, { duration: 650, easing: 'ease-out' });
      cloudFlash.animate(flicker, { duration: 900, easing: 'ease-out' });
      skyFlash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 0 }], { duration: 500 });
    } else {
      cloudFlash.animate([{ opacity: 0 }, { opacity: 0.6 }, { opacity: 0 }], { duration: 2400, easing: 'ease-in-out' });
    }
    timer = setTimeout(strike, rand(1400, 4200));
  }

  return {
    // 보일 때만 번개
    start() {
      if (running) return;
      running = true;
      el.classList.remove('leaving');
      timer = setTimeout(strike, 800);
    },
    stop() {
      running = false;
      clearTimeout(timer);
    },
    // 살짝 다가오며 사라진 뒤 done
    leave(done) {
      this.stop();
      el.classList.add('leaving');
      setTimeout(done, reduceMotion ? 0 : 700);
    },
  };
}
