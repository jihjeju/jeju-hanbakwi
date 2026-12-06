// 오른쪽 위 모서리 버튼: [멈춤][홈] (맨 오른쪽이 홈).
//   createCornerButtons({ onPause, onHome }) → { el, setPaused(bool) }
//   - 멈춤: 누르면 onPause() (게임 쪽에서 멈춤 ⇄ 계속을 정함). 멈춘 동안은 ▶ 모양
//   - 홈:   누르면 onHome() (보통 ../../index.html#select 로)
// 버튼을 눌러도 키보드 포커스를 가져가지 않아서, 그 뒤 Space·Enter 가 버튼을 다시 누르지 않습니다.
// 터치 화면의 옛 멈춤 버튼(#btn-pause)은 겹치지 않게 숨깁니다(body.has-corner).
const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
const HOME_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M6 10v9.5h4.5v-5h3v5H18V10"/></svg>';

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
