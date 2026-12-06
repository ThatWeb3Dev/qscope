// The attack "reactor": one canvas, one render loop, drawn per phase.
import { fitCanvas, clamp, lerp, easeOut, easeInOut, symColor } from './util.js';
import { sfx } from './audio.js';

const TAU = Math.PI * 2;
const C = { cyan: '#49f2ff', violet: '#8c5cff', pink: '#ff3e9d', green: '#38ffb0', amber: '#ffc24b', text: '#e8ecff', dim: '#565e82' };
const HEX = '0123456789abcdef';

export class Reactor {
  constructor(canvas) {
    this.canvas = canvas;
    this.phase = 'idle';
    this.phaseAt = performance.now();
    this.dur = 1000;
    this.address = '';
    this.pubHex = '';
    this.assets = [];
    this.coins = [];
    this.vaultUsd = 0;
    this.vaultShown = 0;
    this.kindLabel = '';
    this.sparks = [];
    this.imgs = new Map();
    // Fibonacci disc of "qubits"
    this.qubits = Array.from({ length: 260 }, (_, i) => {
      const r = Math.sqrt((i + 0.5) / 260);
      const a = i * 2.399963;
      return { r, a, x: r * Math.cos(a), y: r * Math.sin(a) };
    });
    this.alive = true;
    const loop = (t) => {
      if (!this.alive) return;
      this.draw(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  destroy() { this.alive = false; }

  setPhase(name, dur) {
    this.phase = name;
    this.dur = dur;
    this.phaseAt = performance.now();
    if (name === 'drain') this.spawnCoins();
  }

  finishDrain(total) {
    for (const c of this.coins) c.done = true, c.t0 = -1e9;
    this.vaultUsd = total;
    this.vaultShown = total;
  }

  get p() { return clamp((performance.now() - this.phaseAt) / this.dur); }

  logo(url) {
    if (!url) return null;
    if (!this.imgs.has(url)) {
      const img = new Image();
      img.src = url;
      this.imgs.set(url, img);
    }
    const img = this.imgs.get(url);
    return img.complete && img.naturalWidth ? img : null;
  }

  spawnCoins() {
    this.coins = [];
    const priced = this.assets.filter((a) => a.usd > 0).slice(0, 7);
    const now = performance.now();
    const span = this.dur * 0.62;
    const list = [];
    for (const a of priced) {
      const n = Math.max(3, Math.min(16, Math.round(Math.log10(a.usd + 1) * 3.4)));
      for (let i = 0; i < n; i++) list.push({ a, worth: a.usd / n });
    }
    if (!list.length) for (let i = 0; i < 6; i++) list.push({ a: { symbol: '0', logo: null, empty: true }, worth: 0 });
    list.sort(() => Math.random() - 0.5);
    list.forEach((c, i) => {
      this.coins.push({ ...c, t0: now + (i / list.length) * span + Math.random() * 60, dur: 750 + Math.random() * 450, side: Math.random() < 0.5 ? -1 : 1, bend: 0.4 + Math.random() * 0.9, done: false });
    });
    this.vaultUsd = 0;
    this.vaultShown = 0;
  }

  // ------------------------------------------------------------------ draw
  draw(now) {
    const { ctx, w, h } = fitCanvas(this.canvas);
    if (w < 80 || h < 80) return;
    const cx = w / 2, cy = h * 0.46, R = Math.min(w, h) * 0.4;
    const t = now / 1000;
    const p = this.p;
    const ph = this.phase;
    const danger = ph === 'key' || ph === 'drain' || ph === 'done-exposed';
    const safe = ph === 'shield' || ph === 'done-shielded';

    // backdrop
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    bg.addColorStop(0, danger ? 'rgba(70,10,45,0.95)' : safe ? 'rgba(6,45,36,0.95)' : 'rgba(22,18,58,0.95)');
    bg.addColorStop(1, '#05060c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    this.drawPolar(ctx, cx, cy, R, t, danger ? C.pink : safe ? C.green : C.violet);
    if (this.address) this.drawAddressRing(ctx, cx, cy, R * 1.08, t);

    if (ph === 'idle') this.drawIdle(ctx, cx, cy, R, t);
    if (ph === 'lock') this.drawLock(ctx, cx, cy, R, p, t);
    if (ph === 'pubkey') this.drawPubkey(ctx, cx, cy, R, p, t, 1);
    if (ph === 'shor' || ph === 'wait') this.drawShor(ctx, cx, cy, R, ph === 'wait' ? 0.55 + Math.sin(t * 2) * 0.05 : p, t, w, h);
    if (ph === 'shield') this.drawShield(ctx, cx, cy, R, p, t, w, h);
    if (ph === 'key') this.drawKey(ctx, cx, cy, R, p, t);
    if (ph === 'drain' || ph === 'done-exposed') this.drawDrain(ctx, cx, cy, R, ph === 'drain' ? p : 1, t, w, h, now);
    if (ph === 'done-shielded') this.drawShield(ctx, cx, cy, R, 1, t, w, h);
    if (ph === 'abort') this.drawAbort(ctx, cx, cy, R, t);

    // sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx; s.y += s.vy; s.vx *= 0.94; s.vy *= 0.94; s.life -= 0.04;
      if (s.life <= 0) { this.sparks.splice(i, 1); continue; }
      ctx.fillStyle = s.c;
      ctx.globalAlpha = s.life;
      ctx.fillRect(s.x, s.y, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;

    // vignette scanline
    const sy = ((t * 120) % (h + 80)) - 40;
    const sg = ctx.createLinearGradient(0, sy - 40, 0, sy + 40);
    sg.addColorStop(0, 'rgba(73,242,255,0)');
    sg.addColorStop(0.5, 'rgba(73,242,255,0.05)');
    sg.addColorStop(1, 'rgba(73,242,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, sy - 40, w, 80);
  }

  drawPolar(ctx, cx, cy, R, t, tint) {
    ctx.save();
    ctx.strokeStyle = 'rgba(140,160,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (R * i) / 5, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + t * 0.04;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2);
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
    }
    // rotating outer ticks
    ctx.strokeStyle = tint;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * TAU - t * 0.15;
      const l = i % 10 === 0 ? 12 : 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (R * 1.17), cy + Math.sin(a) * (R * 1.17));
      ctx.lineTo(cx + Math.cos(a) * (R * 1.17 + l), cy + Math.sin(a) * (R * 1.17 + l));
      ctx.stroke();
    }
    // sweeping arc
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = tint;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.17 - 6, t * 1.2, t * 1.2 + 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.17 - 6, t * 1.2 + Math.PI, t * 1.2 + Math.PI + 0.4);
    ctx.stroke();
    ctx.restore();
  }

  drawAddressRing(ctx, cx, cy, r, t) {
    const s = this.address;
    ctx.save();
    ctx.font = `500 ${Math.max(9, r * 0.045)}px JetBrains Mono, monospace`;
    ctx.fillStyle = 'rgba(200,210,255,0.55)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = (Math.PI * 1.3) / s.length;
    const start = -Math.PI / 2 - (step * s.length) / 2 + Math.sin(t * 0.3) * 0.05;
    for (let i = 0; i < s.length; i++) {
      const a = start + i * step;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(s[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  drawIdle(ctx, cx, cy, R, t) {
    ctx.save();
    for (const q of this.qubits) {
      const v = Math.sin(q.r * 9 - t * 1.6 + q.a);
      ctx.fillStyle = `rgba(140,160,255,${0.15 + Math.abs(v) * 0.35})`;
      ctx.beginPath();
      ctx.arc(cx + q.x * R * 0.85, cy + q.y * R * 0.85, 1.4 + Math.abs(v) * 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawLock(ctx, cx, cy, R, p, t) {
    const e = easeOut(p);
    const s = lerp(R * 1.25, R * 0.32, e);
    ctx.save();
    ctx.strokeStyle = C.pink;
    ctx.shadowColor = C.pink;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3;
    const L = s * 0.35;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * s, cy + sy * (s - L));
      ctx.lineTo(cx + sx * s, cy + sy * s);
      ctx.lineTo(cx + sx * (s - L), cy + sy * s);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(cx - R * 1.3, cy); ctx.lineTo(cx - s * 0.4, cy);
    ctx.moveTo(cx + s * 0.4, cy); ctx.lineTo(cx + R * 1.3, cy);
    ctx.moveTo(cx, cy - R * 1.3); ctx.lineTo(cx, cy - s * 0.4);
    ctx.moveTo(cx, cy + s * 0.4); ctx.lineTo(cx, cy + R * 1.3);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.pink;
    ctx.beginPath();
    ctx.arc(cx, cy, 4 + Math.sin(t * 12) * 1.5, 0, TAU);
    ctx.fill();
    if (p > 0.75) {
      ctx.font = `700 ${R * 0.08}px Space Grotesk, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('TARGET LOCKED', cx, cy + s + R * 0.16);
    }
    ctx.restore();
  }

  drawPubkey(ctx, cx, cy, R, p, t, alpha) {
    const hex = this.pubHex || '0'.repeat(64);
    const cols = 8, rows = 4;
    const cw = R * 0.19, chh = R * 0.15;
    const x0 = cx - (cols * cw) / 2, y0 = cy - (rows * chh) / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 ${R * 0.072}px JetBrains Mono, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 32; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      const appear = (i / 32) * 0.7;
      const k = clamp((p - appear) / 0.18);
      if (k <= 0) continue;
      const x = x0 + c * cw + cw / 2, y = y0 + r * chh + chh / 2;
      ctx.fillStyle = `rgba(73,242,255,${0.07 + 0.08 * k})`;
      ctx.strokeStyle = `rgba(73,242,255,${0.25 + 0.5 * (1 - k)})`;
      ctx.lineWidth = 1;
      ctx.fillRect(x - cw * 0.44, y - chh * 0.4, cw * 0.88, chh * 0.8);
      ctx.strokeRect(x - cw * 0.44, y - chh * 0.4, cw * 0.88, chh * 0.8);
      const byte = k < 1 ? HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0] : hex.substr(i * 2, 2);
      ctx.fillStyle = k < 1 ? C.violet : C.text;
      ctx.fillText(byte, x, y + 1);
      if (k < 1 && Math.random() < 0.08) sfx.tick();
    }
    ctx.font = `500 ${R * 0.05}px JetBrains Mono, monospace`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('ED25519 PUBLIC KEY · 32 BYTES · PUBLIC SINCE DAY ONE', cx, y0 + rows * chh + R * 0.14);
    ctx.restore();
  }

  drawLattice(ctx, cx, cy, R, coherence, t, mood = 'attack') {
    for (const q of this.qubits) {
      const x = q.x, y = q.y;
      // three moving wave sources interfere; coherence pulls the pattern into clean period rings
      const s1 = Math.cos(Math.hypot(x - 0.5 * Math.cos(t * 0.7), y - 0.5 * Math.sin(t * 0.9)) * 14 - t * 4);
      const s2 = Math.cos(Math.hypot(x + 0.6 * Math.sin(t * 0.5), y + 0.4 * Math.cos(t * 0.6)) * 11 - t * 3.3);
      const s3 = Math.cos(q.a * 3 + t * 2);
      const noisy = (s1 + s2 + s3) / 3;
      const ring = Math.cos(q.r * 26 - t * 3);
      const v = lerp(noisy, ring, coherence);
      const m = Math.abs(v);
      const px = cx + x * R * 0.86, py = cy + y * R * 0.86;
      let col;
      if (mood === 'decohere') col = `rgba(255,77,94,${0.12 + m * 0.35})`;
      else col = v > 0 ? `rgba(73,242,255,${0.2 + m * 0.8})` : `rgba(140,92,255,${0.2 + m * 0.8})`;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, 1.1 + m * 2.6, 0, TAU);
      ctx.fill();
      // bloch arrow
      const ang = v * Math.PI + t * 0.8;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * (3 + m * 5), py + Math.sin(ang) * (3 + m * 5));
      ctx.stroke();
    }
  }

  drawShor(ctx, cx, cy, R, p, t, w, h) {
    ctx.save();
    this.drawPubkey(ctx, cx, cy, R, 1, t, Math.max(0, 0.35 - p));
    this.drawLattice(ctx, cx, cy, R, easeInOut(clamp((p - 0.25) / 0.7)), t);

    // central counter
    const q = Math.floor(2330 * easeOut(clamp(p / 0.6)));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(5,6,12,0.65)';
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.25, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = C.violet;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.25, -Math.PI / 2, -Math.PI / 2 + TAU * p);
    ctx.stroke();
    ctx.fillStyle = C.text;
    ctx.font = `700 ${R * 0.13}px Space Grotesk, sans-serif`;
    ctx.fillText(q.toLocaleString('en-US'), cx, cy - R * 0.03);
    ctx.font = `500 ${R * 0.043}px JetBrains Mono, monospace`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('LOGICAL QUBITS', cx, cy + R * 0.09);

    // period-finding histogram
    const bins = 48;
    const gw = R * 1.7, gh = R * 0.2;
    const gx = cx - gw / 2, gy = h - R * 0.12;
    for (let i = 0; i < bins; i++) {
      const peak = i % 8 === 0 ? 1 : i % 8 === 1 || i % 8 === 7 ? 0.25 : 0.04;
      const noise = 0.35 + 0.35 * Math.sin(i * 12.9898 + t * 9) * Math.sin(i * 4.1 + t * 5);
      const val = lerp(Math.abs(noise), peak, easeInOut(clamp((p - 0.3) / 0.6)));
      const bh = Math.max(2, val * gh);
      ctx.fillStyle = peak === 1 && p > 0.7 ? C.pink : 'rgba(140,160,255,0.55)';
      ctx.fillRect(gx + (i * gw) / bins, gy - bh, gw / bins - 2, bh);
    }
    ctx.font = `500 ${R * 0.038}px JetBrains Mono, monospace`;
    ctx.fillStyle = p > 0.85 ? C.pink : C.dim;
    ctx.textAlign = 'left';
    ctx.fillText(p > 0.85 ? 'PERIOD FOUND ▸ discrete log solvable' : 'quantum Fourier transform · measuring period…', gx, gy + R * 0.07);
    ctx.restore();
  }

  drawShield(ctx, cx, cy, R, p, t, w, h) {
    ctx.save();
    this.drawLattice(ctx, cx, cy, R, 0.2, t, p > 0.35 ? 'decohere' : 'attack');
    const e = easeOut(clamp(p / 0.4));
    const sr = R * 0.42 * e;
    // incoming attack beams that stop at the shield
    if (p < 0.92) {
      for (let i = 0; i < 7; i++) {
        const a = t * 1.7 + (i / 7) * TAU;
        const sx = cx + Math.cos(a) * R * 0.95, sy = cy + Math.sin(a) * R * 0.95;
        const ex = cx + Math.cos(a) * sr, ey = cy + Math.sin(a) * sr;
        ctx.strokeStyle = 'rgba(255,62,157,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        if (Math.random() < 0.4) this.sparks.push({ x: ex, y: ey, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, life: 1, c: Math.random() < 0.5 ? C.pink : C.green });
      }
    }
    // hexagon shield, two layers
    for (let layer = 0; layer < 2; layer++) {
      const rr = sr * (1 - layer * 0.18);
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * TAU + t * (layer ? -0.3 : 0.2);
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = C.green;
      ctx.shadowColor = C.green;
      ctx.shadowBlur = 24;
      ctx.lineWidth = layer ? 1.5 : 3;
      ctx.stroke();
      if (!layer) {
        ctx.fillStyle = `rgba(56,255,176,${0.07 + Math.sin(t * 3) * 0.03})`;
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
    if (p > 0.3) {
      ctx.globalAlpha = clamp((p - 0.3) / 0.2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = C.green;
      ctx.font = `700 ${R * 0.1}px Space Grotesk, sans-serif`;
      ctx.fillText('NO CURVE KEY', cx, cy - R * 0.04);
      ctx.font = `500 ${R * 0.045}px JetBrains Mono, monospace`;
      ctx.fillStyle = C.text;
      ctx.fillText((this.kindLabel || 'shielded').toUpperCase(), cx, cy + R * 0.08);
      ctx.fillStyle = C.green;
      ctx.font = `600 ${R * 0.06}px JetBrains Mono, monospace`;
      ctx.fillText('ATTACK FAILED', cx, h - R * 0.1);
    }
    ctx.restore();
  }

  drawKey(ctx, cx, cy, R, p, t) {
    ctx.save();
    this.drawLattice(ctx, cx, cy, R, 1, t);
    // shockwaves
    for (let k = 0; k < 3; k++) {
      const q = clamp(p * 1.4 - k * 0.18);
      if (q <= 0 || q >= 1) continue;
      ctx.strokeStyle = `rgba(255,62,157,${1 - q})`;
      ctx.lineWidth = 6 * (1 - q) + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.2 + q * R * 1.1, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(5,6,12,0.82)';
    const bw = R * 1.6, bh = R * 0.42;
    ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
    ctx.strokeStyle = C.pink;
    ctx.shadowColor = C.pink;
    ctx.shadowBlur = 20;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.pink;
    ctx.font = `700 ${R * 0.085}px Space Grotesk, sans-serif`;
    ctx.fillText('PRIVATE KEY RECOVERED', cx, cy - bh * 0.2);
    // scramble that settles into a redacted key
    const seed = this.pubHex || '';
    let s = '';
    for (let i = 0; i < 24; i++) {
      const settled = p > 0.2 + (i / 24) * 0.6;
      if (!settled) s += HEX[(Math.random() * 16) | 0];
      else s += i < 6 ? seed[(i * 7) % 64] || 'f' : '█';
    }
    ctx.fillStyle = C.text;
    ctx.font = `500 ${R * 0.06}px JetBrains Mono, monospace`;
    ctx.fillText(`k = ${s}`, cx, cy + bh * 0.2);
    ctx.font = `500 ${R * 0.034}px JetBrains Mono, monospace`;
    ctx.fillStyle = C.amber;
    ctx.fillText('SIMULATED · NO REAL KEY IS COMPUTED OR STORED', cx, cy + bh * 0.42 + R * 0.05);
    ctx.restore();
  }

  drawDrain(ctx, cx, cy, R, p, t, w, h, now) {
    ctx.save();
    this.drawLattice(ctx, cx, cy, R, 1, t);
    // cracked core
    ctx.strokeStyle = C.pink;
    ctx.lineWidth = 2;
    ctx.shadowColor = C.pink;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.16, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.05, cy + Math.sin(a) * R * 0.05);
      ctx.lineTo(cx + Math.cos(a + 0.2) * R * 0.12, cy + Math.sin(a + 0.2) * R * 0.12);
      ctx.lineTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // vault
    const vx = cx, vy = h - R * 0.16;
    const vw = R * 1.25, vh = R * 0.24;
    const glow = 10 + Math.sin(t * 6) * 6;
    ctx.fillStyle = 'rgba(8,10,22,0.92)';
    ctx.strokeStyle = C.cyan;
    ctx.shadowColor = C.cyan;
    ctx.shadowBlur = glow;
    ctx.lineWidth = 2;
    roundRect(ctx, vx - vw / 2, vy - vh / 2, vw, vh, 14);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    const cr = R * 0.055;
    for (const c of this.coins) {
      const k = (now - c.t0) / c.dur;
      if (k < 0) continue;
      if (k >= 1) {
        if (!c.done) {
          c.done = true;
          this.vaultUsd += c.worth;
          if (Math.random() < 0.6) sfx.coin();
          for (let i = 0; i < 5; i++) this.sparks.push({ x: vx + (Math.random() - 0.5) * vw * 0.6, y: vy - vh / 2, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 5, life: 1, c: symColor(c.a.symbol) });
        }
        continue;
      }
      const e = easeInOut(k);
      const sx = cx, sy = cy;
      const mx = cx + c.side * R * c.bend, my = cy - R * 0.2;
      const x = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * mx + e * e * vx;
      const y = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * my + e * e * (vy - vh * 0.1);
      const sc = 0.6 + Math.sin(k * Math.PI) * 0.7;
      // trail
      ctx.fillStyle = c.a.empty ? 'rgba(120,120,140,0.3)' : symColor(c.a.symbol);
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(x - c.side * 6, y + 4, cr * sc * 0.7, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      const img = this.logo(c.a.logo);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, cr * sc, 0, TAU);
      ctx.closePath();
      if (img) {
        ctx.clip();
        ctx.drawImage(img, x - cr * sc, y - cr * sc, cr * sc * 2, cr * sc * 2);
      } else {
        ctx.fill();
        ctx.fillStyle = '#05060c';
        ctx.font = `700 ${cr * sc * 0.75}px Space Grotesk, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((c.a.symbol || '?').slice(0, 3), x, y + 1);
      }
      ctx.restore();
    }

    this.vaultShown = lerp(this.vaultShown, this.vaultUsd, 0.12);
    if (p >= 1) this.vaultShown = this.vaultUsd;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${R * 0.038}px JetBrains Mono, monospace`;
    ctx.fillStyle = C.cyan;
    ctx.fillText('SIM VAULT', vx, vy - vh * 0.22);
    ctx.font = `700 ${R * 0.085}px Space Grotesk, sans-serif`;
    ctx.fillStyle = C.text;
    ctx.fillText('$' + this.vaultShown.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }), vx, vy + vh * 0.14);
    ctx.restore();
  }

  drawAbort(ctx, cx, cy, R, t) {
    ctx.save();
    this.drawLattice(ctx, cx, cy, R, 0, t, 'decohere');
    ctx.textAlign = 'center';
    ctx.fillStyle = C.amber;
    ctx.font = `700 ${R * 0.1}px Space Grotesk, sans-serif`;
    ctx.fillText('SIGNAL LOST', cx, cy);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
