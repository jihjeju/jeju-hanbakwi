import { describe, it, expect } from 'vitest';
import { getClear, recordClear, allCleared, FIRST_FOUR } from '../src/shared/logic/clears.js';

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('보스 깬 기록', () => {
  it('처음엔 기록이 없다', () => {
    expect(getClear(fakeStorage(), 'harubang')).toBe(null);
  });
  it('깨면 기록이 남고, 다시 깨면 횟수가 늘며 처음 깬 때는 그대로', () => {
    const st = fakeStorage();
    recordClear(st, 'harubang', 1000);
    expect(getClear(st, 'harubang')).toEqual({ count: 1, first: 1000, last: 1000 });
    recordClear(st, 'harubang', 5000);
    expect(getClear(st, 'harubang')).toEqual({ count: 2, first: 1000, last: 5000 });
  });
  it('보스마다 따로 남는다', () => {
    const st = fakeStorage();
    recordClear(st, 'harubang', 1);
    expect(getClear(st, 'tewak')).toBe(null);
  });
  it('저장소가 없거나 망가진 값이어도 멈추지 않는다', () => {
    expect(getClear(undefined, 'harubang')).toBe(null);
    expect(recordClear(undefined, 'harubang', 7).count).toBe(1);
    const st = fakeStorage();
    st.setItem('jeju-clear:harubang', '{망가짐');
    expect(getClear(st, 'harubang')).toBe(null);
    const broken = { getItem: () => null, setItem: () => { throw new Error('막힘'); } };
    expect(recordClear(broken, 'harubang', 7).count).toBe(1);
  });
});

describe('네 칸을 다 깼는지(다섯째 칸 「제주도를 지켜라」 열기)', () => {
  it('앞의 네 칸은 용암·테왁·동백·감귤', () => {
    expect(FIRST_FOUR).toEqual(['harubang', 'tewak', 'dongbaek', 'gamgyul']);
  });
  it('하나라도 안 깼으면 닫혀 있다', () => {
    const st = fakeStorage();
    expect(allCleared(st)).toBe(false);
    for (const b of ['harubang', 'tewak', 'dongbaek']) recordClear(st, b);
    expect(allCleared(st)).toBe(false);
  });
  it('네 칸을 다 깨면 열린다(깬 순서와 상관없이)', () => {
    const st = fakeStorage();
    for (const b of ['gamgyul', 'dongbaek', 'tewak', 'harubang']) recordClear(st, b);
    expect(allCleared(st)).toBe(true);
  });
  it('저장소가 없거나 망가져도 닫힘으로 본다', () => {
    expect(allCleared(null)).toBe(false);
    const bad = { getItem: () => '{oops', setItem() {} };
    expect(allCleared(bad)).toBe(false);
  });
});
