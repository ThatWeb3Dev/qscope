// Hero illustration: an engraved, halftone-shaded sphere with an orbit, drawn once (no animation).
import { fitCanvas } from './util.js';
import { ink, isLight } from './theme.js';

export function drawHero(canvas) {
  const { ctx, w, h } = fitCanvas(canvas);
  if (w < 40) return;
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

  // ---- engraved meridians and parallels
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = c.text;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 0.8;
  for (let i = -3; i <= 3; i++) {
    const k = i / 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.abs(Math.cos(k * Math.PI / 2)) * R, R, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    const yy = cy + Math.sin(k * Math.PI / 2) * R;
    const rr = Math.cos(k * Math.PI / 2) * R;
    ctx.ellipse(cx, yy, rr, rr * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // outline
  ctx.strokeStyle = c.text;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  // ---- orbit (front half drawn over the sphere, back half dashed)
  const tilt = -0.32, oa = R * 1.55, ob = R * 0.42;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.globalAlpha = 0.35;
  ctx.setLineDash([2, 4]);
  ctx.beginPath();
  ctx.ellipse(0, 0, oa, ob, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, oa, ob, 0, 0, Math.PI);
  ctx.stroke();
  const nodes = [[0.35, c.text], [1.55, c.accent], [2.7, c.text]];
  for (const [t, col] of nodes) {
    const x = Math.cos(t) * oa, y = Math.sin(t) * ob;
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.bg;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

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

const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
