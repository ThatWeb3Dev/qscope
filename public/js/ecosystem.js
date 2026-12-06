// Ecosystem view: squarified treemap of CoinMarketCap's Solana Ecosystem category, plus movers tables.
import { $, $$, esc, money, pct, pctClass, untilDeadline } from './util.js';
import { ecosystem } from './api.js';
import { reveal } from './ui.js';

const STABLES = new Set(['USDC', 'USDT', 'PYUSD', 'USDS', 'FDUSD', 'DAI', 'USDE', 'EURC', 'USDG', 'USD1', 'USDY', 'SUSD', 'UXD', 'USDH']);
let data = null;
let limit = 50;
let metric = 'change24h';
let scope = 'all';
let loading = false;

const inScope = (c) => scope === 'all' || (c.symbol !== 'SOL' && !STABLES.has(String(c.symbol).toUpperCase()));
const list = () => (data ? data.coins.filter(inScope) : []);

export function initEcosystem() {
  const seg = (id, fn) =>
    $$(`#${id} button`).forEach((b) =>
      b.addEventListener('click', () => {
        $$(`#${id} button`).forEach((x) => x.classList.toggle('on', x === b));
        fn(b);
      }),
    );
  seg('ecoLimit', (b) => { limit = Number(b.dataset.n); draw(); });
  seg('ecoMetric', (b) => { metric = b.dataset.m; draw(); });
  seg('ecoScope', (b) => { scope = b.dataset.s; draw(); });
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => data && isShown() && draw(), 150); });
  addEventListener('qs-currency', () => data && draw());
  const tm = $('#treemap');
  tm.addEventListener('pointermove', moveTip);
  tm.addEventListener('pointerleave', () => { const tip = $('#tip'); if (tip) tip.hidden = true; });
}

const isShown = () => $('#view-eco').classList.contains('active');

export function onShowEcosystem() {
  if (!data) load();
  else draw();
}

async function load() {
  if (loading) return;
  loading = true;
  $('#ecoErr').textContent = '';
  $('#treemap').innerHTML = '<div class="map-loading">Loading the Solana ecosystem from CoinMarketCap…</div>';
  const res = await ecosystem(100).catch((e) => ({ ok: false, error: e.message }));
  loading = false;
  if (!res.ok) {
    $('#treemap').innerHTML = '';
    $('#ecoErr').textContent = res.error || 'Could not load ecosystem data.';
    return;
  }
  data = res;
  draw();
}

function draw() {
  const coins = list().slice(0, limit);
  $('#ecoTotal').textContent = money(data.totalMcap, { compact: true });
  const box = $('#treemap');
  const W = box.clientWidth, H = box.clientHeight;
  const rects = squarify(coins.map((c) => ({ ...c, value: c.mcap })), 0, 0, W, H);
  box.innerHTML = rects
    .map((r, i) => {
      const c = r.item;
      const v = c[metric];
      const area = r.w * r.h;
      const big = area > 22000, mid = area > 6000, tiny = r.w < 46 || r.h < 34;
      return `<a class="tile" href="https://coinmarketcap.com/currencies/${esc(c.slug)}/" target="_blank" rel="noopener" data-i="${i}"
        style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;background:${tileColor(v)};--d:${Math.min(i * 14, 600)}ms">
        ${tiny ? '' : `<div class="t-in">
          ${big && c.logo ? `<img src="${esc(c.logo)}" alt="" loading="lazy" onerror="this.remove()"/>` : ''}
          <b style="font-size:${big ? 22 : mid ? 15 : 12}px">${esc(c.symbol)}</b>
          ${mid ? `<span>${pct(v)}</span>` : ''}
          ${big ? `<small>${money(c.mcap, { compact: true })}</small>` : ''}
        </div>`}
      </a>`;
    })
    .join('') + '<div class="tip" id="tip" hidden></div>';

  const shownSum = coins.reduce((s, c) => s + c.mcap, 0);
  const span = metric === 'change24h' ? '24h' : '7d';
  const up = coins.filter((c) => (c[metric] ?? 0) > 0).length;
  $('#ecoStats').innerHTML = [
    ['Ecosystem value', money(data.totalMcap, { compact: true }), `${data.count} assets tracked`],
    [`${coins.length} on the map`, money(shownSum, { compact: true }), `${data.totalMcap ? Math.round((shownSum / data.totalMcap) * 100) : 0}% of the ecosystem`],
    [`Breadth, ${span}`, `${up} / ${coins.length}`, 'assets up'],
    ['PQ upgrade target', `${untilDeadline().d} days`, '31 March 2027'],
  ]
    .map(([k, v, d]) => `<div class="card stat"><div class="label">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`)
    .join('');

  const all = list().filter((c) => c[metric] != null);
  const gainers = [...all].sort((a, b) => b[metric] - a[metric]).slice(0, 6);
  const losers = [...all].sort((a, b) => a[metric] - b[metric]).slice(0, 6);
  const traded = [...list()].filter((c) => c.volume24h).sort((a, b) => b.volume24h - a.volume24h).slice(0, 6);
  const table = (title, rows, col) => `<div class="card"><div class="section-h"><span class="label">${title}</span></div>
    <table><tbody>${rows.map((c) => `<tr><td><div class="tok"><span class="lg">${c.logo ? `<img src="${esc(c.logo)}" alt="" loading="lazy" onerror="this.remove()"/>` : esc(c.symbol.slice(0, 3))}</span><b>${esc(c.symbol)}</b></div></td>
      <td class="r">${col === 'vol' ? money(c.volume24h, { compact: true }) : money(c.price)}</td>
      <td class="r ${col === 'vol' ? '' : pctClass(c[metric])}">${col === 'vol' ? pct(c.change24h) : pct(c[metric])}</td></tr>`).join('')}</tbody></table></div>`;
  $('#movers').innerHTML = table(`Top gainers · ${span}`, gainers) + table(`Top losers · ${span}`, losers) + table('Most traded · 24h volume', traded, 'vol');
  reveal($('#view-eco'), '.stat, .movers .card');
  $('#ecoSource').textContent = `Source: CoinMarketCap · ${data.categoryName}${data.source === 'listings' ? ' (fallback)' : ''} · size = market cap, shade = ${span} change. Click a tile to open it on CoinMarketCap.`;
}

function tileColor(v) {
  if (v == null) return 'var(--surface-2)';
  const k = Math.min(1, Math.abs(v) / 12);
  return `rgba(var(--${v >= 0 ? 'safe' : 'risk'}-rgb), ${0.1 + k * 0.5})`;
}

function moveTip(e) {
  const tile = e.target.closest('.tile');
  const tip = $('#tip');
  if (!tip) return;
  if (!tile) { tip.hidden = true; return; }
  const c = list()[Number(tile.dataset.i)];
  if (!c) return;
  tip.hidden = false;
  tip.innerHTML = `<div class="h">${c.logo ? `<img src="${esc(c.logo)}" alt="" onerror="this.remove()"/>` : ''}<b>${esc(c.name)}</b> <span class="muted">${esc(c.symbol)}</span></div>
    <div class="g"><span>Price</span><b>${money(c.price)}</b><span>Market cap</span><b>${money(c.mcap, { compact: true })}</b>
    <span>24h</span><b class="${pctClass(c.change24h)}">${pct(c.change24h)}</b><span>7d</span><b class="${pctClass(c.change7d)}">${pct(c.change7d)}</b>
    <span>Volume 24h</span><b>${money(c.volume24h, { compact: true })}</b></div>`;
  const box = $('#treemap').getBoundingClientRect();
  let x = e.clientX - box.left + 14, y = e.clientY - box.top + 14;
  if (x + 260 > box.width) x -= 280;
  if (y + 150 > box.height) y -= 170;
  tip.style.transform = `translate(${x}px, ${y}px)`;
}

// Squarified treemap (Bruls, Huizing, van Wijk). Items must be sorted by value, descending.
function squarify(items, x, y, w, h) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total || w <= 0 || h <= 0) return [];
  const scale = (w * h) / total;
  const nodes = items.map((item) => ({ item, area: item.value * scale }));
  const out = [];
  let row = [];
  let rect = { x, y, w, h };
  const worst = (r, side) => {
    const s = r.reduce((a, n) => a + n.area, 0);
    const max = Math.max(...r.map((n) => n.area)), min = Math.min(...r.map((n) => n.area));
    return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
  };
  const layout = (r) => {
    const s = r.reduce((a, n) => a + n.area, 0);
    if (rect.w >= rect.h) {
      const cw = s / rect.h;
      let cy = rect.y;
      for (const n of r) { const nh = n.area / cw; out.push({ item: n.item, x: rect.x, y: cy, w: cw, h: nh }); cy += nh; }
      rect = { x: rect.x + cw, y: rect.y, w: rect.w - cw, h: rect.h };
    } else {
      const ch = s / rect.w;
      let cx = rect.x;
      for (const n of r) { const nw = n.area / ch; out.push({ item: n.item, x: cx, y: rect.y, w: nw, h: ch }); cx += nw; }
      rect = { x: rect.x, y: rect.y + ch, w: rect.w, h: rect.h - ch };
    }
  };
  for (const n of nodes) {
    const side = Math.min(rect.w, rect.h);
    if (!row.length || worst([...row, n], side) <= worst(row, side)) row.push(n);
    else { layout(row); row = [n]; }
  }
  if (row.length) layout(row);
  return out.map((r) => ({ ...r, x: Math.round(r.x), y: Math.round(r.y), w: Math.max(1, Math.round(r.w)), h: Math.max(1, Math.round(r.h)) }));
}
