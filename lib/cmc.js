// CoinMarketCap API client.
// Uses the Pro API when CMC_API_KEY is set, otherwise the Keyless trial base URL
// (same routes, no header) so the project runs out of the box.

const PRO_BASE = 'https://pro-api.coinmarketcap.com';
const KEYLESS_BASE = 'https://pro-api.coinmarketcap.com/trial-pro-api';

const cache = new Map(); // url -> { at, json }
const TTL_MS = 60_000;

export function createCmc() {
  const key = process.env.CMC_API_KEY;
  const base = key ? PRO_BASE : KEYLESS_BASE;
  const log = []; // every real call made while serving this request, shown in the "Under the hood" drawer

  async function get(path, params = {}, { ttl = TTL_MS } = {}) {
    const qs = new URLSearchParams(params).toString();
    const url = `${base}${path}${qs ? `?${qs}` : ''}`;
    const hit = cache.get(url);
    if (hit && Date.now() - hit.at < ttl) {
      log.push({ endpoint: path, params, status: 200, ms: 0, cached: true, sample: trim(hit.json) });
      return hit.json;
    }
    const t0 = Date.now();
    const res = await fetch(url, {
      headers: { Accept: 'application/json', ...(key ? { 'X-CMC_PRO_API_KEY': key } : {}) },
    });
    const json = await res.json().catch(() => ({}));
    log.push({ endpoint: path, params, status: res.status, ms: Date.now() - t0, cached: false, sample: trim(json) });
    if (!res.ok) {
      const msg = json?.status?.error_message || `CMC ${path} returned ${res.status}`;
      throw Object.assign(new Error(msg), { status: res.status });
    }
    cache.set(url, { at: Date.now(), json });
    return json;
  }

  return { get, log, mode: key ? 'pro' : 'keyless' };
}

// Keep the proof sample readable: first 2 entries of any array/object map, cut long strings.
function trim(value, depth = 0) {
  if (depth > 4) return '…';
  if (Array.isArray(value)) return value.slice(0, 2).map((v) => trim(v, depth + 1));
  if (value && typeof value === 'object') {
    const out = {};
    const entries = Object.entries(value);
    const limit = depth === 1 ? 2 : 12;
    for (const [k, v] of entries.slice(0, limit)) out[k] = trim(v, depth + 1);
    if (entries.length > limit) out['…'] = `${entries.length - limit} more`;
    return out;
  }
  if (typeof value === 'string' && value.length > 120) return value.slice(0, 120) + '…';
  return value;
}

export const logoUrl = (id) => `https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`;

// Price SOL plus up to `max` SPL mints. Returns { sol, tokens: { [mint]: {id,symbol,name,price,change24h,logo} } }
export async function priceHoldings(cmc, mints, max = 8) {
  const out = { sol: null, tokens: {} };

  const solJson = await cmc.get('/v2/cryptocurrency/quotes/latest', { slug: 'solana', convert: 'USD' });
  const solEntry = Object.values(solJson.data || {})[0];
  if (solEntry) out.sol = shape(solEntry);

  // Resolve mint -> CMC id through /v2/cryptocurrency/info?address=
  const ids = new Map();
  await Promise.all(
    mints.slice(0, max).map(async (mint) => {
      try {
        const info = await cmc.get('/v2/cryptocurrency/info', { address: mint }, { ttl: 6 * 3600_000 });
        const entry = Object.values(info.data || {})[0];
        if (entry?.id) ids.set(entry.id, { mint, name: entry.name, symbol: entry.symbol, logo: entry.logo });
      } catch {
        // Not listed on CMC (most memecoins and dust). It simply gets no USD value.
      }
    }),
  );
  if (!ids.size) return out;

  const q = await cmc.get('/v2/cryptocurrency/quotes/latest', { id: [...ids.keys()].join(','), convert: 'USD' });
  for (const [id, meta] of ids) {
    const entry = q.data?.[id];
    if (!entry) continue;
    out.tokens[meta.mint] = { ...shape(entry), logo: meta.logo || logoUrl(id) };
  }
  return out;
}

function shape(entry) {
  const usd = entry.quote?.USD || {};
  return {
    id: entry.id,
    symbol: entry.symbol,
    name: entry.name,
    price: usd.price ?? null,
    change24h: usd.percent_change_24h ?? null,
    logo: logoUrl(entry.id),
  };
}
