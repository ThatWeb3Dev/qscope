# Qscope

**See Solana through quantum eyes.**

Qscope is a post-quantum scanner for Solana. A Q-Day simulation is the hook that gets people to scan. Paste any address and Qscope plays the quantum attacker: it reads the account from mainnet, checks whether a private key exists behind it, runs an animated Shor's-algorithm attack, and prices the "loot" live with the CoinMarketCap API. Wallets that have no Ed25519 key (programs, PDAs, post-quantum vaults) block the attack.

Every run ends with a share card and a reminder of the real timeline: Solana says assets are safe today against known attacks, and targets post-quantum asset security on mainnet by 31 March 2027.

> Simulation only. Qscope never asks you to connect a wallet or sign anything. No funds move, no keys are computed, and it only reads public on-chain data.

Track: **Data and Visualisation** · Built for the CoinMarketCap "Build with CMC" API Hackathon, Round 2 (#BuildwithCMC)

## What it does

| Tab | What you get |
| --- | --- |
| **Q-Day Sim** | Paste a wallet → target lock → public key extraction → Shor's algorithm on a 260-qubit lattice → key exposed (simulated) → holdings tallied as value at risk, priced by CMC. Every run ends with "Is your wallet ready? Scan + protect". Quantum Points, ranks, raid log, and a 1200×630 share card (Post on X / Copy image / Download). |
| **Scanner** | Full report for any address: exposure ring, Ed25519 curve check, account owner, checklist, value at risk, holdings table with CMC prices and 24h change, and what to do next. |
| **Exposure Map** | Squarified treemap of the whole Solana ecosystem from CMC: tile size = market cap, colour = 24h or 7d change, Top 25/50/100, a toggle to hide SOL and stablecoins, hover details and click-through to CoinMarketCap. Headline shows the total value secured by Ed25519 signatures today. |
| **Roadmap** | Live countdown to 31 Mar 2027, animated explainers (elliptic curve vs hash chain vs lattice), and the dated Solana post-quantum timeline. |
| **FUD Meter** | CMC Fear & Greed gauge with 30-day history, SOL price, market cap, volume and BTC dominance, plus FUD-vs-fact flip cards. |
| **Under the hood** | Drawer listing every CMC call the server made for you, with status, latency and a trimmed copy of the real response. |

## How the quantum verdict works

A Solana address is the raw 32-byte Ed25519 public key. Qscope decodes it and checks whether it is a valid point on the curve (`lib/solana.js`):

- **Exposed**: on the curve and not a program, so a private key exists and its public key is public. Shor's algorithm could recover it on a large enough quantum computer.
- **Shielded**: off the curve (a program-derived address) or an executable program. No private key exists.
- **Protected**: owned by a hash-based signature program listed in `PQ_PROGRAM_IDS` (for example the Winternitz vault, or Solana's recovery-key program once it is on mainnet).

## CoinMarketCap API endpoints used

| Endpoint | Used for | Where |
| --- | --- | --- |
| `GET /v2/cryptocurrency/quotes/latest` | USD price and 24h/7d change for SOL and every listed token in a wallet; SOL tile in the FUD Meter | `lib/cmc.js`, `api/market.js` |
| `GET /v2/cryptocurrency/info?address=` | Maps each SPL token mint address in a wallet to its CMC asset, name and logo | `lib/cmc.js` |
| `GET /v3/fear-and-greed/latest` | FUD Meter gauge | `api/market.js` |
| `GET /v3/fear-and-greed/historical` | 30-day mood line | `api/market.js` |
| `GET /v1/cryptocurrency/categories` | Finds the id of the "Solana Ecosystem" category (cached 24h) | `api/ecosystem.js` |
| `GET /v1/cryptocurrency/category?id=` | Every asset in the Solana ecosystem with price, market cap, 24h/7d change and volume, for the Exposure Map | `api/ecosystem.js` |
| `GET /v1/cryptocurrency/listings/latest` | Fallback for the Exposure Map, filtered to Solana-platform tokens | `api/ecosystem.js` |
| `GET /v1/global-metrics/quotes/latest` | Total market cap, 24h change, volume, BTC dominance | `api/market.js` |

All calls run in Vercel server functions, so the key never reaches the browser.

### Evidence of a real call

Code (`lib/cmc.js`):

```js
const solJson = await cmc.get('/v2/cryptocurrency/quotes/latest', { slug: 'solana', convert: 'USD' });
```

Response shape (trimmed, as shown in the in-app "Under the hood" drawer):

```json
{
  "status": { "error_code": 0, "credit_count": 1 },
  "data": {
    "5426": {
      "id": 5426, "symbol": "SOL", "name": "Solana",
      "quote": { "USD": { "price": 66.74, "percent_change_24h": -8.0 } }
    }
  }
}
```

Open the deployed app, run a raid, then click **⚙ Under the hood** to see the live calls and responses for your session.

## What the API made possible, and where it got in the way

- **Made possible:** `info?address=` turns raw SPL mint addresses from the chain into named, priced assets with logos, so a wallet becomes a "loot" number in one round trip. Fear & Greed plus global metrics gave the FUD Meter real context instead of a static page.
- **Got in the way:** `info` takes one contract address per call, so pricing a wallet with many tokens takes several calls (Qscope caps it at 8 mints, runs them in parallel and caches for 6 hours). Most long-tail memecoins aren't listed, so they show up as unpriced.

## Run it

```bash
npm install
cp .env.example .env      # add CMC_API_KEY and, ideally, a Helius/QuickNode SOLANA_RPC_URL
npm run dev               # http://localhost:3000
npm run dev:mock          # offline UI work with fixture data
```

Without `CMC_API_KEY` the app falls back to CoinMarketCap's Keyless trial routes.

## Deploy (Vercel)

1. Import the repo in Vercel (framework preset: Other). No build step.
2. Environment variables: `CMC_API_KEY`, `SOLANA_RPC_URL`, optional `PQ_PROGRAM_IDS`.
3. Deploy. Static files are served from `public/`, functions from `api/`.

## Project layout

```
api/scan.js      chain read + verdict + CMC pricing
api/market.js    Fear & Greed, global metrics, SOL quote
api/ecosystem.js Solana ecosystem treemap data (category, listings fallback)
lib/solana.js    RPC, Ed25519 on-curve check, classification
lib/cmc.js       CMC client (pro / keyless), call log, holdings pricing
public/          static app (no framework): reactor.js draws the attack, card.js the share card
```

## Sources

- Solana Foundation, "Solana Is Going Post-Quantum" (3 Dec 2026): https://solana.com/news/solana-is-going-post-quantum
- Decrypt on the Solana Winternitz Vault: https://decrypt.co/299511/solana-quantum-resistant-what-mean
- Roetteler et al. (2017), qubit estimates for elliptic-curve discrete logs

## License

MIT
