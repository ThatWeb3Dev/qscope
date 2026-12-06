// Offline fixtures for local UI work only (QSCOPE_MOCK=1). Never used in production.
const seeded = (str) => {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
};

const TOKENS = [
  { symbol: 'USDC', name: 'USDC', price: 1, id: 3408 },
  { symbol: 'JUP', name: 'Jupiter', price: 0.41, id: 29210 },
  { symbol: 'BONK', name: 'Bonk', price: 0.0000112, id: 23095 },
  { symbol: 'JTO', name: 'Jito', price: 1.32, id: 28541 },
  { symbol: 'WIF', name: 'dogwifhat', price: 0.52, id: 28752 },
  { symbol: 'PYTH', name: 'Pyth Network', price: 0.083, id: 28177 },
];

export function mockScan(parsed, classify) {
  const rnd = seeded(parsed.address);
  const account = { lamports: Math.floor(rnd() * 40e9), owner: '11111111111111111111111111111111', executable: parsed.address.startsWith('Token') };
  const verdict = classify({ onCurve: parsed.onCurve, account });
  const solPrice = 66.74;
  const assets = [
    { mint: 'SOL', symbol: 'SOL', name: 'Solana', amount: account.lamports / 1e9, price: solPrice, change24h: -8.0, cmcId: 5426 },
    ...TOKENS.filter(() => rnd() > 0.35).map((t) => {
      const amount = t.price < 0.001 ? rnd() * 9e7 : rnd() * 2400;
      return { mint: `${t.symbol}mint`, symbol: t.symbol, name: t.name, amount, price: t.price, change24h: rnd() * 16 - 9, cmcId: t.id };
    }),
    { mint: 'Dust111', symbol: 'Dust…', name: 'Unlisted token', amount: 4200, price: null, change24h: null, cmcId: null },
  ].map((a) => ({ ...a, usd: a.price ? a.amount * a.price : 0, logo: a.cmcId ? `https://s2.coinmarketcap.com/static/img/coins/64x64/${a.cmcId}.png` : null }));
  assets.sort((a, b) => b.usd - a.usd);
  return {
    ok: true,
    mock: true,
    address: parsed.address,
    publicKeyHex: parsed.bytesHex,
    onCurve: parsed.onCurve,
    exists: true,
    account,
    sol: account.lamports / 1e9,
    ...verdict,
    assets,
    totalUsd: assets.reduce((s, a) => s + a.usd, 0),
    unpricedCount: 1,
    cmcMode: 'mock',
    apiLog: [
      { endpoint: '/v2/cryptocurrency/quotes/latest', params: { slug: 'solana', convert: 'USD' }, status: 200, ms: 182, cached: false, sample: { data: { 5426: { id: 5426, symbol: 'SOL', quote: { USD: { price: solPrice } } } } } },
      { endpoint: '/v2/cryptocurrency/info', params: { address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' }, status: 200, ms: 141, cached: false, sample: { data: { 3408: { id: 3408, symbol: 'USDC' } } } },
    ],
  };
}

export function mockMarket() {
  const hist = Array.from({ length: 30 }, (_, i) => ({ value: Math.round(52 - i * 1.1 + Math.sin(i / 2) * 6), label: '', t: '' }));
  return {
    ok: true,
    mock: true,
    fearGreed: { value: 19, label: 'Extreme Fear', updated: new Date().toISOString() },
    fearGreedHistory: hist,
    global: { marketCap: 1.92e12, marketCapChange24h: -5.4, volume24h: 1.41e11, btcDominance: 61.2 },
    sol: { price: 66.74, change24h: -8.0, change7d: -17.3, marketCap: 3.6e10, logo: 'https://s2.coinmarketcap.com/static/img/coins/64x64/5426.png' },
    errors: [],
    cmcMode: 'mock',
    apiLog: [{ endpoint: '/v3/fear-and-greed/latest', params: {}, status: 200, ms: 120, cached: false, sample: { data: { value: 19, value_classification: 'Extreme Fear' } } }],
  };
}
