import { $, esc } from './util.js';

const calls = []; // every CMC call the server made for this visitor, newest first
let mode = null;

async function getJson(url) {
  const res = await fetch(url);
  const data = await res.json().catch(() => ({ ok: false, error: `Server returned ${res.status}` }));
  if (data.apiLog?.length) {
    calls.unshift(...data.apiLog.map((c) => ({ ...c, at: new Date() })));
    calls.splice(40);
  }
  if (data.cmcMode) setMode(data.cmcMode);
  renderHood();
  return data;
}

export const scan = (address) => getJson(`/api/scan?address=${encodeURIComponent(address)}`);
export const market = () => getJson('/api/market');
export const ecosystem = (limit = 100) => getJson(`/api/ecosystem?limit=${limit}`);
export const convert = (to) => getJson(`/api/convert?to=${encodeURIComponent(to)}`);

function setMode(m) {
  mode = m;
  const label = { pro: 'Pro key', keyless: 'Keyless', mock: 'Mock data' }[m] || m;
  const b = $('#modeBadge');
  if (b) b.textContent = label;
}

const ENDPOINTS = [
  ['/v2/cryptocurrency/quotes/latest', 'Price and 1h/24h/7d/30d change for SOL and every listed token in a scanned account'],
  ['/v2/cryptocurrency/info', 'Maps SPL mint addresses to CMC assets; token profile, tags and links for the token panel'],
  ['/v2/tools/price-conversion', 'USD → INR/EUR/GBP/JPY/AED/SGD for the currency switch'],
  ['/v1/cryptocurrency/categories', 'Finds the “Solana Ecosystem” category'],
  ['/v1/cryptocurrency/category', 'Every Solana ecosystem asset for the treemap and top movers'],
  ['/v1/cryptocurrency/listings/latest', 'Fallback for the ecosystem view: Solana-platform tokens'],
  ['/v3/fear-and-greed/latest', 'Market mood gauge'],
  ['/v3/fear-and-greed/historical', '30-day mood line'],
  ['/v1/global-metrics/quotes/latest', 'Total market cap, volume, BTC and ETH dominance'],
  ['/v3/index/cmc100-latest', 'CoinMarketCap 100 index value'],
];

export function renderHood() {
  const body = $('#drawerBody');
  if (!body || body.dataset.kind !== 'hood') return;
  body.innerHTML = `
    <p class="muted">Qscope calls the CoinMarketCap API from its own server functions, so the key never reaches the browser. These are the real calls made while you used the app, with a trimmed copy of each response.</p>
    <h4>Endpoints used</h4>
    <ul>${ENDPOINTS.map(([e, d]) => `<li><b>${esc(e)}</b><br/><span class="muted">${esc(d)}</span></li>`).join('')}</ul>
    <h4>Live call log ${mode ? `· ${esc(mode)}` : ''}</h4>
    ${calls.length ? calls.map(callHtml).join('') : '<p class="muted">No calls yet. Run a scan or open another section.</p>'}`;
}

const callHtml = (c) => `
  <div class="call">
    <div class="h"><span class="s ${c.status >= 400 ? 'e' : ''}">${c.status}</span><span>GET ${esc(c.endpoint)}${Object.keys(c.params || {}).length ? '?' + esc(new URLSearchParams(c.params).toString()) : ''}</span><span class="ms">${c.cached ? 'cache' : c.ms + 'ms'}</span></div>
    <pre>${esc(JSON.stringify(c.sample, null, 2))}</pre>
  </div>`;
