import { createCmc } from '../lib/cmc.js';

const ALLOWED = ['USD', 'INR', 'EUR', 'GBP', 'JPY', 'AED', 'SGD'];
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 's-maxage=600, stale-while-revalidate=3600' } });

// USD → fiat rate for showing value at risk in the reader's currency.
export async function GET(request) {
  const to = (new URL(request.url).searchParams.get('to') || 'USD').toUpperCase();
  if (!ALLOWED.includes(to)) return json({ ok: false, error: `Supported: ${ALLOWED.join(', ')}` }, 400);
  if (to === 'USD') return json({ ok: true, to, rate: 1 });
  if (process.env.QSCOPE_MOCK === '1') return json({ ok: true, to, rate: { INR: 84.6, EUR: 0.93, GBP: 0.79, JPY: 151.2, AED: 3.67, SGD: 1.34 }[to], mock: true, cmcMode: 'mock' });

  const cmc = createCmc();
  try {
    const r = await cmc.get('/v2/tools/price-conversion', { amount: 1, symbol: 'USD', convert: to }, { ttl: 600_000 });
    const d = Array.isArray(r.data) ? r.data[0] : r.data;
    const rate = d?.quote?.[to]?.price;
    if (!rate) throw new Error('no rate in response');
    return json({ ok: true, to, rate, cmcMode: cmc.mode, apiLog: cmc.log });
  } catch (e) {
    return json({ ok: false, error: `CoinMarketCap: ${e.message}`, cmcMode: cmc.mode, apiLog: cmc.log }, 502);
  }
}
