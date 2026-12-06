import { describe, it, expect } from 'vitest';
import {
  ringHit, sweepHit, circleHit, sphereHit, pushOutOfCylinder, clampToCircle,
  inPunchRange, angleDiff, damp,
} from '../src/shared/logic/geom.js';
import { Health, phaseFor } from '../src/shared/logic/combat.js';
import { PatternScheduler, mulberry32 } from '../src/shared/logic/scheduler.js';
import { initialFlow, nextFlow, jumpToRound } from '../src/shared/logic/flow.js';

describe('충격파 고리', () => {
  const ring = { cx: 0, cz: 0, r: 5, width: 0.6, height: 0.8 };
  it('고리 위 바닥에 서 있으면 맞는다', () => {
    expect(ringHit(ring, { x: 5, y: 0, z: 0 })).toBe(true);
  });
  it('점프로 높이 있으면 피한다', () => {
    expect(ringHit(ring, { x: 5, y: 1.2, z: 0 })).toBe(false);
  });
  it('고리 안쪽·바깥쪽은 안전하다', () => {
    expect(ringHit(ring, { x: 2, y: 0, z: 0 })).toBe(false);
    expect(ringHit(ring, { x: 8, y: 0, z: 0 })).toBe(false);
  });
});

describe('회전 막대 공격', () => {
  const bar = { cx: 0, cz: 0, angle: 0, rInner: 1, rOuter: 10, thickness: 1, height: 1 };
  it('막대 위에 있으면 맞는다', () => {
    expect(sweepHit(bar, { x: 5, y: 0, z: 0.2 })).toBe(true);
  });
  it('반대쪽·옆쪽은 안전하다', () => {
    expect(sweepHit(bar, { x: -5, y: 0, z: 0 })).toBe(false);
    expect(sweepHit(bar, { x: 5, y: 0, z: 3 })).toBe(false);
  });
  it('점프로 넘는다', () => {
    expect(sweepHit(bar, { x: 5, y: 1.5, z: 0 })).toBe(false);
  });
  it('막대 끝보다 멀면 안전하다', () => {
    expect(sweepHit(bar, { x: 12, y: 0, z: 0 })).toBe(false);
  });
});

describe('기타 판정', () => {
  it('원형 범위', () => {
    expect(circleHit(0, 0, 2, { x: 1, y: 0, z: 1 })).toBe(true);
    expect(circleHit(0, 0, 2, { x: 3, y: 0, z: 0 })).toBe(false);
    expect(circleHit(0, 0, 2, { x: 1, y: 3, z: 0 })).toBe(false);
  });
  it('구 충돌', () => {
    expect(sphereHit({ x: 0, y: 0, z: 0 }, 1, { x: 1.5, y: 0, z: 0 }, 1)).toBe(true);
    expect(sphereHit({ x: 0, y: 0, z: 0 }, 1, { x: 2.5, y: 0, z: 0 }, 1)).toBe(false);
  });
  it('보스 몸통 밖으로 밀어낸다', () => {
    const out = pushOutOfCylinder({ x: 1, z: 0 }, 0, 0, 2, 0.5);
    expect(out.x).toBeCloseTo(2.5);
    expect(pushOutOfCylinder({ x: 5, z: 0 }, 0, 0, 2, 0.5)).toBeNull();
    expect(pushOutOfCylinder({ x: 0, z: 0 }, 0, 0, 2, 0.5)).not.toBeNull();
  });
  it('원형 무대 안에 가둔다', () => {
    const c = clampToCircle(20, 0, 10);
    expect(c.x).toBeCloseTo(10);
    expect(clampToCircle(3, 4, 10)).toEqual({ x: 3, z: 4 });
  });
  it('펀치는 앞쪽만 닿는다', () => {
    const p = { x: 0, y: 0, z: 0 };
    expect(inPunchRange(p, 0, { x: 1.2, y: 0.6, z: 0 }, 1.6)).toBe(true);
    expect(inPunchRange(p, 0, { x: -1.2, y: 0.6, z: 0 }, 1.6)).toBe(false);
    expect(inPunchRange(p, 0, { x: 3, y: 0.6, z: 0 }, 1.6)).toBe(false);
  });
  it('각도 차이는 -PI~PI', () => {
    expect(angleDiff(Math.PI * 1.9, 0)).toBeCloseTo(-Math.PI * 0.1);
    expect(angleDiff(0.1, -0.1)).toBeCloseTo(0.2);
  });
  it('감쇠 보간은 목표를 넘지 않는다', () => {
    const v = damp(0, 10, 5, 0.1);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(10);
  });
});

describe('체력', () => {
  it('맞으면 줄고 무적 시간 동안은 다시 맞지 않는다', () => {
    const h = new Health(3, 1);
    expect(h.hit()).toBe(true);
    expect(h.hp).toBe(2);
    expect(h.hit()).toBe(false);
    h.update(1.1);
    expect(h.hit()).toBe(true);
    expect(h.hp).toBe(1);
  });
  it('0 아래로 내려가지 않고 쓰러진다', () => {
    const h = new Health(1);
    h.hit(5);
    expect(h.hp).toBe(0);
    expect(h.dead).toBe(true);
    expect(h.hit()).toBe(false);
  });
  it('회복은 최대치를 넘지 않는다', () => {
    const h = new Health(3);
    h.heal(5);
    expect(h.hp).toBe(3);
  });
  it('보스 단계', () => {
    expect(phaseFor(6, 6, [0.5])).toBe(1);
    expect(phaseFor(3, 6, [0.5])).toBe(2);
    expect(phaseFor(1, 6, [0.66, 0.33])).toBe(3);
  });
});

describe('패턴 고르기', () => {
  const patterns = [
    { name: 'slam', weight: 2 },
    { name: 'toss' },
    { name: 'rage', minPhase: 2 },
  ];
  it('같은 패턴을 연달아 쓰지 않는다', () => {
    const s = new PatternScheduler(patterns, mulberry32(1));
    let prev = null;
    for (let i = 0; i < 200; i++) {
      const n = s.next(2);
      expect(n).not.toBe(prev);
      prev = n;
    }
  });
  it('단계가 모자라면 그 패턴은 나오지 않는다', () => {
    const s = new PatternScheduler(patterns, mulberry32(7));
    for (let i = 0; i < 100; i++) expect(s.next(1)).not.toBe('rage');
  });
  it('패턴이 하나뿐이면 반복해서 쓴다', () => {
    const s = new PatternScheduler([{ name: 'only' }], mulberry32(3));
    expect(s.next()).toBe('only');
    expect(s.next()).toBe('only');
  });
  it('같은 씨앗이면 같은 순서', () => {
    const a = new PatternScheduler(patterns, mulberry32(42));
    const b = new PatternScheduler(patterns, mulberry32(42));
    for (let i = 0; i < 20; i++) expect(a.next(2)).toBe(b.next(2));
  });
});

describe('게임 흐름', () => {
  it('처음부터 끝까지 5라운드', () => {
    let s = initialFlow();
    s = nextFlow(s, 'start', 5);
    for (let r = 0; r < 5; r++) {
      expect(s).toEqual({ screen: 'intro', round: r });
      s = nextFlow(s, 'ready', 5);
      s = nextFlow(s, 'bossDown', 5);
      expect(s.screen).toBe('clear');
      s = nextFlow(s, 'next', 5);
    }
    expect(s.screen).toBe('ending');
  });
  it('보스 하나짜리 페이지는 깨면 바로 엔딩', () => {
    let s = nextFlow(initialFlow(), 'start');
    s = nextFlow(nextFlow(s, 'ready'), 'bossDown');
    expect(nextFlow(s, 'next').screen).toBe('ending');
  });
  it('지면 같은 라운드를 다시 한다', () => {
    let s = { screen: 'fight', round: 2 };
    s = nextFlow(s, 'playerDown');
    expect(s.screen).toBe('defeat');
    s = nextFlow(s, 'retry');
    expect(s).toEqual({ screen: 'intro', round: 2 });
  });
  it('일시정지와 재개', () => {
    let s = { screen: 'fight', round: 1 };
    s = nextFlow(s, 'pause');
    expect(s.screen).toBe('paused');
    expect(nextFlow(s, 'bossDown')).toBe(s);
    s = nextFlow(s, 'resume');
    expect(s.screen).toBe('fight');
  });
  it('엉뚱한 상황의 이벤트는 무시한다', () => {
    const s = { screen: 'title', round: 0 };
    expect(nextFlow(s, 'bossDown')).toBe(s);
    expect(nextFlow(s, 'next')).toBe(s);
  });
  it('라운드 바로 고르기는 범위 안으로', () => {
    expect(jumpToRound(9, 5)).toEqual({ screen: 'intro', round: 4 });
    expect(jumpToRound(-1)).toEqual({ screen: 'intro', round: 0 });
  });
});
