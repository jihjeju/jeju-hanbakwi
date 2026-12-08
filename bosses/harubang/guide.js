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
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3 0 0 0 -0.6" result="grain"/>
    <feComposite in="rough" in2="grain" operator="in"/>
  </filter>`;

// 귤봇(작은 사람 모양)
const bot = (x, y) => `
  <g class="hb-bot" transform="translate(${x} ${y})">
    <circle cx="0" cy="-30" r="8"/>
    <path d="M0 -22 V-6 M0 -16 L-9 -9 M0 -16 L9 -11 M0 -6 L-7 6 M0 -6 L8 5"/>
  </g>`;
// 위에서 화면을 누르는 손(손끝 = cx, tipY)
const hand = (cx, tipY) => `
  <rect x="${cx - 12}" y="${tipY - 82}" width="46" height="40" rx="12"/>
  <path d="M${cx - 10} ${tipY - 44} V${tipY - 10} a10 10 0 0 0 20 0 V${tipY - 44}"/>
  <path d="M${cx + 16} ${tipY - 70} h12 M${cx + 16} ${tipY - 56} h12"/>`;
// 공으로 변한 귤봇 + 매달린 바위
const ballUnderRock = (x, y) => `
  <path d="M${x - 34} ${y - 58} H${x + 34} L${x + 18} ${y - 36} L${x + 4} ${y - 44} L${x - 12} ${y - 34} Z"/>
  <g class="hb-ball"><circle cx="${x}" cy="${y - 9}" r="9"/><path d="M${x - 30} ${y - 12} H${x - 16} M${x - 32} ${y - 4} H${x - 18}"/></g>`;

function keysSvg() {
  return `
  <svg viewBox="0 0 520 210" aria-hidden="true">
    <defs>${CHALK}</defs>
    <g filter="url(#hbChalk)">
      <g class="hb-key hb-key-w"><rect x="40" y="56" width="70" height="70" rx="12"/><text x="75" y="105">W</text></g>
      <path class="hb-arrow" d="M124 91 H158 M148 81 L160 91 L148 101"/>
      <path class="hb-dash" d="M172 150 Q206 70 240 150"/>
      <g class="hb-jump">${bot(206, 150)}</g>
      <path d="M170 152 H246"/>
      <text class="hb-label" x="150" y="194">점프</text>

      <g class="hb-key hb-key-s"><rect x="290" y="56" width="70" height="70" rx="12"/><text x="325" y="105">S</text></g>
      <path class="hb-arrow" d="M374 91 H408 M398 81 L410 91 L398 101"/>
      ${ballUnderRock(456, 150)}
      <path d="M420 152 H496"/>
      <text class="hb-label" x="400" y="194">슬라이드</text>
    </g>
  </svg>`;
}

function touchSvg() {
  return `
  <svg viewBox="0 0 520 230" aria-hidden="true">
    <defs>${CHALK}</defs>
    <g filter="url(#hbChalk)">
      <rect x="16" y="12" width="488" height="168" rx="22"/>
      <path class="hb-split" d="M260 22 V170"/>

      <g class="hb-press">
        <circle class="hb-ring hb-ring-hold" cx="80" cy="140" r="14"/>
        ${hand(80, 140)}
      </g>
      ${ballUnderRock(184, 140)}
      <path d="M150 142 H222"/>
      <text class="hb-label" x="138" y="216">꾹 누르면 슬라이드</text>

      <g class="hb-tap">
        <circle class="hb-ring hb-ring-tap" cx="340" cy="140" r="14"/>
        ${hand(340, 140)}
      </g>
      <path class="hb-dash" d="M410 142 Q440 70 470 142"/>
      <g class="hb-jump">${bot(440, 142)}</g>
      <path d="M404 144 H478"/>
      <text class="hb-label" x="382" y="216">톡 누르면 점프</text>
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
