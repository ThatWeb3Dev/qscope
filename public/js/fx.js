import { fitCanvas } from './util.js';
import { isLight } from './theme.js';

// ---------- Background: light streaks that react to the cursor ----------
// Horizontal beams of violet, teal and green light drift across the page. Beams near the pointer
// bend toward it, speed up and brighten, and a soft green glow follows the cursor.
const PALETTE_LIGHT = [
  ['124,72,230', '160,120,255'],
  ['18,150,160', '60,190,200'],
  ['28,160,100', '70,200,140'],
  ['60,110,220', '110,150,255'],
];
const PALETTE = [
  ['184,107,255', '230,200,255'], // violet
  ['95,214,208', '210,255,250'], // teal
  ['110,231,160', '225,255,235'], // green
  ['120,170,255', '220,235,255'], // blue
];

export function startField() {
  const canvas = document.getElementById('field');
  const N = Math.min(26, Math.max(14, Math.round(innerWidth / 60)));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const streaks = Array.from({ length: N }, () => spawn(true));

  function spawn(initial = false) {
    // cluster beams in two soft bands, like a long-exposure photo
    const band = Math.random() < 0.55 ? rand(0.25, 0.45) : rand(0.55, 0.85);
    return {
      y: band + rand(-0.06, 0.06),
      x: initial ? rand(-0.2, 1.2) : rand(1.05, 1.4),
      len: rand(0.2, 0.6),
      speed: reduce ? 0 : rand(0.00003, 0.00009),
      thick: rand(0.5, 1.4),
      alpha: rand(0.12, 0.38),
      col: PALETTE[(Math.random() * PALETTE.length) | 0],
      phase: rand(0, 6.28),
    };
  }

  const mouse = { x: innerWidth * 0.7, y: innerHeight * 0.35, tx: innerWidth * 0.7, ty: innerHeight * 0.35, active: 0, target: 0 };
  addEventListener('pointermove', (e) => { mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.target = 1; });
  document.addEventListener('pointerleave', () => { mouse.target = 0; });

  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(50, t - last);
    last = t;
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const light = isLight();
    mouse.x += (mouse.tx - mouse.x) * 0.035;
    mouse.y += (mouse.ty - mouse.y) * 0.035;
    mouse.active += (mouse.target - mouse.active) * 0.03;

    // cursor glow
    const gr = Math.max(w, h) * 0.32;
    const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, gr);
    g.addColorStop(0, `rgba(62,150,96,${0.09 * mouse.active})`);
    g.addColorStop(0.5, `rgba(62,140,110,${0.03 * mouse.active})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    for (let i = 0; i < streaks.length; i++) {
      const s = streaks[i];
      const baseY = s.y * h + Math.sin(t / 5200 + s.phase) * 4;
      const near = Math.exp(-Math.pow(baseY - mouse.y, 2) / (2 * 140 * 140)) * mouse.active;
      s.x -= s.speed * dt;
      if (s.x + s.len < -0.05) { streaks[i] = spawn(); continue; }

      const x1 = s.x * w, x2 = (s.x + s.len) * w;
      const pull = (mouse.y - baseY) * 0.12 * near;
      const a = Math.min(0.55, s.alpha * (1 + near * 0.5)) * (light ? 0.55 : 1);
      const idx = PALETTE.indexOf(s.col);
      const [c, core] = light ? PALETTE_LIGHT[idx] : s.col;

      const grad = ctx.createLinearGradient(x1, 0, x2, 0);
      grad.addColorStop(0, `rgba(${c},0)`);
      grad.addColorStop(0.35, `rgba(${c},${a * 0.6})`);
      grad.addColorStop(0.5, `rgba(${core},${a})`);
      grad.addColorStop(0.65, `rgba(${c},${a * 0.6})`);
      grad.addColorStop(1, `rgba(${c},0)`);

      // beam bends toward the cursor where it passes under it
      const mx = Math.min(Math.max(mouse.x, x1), x2);
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(x1, baseY);
        ctx.quadraticCurveTo(mx, baseY + pull * 2, x2, baseY);
      };
      ctx.strokeStyle = grad;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.1;
      ctx.lineWidth = s.thick * 6;
      path();
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = s.thick;
      path();
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ---------- Overlay bursts (confetti of hex bytes, sparks) ----------
const parts = [];
let running = false;

export function burst(x, y, { count = 80, colors = ['#49f2ff', '#8c5cff', '#f0782f', '#ffffff'], hex = true, speed = 9 } = {}) {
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
      ctx.font = '600 12px Geist Mono, monospace';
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
