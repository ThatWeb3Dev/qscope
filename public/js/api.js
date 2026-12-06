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

function setMode(m) {
  mode = m;
  const label = { pro: 'Pro API key', keyless: 'Keyless API', mock: 'MOCK DATA' }[m] || m;
  const b = $('#modeBadge');
  if (b) b.textContent = label;
}

const ENDPOINTS = [
  ['/v2/cryptocurrency/quotes/latest', 'Live USD price + 24h change for SOL and every listed token in a wallet'],
  ['/v2/cryptocurrency/info?address=', 'Maps an SPL token mint address to its CoinMarketCap asset, name and logo'],
  ['/v3/fear-and-greed/latest', 'Current market mood for the FUD Meter gauge'],
  ['/v3/fear-and-greed/historical', '30-day mood line under the gauge'],
  ['/v1/cryptocurrency/categories', 'Finds the “Solana Ecosystem” category id'],
  ['/v1/cryptocurrency/category', 'Every asset in the Solana ecosystem with market cap, price and 24h/7d change (Exposure Map)'],
  ['/v1/cryptocurrency/listings/latest', 'Fallback for the Exposure Map: listings filtered to Solana-platform tokens'],
  ['/v1/global-metrics/quotes/latest', 'Total crypto market cap, volume and BTC dominance'],
];

export function renderHood() {
  const body = $('#hoodBody');
  if (!body) return;
  body.innerHTML = `
    <p class="muted">Qscope calls the CoinMarketCap API from its own server functions, so the key never reaches the browser. These are the real calls made while you used the app, with a trimmed copy of each response.</p>
    <h4>Endpoints used</h4>
    <ul>${ENDPOINTS.map(([e, d]) => `<li><b>${esc(e)}</b><br/><span class="muted">${esc(d)}</span></li>`).join('')}</ul>
    <h4>Live call log ${mode ? `· ${esc(mode)}` : ''}</h4>
    ${calls.length ? calls.map(callHtml).join('') : '<p class="muted">No calls yet. Run a raid or open the FUD Meter.</p>'}`;
}

const callHtml = (c) => `
  <div class="call">
    <div class="h"><span class="s ${c.status >= 400 ? 'e' : ''}">${c.status}</span><span>GET ${esc(c.endpoint)}${Object.keys(c.params || {}).length ? '?' + esc(new URLSearchParams(c.params).toString()) : ''}</span><span class="ms">${c.cached ? 'cache' : c.ms + 'ms'}</span></div>
    <pre>${esc(JSON.stringify(c.sample, null, 2))}</pre>
  </div>`;
