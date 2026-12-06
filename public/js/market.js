// Market view: Fear & Greed, SOL performance, global metrics, CMC100, and quantum facts.
import { $, esc, money, pct, pctClass, fitCanvas, untilDeadline, countUp } from './util.js';
import { reveal } from './ui.js';
import { market } from './api.js';
import { ink } from './theme.js';

let data = null;
let loading = false;

const FACTS = [
  ['Quantum computers can drain Solana wallets today.', 'No known quantum computer can break Ed25519. The Solana Foundation: “Assets on Solana are safe today against known attacks.”'],
  ['Solana has no plan for quantum.', 'Dated targets since 3 Dec 2026: post-quantum asset security on mainnet by 31 Mar 2027, post-quantum consensus by the end of 2027.'],
  ['Post-quantum signatures will make Solana slow.', 'A prototype cluster ran at 18,500 TPS with post-quantum signatures in October 2026, and SIMD-0579 aims to halve their cost.'],
  ['Everyone will need a new address.', 'The recovery-key plan lets an account register a post-quantum backup key, so addresses and balances stay where they are.'],
];

export function initMarket() {
  addEventListener('qs-currency', () => data && render());
  addEventListener('qs-theme', () => data && drawGauge());
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => data && drawGauge(), 150); });
}

export async function onShowMarket() {
  if (data) { sweep = performance.now(); requestAnimationFrame(drawGauge); return; }
  if (loading) return;
  loading = true;
  const res = await market().catch((e) => ({ ok: false, errors: [e.message] }));
  loading = false;
  if (!res.ok) {
    $('#marketGrid').innerHTML = `<div class="card mood">Could not load market data from CoinMarketCap. ${esc((res.errors || []).join(' · '))}</div>`;
    return;
  }
  data = res;
  render();
}

function render() {
  const { fearGreed: fg, sol: s, global: g, cmc100 } = data;
  const perf = s ? [['1h', s.change1h], ['24h', s.change24h], ['7d', s.change7d], ['30d', s.change30d], ['90d', s.change90d]].filter(([, v]) => v != null) : [];
  const maxAbs = Math.max(10, ...perf.map(([, v]) => Math.abs(v)));
  const tiles = [
    ['Crypto market cap', money(g?.marketCap, { compact: true }), g ? `<span class="${pctClass(g.marketCapChange24h)}">${pct(g.marketCapChange24h)}</span> 24h` : ''],
    ['24h volume', money(g?.volume24h, { compact: true }), 'all markets'],
    ['BTC dominance', g?.btcDominance != null ? `${g.btcDominance.toFixed(1)}%` : '—', g?.ethDominance != null ? `ETH ${g.ethDominance.toFixed(1)}%` : ''],
    ['CMC100 index', cmc100 ? cmc100.value.toFixed(2) : '—', cmc100?.change24h != null ? `<span class="${pctClass(cmc100.change24h)}">${pct(cmc100.change24h)}</span> 24h` : 'top 100 assets'],
    ['PQ upgrade target', `${untilDeadline().d} days`, '31 March 2027'],
  ];
  $('#marketGrid').innerHTML = `
    <div class="card gauge">
      <div class="label" style="text-align:left">Fear &amp; Greed · CoinMarketCap</div>
      <canvas id="gaugeCv"></canvas>
      <div class="val" id="fgVal">${fg ? Math.round(fg.value) : '—'}</div>
      <div class="lab">${esc(fg?.label || 'Unavailable')}</div>
      ${data.fearGreedHistory?.length ? spark(data.fearGreedHistory.map((d) => d.value)) + `<div class="muted mono" style="font-size:11px">last ${data.fearGreedHistory.length} days</div>` : ''}
    </div>
    <div class="card solperf">
      <div class="head">${s?.logo ? `<img src="${esc(s.logo)}" alt="" onerror="this.remove()"/>` : ''}<div><div style="font-weight:500">Solana</div><div class="muted mono" style="font-size:12px">SOL${s?.rank ? ` · rank #${s.rank}` : ''}</div></div></div>
      <div class="price">${money(s?.price)}</div>
      <div class="bars">${perf.map(([k, v]) => {
        const wPct = (Math.abs(v) / maxAbs) * 50;
        return `<div class="b"><span class="muted">${k}</span><div class="track"><div class="fill" data-w="${wPct}" style="${v >= 0 ? `left:50%` : `right:50%`};width:0%;background:var(--${v >= 0 ? 'safe' : 'risk'})"></div></div><span class="r ${pctClass(v)}">${pct(v)}</span></div>`;
      }).join('')}</div>
      <div class="kv" style="margin-top:18px"><div><div class="k">Market cap</div><div class="v">${money(s?.marketCap, { compact: true })}</div></div><div><div class="k">Volume 24h</div><div class="v">${money(s?.volume24h, { compact: true })}</div></div></div>
    </div>
    <div class="mk-stats">${tiles.map(([k, v, d]) => `<div class="card stat"><div class="label">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`).join('')}</div>
    <div class="card mood">Market mood is <b>${esc(fg?.label || 'unknown')}</b>${s?.change24h != null ? ` and SOL is ${pct(s.change24h)} today` : ''}. Prices move for many reasons; a working quantum attack is not one of them. <b>The post-quantum timeline has not changed.</b></div>
    <div class="facts2">${FACTS.map(([c, t]) => `<div class="card fact"><div class="label">Claim</div><div class="claim">${esc(c)}</div><div class="truth">${esc(t)}</div><div class="src">Source: solana.com/news, Dec 2026</div></div>`).join('')}</div>`;
  reveal($('#marketGrid'), '.card');
  setTimeout(() => $('#marketGrid').querySelectorAll('.fill').forEach((f) => (f.style.width = `${f.dataset.w}%`)), 300);
  if (fg) countUp($('#fgVal'), fg.value, { ms: 1400, fmt: (x) => String(Math.round(x)) });
  sweep = performance.now();
  drawGauge();
}

let sweep = 0;
let retries = 0;
function spark(vals) {
  const w = 300, h = 56;
  const pts = vals.map((v, i) => `${((i / Math.max(1, vals.length - 1)) * w).toFixed(1)},${(h - (v / 100) * h).toFixed(1)}`);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}" stroke="var(--line-2)" stroke-dasharray="3 4"/><polyline points="${pts.join(' ')}" fill="none" stroke="var(--text-2)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}

function drawGauge() {
  const canvas = $('#gaugeCv');
  if (!canvas || !data?.fearGreed) return;
  const { ctx, w, h } = fitCanvas(canvas);
  // canvas not laid out yet (view hidden or still fading in): try again on the next frame
  if (w < 40) { if (++retries < 120) requestAnimationFrame(drawGauge); return; }
  retries = 0;
  const c = ink();
  const k = Math.min(1, (performance.now() - sweep) / 1800);
  // needle starts at neutral (50) and settles on the reading with a small overshoot
  const target = data.fearGreed.value;
  const e = k >= 1 ? 1 : 1 - Math.pow(2, -9 * k) * Math.cos(k * Math.PI * 2.2);
  const v = Math.max(0, Math.min(100, 50 + (target - 50) * e));
  const cx = w / 2, cy = h * 0.82, r = Math.min(w * 0.46, h * 0.76);
  ctx.clearRect(0, 0, w, h);
  // 50 fine engraved ticks; the filled part shows the reading
  for (let i = 0; i <= 50; i++) {
    const a = Math.PI + (i / 50) * Math.PI;
    const on = i / 50 <= v / 100;
    const len = i % 5 === 0 ? 16 : 10;
    const fv = data.fearGreed.value;
    ctx.strokeStyle = on ? (fv < 45 ? c.risk : fv > 55 ? c.safe : c.text2) : c.line;
    ctx.lineWidth = i % 5 === 0 ? 2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len));
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  const a = Math.PI + (v / 100) * Math.PI;
  ctx.strokeStyle = c.text;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 26), cy + Math.sin(a) * (r - 26));
  ctx.stroke();
  ctx.fillStyle = c.text;
  ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = '500 10.5px Geist Mono, monospace';
  ctx.fillStyle = c.muted;
  ctx.textAlign = 'left'; ctx.fillText('FEAR', cx - r, cy + 18);
  ctx.textAlign = 'right'; ctx.fillText('GREED', cx + r, cy + 18);
  if (k < 1) requestAnimationFrame(drawGauge);
}
