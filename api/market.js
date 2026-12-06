import { createCmc, logoUrl } from '../lib/cmc.js';
import { mockMarket } from '../lib/mock.js';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 's-maxage=60, stale-while-revalidate=300' },
  });

// Market mood for the FUD Meter: Fear & Greed (latest + 30 days), global metrics and SOL.
export async function GET() {
  if (process.env.QSCOPE_MOCK === '1') return json(mockMarket());

  const cmc = createCmc();
  const settle = (p) => p.then((v) => ({ ok: true, v })).catch((e) => ({ ok: false, e: e.message }));

  const [fg, fgHist, global, sol, cmc100] = await Promise.all([
    settle(cmc.get('/v3/fear-and-greed/latest')),
    settle(cmc.get('/v3/fear-and-greed/historical', { limit: 30 })),
    settle(cmc.get('/v1/global-metrics/quotes/latest', { convert: 'USD' })),
    settle(cmc.get('/v2/cryptocurrency/quotes/latest', { slug: 'solana', convert: 'USD' })),
    settle(cmc.get('/v3/index/cmc100-latest')),
  ]);
  const idx = cmc100.ok ? cmc100.v.data : null;

  const solEntry = sol.ok ? Object.values(sol.v.data || {})[0] : null;
  const g = global.ok ? global.v.data?.quote?.USD : null;

  return json({
    ok: fg.ok || global.ok || sol.ok,
    fearGreed: fg.ok
      ? { value: Number(fg.v.data?.value), label: fg.v.data?.value_classification, updated: fg.v.data?.update_time }
      : null,
    fearGreedHistory: fgHist.ok
      ? (fgHist.v.data || []).map((d) => ({ value: Number(d.value), label: d.value_classification, t: d.timestamp })).reverse()
      : [],
    global: g
      ? {
          marketCap: g.total_market_cap,
          marketCapChange24h: g.total_market_cap_yesterday_percentage_change,
          volume24h: g.total_volume_24h,
          btcDominance: global.v.data?.btc_dominance,
          ethDominance: global.v.data?.eth_dominance,
          activeCryptos: global.v.data?.active_cryptocurrencies,
        }
      : null,
    sol: solEntry
      ? {
          price: solEntry.quote?.USD?.price,
          change24h: solEntry.quote?.USD?.percent_change_24h,
          change1h: solEntry.quote?.USD?.percent_change_1h,
          change7d: solEntry.quote?.USD?.percent_change_7d,
          change30d: solEntry.quote?.USD?.percent_change_30d,
          change90d: solEntry.quote?.USD?.percent_change_90d,
          volume24h: solEntry.quote?.USD?.volume_24h,
          rank: solEntry.cmc_rank,
          marketCap: solEntry.quote?.USD?.market_cap,
          logo: logoUrl(solEntry.id),
        }
      : null,
    cmc100: idx && idx.value != null ? { value: Number(idx.value), change24h: idx.value_24h_percentage_change ?? null } : null,
    errors: [fg, fgHist, global, sol].filter((r) => !r.ok).map((r) => r.e),
    cmcMode: cmc.mode,
    apiLog: cmc.log,
  });
}
