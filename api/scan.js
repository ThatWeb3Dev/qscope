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
  if (scan.sol > 0) {
    const p = prices.sol;
    assets.push({
      mint: 'SOL',
      symbol: 'SOL',
      name: 'Solana',
      amount: scan.sol,
      price: p?.price ?? null,
      change24h: p?.change24h ?? null,
      usd: p?.price ? scan.sol * p.price : 0,
      logo: p?.logo ?? null,
      cmcId: p?.id ?? null,
    });
  }
  for (const h of scan.holdings) {
    const p = prices.tokens[h.mint];
    assets.push({
      mint: h.mint,
      symbol: p?.symbol || shortMint(h.mint),
      name: p?.name || 'Unlisted token',
      amount: h.amount,
      price: p?.price ?? null,
      change24h: p?.change24h ?? null,
      usd: p?.price ? h.amount * p.price : 0,
      logo: p?.logo ?? null,
      cmcId: p?.id ?? null,
    });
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
