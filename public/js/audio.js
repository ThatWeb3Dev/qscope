import { store } from './util.js';

let ctx = null;
let muted = store.get('qs-muted', false);

const ac = () => {
  if (muted) return null;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

function tone({ f = 440, f2 = null, dur = 0.12, type = 'sine', vol = 0.06, delay = 0 }) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur = 0.4, vol = 0.08) {
  const a = ac();
  if (!a) return;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  const s = a.createBufferSource();
  const g = a.createGain();
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 900;
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(f).connect(g).connect(a.destination);
  s.start();
}

export const sfx = {
  tick: () => tone({ f: 1800 + Math.random() * 400, dur: 0.03, type: 'square', vol: 0.015 }),
  lock: () => { tone({ f: 520, dur: 0.08, type: 'triangle' }); tone({ f: 780, dur: 0.12, type: 'triangle', delay: 0.09 }); },
  sweep: () => tone({ f: 120, f2: 1400, dur: 1.4, type: 'sawtooth', vol: 0.025 }),
  hum: () => tone({ f: 55, f2: 70, dur: 2.8, type: 'sine', vol: 0.08 }),
  crack: () => { noise(0.6, 0.18); tone({ f: 90, f2: 30, dur: 0.6, type: 'sine', vol: 0.2 }); },
  coin: () => tone({ f: 1320 + Math.random() * 500, f2: 2200, dur: 0.07, type: 'triangle', vol: 0.03 }),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone({ f, dur: 0.22, type: 'triangle', vol: 0.05, delay: i * 0.09 })),
  deny: () => { tone({ f: 300, f2: 120, dur: 0.5, type: 'square', vol: 0.04 }); tone({ f: 880, dur: 0.6, type: 'sine', vol: 0.05, delay: 0.15 }); },
  shield: () => [392, 587, 784].forEach((f, i) => tone({ f, dur: 0.5, type: 'sine', vol: 0.05, delay: i * 0.12 })),
};

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  store.set('qs-muted', muted);
  return muted;
}
