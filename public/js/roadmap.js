// Roadmap view: countdown, three static engraved explainers, dated timeline.
import { $, fitCanvas, untilDeadline } from './util.js';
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
  let html = '';
  let placed = false;
  for (const e of EVENTS) {
    const t = Date.parse(e.date);
    if (!placed && t > now) {
      html += `<div class="tl today"><div class="when">Today</div><div><h3>You are here</h3><p>Nothing is broken. The upgrade is scheduled.</p></div></div>`;
      placed = true;
    }
    html += `<div class="tl ${t <= now ? 'done' : ''} ${e.goal ? 'goal' : ''}"><div class="when">${e.when}</div><div><h3>${e.title}</h3><p>${e.text}</p></div></div>`;
  }
  $('#timeline').innerHTML = html;
  tick();
  setInterval(tick, 1000);
  addEventListener('qs-theme', drawAll);
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(drawAll, 150); });
}

export function onShowRoadmap() { requestAnimationFrame(drawAll); }

function tick() {
  const u = untilDeadline();
  const pad = (n) => String(n).padStart(2, '0');
  $('#countdown').innerHTML = [['days', u.d], ['hours', pad(u.h)], ['minutes', pad(u.m)], ['seconds', pad(u.s)]]
    .map(([k, v]) => `<div class="u"><b>${v}</b><span>${k}</span></div>`).join('');
}

function drawAll() {
  if (!$('#view-roadmap').classList.contains('active')) return;
  draw($('#cvCurve'), curve);
  draw($('#cvHash'), hash);
  draw($('#cvLattice'), lattice);
}
function draw(canvas, fn) {
  const { ctx, w, h } = fitCanvas(canvas);
  if (w < 40) return;
  ctx.clearRect(0, 0, w, h);
  fn(ctx, w, h, ink());
}
function text(ctx, s, x, y, color, align = 'left') {
  ctx.font = '500 10.5px Geist Mono, monospace';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

function curve(ctx, w, h, c) {
  const cx = w / 2, cy = h / 2 + 4, s = Math.min(w, h) * 0.36, D = -30;
  const yOf = (x) => Math.sqrt(Math.max(0, (1 - x * x) / (1 - D * x * x)));
  ctx.strokeStyle = c.text; ctx.lineWidth = 1.3;
  for (const sy of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) { const x = -1 + (2 * i) / 160; const px = cx + x * s, py = cy - sy * yOf(x) * s; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
  }
  const pts = [-0.9, -0.55, 0.12, 0.7, 0.35, -0.2, 0.85].map((x, i) => [cx + x * s, cy - (i % 2 ? -1 : 1) * yOf(x) * s]);
  ctx.setLineDash([3, 4]); ctx.strokeStyle = c.muted; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(...pts[0]); pts.slice(1).forEach((p) => ctx.lineTo(...p)); ctx.stroke(); ctx.setLineDash([]);
  pts.forEach((p, i) => { ctx.fillStyle = i === 0 ? c.text : i === pts.length - 1 ? c.risk : c.muted; ctx.beginPath(); ctx.arc(...p, i === 0 || i === pts.length - 1 ? 4 : 2.5, 0, Math.PI * 2); ctx.fill(); });
  const end = pts[pts.length - 1];
  ctx.strokeStyle = c.risk; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(...end); ctx.quadraticCurveTo(cx, cy - s * 1.3, ...pts[0]); ctx.stroke();
  text(ctx, 'G', pts[0][0] - 14, pts[0][1] - 6, c.text);
  text(ctx, 'P', end[0] + 8, end[1] - 6, c.text);
  text(ctx, 'k steps forward: easy', 10, 18, c.muted);
  text(ctx, 'Shor: P → k', w - 10, h - 10, c.risk, 'right');
}

function hash(ctx, w, h, c) {
  const n = 5, bw = (w - 40) / n - 10, bh = 40, y = h / 2 - bh / 2;
  for (let i = 0; i < n; i++) {
    const x = 20 + i * (bw + 10);
    ctx.strokeStyle = c.text; ctx.globalAlpha = 0.25 + (i / n) * 0.6; ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, bw, bh); ctx.globalAlpha = 1;
    text(ctx, i === 0 ? 'sk' : `H${'¹²³⁴⁵'[i - 1]}`, x + bw / 2, y + bh / 2 + 4, c.text, 'center');
    if (i < n - 1) text(ctx, '→', x + bw + 5, y + bh / 2 + 4, c.muted, 'center');
  }
  const ay = y + bh + 26, sx = 20 + (n - 1) * (bw + 10) + bw / 2, ex = sx - (bw + 10) * 0.8;
  ctx.strokeStyle = c.risk; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(sx, ay); ctx.lineTo(ex, ay); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ex - 6, ay - 6); ctx.lineTo(ex + 6, ay + 6); ctx.moveTo(ex + 6, ay - 6); ctx.lineTo(ex - 6, ay + 6); ctx.stroke();
  text(ctx, 'hash forward: anyone can', 10, 18, c.muted);
  text(ctx, 'backwards: no known algorithm', w - 10, h - 10, c.risk, 'right');
}

function lattice(ctx, w, h, c) {
  const b1 = [32, 9], b2 = [12, 29], cx = w / 2, cy = h / 2;
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    const x = cx + i * b1[0] + j * b2[0], y = cy + i * b1[1] + j * b2[1];
    if (x < 6 || x > w - 6 || y < 26 || y > h - 22) continue;
    ctx.fillStyle = c.muted; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = c.safe; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + b1[0] - b2[0], cy + b1[1] - b2[1]); ctx.stroke();
  ctx.fillStyle = c.text; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'secret: one short vector', 10, 18, c.muted);
  text(ctx, 'hidden among millions of points', w - 10, h - 10, c.safe, 'right');
}
