// Solana Exposure Map: squarified treemap of the Solana ecosystem by market cap (CoinMarketCap data).
import { $, $$, esc, usd, pct, countUp, untilDeadline } from './util.js';
import { ecosystem } from './api.js';

let data = null;
let limit = 50;
let metric = 'change24h';
let scope = 'all';
const STABLES = new Set(['USDC', 'USDT', 'PYUSD', 'USDS', 'FDUSD', 'DAI', 'USDE', 'EURC', 'USDG', 'USD1', 'USDY', 'SUSD', 'UXD', 'USDH']);
const inScope = (c) => scope === 'all' || (c.symbol !== 'SOL' && !STABLES.has(String(c.symbol).toUpperCase()));
let loading = false;

export function initMap() {
  $$('#mapLimit button').forEach((b) =>
    b.addEventListener('click', () => {
      $$('#mapLimit button').forEach((x) => x.classList.toggle('on', x === b));
      limit = Number(b.dataset.n);
      if (data && data.coins.length >= limit) draw();
      else load(true);
    }),
  );
  $$('#mapMetric button').forEach((b) =>
    b.addEventListener('click', () => {
      $$('#mapMetric button').forEach((x) => x.classList.toggle('on', x === b));
      metric = b.dataset.m;
      draw();
    }),
  );
  $$('#mapScope button').forEach((b) =>
    b.addEventListener('click', () => {
      $$('#mapScope button').forEach((x) => x.classList.toggle('on', x === b));
      scope = b.dataset.s;
      draw();
    }),
  );
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => data && draw(false), 150); });
  const tm = $('#treemap');
  tm.addEventListener('pointermove', (e) => moveTip(e));
  tm.addEventListener('pointerleave', () => { $('#mapTip').hidden = true; });
}

export function onShowMap() {
  if (!data) load();
  else draw(false);
}

async function load(force = false) {
  if (loading) return;
  loading = true;
  $('#mapErr').textContent = '';
  if (!data || force) $('#treemap').innerHTML = '<div class="map-loading">Pulling the Solana ecosystem from CoinMarketCap…</div>';
  const res = await ecosystem(Math.max(limit, 100)).catch((e) => ({ ok: false, error: e.message }));
  loading = false;
  if (!res.ok) {
    $('#treemap').innerHTML = '';
    $('#mapErr').textContent = res.error || 'Could not load the ecosystem data.';
    return;
  }
  data = res;
  countUp($('#mapTotal'), res.totalMcap, { ms: 1800, fmt: (v) => usd(v, { compact: true }) });
  draw();
}

function draw(animate = true) {
  const coins = data.coins.filter(inScope).slice(0, limit);
  const box = $('#treemap');
  const W = box.clientWidth, H = box.clientHeight;
  const rects = squarify(coins.map((c) => ({ ...c, value: c.mcap })), 0, 0, W, H);
  box.innerHTML = rects
    .map((r, i) => {
      const c = r.item;
      const v = c[metric];
      const area = r.w * r.h;
      const big = area > 22000, mid = area > 6000, tiny = r.w < 46 || r.h < 34;
      return `<a class="tile ${animate ? 'pop' : ''}" href="https://coinmarketcap.com/currencies/${esc(c.slug)}/" target="_blank" rel="noopener"
        data-i="${i}" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;background:${tileColor(v)};animation-delay:${Math.min(i * 18, 700)}ms">
        ${tiny ? '' : `<div class="t-in">
          ${big && c.logo ? `<img src="${esc(c.logo)}" alt="" loading="lazy" onerror="this.remove()"/>` : ''}
          <b style="font-size:${big ? 22 : mid ? 15 : 12}px">${esc(c.symbol)}</b>
          ${mid ? `<span>${pct(v)}</span>` : ''}
          ${big ? `<small>${usd(c.mcap, { compact: true })}</small>` : ''}
        </div>`}
        ${big ? '<i class="t-lock" title="Held in Ed25519-signed accounts today">🔓</i>' : ''}
      </a>`;
    })
    .join('') + '<div class="map-sweep"></div><div class="map-tip" id="mapTip" hidden></div>';

  // stats
  const withChg = coins.filter((c) => c[metric] != null);
  const best = withChg.reduce((a, b) => (b[metric] > (a?.[metric] ?? -1e9) ? b : a), null);
  const worst = withChg.reduce((a, b) => (b[metric] < (a?.[metric] ?? 1e9) ? b : a), null);
  const shownSum = coins.reduce((s, c) => s + c.mcap, 0);
  const shownShare = data.totalMcap ? (shownSum / data.totalMcap) * 100 : 0;
  $('#mapStats').innerHTML = [
    ['Ecosystem value', usd(data.totalMcap, { compact: true }), `${data.count} assets tracked`],
    [`${coins.length} on map`, usd(shownSum, { compact: true }), `${shownShare.toFixed(0)}% of the ecosystem`],
    [`Best ${metric === 'change24h' ? '24h' : '7d'}`, best ? esc(best.symbol) : '—', best ? `<span class="up">${pct(best[metric])}</span>` : ''],
    [`Worst ${metric === 'change24h' ? '24h' : '7d'}`, worst ? esc(worst.symbol) : '—', worst ? `<span class="down">${pct(worst[metric])}</span>` : ''],
    ['PQ shield ETA', `${untilDeadline().d} days`, '<span class="up">target 31 Mar 2027</span>'],
  ]
    .map(([k, v, d]) => `<div class="panel stat"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`)
    .join('');
  $('#mapSource').textContent = `Source: CoinMarketCap · ${data.categoryName}${data.source === 'listings' ? ' (fallback)' : ''} · size = market cap, colour = ${metric === 'change24h' ? '24h' : '7d'} change`;
}

function tileColor(v) {
  if (v == null) return 'var(--tile-flat)';
  const k = Math.min(1, Math.abs(v) / 12);
  return v >= 0 ? `rgba(var(--tile-up), ${0.16 + k * 0.62})` : `rgba(var(--tile-down), ${0.16 + k * 0.62})`;
}

function moveTip(e) {
  const tile = e.target.closest('.tile');
  const tip = $('#mapTip');
  if (!tile || !tip) { if (tip) tip.hidden = true; return; }
  const c = data.coins.filter(inScope)[Number(tile.dataset.i)];
  tip.hidden = false;
  tip.innerHTML = `<div class="tt-h">${c.logo ? `<img src="${esc(c.logo)}" alt="" onerror="this.remove()"/>` : ''}<b>${esc(c.name)}</b> <span class="muted">${esc(c.symbol)}</span></div>
    <div class="tt-g"><span>Price</span><b>${usd(c.price)}</b><span>Market cap</span><b>${usd(c.mcap, { compact: true })}</b>
    <span>24h</span><b class="${c.change24h >= 0 ? 'up' : 'down'}">${pct(c.change24h)}</b><span>7d</span><b class="${c.change7d >= 0 ? 'up' : 'down'}">${pct(c.change7d)}</b>
    <span>Volume 24h</span><b>${usd(c.volume24h, { compact: true })}</b></div>
    <div class="tt-f">Held in Ed25519-signed accounts today · click to open on CoinMarketCap ↗</div>`;
  const box = $('#treemap').getBoundingClientRect();
  let x = e.clientX - box.left + 16, y = e.clientY - box.top + 16;
  if (x + 260 > box.width) x -= 280;
  if (y + 170 > box.height) y -= 190;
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
