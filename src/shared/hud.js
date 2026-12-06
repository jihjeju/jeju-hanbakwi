// 세 보스가 같은 모양으로 쓰는 화면 위 정보(하트, 보스 체력, 안내 카드).
// 게임 방식은 달라도 이 부분을 같이 쓰면 한 작품처럼 보입니다.

export function createHud(root = document.body) {
  const el = document.createElement('div');
  el.className = 'hud';
  el.innerHTML = `
    <div class="hud-top">
      <div class="hearts"></div>
      <div class="boss-bar hidden">
        <div class="boss-name"></div>
        <div class="boss-track"><div class="boss-fill"></div><div class="boss-lag"></div></div>
      </div>
    </div>
    <div class="toast"></div>
    <div class="card hidden">
      <div class="card-kicker"></div>
      <h1 class="card-title"></h1>
      <p class="card-sub"></p>
      <div class="card-buttons"></div>
    </div>`;
  root.appendChild(el);

  const $ = (s) => el.querySelector(s);
  let toastTimer = 0;

  return {
    el,
    setHearts(hp, max) {
      $('.hearts').innerHTML = Array.from({ length: max }, (_, i) =>
        `<span class="heart ${i < hp ? 'full' : 'empty'}">♥</span>`).join('');
    },
    showBoss(name) {
      $('.boss-name').textContent = name;
      $('.boss-bar').classList.remove('hidden');
    },
    hideBoss() {
      $('.boss-bar').classList.add('hidden');
    },
    setBossHp(hp, max) {
      const pct = `${Math.max(0, hp / max) * 100}%`;
      $('.boss-fill').style.width = pct;
      setTimeout(() => { $('.boss-lag').style.width = pct; }, 250);
    },
    toast(text, ms = 1400) {
      const t = $('.toast');
      t.textContent = text;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove('show'), ms);
    },
    // buttons: [{ label, onClick, primary }]
    card({ kicker = '', title = '', sub = '', buttons = [] }) {
      $('.card-kicker').textContent = kicker;
      $('.card-title').textContent = title;
      $('.card-sub').innerHTML = sub;
      const box = $('.card-buttons');
      box.innerHTML = '';
      for (const b of buttons) {
        const btn = document.createElement('button');
        btn.textContent = b.label;
        if (b.primary) btn.className = 'primary';
        btn.addEventListener('click', b.onClick);
        box.appendChild(btn);
      }
      $('.card').classList.remove('hidden');
      box.querySelector('.primary')?.focus();
    },
    hideCard() {
      $('.card').classList.add('hidden');
    },
  };
}
