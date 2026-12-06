import { $, fitCanvas, untilDeadline, clamp, easeInOut } from './util.js';

const EVENTS = [
  { date: '2025-01-03', when: 'Jan 2025', title: 'Winternitz Vault', text: 'An opt-in vault using hash-based one-time signatures. Funds are quantum-safe if users move them in.' },
  { date: '2025-12-15', when: 'Dec 2025', title: 'Post-quantum testnet', text: 'Solana Foundation and Project Eleven run a testnet with post-quantum signatures.' },
  { date: '2026-04-28', when: 'Apr 2026', title: 'Falcon chosen as lead scheme', text: 'Lattice-based Falcon picked for its small signatures among NIST-standardised options.' },
  { date: '2026-10-11', when: '11 Oct 2026', title: '18,500 TPS with PQ signatures', text: 'The first prototype Solana cluster runs with post-quantum signatures switched on.' },
  { date: '2026-10-13', when: '13 Oct 2026', title: 'Squads tests PQ multisig', text: 'Solana’s largest multisig provider adds post-quantum signatures in a test.' },
  { date: '2026-12-03', when: '3 Dec 2026', title: 'Dated roadmap published', text: '“Assets on Solana are safe today against known attacks”, with hard targets for 2027.' },
  { date: '2027-02-15', when: 'Q1 2027', title: 'Recovery-key program', text: 'Native program to register a post-quantum key for your account: devnet, testnet, then mainnet.' },
  { date: '2027-02-20', when: 'Q1 2027', title: 'SIMD-0579 · Keccak syscall', text: 'Cuts the on-chain cost of post-quantum signatures roughly in half.' },
  { date: '2027-03-31', when: '31 Mar 2027', title: 'Assets secured with PQ crypto', text: 'Target date for holders to protect their assets with post-quantum cryptography on mainnet.', goal: true },
  { date: '2027-12-31', when: 'End 2027', title: 'Quantumglow', text: 'Hash-based signatures replace elliptic-curve signatures in Solana consensus.' },
];

let started = false;

export function initRoadmap() {
  const tl = $('#timeline');
  const now = Date.now();
  let html = '';
  let todayPlaced = false;
  for (const e of EVENTS) {
    const t = Date.parse(e.date);
    if (!todayPlaced && t > now) {
      html += `<div class="tl today" id="tlToday"><div class="when">TODAY</div><div><h3>You are here</h3><p>Nothing is broken. The fix is scheduled.</p></div></div>`;
      todayPlaced = true;
    }
    html += `<div class="tl ${t <= now ? 'done' : 'future'} ${e.goal ? 'goal' : ''}"><div class="when">${e.when}</div><div><h3>${e.title}</h3><p>${e.text}</p></div></div>`;
  }
  tl.insertAdjacentHTML('beforeend', html);
  tick();
  setInterval(tick, 1000);
}

export function onShowRoadmap() {
  const today = $('#tlToday');
  if (today) requestAnimationFrame(() => { $('#tlFill').style.height = `${today.offsetTop + 10}px`; });
  if (started) return;
  started = true;
  loop($('#cvCurve'), drawCurve);
  loop($('#cvHash'), drawHash);
  loop($('#cvLattice'), drawLattice);
}

function tick() {
  const u = untilDeadline();
  const pad = (n) => String(n).padStart(2, '0');
  $('#countdown').innerHTML = [['days', u.d], ['hours', pad(u.h)], ['min', pad(u.m)], ['sec', pad(u.s)]]
    .map(([k, v]) => `<div class="panel u"><b>${v}</b><span>${k}</span></div>`)
    .join('') + `<div class="u" style="align-self:center;text-align:left;min-width:0"><span>until Solana’s target for<br/>post-quantum asset security</span></div>`;
}

function loop(canvas, fn) {
  const frame = (now) => {
    if (canvas.offsetParent !== null) {
      const { ctx, w, h } = fitCanvas(canvas);
      if (w < 40) return requestAnimationFrame(frame);
      ctx.clearRect(0, 0, w, h);
      fn(ctx, w, h, now / 1000);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function label(ctx, txt, x, y, color = '#8a93b8', size = 11, align = 'left') {
  ctx.font = `600 ${size}px JetBrains Mono, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(txt, x, y);
}

// 1. Elliptic curve: forward is many cheap hops, Shor jumps straight back.
function drawCurve(ctx, w, h, t) {
  const cx = w / 2, cy = h / 2 + 6, s = Math.min(w, h) * 0.38;
  const D = -30;
  const yOf = (x) => Math.sqrt(Math.max(0, (1 - x * x) / (1 - D * x * x)));
  ctx.strokeStyle = 'rgba(140,92,255,0.8)';
  ctx.lineWidth = 2;
  for (const sy of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const x = -1 + (2 * i) / 160;
      const px = cx + x * s, py = cy - sy * yOf(x) * s;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  const pts = [-0.9, -0.55, 0.12, 0.7, 0.35, -0.2, 0.85].map((x, i) => [cx + x * s, cy - (i % 2 ? -1 : 1) * yOf(x) * s]);
  const cyc = (t % 6) / 6;
  const hops = Math.min(pts.length - 1, Math.floor(cyc / 0.6 * (pts.length - 1)));
  ctx.strokeStyle = '#49f2ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (let i = 1; i <= hops; i++) ctx.lineTo(...pts[i]);
  ctx.stroke();
  for (let i = 0; i <= hops; i++) {
    ctx.fillStyle = i === 0 ? '#ffffff' : '#49f2ff';
    ctx.beginPath();
    ctx.arc(...pts[i], i === 0 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  label(ctx, 'G', pts[0][0] - 16, pts[0][1] - 6, '#ffffff');
  label(ctx, 'k hops forward: easy', 10, 18, '#49f2ff');
  if (cyc > 0.65) {
    const k = easeInOut(clamp((cyc - 0.65) / 0.25));
    const end = pts[pts.length - 1];
    label(ctx, 'P', end[0] + 8, end[1] - 6, '#ffffff');
    ctx.strokeStyle = '#ff3e9d';
    ctx.shadowColor = '#ff3e9d';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(...end);
    ctx.quadraticCurveTo(cx, cy - s * 1.25, end[0] + (pts[0][0] - end[0]) * k, end[1] + (pts[0][1] - end[1]) * k);
    ctx.stroke();
    ctx.shadowBlur = 0;
    label(ctx, 'Shor: P → k directly', w - 10, h - 12, '#ff3e9d', 11, 'right');
  }
}

// 2. Hash chain: hashing forward works, going back hits a wall.
function drawHash(ctx, w, h, t) {
  const n = 5;
  const bw = (w - 40) / n - 10, bh = 44;
  const y = h / 2 - bh / 2;
  const cyc = (t % 5) / 5;
  const lit = Math.floor(clamp(cyc / 0.55) * n);
  for (let i = 0; i < n; i++) {
    const x = 20 + i * (bw + 10);
    const on = i <= lit;
    ctx.fillStyle = on ? 'rgba(56,255,176,0.14)' : 'rgba(255,255,255,0.03)';
    ctx.strokeStyle = on ? '#38ffb0' : 'rgba(140,160,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeRect(x, y, bw, bh);
    label(ctx, i === 0 ? 'sk' : `H${superscript(i)}`, x + bw / 2, y + bh / 2 + 4, on ? '#e8ecff' : '#565e82', 12, 'center');
    if (i < n - 1) label(ctx, '→', x + bw + 5, y + bh / 2 + 4, on && i < lit ? '#38ffb0' : '#565e82', 12, 'center');
  }
  label(ctx, 'hash forward: anyone can', 10, 18, '#38ffb0');
  if (cyc > 0.6) {
    const k = easeInOut(clamp((cyc - 0.6) / 0.25));
    const sx = 20 + (n - 1) * (bw + 10) + bw / 2;
    const ex = sx - k * (bw + 10) * 0.75;
    ctx.strokeStyle = '#ff3e9d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, y + bh + 26);
    ctx.lineTo(ex, y + bh + 26);
    ctx.stroke();
    if (k > 0.95) {
      const wx = ex - 8;
      ctx.strokeStyle = '#ff4d5e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(wx - 9, y + bh + 17); ctx.lineTo(wx + 9, y + bh + 35);
      ctx.moveTo(wx + 9, y + bh + 17); ctx.lineTo(wx - 9, y + bh + 35);
      ctx.stroke();
    }
    label(ctx, 'go backwards: impossible, even for quantum', w - 10, h - 12, '#ff3e9d', 10.5, 'right');
  }
}
const superscript = (n) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[n] || n;

// 3. Lattice: a short secret vector hidden among many points; the attacker wanders.
function drawLattice(ctx, w, h, t) {
  const b1 = [34, 9], b2 = [13, 31];
  const cx = w / 2, cy = h / 2;
  for (let i = -8; i <= 8; i++) {
    for (let j = -8; j <= 8; j++) {
      const x = cx + i * b1[0] + j * b2[0];
      const y = cy + i * b1[1] + j * b2[1];
      if (x < 4 || x > w - 4 || y < 24 || y > h - 22) continue;
      ctx.fillStyle = 'rgba(73,242,255,0.35)';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const glow = 0.5 + 0.5 * Math.sin(t * 2);
  ctx.strokeStyle = `rgba(56,255,176,${0.3 + glow * 0.6})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + b1[0] - b2[0], cy + b1[1] - b2[1]);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // wandering attacker
  const ax = cx + Math.sin(t * 1.3) * w * 0.33 + Math.sin(t * 3.1) * 12;
  const ay = cy + Math.cos(t * 0.9) * h * 0.28 + Math.cos(t * 2.3) * 10;
  ctx.strokeStyle = 'rgba(255,62,157,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ax, ay, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax + 6, ay + 6);
  ctx.lineTo(ax + 13, ay + 13);
  ctx.stroke();
  label(ctx, 'secret: one short vector', 10, 18, '#38ffb0');
  label(ctx, 'attacker: still searching…', w - 10, h - 10, '#ff3e9d', 11, 'right');
}
