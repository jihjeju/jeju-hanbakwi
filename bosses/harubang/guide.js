// 「용암을 피해라」 조작 안내 그림 — "용암을 피해 끝까지 달려라!" 멘트와 함께 잠깐 뜨는 분필 그림.
// 웹(키보드·마우스): W = 점프, S = 슬라이드. 휴대폰·앱(터치): 왼쪽 꾹 = 슬라이드, 오른쪽 톡 = 점프.
// 모양·움직임은 style.css 의 .hb-guide.

// 손가락 화면(마우스가 없고 터치가 주 입력)이면 'touch', 아니면 'keys'
export function controlsKind(mq) {
  return mq('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keys';
}

// 분필 결: 선 가장자리를 살짝 흔들고, 군데군데 비게 함
const CHALK = `
  <filter id="hbChalk" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="4" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" xChannelSelector="R" yChannelSelector="G" result="rough"/>
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  4 0 0 0 -0.5" result="grain"/>
    <feComposite in="rough" in2="grain" operator="in"/>
  </filter>`;

// 위에서 화면을 누르는 손(손끝 = cx, tipY)
const hand = (cx, tipY) => `
  <rect x="${cx - 12}" y="${tipY - 82}" width="46" height="40" rx="12"/>
  <path d="M${cx - 10} ${tipY - 44} V${tipY - 10} a10 10 0 0 0 20 0 V${tipY - 44}"/>
  <path d="M${cx + 16} ${tipY - 70} h12 M${cx + 16} ${tipY - 56} h12"/>`;

// 웹: 키 + 이름만(W 톡 = 점프, S 꾹 = 슬라이드)
function keysSvg() {
  return `
  <svg viewBox="0 0 360 150" aria-hidden="true">
    <defs>${CHALK}</defs>
    <g filter="url(#hbChalk)">
      <g class="hb-key hb-key-w"><rect x="60" y="12" width="80" height="80" rx="14"/><text x="100" y="68">W</text></g>
      <text class="hb-label" x="100" y="136">점프</text>
      <g class="hb-key hb-key-s"><rect x="220" y="12" width="80" height="80" rx="14"/><text x="260" y="68">S</text></g>
      <text class="hb-label" x="260" y="136">슬라이드</text>
    </g>
  </svg>`;
}

// 휴대폰·앱: 왼쪽 손은 꾹 누르고 있고(슬라이드), 오른쪽 손은 톡톡 두드림(점프)
function touchSvg() {
  return `
  <svg viewBox="0 0 360 190" aria-hidden="true">
    <defs>${CHALK}</defs>
    <g filter="url(#hbChalk)">
      <path class="hb-split" d="M180 8 V150"/>
      <circle class="hb-ring hb-ring-hold" cx="86" cy="128" r="14"/>
      <g class="hb-press">${hand(86, 120)}</g>
      <text class="hb-label" x="90" y="182">슬라이드</text>
      <circle class="hb-ring hb-ring-tap" cx="266" cy="128" r="14"/>
      <g class="hb-tap">${hand(266, 120)}</g>
      <text class="hb-label" x="270" y="182">점프</text>
    </g>
  </svg>`;
}

// 안내 그림을 ms 동안 띄움(누르는 데 방해되지 않게 pointer-events 없음). 다시 부르면 처음부터.
export function createControlsGuide(kind) {
  const el = document.createElement('div');
  el.className = `hb-guide hb-guide-${kind}`;
  el.innerHTML = kind === 'touch' ? touchSvg() : keysSvg();
  document.body.appendChild(el);
  let timer = 0;
  return {
    el,
    show(ms = 3200) {
      el.classList.remove('show');
      void el.offsetWidth; // 움직임을 처음부터
      el.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('show'), ms);
    },
    hide() { clearTimeout(timer); el.classList.remove('show'); },
  };
}
