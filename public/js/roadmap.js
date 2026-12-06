// Roadmap view: ticking countdown, three slowly animated explainers, a timeline that fills to today.
import { $, fitCanvas, untilDeadline, clamp } from './util.js';
import { ink } from './theme.js';

const EVENTS = [
  { date: '2025-01-03', when: 'Jan 2025', title: 'Winternitz Vault', text: 'An opt-in vault using hash-based one-time signatures. Funds are quantum-safe if users move them in.' },
  { date: '2025-12-15', when: 'Dec 2025', title: 'Post-quantum testnet', text: 'Solana Foundation and Project Eleven run a testnet with post-quantum signatures.' },
  { date: '2026-04-28', when: 'Apr 2026', title: 'Falcon chosen as lead scheme', text: 'Lattice-based Falcon picked for its small signatures among NIST-standardised options.' },
  { date: '2026-10-11', when: '11 Oct 2026', title: '18,500 TPS with PQ signatures', text: 'The first prototype Solana cluster runs with post-quantum signatures switched on.' },
  { date: '2026-10-13', when: '13 Oct 2026', title: 'Squads tests a PQ multisig', text: 'Solana’s largest multisig provider adds post-quantum signatures in a test.' },
  { date: '2026-12-03', when: '3 Dec 2026', title: 'Dated roadmap published', text: '“Assets on Solana are safe today against known attacks”, with hard targets for 2027.' },
  { date: '2027-02-15', when: 'Q1 2027', title: 'Recovery-key program', text: 'A native program to register a post-quantum key for your account: devnet, testnet, then mainnet.' },
  { date: '2027-02-20', when: 'Q1 2027', title: 'SIMD-0579 · Keccak syscall', text: 'Aims to cut the on-chain cost of post-quantum signatures roughly in half.' },
  { date: '2027-03-31', when: '31 Mar 2027', title: 'Assets secured with PQ cryptography', text: 'Target date for holders to protect their assets with post-quantum cryptography on mainnet.', goal: true },
  { date: '2027-12-31', when: 'End of 2027', title: 'Quantumglow', text: 'Hash-based signatures replace elliptic-curve signatures in Solana consensus.' },
];

export function initRoadmap() {
  const now = Date.now();
  let html = '<div class="tl-fill" id="tlFill"></div>';
  let placed = false;
  for (const e of EVENTS) {
    const t = Date.parse(e.date);
    if (!placed && t > now) {
      html += `<div class="tl today" id="tlToday"><div class="when">Today</div><div><h3>You are here</h3><p>Nothing is broken. The upgrade is scheduled.</p></div></div>`;
      placed = true;
    }
    html += `<div class="tl ${t <= now ? 'done' : ''} ${e.goal ? 'goal' : ''}"><div class="when">${e.when}</div><div><h3>${e.title}</h3><p>${e.text}</p></div></div>`;
  }
  $('#timeline').innerHTML = html;
  $('#countdown').innerHTML = ['days', 'hours', 'minutes', 'seconds'].map((k) => `<div class="u"><b data-k="${k}"><span></span></b><span>${k}</span></div>`).join('');
  tick();
  setInterval(tick, 1000);
  addEventListener('qs-theme', () => frame(performance.now(), true));
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { fillTimeline(); frame(performance.now(), true); }, 150); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) loop(); }, { threshold: 0.05 }).observe($('.explain'));
    new IntersectionObserver(([e]) => { if (e.isIntersecting) fillTimeline(); }, { threshold: 0.15 }).observe($('#timeline'));
  }
}

let start = 0, raf = 0, last = 0, onScreen = true;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const active = () => $('#view-roadmap').classList.contains('active');

export function onShowRoadmap() {
  start = performance.now();
  $('#tlFill').style.height = '0px';
  requestAnimationFrame(() => { frame(start, true); loop(); });
}

function fillTimeline() {
  const today = $('#tlToday');
  if (today && active()) $('#tlFill').style.height = `${today.offsetTop + 12}px`;
}

// ---------------------------------------------------------------- countdown: only changed digits animate
const prev = {};
function tick() {
  const u = untilDeadline();
  const pad = (n) => String(n).padStart(2, '0');
  const vals = { days: String(u.d), hours: pad(u.h), minutes: pad(u.m), seconds: pad(u.s) };
  for (const [k, v] of Object.entries(vals)) {
    if (prev[k] === v) continue;
    const b = document.querySelector(`#countdown b[data-k="${k}"]`);
    if (!b) continue;
    b.innerHTML = `<span class="${prev[k] !== undefined && !reduce ? 'tick' : ''}">${v}</span>`;
    prev[k] = v;
  }
}

// ---------------------------------------------------------------- explainers (30 fps, only while visible)
function loop() {
  if (raf || reduce) return;
  const step = (now) => {
    raf = 0;
    if (!active() || !onScreen || document.hidden) return;
    if (now - last > 33) { frame(now); last = now; }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function frame(now, force = false) {
  if (!active() && !force) return;
  const t = reduce ? 1e6 : (now - start) / 1000;
  draw($('#cvCurve'), (ctx, w, h, c) => curve(ctx, w, h, c, t));
  draw($('#cvHash'), (ctx, w, h, c) => hash(ctx, w, h, c, t));
  draw($('#cvLattice'), (ctx, w, h, c) => lattice(ctx, w, h, c, t));
}
function draw(canvas, fn) {
  if (!canvas) return;
  const { ctx, w, h } = fitCanvas(canvas);
  if (w < 40) return;
  ctx.clearRect(0, 0, w, h);
  fn(ctx, w, h, ink());
}
function text(ctx, s, x, y, color, align = 'left', alpha = 1) {
  ctx.font = '500 10.5px Geist Mono, monospace';
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
  ctx.globalAlpha = 1;
}
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);

// 1 · Elliptic curve: G hops forward step by step to P, then Shor's arc jumps straight back. 9 s cycle.
function curve(ctx, w, h, c, t) {
  const cx = w / 2, cy = h / 2 + 4, s = Math.min(w, h) * 0.36, D = -30;
  const yOf = (x) => Math.sqrt(Math.max(0, (1 - x * x) / (1 - D * x * x)));
  const intro = ease(t / 1.4); // curve draws itself the first time
  ctx.strokeStyle = c.text; ctx.lineWidth = 1.3;
  for (const sy of [1, -1]) {
    ctx.beginPath();
    const n = Math.floor(160 * intro);
    for (let i = 0; i <= n; i++) { const x = -1 + (2 * i) / 160; const px = cx + x * s, py = cy - sy * yOf(x) * s; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
  }
  const pts = [-0.9, -0.55, 0.12, 0.7, 0.35, -0.2, 0.85].map((x, i) => [cx + x * s, cy - (i % 2 ? -1 : 1) * yOf(x) * s]);
  const cyc = Math.max(0, t - 1.2) % 9;
  const hop = clamp(cyc / 4.2) * (pts.length - 1); // forward hops over 4.2 s
  const done = Math.floor(hop), frac = hop - done;
  ctx.setLineDash([3, 4]); ctx.strokeStyle = c.muted; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(...pts[0]);
  for (let i = 1; i <= done; i++) ctx.lineTo(...pts[i]);
  if (done < pts.length - 1) { const a = pts[done], b = pts[done + 1]; ctx.lineTo(a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac); }
  ctx.stroke(); ctx.setLineDash([]);
  for (let i = 0; i <= done; i++) {
    const last = i === pts.length - 1;
    ctx.fillStyle = i === 0 ? c.text : last ? c.risk : c.muted;
    ctx.beginPath(); ctx.arc(...pts[i], i === 0 || last ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, 'G', pts[0][0] - 14, pts[0][1] - 6, c.text);
  text(ctx, `k = ${Math.max(1, Math.round(hop * 37 + 1))}`, 10, 34, c.muted, 'left', intro);
  const end = pts[pts.length - 1];
  if (cyc > 4.6) {
    const k = ease((cyc - 4.6) / 1.6);
    text(ctx, 'P', end[0] + 8, end[1] - 6, c.text);
    // Shor's shortcut, drawn as a quadratic arc from P back to G
    ctx.strokeStyle = c.risk; ctx.lineWidth = 1.5;
    ctx.beginPath();
    const ctrl = [cx, cy - s * 1.3];
    const N = 40;
    for (let i = 0; i <= N * k; i++) {
      const u = i / N;
      const x = (1 - u) * (1 - u) * end[0] + 2 * (1 - u) * u * ctrl[0] + u * u * pts[0][0];
      const y = (1 - u) * (1 - u) * end[1] + 2 * (1 - u) * u * ctrl[1] + u * u * pts[0][1];
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    text(ctx, 'Shor: P → k', w - 10, h - 10, c.risk, 'right', k);
  }
  text(ctx, 'k steps forward: easy', 10, 18, c.muted, 'left', intro);
}

// 2 · Hash chain: each block hashes into the next; then an attempt to go back is struck out. 8 s cycle.
function hash(ctx, w, h, c, t) {
  const n = 5, bw = (w - 40) / n - 10, bh = 40, y = h / 2 - bh / 2;
  const cyc = t % 8;
  const lit = clamp(cyc / 3.4) * n;
  for (let i = 0; i < n; i++) {
    const x = 20 + i * (bw + 10);
    const on = clamp(lit - i);
    ctx.fillStyle = c.safe; ctx.globalAlpha = 0.12 * on; ctx.fillRect(x, y, bw, bh);
    ctx.strokeStyle = on > 0 ? c.text : c.muted; ctx.globalAlpha = 0.25 + 0.65 * on; ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, bw, bh); ctx.globalAlpha = 1;
    text(ctx, i === 0 ? 'sk' : `H${'¹²³⁴⁵'[i - 1]}`, x + bw / 2, y + bh / 2 + 4, c.text, 'center', 0.35 + 0.65 * on);
    if (i < n - 1) text(ctx, '→', x + bw + 5, y + bh / 2 + 4, c.muted, 'center', clamp(lit - i - 0.5) * 0.9 + 0.1);
  }
  if (cyc > 4) {
    const k = ease((cyc - 4) / 1.3);
    const ay = y + bh + 26, sx = 20 + (n - 1) * (bw + 10) + bw / 2, ex = sx - (bw + 10) * 0.8 * k;
    ctx.strokeStyle = c.risk; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(sx, ay); ctx.lineTo(ex, ay); ctx.stroke();
    if (k > 0.98) {
      const x2 = ease((cyc - 5.3) / 0.4);
      ctx.globalAlpha = x2;
      ctx.beginPath(); ctx.moveTo(ex - 6, ay - 6); ctx.lineTo(ex + 6, ay + 6); ctx.moveTo(ex + 6, ay - 6); ctx.lineTo(ex - 6, ay + 6); ctx.stroke();
      ctx.globalAlpha = 1;
      text(ctx, 'backwards: no known algorithm', w - 10, h - 10, c.risk, 'right', x2);
    }
  }
  text(ctx, 'hash forward: anyone can', 10, 18, c.muted);
}

// 3 · Lattice: points settle in, the short secret vector glows softly, a search ring drifts without finding it.
function lattice(ctx, w, h, c, t) {
  const b1 = [32, 9], b2 = [12, 29], cx = w / 2, cy = h / 2;
  const intro = ease(t / 1.6);
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    const x = cx + i * b1[0] + j * b2[0], y = cy + i * b1[1] + j * b2[1];
    if (x < 6 || x > w - 6 || y < 26 || y > h - 22) continue;
    const d = Math.hypot(x - cx, y - cy) / Math.max(w, h);
    ctx.fillStyle = c.muted; ctx.globalAlpha = 0.7 * clamp(intro * 1.6 - d * 1.5);
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const glow = 0.55 + 0.45 * Math.sin(t * 1.2);
  ctx.strokeStyle = c.safe; ctx.lineWidth = 2; ctx.globalAlpha = intro * glow;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + b1[0] - b2[0], cy + b1[1] - b2[1]); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.text; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
  // the searcher drifts along a slow Lissajous path, never settling on the secret
  const sx = cx + Math.sin(t * 0.35) * w * 0.32, sy = cy + Math.sin(t * 0.5 + 1) * h * 0.26;
  ctx.strokeStyle = c.risk; ctx.globalAlpha = 0.75 * intro; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 6.5, sy + 6.5); ctx.lineTo(sx + 12, sy + 12); ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, 'secret: one short vector', 10, 18, c.muted);
  text(ctx, 'searching… not found', w - 10, h - 10, c.risk, 'right', 0.8 * intro);
}
