import { createCmc, logoUrl } from '../lib/cmc.js';
import { mockEcosystem } from '../lib/mock.js';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 's-maxage=120, stale-while-revalidate=600' },
  });

// Solana Exposure Map: the Solana ecosystem's top assets by market cap.
// Primary source is CMC's "Solana Ecosystem" category; if that route is unavailable,
// fall back to listings/latest filtered to tokens whose platform is Solana.
export async function GET(request) {
  const limit = Math.min(100, Math.max(10, Number(new URL(request.url).searchParams.get('limit')) || 60));
  if (process.env.QSCOPE_MOCK === '1') return json(mockEcosystem(limit));

  const cmc = createCmc();
  let coins = [];
  let source = '';
  let categoryName = '';

  try {
    const cats = await cmc.get('/v1/cryptocurrency/categories', { limit: 5000 }, { ttl: 24 * 3600_000 });
    const cat = (cats.data || []).find((c) => /^solana ecosystem$/i.test(c.name)) || (cats.data || []).find((c) => /solana/i.test(c.name));
    if (!cat) throw new Error('Solana category not found');
    const res = await cmc.get('/v1/cryptocurrency/category', { id: cat.id, limit: 200, convert: 'USD' }, { ttl: 120_000 });
    categoryName = res.data?.name || cat.name;
    coins = (res.data?.coins || []).map(shape);
    source = 'category';
  } catch {
    try {
      const res = await cmc.get('/v1/cryptocurrency/listings/latest', { limit: 1000, convert: 'USD', aux: 'platform' }, { ttl: 120_000 });
      coins = (res.data || []).filter((c) => c.slug === 'solana' || c.platform?.slug === 'solana').map(shape);
      categoryName = 'Solana tokens (listings/latest, platform = Solana)';
      source = 'listings';
    } catch (e) {
      return json({ ok: false, error: `CoinMarketCap: ${e.message}`, apiLog: cmc.log, cmcMode: cmc.mode }, 502);
    }
  }

  // CMC's category also lists assets that merely have a Solana presence (XRP, DOGE…), whose market cap
  // lives on other chains. Keep SOL and tokens whose platform is Solana, so the total is value on Solana.
  // Stablecoins stay in on purpose: they sit in Ed25519-keyed accounts like everything else.
  coins = coins.filter((c) => c.mcap > 0 && (c.slug === 'solana' || c.platform === 'solana')).sort((a, b) => b.mcap - a.mcap);
  const top = coins.slice(0, limit);

  return json({
    ok: true,
    source,
    categoryName,
    totalMcap: coins.reduce((s, c) => s + c.mcap, 0),
    shownMcap: top.reduce((s, c) => s + c.mcap, 0),
    count: coins.length,
    coins: top,
    cmcMode: cmc.mode,
    apiLog: cmc.log,
  });
}

function shape(c) {
  const q = c.quote?.USD || {};
  return {
    id: c.id,
    symbol: c.symbol,
    name: c.name,
    slug: c.slug,
    price: q.price ?? null,
    mcap: q.market_cap || 0,
    change24h: q.percent_change_24h ?? null,
    change7d: q.percent_change_7d ?? null,
    volume24h: q.volume_24h ?? null,
    platform: c.platform?.slug || null,
    logo: logoUrl(c.id),
  };
}
