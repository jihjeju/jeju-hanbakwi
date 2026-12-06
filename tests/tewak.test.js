import { describe, it, expect } from 'vitest';
import {
  makeLevel, newSwimmer, stepSwim, phaseAt, gateX, bubbleX, dolphinY, BUBBLE_R, PHASES, END_T, SHARK_LOCK, SHARK_START_X, SHARK_V,
  H, R, MAX_HP, INVINCIBLE, FLAP_V, SPAWN_X,
} from '../bosses/tewak/logic.js';

const DT = 1 / 60;
const empty = (more = {}) => ({ gates: [], throws: [], sweeps: [], sharks: [], bubbles: [], ...more });
// 입력 함수(input(s))로 귤봇을 헤엄치게 하고 일어난 일을 모읍니다.
function run(level, seconds, input = () => ({}), s = newSwimmer()) {
  const events = [];
  const end = s.t + seconds;
  while (s.t < end - 1e-9 && !s.dead && !s.finished) events.push(...stepSwim(s, input(s), DT, level));
  return { s, events };
}
// 높이 y 근처에 머물도록 톡톡 점프하는 입력(한 번 누르면 약 1.2 솟으니 조금 아래에서 누름)
const hover = (y) => (s) => ({ flap: s.y < y - 0.6 && s.vy < 0.5 });

describe('바다 생물을 넘어서: 구간', () => {
  it('준비 → 첫 구간 → 상어 → 둘째 구간 → 문어 → 끝(약 90초)', () => {
    expect(PHASES.map((p) => p.name)).toEqual(['intro', 'wave1', 'dolphin', 'wave2', 'octopus']);
    expect(phaseAt(0)).toBe('intro');
    expect(phaseAt(10)).toBe('wave1');
    expect(phaseAt(40)).toBe('dolphin');
    expect(phaseAt(60)).toBe('wave2');
    expect(phaseAt(80)).toBe('octopus');
    expect(phaseAt(END_T + 1)).toBe('end');
    expect(END_T).toBeGreaterThan(80);
    expect(END_T).toBeLessThan(100);
  });
});

describe('바다 생물을 넘어서: 코스', () => {
  const lv = makeLevel({ seed: 11 });
  const phase = (n) => PHASES.find((p) => p.name === n);
  it('같은 씨앗이면 같은 코스', () => {
    expect(makeLevel({ seed: 11 })).toEqual(lv);
  });
  it('해양생물 사이 틈(관문)은 첫·둘째 구간에만, 너무 많지 않게', () => {
    expect(lv.gates.length).toBeGreaterThan(12);
    expect(lv.gates.length).toBeLessThan(30);
    for (const g of lv.gates) expect(['wave1', 'wave2']).toContain(phaseAt(g.t));
    expect(new Set(lv.gates.map((g) => g.kind))).toEqual(new Set(['fish', 'jelly']));
  });
  it('관문 틈은 바다 안에 있고, 앞 틈과 너무 멀지 않다', () => {
    for (let i = 0; i < lv.gates.length; i++) {
      const g = lv.gates[i];
      expect(g.gapY - g.gapH / 2).toBeGreaterThan(0.6);
      expect(g.gapY + g.gapH / 2).toBeLessThan(H - 0.6);
      expect(g.gapH).toBeGreaterThan(R * 2 + 1.5);
      const prev = lv.gates[i - 1];
      if (prev && phaseAt(prev.t) === phaseAt(g.t)) expect(Math.abs(g.gapY - prev.gapY)).toBeLessThanOrEqual(2.6);
    }
  });
  it('둘째 구간이 더 빠르고 틈이 더 좁다', () => {
    const w1 = lv.gates.filter((g) => phaseAt(g.t) === 'wave1');
    const w2 = lv.gates.filter((g) => phaseAt(g.t) === 'wave2');
    expect(w2[0].speed).toBeGreaterThan(w1[0].speed);
    expect(w2[0].gapH).toBeLessThan(w1[0].gapH);
  });
  it('관문은 보스가 나오기 전에 귤봇을 지나간다', () => {
    for (const g of lv.gates) {
      const passT = g.t + SPAWN_X / g.speed; // 귤봇(x=0)을 지나는 때
      const p = PHASES.find((q) => q.t0 <= g.t && g.t < q.t1);
      expect(passT).toBeLessThan(p.t1);
    }
  });
  it('돌고래는 돌고래 구간에만 전복·성게·해삼을 던진다', () => {
    const sh = phase('dolphin');
    expect(lv.throws.length).toBeGreaterThan(8);
    for (const th of lv.throws) {
      expect(th.t).toBeGreaterThan(sh.t0);
      expect(th.t).toBeLessThan(sh.t1);
    }
    expect(new Set(lv.throws.map((th) => th.kind))).toEqual(new Set(['abalone', 'urchin', 'cucumber']));
  });
  it('중간보스 뒤(둘째 구간)에 상어가 몇 번 나오고, 두 관문 사이 빈 곳에 닿는다', () => {
    expect(lv.sharks.length).toBeGreaterThanOrEqual(2);
    for (const sk of lv.sharks) {
      expect(phaseAt(sk.t)).toBe('wave2');
      // 돌진하는 동안은 관문이 귤봇 곁을 지나지 않음(피할 틈)
      const dashT = sk.t + SHARK_LOCK;
      for (const g of lv.gates) {
        const passT = g.t + SPAWN_X / g.speed;
        expect(passT < dashT - 0.3 || passT > dashT + SHARK_START_X / SHARK_V + 0.8).toBe(true);
      }
      const arriveT = sk.t + SHARK_LOCK + SHARK_START_X / SHARK_V;
      for (const g of lv.gates) expect(Math.abs(g.t + SPAWN_X / g.speed - arriveT)).toBeGreaterThan(1.2);
    }
  });
  it('쉴드 거품은 중간보스 전(첫 구간)과 후(둘째 구간)에 하나씩, 관문 사이로 지나감', () => {
    expect(lv.bubbles.map((b) => phaseAt(b.t + SPAWN_X / b.speed))).toEqual(['wave1', 'wave2']);
    for (const b of lv.bubbles) {
      const passT = b.t + SPAWN_X / b.speed;
      for (const g of lv.gates) expect(Math.abs(g.t + SPAWN_X / g.speed - passT)).toBeGreaterThan(0.8);
      for (const k of lv.sharks) expect(Math.abs(k.t + SHARK_LOCK + SHARK_START_X / SHARK_V - passT)).toBeGreaterThan(1.5);
      expect(b.y).toBeGreaterThan(1.5);
      expect(b.y).toBeLessThan(H - 1.5);
    }
  });
  it('문어는 문어 구간에만 가로로 다리를 휘두르고, 두 줄일 땐 가운데로 빠질 틈이 있다', () => {
    const oc = phase('octopus');
    expect(lv.sweeps.length).toBeGreaterThan(6);
    let doubles = 0;
    for (const sw of lv.sweeps) {
      expect(sw.t).toBeGreaterThan(oc.t0);
      expect(sw.t + sw.warn + sw.active).toBeLessThan(oc.t1);
      expect(sw.warn).toBeGreaterThan(0.7);
      for (const b of sw.bands) {
        expect(b.y).toBeGreaterThan(0);
        expect(b.y).toBeLessThan(H);
      }
      if (sw.bands.length === 2) {
        doubles++;
        const [a, b] = [...sw.bands].sort((p, q) => p.y - q.y);
        expect(b.y - b.h - (a.y + a.h)).toBeGreaterThan(R * 2 + 1.2);
      }
    }
    expect(doubles).toBeGreaterThan(0);
  });
});

describe('바다 생물을 넘어서: 헤엄치기', () => {
  it('누르면 위로 오르고, 가만히 있으면 아래로 가라앉는다', () => {
    const s = newSwimmer();
    const y0 = s.y;
    stepSwim(s, { flap: true }, DT, empty());
    expect(s.vy).toBeCloseTo(FLAP_V, 0);
    run(empty(), 0.2, () => ({}), s);
    expect(s.y).toBeGreaterThan(y0);
    const { s: s2 } = run(empty(), 0.8);
    expect(s2.y).toBeLessThan(y0);
  });
  it('바닥에 닿으면 체력 1 깎이고 튀어 오른다', () => {
    const { s, events } = run(empty(), 2.5);
    expect(events).toContain('edge');
    expect(events).toContain('hurt');
    expect(s.hp).toBeLessThan(MAX_HP);
    expect(s.y).toBeGreaterThanOrEqual(R);
  });
  it('천장(수면)에 닿아도 체력 1 깎인다', () => {
    const { s, events } = run(empty(), 1.5, () => ({ flap: true }));
    expect(events).toContain('edge');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.y).toBeLessThanOrEqual(H - R);
  });
  it('맞은 뒤 잠깐은 무적', () => {
    expect(INVINCIBLE).toBeGreaterThan(0.5);
    const { events } = run(empty(), INVINCIBLE * 0.9, () => ({ flap: true }), Object.assign(newSwimmer(), { y: H - R - 0.05 }));
    expect(events.filter((e) => e === 'hurt').length).toBe(1);
  });
  it('체력은 5, 다 깎이면 끝', () => {
    expect(MAX_HP).toBe(5);
    const { s, events } = run(empty(), 60);
    expect(events).toContain('dead');
    expect(s.dead).toBe(true);
    expect(events.filter((e) => e === 'hurt').length).toBe(MAX_HP);
  });
  it('끝까지 버티면 끝난다', () => {
    const s = Object.assign(newSwimmer(), { t: END_T - 0.5 });
    const { events } = run(empty(), 1, hover(4.5), s);
    expect(events).toContain('finish');
    expect(s.finished).toBe(true);
  });
  it('구간이 바뀌면 알려 준다', () => {
    const s = Object.assign(newSwimmer(), { t: 29.5 });
    const { events } = run(empty(), 1, hover(4.5), s);
    expect(events).toContain('phase:dolphin');
  });
});

describe('바다 생물을 넘어서: 부딪히기', () => {
  const gate = { t: 0, gapY: 6, gapH: 3, kind: 'fish', speed: 6 };
  it('관문 틈으로 지나가면 무사하다', () => {
    const { events } = run(empty({ gates: [gate] }), 3, hover(6));
    expect(events).not.toContain('hurt');
  });
  it('해양생물에 부딪히면 체력 1 깎인다', () => {
    const { s, events } = run(empty({ gates: [gate] }), 3, hover(2.5));
    expect(events).toContain('hurt');
    expect(s.hp).toBe(MAX_HP - 1);
  });
  it('관문 위치는 시간에 따라 오른쪽에서 왼쪽으로', () => {
    expect(gateX(gate, 0)).toBe(SPAWN_X);
    expect(gateX(gate, 1)).toBeLessThan(SPAWN_X);
  });
  it('돌고래가 던진 건 던질 때 귤봇이 있던 높이로 날아오고, 닿으면 체력 1', () => {
    const lv = empty({ throws: [{ t: 0.2, kind: 'urchin' }] });
    const s = newSwimmer();
    const { events } = run(lv, 0.21, hover(4.5), s);
    expect(events).toContain('throw');
    const p = s.shots[0];
    const aimY = s.y;
    const arrive = p.y + p.vy * (p.x / 7);
    expect(arrive).toBeCloseTo(aimY, 1);
    // 귤봇 바로 앞까지 온 것
    const s2 = newSwimmer();
    s2.shots.push({ x: 0.3, y: s2.y, vy: 0, kind: 'urchin', r: 0.42 });
    expect(stepSwim(s2, {}, DT, empty())).toContain('hurt');
  });
  it('돌고래가 던진 걸 비키면 무사', () => {
    const lv = empty({ throws: [{ t: 0.2, kind: 'urchin' }] });
    let thrown = false;
    const dodge = run(lv, 3, (s) => {
      if (s.shots.length) thrown = true;
      return hover(thrown ? 7.5 : 4.5)(s);
    });
    expect(dodge.events).not.toContain('hurt');
  });
  it('돌고래는 위아래로 움직인다', () => {
    expect(dolphinY(32)).not.toBeCloseTo(dolphinY(33), 1);
  });
  it('체력이 꽉 찼을 때 방패 거품에 닿으면 쉴드가 생기고, 한 번 맞으면 체력 대신 쉴드가 깨짐', () => {
    const lv = empty({ bubbles: [{ t: 0, y: 4.5, speed: 8 }] });
    const s = newSwimmer();
    const a = run(lv, 2.5, hover(4.5), s);
    expect(a.events).toContain('shield');
    expect(s.shield).toBe(true);
    expect(s.got.size).toBe(1);
    const b = run(lv, 1.6, () => ({ flap: false }), s); // 가라앉아 바닥에 닿음
    expect(b.events).toContain('shieldBreak');
    expect(s.shield).toBe(false);
    expect(s.hp).toBe(MAX_HP);
  });
  it('체력이 덜 찼을 때 방패 거품에 닿으면 쉴드 대신 체력 1칸이 참', () => {
    const lv = empty({ bubbles: [{ t: 0, y: 4.5, speed: 8 }] });
    const s = newSwimmer();
    s.hp = MAX_HP - 2;
    const { events } = run(lv, 2.5, hover(4.5), s);
    expect(events).toContain('heal');
    expect(events).not.toContain('shield');
    expect(s.hp).toBe(MAX_HP - 1);
    expect(s.shield).toBe(false);
  });
  it('쉴드 거품을 비켜 가면 쉴드 없음', () => {
    const lv = empty({ bubbles: [{ t: 0, y: 7.5, speed: 8 }] });
    const s = newSwimmer();
    const { events } = run(lv, 2.5, hover(3), s);
    expect(events).not.toContain('shield');
    expect(s.shield).toBe(false);
  });
  it('상어: 나타나 귤봇 높이로 겨누다가(락온) 그 쪽으로 일자 돌진, 가만히 있으면 맞는다', () => {
    const lv = empty({ sharks: [{ t: 0.1 }] });
    const s = newSwimmer();
    const a = run(lv, 0.5, hover(6), s);
    expect(a.events).toContain('lock');
    expect(s.sharks[0].dashing).toBe(false);
    expect(Math.abs(s.sharks[0].y - s.y)).toBeLessThan(1.2); // 따라오며 겨눔
    const b = run(lv, SHARK_LOCK, hover(6), s);
    expect(b.events).toContain('dash');
    const k = s.sharks[0];
    if (k) expect(Math.hypot(k.vx, k.vy)).toBeCloseTo(SHARK_V, 3); // 일자로 일정한 빠르기
    const c = run(lv, 2, hover(6), s);
    expect([...a.events, ...b.events, ...c.events]).toContain('hurt');
  });
  it('상어가 돌진을 시작하면 방향은 그대로: 비키면 무사', () => {
    const lv = empty({ sharks: [{ t: 0.1 }] });
    let dashed = false;
    const { events } = run(lv, 3.5, (s) => {
      if (s.sharks.some((k) => k.dashing)) dashed = true;
      return hover(dashed ? 2.2 : 6)(s);
    });
    expect(events).toContain('dash');
    expect(events).not.toContain('hurt');
  });
  it('문어 다리: 경고 동안은 괜찮고, 휘두를 때 그 높이에 있으면 맞는다', () => {
    const sw = { t: 0.1, warn: 0.9, active: 0.6, bands: [{ y: 4.5, h: 0.75 }] };
    const warnOnly = run(empty({ sweeps: [sw] }), 0.9, hover(4.5));
    expect(warnOnly.events).toContain('warn');
    expect(warnOnly.events).not.toContain('hurt');
    const hit = run(empty({ sweeps: [sw] }), 2, hover(4.5));
    expect(hit.events).toContain('sweep');
    expect(hit.events).toContain('hurt');
    const away = run(empty({ sweeps: [sw] }), 2, hover(7.3));
    expect(away.events).not.toContain('hurt');
  });
});

describe('바다 생물을 넘어서: 실제 코스를 끝까지 갈 수 있다', () => {
  // 다가오는 위험을 보고 목표 높이를 정해 톡톡 헤엄치는 자동 조종
  function pilot(lv) {
    return (s) => {
      let target = 4.5;
      const sw = lv.sweeps.find((w) => s.t > w.t - 0.1 && s.t < w.t + w.warn + w.active);
      const shot = s.shots.find((p) => p.x > -0.5);
      const shark = s.sharks.find((k) => k.dashing && k.x > -0.5);
      const g = lv.gates.find((q) => gateX(q, s.t) > -1.2);
      const bub = lv.bubbles.find((b, i) => !s.got.has(i) && bubbleX(b, s.t) > -0.5 && bubbleX(b, s.t) < 2.5);
      if (bub && !sw && !shark && !shot) {
        target = bub.y;
      } else if (sw) {
        if (sw.bands.length === 2) target = (sw.bands[0].y + sw.bands[1].y) / 2;
        else {
          const b = sw.bands[0];
          const up = b.y + b.h + R + 0.7;
          const down = b.y - b.h - R - 0.7;
          target = up < H - 1 && (Math.abs(up - s.y) < Math.abs(down - s.y) || down < 1) ? up : down;
        }
      } else if (shark) {
        {
        const cross = shark.y + shark.vy * (-shark.x / shark.vx); // 귤봇 줄(x=0)을 지나는 높이
        target = cross > 4.5 ? cross - 2.2 : cross + 2.2;
      }
      } else if (shot) {
        {
        const cross = shot.y + shot.vy * (shot.x / 7);
        target = cross > 4.5 ? cross - 2.4 : cross + 2.4;
      }
      } else if (g && gateX(g, s.t) < 9) {
        target = g.gapY;
      }
      return hover(target)(s);
    };
  }
  it('자동 조종으로 체력을 다 잃지 않고 끝까지 간다', () => {
    const lv = makeLevel({ seed: 11 });
    const s = newSwimmer();
    const { events } = run(lv, END_T + 5, pilot(lv), s);
    expect(events).toContain('phase:dolphin');
    expect(events).toContain('phase:octopus');
    expect(events).toContain('finish');
    expect(events.filter((e) => e === 'shield' || e === 'heal').length).toBe(2); // 방패 거품 둘 다 먹음
    expect(s.hp).toBeGreaterThan(MAX_HP / 2);
  });
});
