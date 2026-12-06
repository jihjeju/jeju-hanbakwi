// 효과음을 파일 없이 Web Audio 로 합성합니다. 첫 클릭/키 입력 뒤에 켜집니다.

let ctx = null;
let master = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}

function tone({ type = 'sine', from = 440, to = from, dur = 0.15, vol = 0.5, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.3, vol = 0.5, freq = 800, q = 0.8, delay = 0, sweepTo = null }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  jump: () => tone({ type: 'square', from: 300, to: 620, dur: 0.12, vol: 0.18 }),
  doubleJump: () => tone({ type: 'square', from: 500, to: 900, dur: 0.12, vol: 0.16 }),
  punch: () => noise({ dur: 0.08, vol: 0.4, freq: 1800, q: 1.5 }),
  land: () => noise({ dur: 0.08, vol: 0.25, freq: 300 }),
  hurt: () => {
    tone({ type: 'sawtooth', from: 520, to: 140, dur: 0.3, vol: 0.3 });
    noise({ dur: 0.2, vol: 0.3, freq: 600 });
  },
  bossHit: () => {
    tone({ type: 'square', from: 180, to: 60, dur: 0.25, vol: 0.4 });
    noise({ dur: 0.25, vol: 0.6, freq: 1200, sweepTo: 200 });
    tone({ type: 'triangle', from: 880, to: 1320, dur: 0.12, vol: 0.2, delay: 0.05 });
  },
  slam: () => {
    tone({ type: 'sine', from: 120, to: 35, dur: 0.45, vol: 0.7 });
    noise({ dur: 0.4, vol: 0.5, freq: 250, sweepTo: 80 });
  },
  boom: () => {
    tone({ type: 'sine', from: 160, to: 40, dur: 0.5, vol: 0.6 });
    noise({ dur: 0.5, vol: 0.6, freq: 900, sweepTo: 120 });
  },
  whoosh: () => noise({ dur: 0.5, vol: 0.35, freq: 400, sweepTo: 2000, q: 2 }),
  splash: () => noise({ dur: 0.45, vol: 0.4, freq: 2500, sweepTo: 600, q: 0.5 }),
  warn: () => tone({ type: 'triangle', from: 990, to: 990, dur: 0.08, vol: 0.15 }),
  tick: () => tone({ type: 'square', from: 1400, to: 1400, dur: 0.04, vol: 0.08 }),
  heart: () => [660, 880, 1100].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.12, vol: 0.2, delay: i * 0.07 })),
  roar: () => {
    tone({ type: 'sawtooth', from: 90, to: 60, dur: 0.9, vol: 0.35 });
    noise({ dur: 0.9, vol: 0.3, freq: 300, sweepTo: 150 });
  },
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.25, vol: 0.25, delay: i * 0.11 })),
  lose: () => [440, 370, 311, 220].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.35, vol: 0.22, delay: i * 0.18 })),
  start: () => [392, 523, 659, 784].forEach((f, i) => tone({ type: 'square', from: f, dur: 0.12, vol: 0.14, delay: i * 0.08 })),
};
