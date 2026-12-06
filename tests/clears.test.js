import { describe, it, expect } from 'vitest';
import { getClear, recordClear } from '../src/shared/logic/clears.js';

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
    expect(getClear(st, 'octopus')).toBe(null);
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
