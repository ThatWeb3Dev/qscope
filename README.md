# Qscope

**Post-quantum scanner for Solana.** Live at https://qscope.site · X: [@QscopeScan](https://x.com/QscopeScan)

 Paste any Solana address and Qscope tells you whether a future quantum computer could reach it, what is at stake (priced live by the CoinMarketCap API), and where Solana's post-quantum upgrade stands.

Read-only: Qscope never asks you to connect a wallet or sign anything.

Track: **Data and Visualisation** · Built for the CoinMarketCap "Build with CMC" API Hackathon, Round 2 · #BuildwithCMC

## The problem

A Solana address is the raw Ed25519 public key. A large enough quantum computer running Shor's algorithm could derive the private key from it. No such machine exists today, and the Solana Foundation has dated targets for the fix (post-quantum asset security on mainnet by 31 March 2027, post-quantum consensus by end of 2027). Holders have no simple way to see which of their accounts are exposed, how much value sits behind them, and what to do and when. Meanwhile "quantum" headlines feed FUD.

## What Qscope does

| View | What you get |
| --- | --- |
| **Scanner** (home) | Verdict for any address (Ed25519 wallet, PDA, program, or post-quantum vault), a 3-step post-quantum readiness score, value at risk in your currency, holdings with 1h/24h/7d/30d changes, a token panel with the CoinMarketCap profile (description, tags, links), portfolio composition by CMC tags, a key-anatomy diagram, and clear next steps. Shareable link (`/?a=<address>`) and a downloadable report image. |
| **Ecosystem** | Treemap of CoinMarketCap's Solana Ecosystem category (size = market cap, shade = 24h or 7d change), Top 25/50/100, hide SOL and stablecoins, top gainers, top losers and most traded. |
| **Market** | Fear & Greed with a 30-day line, SOL performance (1h to 90d), global market cap, volume, BTC/ETH dominance, CMC100 index, and claim-vs-fact cards on quantum risk. |
| **Roadmap** | Countdown to 31 March 2027, engraved explainers (elliptic curve vs hash chain vs lattice), and the dated Solana post-quantum timeline. |

Every price can be shown in USD, INR, EUR, GBP, JPY, AED or SGD. Light and dark themes; calm palette with no moving backgrounds.

## How the verdict works

`lib/solana.js` decodes the address to 32 bytes and checks whether it is a valid point on the Ed25519 curve, then reads the account owner from Solana RPC:

- **Exposed**: on the curve and not a program, so a private key exists and its public key is public.
- **No private key**: off the curve (a program-derived address) or an executable program.
- **Quantum protected**: owned by a hash-based signature program listed in `PQ_PROGRAM_IDS` (for example a Winternitz vault, or Solana's recovery-key program once it is on mainnet).

## CoinMarketCap API endpoints used

| Endpoint | Used for | Code |
| --- | --- | --- |
| `GET /v2/cryptocurrency/quotes/latest` | Price and 1h/24h/7d/30d change for SOL and every listed token in a scanned account; SOL performance | `lib/cmc.js`, `api/market.js` |
| `GET /v2/cryptocurrency/info` (`address=`, `slug=`) | Maps SPL mint addresses to CMC assets; description, tags, links, logo for the token panel and composition | `lib/cmc.js` |
| `GET /v2/tools/price-conversion` | USD to INR/EUR/GBP/JPY/AED/SGD for the currency switch | `api/convert.js` |
| `GET /v1/cryptocurrency/categories` | Finds the "Solana Ecosystem" category | `api/ecosystem.js` |
| `GET /v1/cryptocurrency/category` | Every Solana ecosystem asset for the treemap and movers | `api/ecosystem.js` |
| `GET /v1/cryptocurrency/listings/latest` | Fallback for the ecosystem view (Solana-platform tokens) | `api/ecosystem.js` |
| `GET /v3/fear-and-greed/latest` | Market mood gauge | `api/market.js` |
| `GET /v3/fear-and-greed/historical` | 30-day mood line | `api/market.js` |
| `GET /v1/global-metrics/quotes/latest` | Market cap, volume, BTC/ETH dominance | `api/market.js` |
| `GET /v3/index/cmc100-latest` | CMC100 index tile | `api/market.js` |

All calls run in Vercel server functions, so the key never reaches the browser. The **API calls** button in the footer lists every call made for your session with status, latency and a trimmed copy of the real response.

### Evidence of a real call

```js
// lib/cmc.js
const solJson = await cmc.get('/v2/cryptocurrency/quotes/latest', { slug: 'solana', convert: 'USD' });
```

```json
{
  "status": { "error_code": 0, "credit_count": 1 },
  "data": { "5426": { "id": 5426, "symbol": "SOL", "quote": { "USD": { "price": 66.74, "percent_change_24h": -8.0 } } } }
}
```

## What the API made possible, and where it got in the way

- **Made possible:** `info?address=` turns raw SPL mint addresses read from the chain into named, tagged, priced assets, so a wallet becomes a value-at-risk number with a composition breakdown. The category endpoint gave a complete Solana ecosystem map in one call, and price-conversion made the app usable in local currencies.
- **Got in the way:** `info` takes one contract address per call, so pricing a wallet with many tokens needs several calls (Qscope caps it at 10 mints, runs them in parallel and caches profiles for 6 hours). Long-tail memecoins are often unlisted and show without value.

## Tech stack

Plain HTML, CSS and JavaScript modules (no framework), Vercel serverless functions, `@noble/curves` for the Ed25519 on-curve check, Solana JSON-RPC, CoinMarketCap API. Fonts: Geist and Geist Mono (OFL, self-hosted).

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
3. Deploy. Static files come from `public/`, functions from `api/`.

## Project layout

```
api/scan.js        chain read + verdict + CMC pricing and token profiles
api/ecosystem.js   Solana ecosystem (category, listings fallback)
api/market.js      Fear & Greed, global metrics, SOL performance, CMC100
api/convert.js     currency conversion
lib/solana.js      RPC, Ed25519 on-curve check, classification
lib/cmc.js         CMC client (pro / keyless), call log, holdings pricing
public/js/         scanner, ecosystem, market, roadmap views; halftone hero
```

## Sources

- Solana Foundation, "Solana Is Going Post-Quantum" (3 Dec 2026): https://solana.com/news/solana-is-going-post-quantum
- Decrypt on the Solana Winternitz Vault: https://decrypt.co/299511/solana-quantum-resistant-what-mean

## License

MIT
