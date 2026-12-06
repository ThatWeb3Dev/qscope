// Hero illustration: an engraved, halftone-shaded sphere with an orbit, drawn once (no animation).
import { fitCanvas } from './util.js';
import { ink, isLight } from './theme.js';

function paintStatic(ctx, w, h) {
  const c = ink();
  ctx.clearRect(0, 0, w, h);
  const cx = w * 0.5, cy = h * 0.46, R = Math.min(w, h) * 0.33;
  const L = norm([-0.55, -0.6, 0.58]); // light from top-left, towards viewer
  // Light paper: dots are ink, so shadows get bigger dots. Dark paper: dots are light, so lit areas do.
  const light = isLight();

  // ---- cast shadow: halftone ellipse under the sphere
  const sy = cy + R * 1.18;
  dotGrid(ctx, w, h, 5.2, 0.5, (x, y) => {
    const dx = (x - cx - R * 0.18) / (R * 1.05), dy = (y - sy) / (R * 0.2);
    const d = dx * dx + dy * dy;
    return d < 1 ? (1 - d) * (light ? 0.55 : 0.22) : 0;
  }, c.text);

  // ---- sphere: halftone dots, bigger where the surface turns away from the light
  dotGrid(ctx, w, h, 5.2, 0.5, (x, y) => {
    const nx = (x - cx) / R, ny = (y - cy) / R;
    const r2 = nx * nx + ny * ny;
    if (r2 > 1) return 0;
    const nz = Math.sqrt(1 - r2);
    const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    const rim = Math.pow(r2, 3) * 0.25;
    return light ? Math.min(1, Math.pow(1 - lit, 1.35) * 0.95 + rim) : Math.min(1, Math.pow(lit, 1.1) * 0.95 + 0.04 + rim * 0.4);
  }, c.text);

  // ---- plate marks: corner registration ticks and a small caption
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = c.text;
  ctx.lineWidth = 1;
  const m = 10, t = 14;
  for (const [x, y, sx, sy2] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy2 * t); ctx.lineTo(x, y); ctx.lineTo(x + sx * t, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = c.muted;
  ctx.font = '500 10.5px Geist Mono, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('P = k·G', w - m - 4, m + 26);
  ctx.globalAlpha = 1;
}

function dotGrid(ctx, w, h, step, angle, shade, color) {
  ctx.fillStyle = color;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const span = Math.hypot(w, h);
  for (let i = -span; i < span; i += step) {
    for (let j = -span; j < span; j += step) {
      const x = w / 2 + i * ca - j * sa;
      const y = h / 2 + i * sa + j * ca;
      if (x < 0 || y < 0 || x > w || y > h) continue;
      const s = shade(x, y);
      if (s <= 0.02) continue;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, (step / 2) * Math.sqrt(s) * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- animated layer
// The halftone sphere is painted once into an offscreen canvas. Each frame only the engraved
// meridians turn and the three orbit nodes travel, slowly (one revolution ≈ 90 s).
let canvasEl = null, cache = null, cacheKey = '', raf = 0, visible = true, last = 0;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startHero(canvas) {
  canvasEl = canvas;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => !document.hidden && loop());
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { cacheKey = ''; drawHero(); }, 150); });
  drawHero();
  loop();
}

export function drawHero() {
  cacheKey = '';
  frame(performance.now());
  loop();
}

function loop() {
  if (raf || reduce) return;
  const step = (now) => {
    raf = 0;
    if (!visible || document.hidden || !canvasEl?.isConnected || canvasEl.offsetParent === null) return;
    if (now - last > 33) { frame(now); last = now; }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function frame(now) {
  if (!canvasEl) return;
  const { ctx, w, h } = fitCanvas(canvasEl);
  if (w < 40) return;
  const dpr = canvasEl.width / w;
  const key = `${canvasEl.width}x${canvasEl.height}:${document.documentElement.dataset.theme}`;
  if (key !== cacheKey) {
    cache = document.createElement('canvas');
    cache.width = canvasEl.width; cache.height = canvasEl.height;
    const cctx = cache.getContext('2d');
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintStatic(cctx, w, h);
    cacheKey = key;
  }
  const c = ink();
  const t = reduce ? 0 : now / 1000;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(cache, 0, 0, w, h);
  const cx = w * 0.5, cy = h * 0.46, R = Math.min(w, h) * 0.33;

  // turning meridians (the globe rotates around its vertical axis)
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = c.text; ctx.lineWidth = 0.8;
  const spin = t * 0.07;
  for (let i = 0; i < 6; i++) {
    const ph = spin + (i / 6) * Math.PI;
    const rx = Math.cos(ph) * R;
    ctx.globalAlpha = 0.1 + 0.16 * Math.abs(Math.sin(ph));
    ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(rx), R, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 0.18;
  for (let k = -2; k <= 2; k++) {
    const a = (k / 3) * (Math.PI / 2);
    const yy = cy + Math.sin(a) * R, rr = Math.cos(a) * R;
    ctx.beginPath(); ctx.ellipse(cx, yy, rr, rr * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 0.55; ctx.strokeStyle = c.text; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

  // orbit with travelling nodes
  const tilt = -0.32, oa = R * 1.55, ob = R * 0.42;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(tilt);
  ctx.strokeStyle = c.text;
  ctx.globalAlpha = 0.35; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
  ctx.beginPath(); ctx.ellipse(0, 0, oa, ob, 0, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 0.8; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(0, 0, oa, ob, 0, 0, Math.PI); ctx.stroke();
  const orbitT = t * 0.07;
  [[0.35, c.text], [1.55, c.accent], [2.7, c.text]].forEach(([p0, col]) => {
    const a = p0 + orbitT;
    const x = Math.cos(a) * oa, y = Math.sin(a) * ob;
    const behind = Math.sin(a) < 0; // back half of the orbit passes behind the sphere
    const sx = cx + x * Math.cos(tilt) - y * Math.sin(tilt), sy = cy + x * Math.sin(tilt) + y * Math.cos(tilt);
    if (behind && Math.hypot(sx - cx, sy - cy) < R) return;
    ctx.globalAlpha = behind ? 0.45 : 1;
    ctx.fillStyle = c.bg; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
  ctx.globalAlpha = 1;
}

const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
