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

// Price SOL plus up to `max` SPL mints, with token profile data for the detail drawer.
// Returns { sol, tokens: { [mint]: {...quote, info} } }
export async function priceHoldings(cmc, mints, max = 10) {
  const out = { sol: null, tokens: {} };

  const [solJson, solInfo] = await Promise.all([
    cmc.get('/v2/cryptocurrency/quotes/latest', { slug: 'solana', convert: 'USD' }),
    cmc.get('/v2/cryptocurrency/info', { slug: 'solana' }, { ttl: 24 * 3600_000 }).catch(() => null),
  ]);
  const solEntry = Object.values(solJson.data || {})[0];
  if (solEntry) out.sol = { ...shape(solEntry), info: profile(Object.values(solInfo?.data || {})[0]) };

  // Resolve mint -> CMC asset through /v2/cryptocurrency/info?address=
  const ids = new Map();
  await Promise.all(
    mints.slice(0, max).map(async (mint) => {
      try {
        const info = await cmc.get('/v2/cryptocurrency/info', { address: mint }, { ttl: 6 * 3600_000 });
        const entry = Object.values(info.data || {})[0];
        if (entry?.id) ids.set(entry.id, { mint, info: profile(entry), logo: entry.logo });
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
    out.tokens[meta.mint] = { ...shape(entry), logo: meta.logo || logoUrl(id), info: meta.info };
  }
  return out;
}

export function shape(entry) {
  const usd = entry.quote?.USD || {};
  return {
    id: entry.id,
    symbol: entry.symbol,
    name: entry.name,
    slug: entry.slug,
    price: usd.price ?? null,
    change1h: usd.percent_change_1h ?? null,
    change24h: usd.percent_change_24h ?? null,
    change7d: usd.percent_change_7d ?? null,
    change30d: usd.percent_change_30d ?? null,
    marketCap: usd.market_cap ?? null,
    volume24h: usd.volume_24h ?? null,
    rank: entry.cmc_rank ?? null,
    logo: logoUrl(entry.id),
  };
}

// The parts of /v2/cryptocurrency/info that the token drawer shows.
function profile(e) {
  if (!e) return null;
  const firstUrl = (k) => (e.urls?.[k] || [])[0] || null;
  return {
    description: e.description ? String(e.description).slice(0, 600) : null,
    category: e.category || null,
    tags: (e.tags || []).slice(0, 8),
    dateAdded: e.date_added || null,
    website: firstUrl('website'),
    twitter: firstUrl('twitter'),
    explorer: (e.urls?.explorer || []).find((u) => /solscan|solana\.fm|explorer\.solana/.test(u)) || firstUrl('explorer'),
    slug: e.slug || null,
  };
}
