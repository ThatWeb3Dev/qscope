import { scanAddress, parseAddress, classify } from '../lib/solana.js';
import { createCmc, priceHoldings } from '../lib/cmc.js';
import { mockScan } from '../lib/mock.js';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

export async function GET(request) {
  const address = new URL(request.url).searchParams.get('address') || '';

  if (process.env.QSCOPE_MOCK === '1') {
    const parsed = parseAddress(address);
    if (!parsed.ok) return json({ ok: false, error: parsed.reason }, 400);
    return json(mockScan(parsed, classify));
  }

  let scan;
  try {
    scan = await scanAddress(address);
  } catch (e) {
    return json({ ok: false, error: `Could not read the chain: ${e.message}` }, 502);
  }
  if (!scan.ok) return json(scan, 400);

  const cmc = createCmc();
  let prices = { sol: null, tokens: {} };
  let priceError = null;
  try {
    // NFTs (decimals 0) are skipped; fungible tokens are priced, largest balances first.
    const mints = scan.holdings.filter((h) => h.decimals > 0).map((h) => h.mint);
    prices = await priceHoldings(cmc, mints);
  } catch (e) {
    priceError = e.message;
  }

  const assets = [];
  const row = (base, p) => ({
    ...base,
    price: p?.price ?? null,
    change1h: p?.change1h ?? null,
    change24h: p?.change24h ?? null,
    change7d: p?.change7d ?? null,
    change30d: p?.change30d ?? null,
    marketCap: p?.marketCap ?? null,
    rank: p?.rank ?? null,
    usd: p?.price ? base.amount * p.price : 0,
    logo: p?.logo ?? null,
    cmcId: p?.id ?? null,
    slug: p?.slug ?? null,
    info: p?.info ?? null,
  });
  if (scan.sol > 0) assets.push(row({ mint: 'SOL', symbol: 'SOL', name: 'Solana', amount: scan.sol }, prices.sol));
  for (const h of scan.holdings) {
    const p = prices.tokens[h.mint];
    assets.push(row({ mint: h.mint, symbol: p?.symbol || shortMint(h.mint), name: p?.name || 'Unlisted token', amount: h.amount, nft: h.decimals === 0 }, p));
  }
  assets.sort((a, b) => b.usd - a.usd);

  return json({
    ...scan,
    holdings: undefined,
    assets,
    totalUsd: assets.reduce((s, a) => s + a.usd, 0),
    unpricedCount: assets.filter((a) => a.price == null).length,
    priceError,
    cmcMode: cmc.mode,
    apiLog: cmc.log,
  });
}

const shortMint = (m) => `${m.slice(0, 4)}…`;
