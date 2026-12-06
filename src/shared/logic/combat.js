// 체력과 무적 시간. 화면과 상관없는 규칙만 담습니다.

export class Health {
  constructor(max, invulnTime = 0) {
    this.max = max;
    this.hp = max;
    this.invulnTime = invulnTime;
    this.invulnLeft = 0;
  }

  get dead() {
    return this.hp <= 0;
  }

  get invulnerable() {
    return this.invulnLeft > 0;
  }

  // 맞았으면 true. 무적 중이거나 이미 쓰러졌으면 false.
  hit(amount = 1) {
    if (this.dead || this.invulnerable) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnLeft = this.invulnTime;
    return true;
  }

  heal(amount = 1) {
    this.hp = Math.min(this.max, this.hp + amount);
  }

  reset() {
    this.hp = this.max;
    this.invulnLeft = 0;
  }

  update(dt) {
    if (this.invulnLeft > 0) this.invulnLeft = Math.max(0, this.invulnLeft - dt);
  }
}

// 보스 단계: 남은 체력 비율이 기준 아래로 내려가면 다음 단계.
// thresholds 예) [0.5] → 체력 50% 이하에서 2단계.
export function phaseFor(hp, max, thresholds = []) {
  const ratio = hp / max;
  let phase = 1;
  for (const t of thresholds) if (ratio <= t) phase += 1;
  return phase;
}
