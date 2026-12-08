import { describe, it, expect } from 'vitest';
import { controlsKind } from '../bosses/harubang/guide.js';
import {
  makeCourse, speedAt, inPit, supportBelow, hitObstacle, newRunner, stepRunner,
  LENGTH, DISPLAY_LENGTH, displayDist, MAX_HP, JUMP_V, GRAVITY, HANG_Y, PLATFORM_Y, INVINCIBLE, SHIELD_EVERY,
} from '../bosses/harubang/logic.js';

const DT = 1 / 60;
const empty = (more = {}) => ({ length: 200, pits: [], blocks: [], hangs: [], platforms: [], tangerines: [], ...more });
// 입력 함수(input(s, t))로 귤봇을 달려 보고 일어난 일을 모읍니다.
function run(c, seconds, input = () => ({}), s = newRunner()) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) events.push(...stepRunner(s, input(s, t), DT, c));
  return { s, events };
}

describe('용암을 피해라: 속도·거리', () => {
  it('처음엔 7, 끝 가까이 13', () => {
    expect(speedAt(0)).toBe(7);
    expect(speedAt(LENGTH)).toBe(13);
    expect(speedAt(LENGTH / 2)).toBeGreaterThan(7);
  });
  it('안 맞고 달리면 약 60초에 끝(7416 M)에 닿는다', () => {
    const { s, events } = run(empty({ length: LENGTH }), 62);
    const r = newRunner();
    let t = 0;
    while (!r.finished && t < 70) { stepRunner(r, {}, DT, empty({ length: LENGTH })); t += DT; }
    expect(t).toBeGreaterThan(59);
    expect(t).toBeLessThan(61);
    expect(events).toContain('finish');
    expect(s.x).toBe(LENGTH); // 끝에서 멈춤
    expect(displayDist(s.x)).toBe(DISPLAY_LENGTH);
  });
  it('화면 거리는 0 ~ 7416 M', () => {
    expect(DISPLAY_LENGTH).toBe(7416);
    expect(displayDist(0)).toBe(0);
    expect(displayDist(LENGTH / 2)).toBe(3708);
    expect(displayDist(LENGTH * 2)).toBe(7416);
  });
});

describe('용암을 피해라: 코스', () => {
  const c = makeCourse({ seed: 7 });
  it('같은 씨앗이면 같은 코스', () => {
    expect(makeCourse({ seed: 7 })).toEqual(c);
    expect(makeCourse({ seed: 8 })).not.toEqual(c);
  });
  it('시작과 출구 앞은 비어 있다', () => {
    for (const list of [c.pits, c.blocks, c.hangs]) {
      for (const o of list) {
        expect(o.x0).toBeGreaterThanOrEqual(25);
        expect(o.x1).toBeLessThanOrEqual(LENGTH - 10);
      }
    }
  });
  it('구덩이는 가장 느릴 때도 한 번 점프로 넘을 수 있는 폭', () => {
    const air = (2 * JUMP_V) / GRAVITY; // 체공 시간
    const freePits = c.pits.filter((p) => !c.platforms.some((q) => q.x0 < p.x0 && q.x1 > p.x1));
    for (const p of freePits) expect(p.x1 - p.x0).toBeLessThan(speedAt(p.x0) * air * 0.75);
  });
  it('장애물이 서로 겹치지 않는다', () => {
    const all = [...c.blocks, ...c.hangs, ...c.pits.filter((p) => !c.platforms.some((q) => q.x0 < p.x0 && q.x1 > p.x1))]
      .sort((a, b) => a.x0 - b.x0);
    for (let i = 1; i < all.length; i++) expect(all[i].x0).toBeGreaterThanOrEqual(all[i - 1].x1);
  });
  it('장애물·감귤이 충분히 있다', () => {
    expect(c.blocks.length + c.hangs.length + c.pits.length).toBeGreaterThan(30);
    expect(c.tangerines.length).toBeGreaterThan(100);
  });
});

describe('용암을 피해라: 바닥', () => {
  const c = empty({ pits: [{ x0: 10, x1: 13 }], platforms: [{ x0: 20, x1: 26, y: PLATFORM_Y }] });
  it('구덩이 위는 바닥이 없다(가장자리는 봐줌)', () => {
    expect(inPit(c, 11.5)).toBe(true);
    expect(inPit(c, 10.05)).toBe(false);
    expect(supportBelow(c, 11.5, 0)).toBe(null);
  });
  it('발판 위에 있으면 발판이 받쳐 준다', () => {
    expect(supportBelow(c, 22, 2)).toBe(PLATFORM_Y);
    expect(supportBelow(c, 22, 1)).toBe(0); // 발판 아래면 바닥
  });
});

describe('용암을 피해라: 달리기', () => {
  it('저절로 앞으로 달린다', () => {
    const { s } = run(empty(), 1);
    expect(s.x).toBeGreaterThan(8);
    expect(s.y).toBe(0);
  });
  it('가만히 있으면 블록에 부딪혀 하트를 잃는다', () => {
    const { s, events } = run(empty({ blocks: [{ x0: 8, x1: 9, h: 1 }] }), 1.5);
    expect(events).toContain('hurt');
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('점프하면 블록을 넘는다', () => {
    const c = empty({ blocks: [{ x0: 8, x1: 9, h: 1 }] });
    const { s, events } = run(c, 1.5, (r) => ({ jump: r.x > 5.3 && r.grounded }));
    expect(events).not.toContain('hurt');
    expect(events).toContain('land');
    expect(s.hp).toBe(MAX_HP);
  });
  it('2단 점프는 없다: 공중에서 다시 눌러도 더 뛰지 않는다', () => {
    const { events } = run(empty(), 1.2, (r, t) => ({ jump: t < 0.02 || (t > 0.3 && t < 0.5) }));
    expect(events.filter((e) => e === 'jump').length).toBe(1);
    expect(events).not.toContain('doubleJump');
  });
  it('코스에는 한 번 점프로 넘을 수 있는 1칸 블록만 있다', () => {
    expect(makeCourse({ seed: 7 }).blocks.every((b) => b.h === 1)).toBe(true);
  });
  it('매달린 블록은 서 있으면 부딪히고, 슬라이드로 지나간다', () => {
    const c = empty({ hangs: [{ x0: 8, x1: 10 }] });
    expect(run(c, 1.5).events).toContain('hurt');
    const slid = run(c, 1.5, (r) => ({ slideHeld: r.x > 6 && r.x < 11 }));
    expect(slid.events).toContain('slideStart');
    expect(slid.events).not.toContain('hurt');
    expect(hitObstacle(c, { x: 9, y: 0, sliding: true })).toBe(null);
    expect(hitObstacle(c, { x: 9, y: 0, sliding: false })).not.toBe(null);
    expect(HANG_Y).toBeGreaterThan(0.55);
  });
  it('구덩이에 빠지면 하트를 잃고 튀어 올라 계속 달린다', () => {
    const c = empty({ pits: [{ x0: 8, x1: 11 }] });
    const { s, events } = run(c, 3);
    expect(events).toContain('fall');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.x).toBeGreaterThan(15);
    expect(s.y).toBe(0);
  });
  it('점프로 구덩이를 넘으면 무사하다', () => {
    const c = empty({ pits: [{ x0: 8, x1: 11 }] });
    const { events } = run(c, 2, (r) => ({ jump: r.x > 6.5 && r.grounded }));
    expect(events).not.toContain('fall');
  });
  it('발판에 올라타 용암 위를 건넌다', () => {
    const c = empty({ platforms: [{ x0: 10, x1: 17, y: PLATFORM_Y }], pits: [{ x0: 11, x1: 16 }] });
    let onPlatform = false;
    const { events } = run(c, 3, (r) => {
      if (r.grounded && r.y === PLATFORM_Y) onPlatform = true;
      return { jump: r.x > 8 && r.x < 9 && r.grounded };
    });
    expect(onPlatform).toBe(true);
    expect(events).not.toContain('fall');
  });
  it('맞은 뒤 잠깐은 무적', () => {
    const c = empty({ blocks: [{ x0: 8, x1: 9, h: 1 }, { x0: 10, x1: 11, h: 1 }] });
    const { s, events } = run(c, 1.5);
    expect(events.filter((e) => e === 'hurt').length).toBe(1);
    expect(INVINCIBLE).toBeGreaterThan(0.5);
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('하트 5개를 다 잃으면 끝', () => {
    expect(MAX_HP).toBe(5);
    const blocks = Array.from({ length: MAX_HP + 1 }, (_, i) => 10 + i * 20).map((x) => ({ x0: x, x1: x + 1, h: 1 }));
    const { s, events } = run(empty({ blocks }), 20);
    expect(events).toContain('dead');
    expect(s.dead).toBe(true);
    expect(events.filter((e) => e === 'hurt').length).toBe(MAX_HP);
  });
  it('감귤을 줍고, 끝에 닿으면 멈춘다', () => {
    const c = empty({ length: 30, tangerines: [{ x: 6, y: 0.6 }, { x: 9, y: 3 }] });
    const { s, events } = run(c, 5);
    expect(s.tangerines).toBe(1); // 높이 있는 건 못 주움
    expect(events).toContain('finish');
    expect(s.finished).toBe(true);
    expect(s.x).toBe(30);
  });
});

describe('용암을 피해라: 실제 코스를 끝까지 달릴 수 있다', () => {
  // 앞을 보고 점프·슬라이드하는 간단한 자동 조종으로 출구까지 가 봅니다.
  it('자동 조종으로 하트를 다 잃지 않고 출구에 닿는다', () => {
    const c = makeCourse({ seed: 7 });
    const auto = (r) => {
      const v = speedAt(r.x);
      const look = (o, lead) => o.x0 - r.x > 0 && o.x0 - r.x < lead;
      const hang = c.hangs.find((o) => o.x1 > r.x - 0.5 && o.x0 - r.x < v * 0.25);
      if (hang) return { slideHeld: true };
      const low = c.blocks.find((o) => look(o, v * 0.3));
      const pit = c.pits.find((o) => look(o, v * 0.12));
      const plat = c.platforms.find((o) => look(o, v * 0.2));
      return { jump: !!(r.grounded && (low || pit || plat)) };
    };
    const { s } = run(c, 120, auto);
    expect(s.finished).toBe(true);
    expect(s.dead).toBe(false);
  });
});

describe('용암을 피해라: 감귤 쉴드', () => {
  // 감귤 n개를 귤봇 바로 앞 바닥에 깔아 줌
  const row = (n, from = 4) => Array.from({ length: n }, (_, i) => ({ x: from + i * 0.3, y: 0.6 }));
  it(`감귤 ${SHIELD_EVERY}개를 모으면 쉴드가 생긴다`, () => {
    expect(SHIELD_EVERY).toBe(100);
    const c = empty({ length: 400, tangerines: row(SHIELD_EVERY) });
    const s = newRunner();
    const events = [];
    let before = null;
    for (let t = 0; t < 6; t += DT) {
      events.push(...stepRunner(s, {}, DT, c));
      if (s.tangerines === SHIELD_EVERY - 1 && before === null) before = s.shield;
    }
    expect(before).toBe(false);
    expect(s.tangerines).toBe(SHIELD_EVERY);
    expect(s.shield).toBe(true);
    expect(events.filter((e) => e === 'shield').length).toBe(1);
  });
  it('쉴드가 있으면 부딪혀도 하트 대신 쉴드만 깨진다', () => {
    const s = newRunner();
    s.shield = true;
    const { events } = run(empty({ blocks: [{ x0: 8, x1: 9, h: 1 }] }), 1.5, () => ({}), s);
    expect(events).toContain('shieldBreak');
    expect(events).not.toContain('hurt');
    expect(s.hp).toBe(MAX_HP);
    expect(s.shield).toBe(false);
  });
  it('쉴드가 깨진 뒤 잠깐은 무적, 그다음엔 다시 하트를 잃는다', () => {
    const s = newRunner();
    s.shield = true;
    const blocks = [{ x0: 8, x1: 9, h: 1 }, { x0: 10, x1: 11, h: 1 }, { x0: 30, x1: 31, h: 1 }];
    const { events } = run(empty({ blocks }), 4, () => ({}), s);
    expect(events.filter((e) => e === 'shieldBreak').length).toBe(1);
    expect(events.filter((e) => e === 'hurt').length).toBe(1);
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('쉴드가 있으면 용암 구덩이에 빠져도 쉴드만 깨지고 튀어 오른다', () => {
    const s = newRunner();
    s.shield = true;
    const { events } = run(empty({ pits: [{ x0: 8, x1: 11 }] }), 3, () => ({}), s);
    expect(events).toContain('fall');
    expect(events).toContain('shieldBreak');
    expect(s.hp).toBe(MAX_HP);
    expect(s.y).toBe(0);
  });
  it('쉴드는 하나만: 이미 있으면 200개째에 또 생기지 않고, 없으면 다시 생긴다', () => {
    const c = empty({ length: 400, tangerines: row(SHIELD_EVERY * 2) });
    const kept = newRunner();
    const a = run(c, 12, () => ({}), kept);
    expect(kept.tangerines).toBe(SHIELD_EVERY * 2);
    expect(a.events.filter((e) => e === 'shield').length).toBe(1);
    const broke = newRunner();
    broke.tangerines = SHIELD_EVERY; // 100개를 모았지만 쉴드는 이미 깨짐
    const b = run(empty({ length: 400, tangerines: row(SHIELD_EVERY) }), 12, () => ({}), broke);
    expect(b.events.filter((e) => e === 'shield').length).toBe(1);
    expect(broke.shield).toBe(true);
  });
});

describe('용암을 피해라: 조작 안내 그림 고르기', () => {
  const mq = (touch) => (q) => ({ matches: touch && q === '(hover: none) and (pointer: coarse)' });
  it('휴대폰·앱(터치만)은 왼쪽 꾹·오른쪽 톡 그림', () => {
    expect(controlsKind(mq(true))).toBe('touch');
  });
  it('웹(마우스·키보드)은 W·S 키 그림', () => {
    expect(controlsKind(mq(false))).toBe('keys');
  });
});
