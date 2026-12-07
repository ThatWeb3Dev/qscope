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
    { mint: 'SOL', symbol: 'SOL', name: 'Solana', amount: account.lamports / 1e9, price: solPrice, change1h: -0.4, change24h: -8.0, change7d: -17.3, change30d: -31.2, cmcId: 5426, slug: 'solana', info: { description: 'Solana is a high-performance blockchain.', category: 'coin', tags: ['layer-1', 'smart-contracts'], dateAdded: '2020-04-10T00:00:00.000Z', website: 'https://solana.com', twitter: 'https://x.com/solana', explorer: 'https://solscan.io', slug: 'solana' } },
    ...TOKENS.filter(() => rnd() > 0.35).map((t) => {
      const amount = t.price < 0.001 ? rnd() * 9e7 : rnd() * 2400;
      return { mint: `${t.symbol}mint`, symbol: t.symbol, name: t.name, amount, price: t.price, change1h: rnd() * 2 - 1, change24h: rnd() * 16 - 9, change7d: rnd() * 30 - 18, change30d: rnd() * 50 - 30, cmcId: t.id, slug: t.name.toLowerCase(), info: { description: `${t.name} is a token in the Solana ecosystem.`, category: 'token', tags: t.symbol === 'USDC' ? ['stablecoin', 'usd-stablecoin'] : t.symbol === 'BONK' || t.symbol === 'WIF' ? ['memes', 'solana-ecosystem'] : ['defi', 'solana-ecosystem'], dateAdded: '2023-01-01T00:00:00.000Z', website: 'https://example.com', twitter: null, explorer: null, slug: t.name.toLowerCase() } };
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
    global: { marketCap: 1.92e12, marketCapChange24h: -5.4, volume24h: 1.41e11, btcDominance: 61.2, ethDominance: 11.8, activeCryptos: 9842 },
    cmc100: { value: 141.2, change24h: -4.7 },
    sol: { price: 66.74, change1h: -0.4, change24h: -8.0, change7d: -17.3, change30d: -31.2, change90d: -44.8, volume24h: 4.2e9, rank: 7, marketCap: 3.6e10, logo: 'https://s2.coinmarketcap.com/static/img/coins/64x64/5426.png' },
    errors: [],
    cmcMode: 'mock',
    apiLog: [{ endpoint: '/v3/fear-and-greed/latest', params: {}, status: 200, ms: 120, cached: false, sample: { data: { value: 19, value_classification: 'Extreme Fear' } } }],
  };
}

export function mockEcosystem(limit = 60) {
  const base = [
    ['SOL', 'Solana', 5426, 3.6e10, -8], ['USDC', 'USDC', 3408, 9.1e9, 0.01], ['USDT', 'Tether', 825, 2.4e9, 0], ['JUP', 'Jupiter', 29210, 1.2e9, -6.2],
    ['BONK', 'Bonk', 23095, 8.4e8, -11.4], ['RAY', 'Raydium', 8526, 7.9e8, -9.1], ['WIF', 'dogwifhat', 28752, 5.2e8, -13.8], ['JTO', 'Jito', 28541, 4.8e8, -4.4],
    ['PYTH', 'Pyth Network', 28177, 4.1e8, -7.2], ['RENDER', 'Render', 5690, 3.9e8, 2.1], ['HNT', 'Helium', 5665, 3.3e8, 1.4], ['JITOSOL', 'Jito Staked SOL', 28541, 3.1e8, -7.9],
    ['MSOL', 'Marinade SOL', 11461, 2.2e8, -8.1], ['POPCAT', 'Popcat', 28782, 1.6e8, -15.2], ['ORCA', 'Orca', 11165, 1.2e8, -3.3], ['DRIFT', 'Drift', 31278, 1.0e8, 4.6],
  ];
  const rnd = (i) => ((Math.sin(i * 91.7) + 1) / 2);
  const coins = [];
  for (let i = 0; i < limit; i++) {
    const b = base[i];
    if (b) coins.push({ platform: 'solana', id: b[2], symbol: b[0], name: b[1], slug: b[1].toLowerCase(), price: 1, mcap: b[3], change24h: b[4], change7d: b[4] * 2, volume24h: b[3] / 10, logo: `https://s2.coinmarketcap.com/static/img/coins/64x64/${b[2]}.png` });
    else coins.push({ platform: 'solana', id: 90000 + i, symbol: `TKN${i}`, name: `Token ${i}`, slug: `token-${i}`, price: 0.1, mcap: 9e7 / Math.pow(1.08, i - 16), change24h: rnd(i) * 30 - 18, change7d: 0, volume24h: 1e6, logo: null });
  }
  return { ok: true, mock: true, source: 'category', categoryName: 'Solana Ecosystem', totalMcap: coins.reduce((s, c) => s + c.mcap, 0) * 1.08, shownMcap: coins.reduce((s, c) => s + c.mcap, 0), count: 412, coins, cmcMode: 'mock',
    apiLog: [{ endpoint: '/v1/cryptocurrency/category', params: { id: '…', limit: 200 }, status: 200, ms: 210, cached: false, sample: { data: { name: 'Solana Ecosystem', num_tokens: 412, coins: ['…'] } } }] };
}
