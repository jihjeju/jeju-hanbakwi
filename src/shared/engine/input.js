// 키보드 · 게임패드 · 터치(가상 조이스틱)를 하나의 입력으로 합칩니다.
//   이동: WASD / 방향키 / 왼쪽 스틱 / 화면 왼쪽 드래그
//   점프: Space / A 버튼 / 오른쪽 '점프' 버튼   (공중에서 한 번 더 = 2단 점프)
//   펀치: J · K · 마우스 왼쪽 / X·B 버튼 / 오른쪽 '펀치' 버튼
//   일시정지: Esc · P / Start

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set(); // 이번 프레임에 새로 눌린 동작
    this.touchMove = { x: 0, y: 0 };
    this.padPrev = {};
    this.listeners = [];

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.onKey(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('mousedown', (e) => {
      if (e.button === 0 && e.target.tagName === 'CANVAS') this.press('punch');
    });
  }

  onKey(code) {
    if (code === 'Space') this.press('jump');
    if (code === 'KeyJ' || code === 'KeyK' || code === 'KeyX') this.press('punch');
    if (code === 'Escape' || code === 'KeyP') this.press('pause');
    if (code === 'Enter') this.press('confirm');
    if (code === 'KeyM') this.press('mute');
  }

  press(action) {
    this.pressed.add(action);
    for (const fn of this.listeners) fn(action);
  }

  onAction(fn) {
    this.listeners.push(fn);
  }

  // 화면 기준 이동 방향 { x: 오른쪽+, y: 앞쪽+ } 길이 0~1
  move() {
    let x = 0;
    let y = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    x += this.touchMove.x;
    y += this.touchMove.y;
    if (this.pad) {
      const [ax, ay] = this.pad.axes;
      if (Math.hypot(ax, ay) > 0.18) {
        x += ax;
        y -= ay;
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  jumpHeld() {
    if (this.keys.has('Space') || this.touchJumpHeld) return true;
    return !!this.pad?.buttons[0]?.pressed;
  }

  // 매 프레임 처음에 호출: 게임패드 버튼의 '새로 눌림'을 확인.
  poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    this.pad = null;
    for (const p of pads) if (p && p.connected) { this.pad = p; break; }
    if (!this.pad) return;
    const map = { 0: 'jump', 2: 'punch', 1: 'punch', 9: 'pause' };
    for (const [i, action] of Object.entries(map)) {
      const down = !!this.pad.buttons[i]?.pressed;
      if (down && !this.padPrev[i]) this.press(action);
      this.padPrev[i] = down;
    }
  }

  consume(action) {
    if (this.pressed.has(action)) {
      this.pressed.delete(action);
      return true;
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }

  // 터치 화면용 조이스틱과 버튼.
  setupTouch(root) {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isTouch) return;
    root.classList.add('touch');
    const stick = root.querySelector('#stick');
    const knob = root.querySelector('#stick-knob');
    const zone = root.querySelector('#stick-zone');
    if (stick && knob && zone) this.setupStick(stick, knob, zone);
    const bind = (sel, action, holdFlag) => {
      const el = root.querySelector(sel);
      if (!el) return; // 이 버튼이 없는 페이지(첫 화면 등)
      el.addEventListener('touchstart', (e) => {
        this.press(action);
        if (holdFlag) this[holdFlag] = true;
        el.classList.add('down');
        e.preventDefault();
      }, { passive: false });
      const up = () => {
        if (holdFlag) this[holdFlag] = false;
        el.classList.remove('down');
      };
      el.addEventListener('touchend', up);
      el.addEventListener('touchcancel', up);
    };
    bind('#btn-jump', 'jump', 'touchJumpHeld');
    bind('#btn-punch', 'punch');
    bind('#btn-pause', 'pause');
  }

  // 왼쪽 조이스틱(#stick · #stick-knob · #stick-zone 이 있는 페이지만). 없는 페이지에서 setupTouch 가 멈추지 않게 따로 뺌.
  setupStick(stick, knob, zone) {
    let id = null;
    let ox = 0;
    let oy = 0;
    const R = 50;
    const reset = () => {
      id = null;
      this.touchMove.x = 0;
      this.touchMove.y = 0;
      knob.style.transform = 'translate(-50%, -50%)';
      stick.classList.remove('active');
    };
    zone.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      id = t.identifier;
      ox = t.clientX;
      oy = t.clientY;
      stick.style.left = `${ox}px`;
      stick.style.top = `${oy}px`;
      stick.classList.add('active');
      e.preventDefault();
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== id) continue;
        let dx = t.clientX - ox;
        let dy = t.clientY - oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
        this.touchMove.x = dx / R;
        this.touchMove.y = -dy / R;
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      }
      e.preventDefault();
    }, { passive: false });
    zone.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) if (t.identifier === id) reset();
    });
    zone.addEventListener('touchcancel', reset);
  }
}
