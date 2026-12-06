import { fitCanvas } from './util.js';

// ---------- Background: drifting "qubit" particles with entanglement lines ----------
export function startField() {
  const canvas = document.getElementById('field');
  const pts = [];
  const N = Math.min(90, Math.round((innerWidth * innerHeight) / 16000));
  for (let i = 0; i < N; i++) {
    pts.push({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.00012, vy: (Math.random() - 0.5) * 0.00012, p: Math.random() * 6.28 });
  }
  let mx = -1, my = -1;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; });

  const frame = (t) => {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      p.x = (p.x + p.vx + 1) % 1;
      p.y = (p.y + p.vy + 1) % 1;
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const ax = a.x * w, ay = a.y * h;
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        const dx = ax - b.x * w, dy = ay - b.y * h;
        const d = Math.hypot(dx, dy);
        if (d < 140) {
          ctx.strokeStyle = `rgba(120,140,255,${(1 - d / 140) * 0.12})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(b.x * w, b.y * h);
          ctx.stroke();
        }
      }
      const near = mx >= 0 ? Math.max(0, 1 - Math.hypot(ax - mx, ay - my) / 220) : 0;
      const s = 1.2 + Math.sin(t / 900 + a.p) * 0.6 + near * 2.5;
      ctx.fillStyle = near > 0.05 ? `rgba(73,242,255,${0.4 + near * 0.6})` : 'rgba(160,175,255,0.45)';
      ctx.beginPath();
      ctx.arc(ax, ay, s, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ---------- Overlay bursts (confetti of hex bytes, sparks) ----------
const parts = [];
let running = false;

export function burst(x, y, { count = 80, colors = ['#49f2ff', '#8c5cff', '#ff3e9d', '#ffffff'], hex = true, speed = 9 } = {}) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random()) * speed;
    parts.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 3,
      life: 1,
      decay: 0.008 + Math.random() * 0.012,
      c: colors[i % colors.length],
      txt: hex && Math.random() < 0.55 ? Math.floor(Math.random() * 256).toString(16).padStart(2, '0') : null,
      r: 2 + Math.random() * 3,
      rot: Math.random() * 6,
    });
  }
  if (!running) loop();
}

function loop() {
  running = true;
  const canvas = document.getElementById('fx');
  const { ctx, w, h } = fitCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.vy += 0.18;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.life -= p.decay;
    p.rot += 0.1;
    if (p.life <= 0 || p.y > h + 40) { parts.splice(i, 1); continue; }
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.c;
    if (p.txt) {
      ctx.font = '600 12px JetBrains Mono, monospace';
      ctx.fillText(p.txt, p.x, p.y);
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(loop);
  else { running = false; ctx.clearRect(0, 0, w, h); }
}

export function shake(el = document.querySelector('main')) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

export function flash(color = 'rgba(255,255,255,0.5)') {
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;inset:0;z-index:70;pointer-events:none;background:${color};transition:opacity .6s ease;`;
  document.body.appendChild(d);
  requestAnimationFrame(() => { d.style.opacity = '0'; });
  setTimeout(() => d.remove(), 700);
}
