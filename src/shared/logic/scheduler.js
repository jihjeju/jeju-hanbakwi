// 보스가 다음에 쓸 패턴을 고릅니다.
// - 지금 단계(phase)에서 쓸 수 있는 패턴만
// - 같은 패턴을 연달아 쓰지 않음(고를 수 있는 게 하나뿐이면 예외)
// - weight 가 클수록 자주 나옴

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class PatternScheduler {
  // patterns: [{ name, weight = 1, minPhase = 1 }]
  constructor(patterns, rng = Math.random) {
    this.patterns = patterns;
    this.rng = rng;
    this.last = null;
  }

  next(phase = 1) {
    const usable = this.patterns.filter((p) => (p.minPhase ?? 1) <= phase);
    if (usable.length === 0) return null;
    const pool = usable.length > 1 ? usable.filter((p) => p.name !== this.last) : usable;
    const total = pool.reduce((s, p) => s + (p.weight ?? 1), 0);
    let roll = this.rng() * total;
    for (const p of pool) {
      roll -= p.weight ?? 1;
      if (roll < 0) {
        this.last = p.name;
        return p.name;
      }
    }
    this.last = pool[pool.length - 1].name;
    return this.last;
  }
}
