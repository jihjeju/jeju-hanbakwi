// 오른쪽 위 모서리 버튼: [멈춤][홈] (맨 오른쪽이 홈).
//   createCornerButtons({ onPause, onHome }) → { el, setPaused(bool) }
//   - 멈춤: 누르면 onPause() (게임 쪽에서 멈춤 ⇄ 계속을 정함). 멈춘 동안은 ▶ 모양
//   - 홈:   누르면 onHome() (보통 ../../index.html#select 로)
// 버튼을 눌러도 키보드 포커스를 가져가지 않아서, 그 뒤 Space·Enter 가 버튼을 다시 누르지 않습니다.
// 터치 화면의 옛 멈춤 버튼(#btn-pause)은 겹치지 않게 숨깁니다(body.has-corner).
// 안내 카드의 「홈」 글자 버튼도 같은 검은 집 그림으로 바꿉니다(카드가 바뀔 때마다 자동으로).
const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
// 검게 칠한 집 모양(문은 뚫림)
export const HOME_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 2.6 11.4a1 1 0 0 0 1.3 1.5L5 12v8a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1v-8l1.1.9a1 1 0 0 0 1.3-1.5z"/></svg>';

export function createCornerButtons({ onPause, onHome } = {}) {
  const el = document.createElement('div');
  el.className = 'corner-btns';
  el.innerHTML = `
    <button type="button" class="corner-btn corner-pause" aria-label="잠깐 멈춤" title="잠깐 멈춤">${PAUSE_ICON}</button>
    <button type="button" class="corner-btn corner-home" aria-label="홈" title="홈">${HOME_ICON}</button>`;
  document.body.appendChild(el);
  document.body.classList.add('has-corner');
  const pauseBtn = el.querySelector('.corner-pause');
  const homeBtn = el.querySelector('.corner-home');
  for (const b of [pauseBtn, homeBtn]) {
    b.addEventListener('pointerdown', (e) => e.preventDefault()); // 포커스 안 가져감
    b.addEventListener('keydown', (e) => e.preventDefault());
  }
  // 카드의 「홈」 버튼 → 집 그림
  const iconize = () => {
    for (const b of document.querySelectorAll('.card-buttons button')) {
      if (b.textContent.trim() !== '홈') continue;
      b.innerHTML = HOME_ICON;
      b.classList.add('icon-home');
      b.setAttribute('aria-label', '홈');
      b.title = '홈';
    }
  };
  const box = document.querySelector('.card-buttons');
  if (box) new MutationObserver(iconize).observe(box, { childList: true });
  iconize();
  pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); onPause?.(); });
  homeBtn.addEventListener('click', (e) => { e.stopPropagation(); onHome?.(); });
  let shown = false;
  return {
    el,
    setPaused(paused) {
      paused = !!paused;
      if (paused === shown) return; // 바뀔 때만 다시 그림(매 프레임 불러도 됨)
      shown = paused;
      pauseBtn.innerHTML = paused ? PLAY_ICON : PAUSE_ICON;
      pauseBtn.setAttribute('aria-label', paused ? '계속하기' : '잠깐 멈춤');
      pauseBtn.title = paused ? '계속하기' : '잠깐 멈춤';
    },
  };
}
