import { $, esc, usd, pct, pctClass, fitCanvas, clamp, easeOut, untilDeadline } from './util.js';
import { market } from './api.js';
import { ink } from './theme.js';

let loaded = false;

const FLIPS = [
  ['Quantum computers can drain Solana wallets right now.', 'No known quantum computer can break Ed25519 today. Solana: “Assets on Solana are safe today against known attacks.”'],
  ['Solana has no real plan for quantum.', 'Dated roadmap (3 Dec 2026): post-quantum asset security on mainnet by 31 Mar 2027, post-quantum consensus by end of 2027.'],
  ['Post-quantum signatures will kill Solana’s speed.', 'A prototype cluster ran at 18,500 TPS with post-quantum signatures in October 2026, and SIMD-0579 halves their cost.'],
  ['Everyone will need a new wallet address.', 'The recovery-key plan lets an account register a post-quantum backup key, so you keep your address and balances.'],
];

export function initFud() {
  $('#flips').innerHTML = FLIPS.map(
    ([f, b]) => `<div class="flip" tabindex="0" role="button" aria-label="Flip card"><div class="in">
      <div class="f"><span class="tagx">FUD</span><p>${esc(f)}</p><span class="hintx">tap to check ↻</span></div>
      <div class="b"><span class="tagx">FACT</span><p>${esc(b)}</p><span class="hintx">source: solana.com/news</span></div>
    </div></div>`,
  ).join('');
  document.querySelectorAll('.flip').forEach((el) => {
    const t = () => el.classList.toggle('on');
    el.addEventListener('click', t);
    el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), t()));
  });
}

export async function onShowFud() {
  if (loaded) return;
  loaded = true;
  const data = await market().catch((e) => ({ ok: false, errors: [e.message] }));
  const grid = $('#fudGrid');
  if (!data.ok) {
    grid.innerHTML = `<div class="panel verdict-line">Could not load market data from CoinMarketCap right now. ${esc((data.errors || []).join(' · '))}</div>`;
    loaded = false;
    return;
  }
  const fg = data.fearGreed;
  const s = data.sol;
  const g = data.global;
  const days = untilDeadline().d;
  grid.innerHTML = `
    <div class="panel gauge">
      <canvas id="gaugeCv"></canvas>
      <div class="val" id="fgVal">${fg ? '0' : '—'}</div>
      <div class="lab" style="color:${fgColor(fg?.value)}">${esc(fg?.label || 'Fear & Greed unavailable')}</div>
      <div class="muted mono" style="font-size:11px;margin-top:6px">CMC Crypto Fear &amp; Greed Index</div>
      ${data.fearGreedHistory?.length ? `<div class="spark">${spark(data.fearGreedHistory.map((d) => d.value))}<div class="muted mono" style="font-size:11px">last ${data.fearGreedHistory.length} days</div></div>` : ''}
    </div>
    <div class="stats">
      ${tile(`<img src="${esc(s?.logo || '')}" alt="" onerror="this.remove()"/>SOL price`, usd(s?.price), `<span class="${pctClass(s?.change24h)}">${pct(s?.change24h)} 24h</span> · <span class="${pctClass(s?.change7d)}">${pct(s?.change7d)} 7d</span>`)}
      ${tile('Crypto market cap', usd(g?.marketCap, { compact: true }), `<span class="${pctClass(g?.marketCapChange24h)}">${pct(g?.marketCapChange24h)} 24h</span>`)}
      ${tile('24h volume', usd(g?.volume24h, { compact: true }), '<span class="muted">all markets</span>')}
      ${tile('BTC dominance', g?.btcDominance != null ? `${g.btcDominance.toFixed(1)}%` : '—', '<span class="muted">share of market cap</span>')}
      ${tile('PQ shield ETA', `${days} days`, '<span class="up">target 31 Mar 2027</span>')}
      ${tile('Quantum threat today', 'None known', '<span class="up">per Solana Foundation</span>')}
    </div>
    <div class="panel verdict-line">Market mood: <span style="color:${fgColor(fg?.value)}">${esc(fg?.label || 'unknown')}</span>${s ? `, SOL ${pct(s.change24h)} today` : ''}. <b>The post-quantum timeline didn’t move.</b> Price swings have many causes; a working quantum attack is not one of them.</div>`;

  if (fg) {
    animateGauge($('#gaugeCv'), fg.value);
    const el = $('#fgVal');
    const t0 = performance.now();
    const step = (now) => {
      const k = easeOut(clamp((now - t0) / 1500));
      el.textContent = Math.round(fg.value * k);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

const tile = (k, v, d) => `<div class="panel stat"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;

function fgColor(v) {
  if (v == null) return '#8a93b8';
  if (v < 25) return '#f0782f';
  if (v < 45) return '#ff9b5a';
  if (v < 55) return '#ffc24b';
  if (v < 75) return '#9be36b';
  return '#38ffb0';
}

function spark(vals) {
  const w = 300, h = 60, max = 100;
  const pts = vals.map((v, i) => `${((i / Math.max(1, vals.length - 1)) * w).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <defs><linearGradient id="sg" x1="0" x2="1"><stop offset="0" stop-color="#49f2ff"/><stop offset="1" stop-color="#f0782f"/></linearGradient></defs>
    <line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}" stroke="rgba(140,160,255,.15)" stroke-dasharray="3 4"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="url(#sg)" stroke-width="2.2" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

function animateGauge(canvas, value) {
  const t0 = performance.now();
  const frame = (now) => {
    if (!canvas.isConnected) return;
    const { ctx, w, h } = fitCanvas(canvas);
    if (w < 40) return requestAnimationFrame(frame);
    const k = easeOut(clamp((now - t0) / 1600));
    const v = value * k;
    const cx = w / 2, cy = h * 0.92, r = Math.min(w / 2, h) * 0.82;
    ctx.clearRect(0, 0, w, h);
    const ik = ink();
    const segs = [['#f0782f', 25], ['#ff9b5a', 45], ['#ffc24b', 55], ['#9be36b', 75], ['#38ffb0', 100]];
    let from = 0;
    ctx.lineCap = 'butt';
    ctx.lineWidth = r * 0.14;
    for (const [c, to] of segs) {
      ctx.strokeStyle = c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI + (from / 100) * Math.PI + 0.012, Math.PI + (to / 100) * Math.PI - 0.012);
      ctx.stroke();
      from = to;
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      ctx.strokeStyle = ik.tick;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
      ctx.lineTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      ctx.stroke();
    }
    const a = Math.PI + (v / 100) * Math.PI;
    ctx.strokeStyle = ik.text;
    ctx.shadowColor = fgColor(value);
    ctx.shadowBlur = 18;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = ik.text;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 11px Geist Mono, monospace';
    ctx.fillStyle = ik.muted;
    ctx.textAlign = 'left';
    ctx.fillText('FEAR', cx - r, cy + 16);
    ctx.textAlign = 'right';
    ctx.fillText('GREED', cx + r, cy + 16);
    if (k < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  addEventListener('qs-theme', () => requestAnimationFrame(frame));
}
