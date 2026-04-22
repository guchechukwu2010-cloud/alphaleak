# 🔍 AlphaLeak — Onchain Alpha Scanner

> Real-time Solana token discovery, safety scoring, and risk analysis.  
> Powered by [Birdeye Data API](https://bds.birdeye.so).

![AlphaLeak Screenshot](./public/screenshot.png)

## What It Does

**AlphaLeak** combines new token discovery with deep security analysis to surface the highest-potential, lowest-risk Solana tokens in real time.

### Features

| Feature | Details |
|---|---|
| 🆕 New Listings Feed | Live new token discoveries via `/v2/tokens/new_listing` |
| 🔥 Trending Feed | Real-time momentum tokens via `/defi/token_trending` |
| 🔐 Security Scoring | Honeypot, mint/freeze authority, holder concentration |
| 📊 Alpha Score (0–100) | Composite signal: liquidity + volume + price action + safety |
| ⚠️ Risk Engine | Multi-factor risk with flag breakdown (CRITICAL/HIGH/MEDIUM/LOW) |
| 📈 Price Sparklines | 4-hour mini chart for each token |
| 🔎 Deep Scan Modal | Click any token for full holder list, markets, OHLCV, top traders |
| ♻️ Auto-refresh | Polling every 30 seconds — always live |
| 🗂️ Filter & Sort | Filter by safe/alpha, sort by score/risk/volume/change |

## Birdeye API Endpoints Used

| Endpoint | Purpose | Call Count |
|---|---|---|
| `GET /v2/tokens/new_listing` | Discover new tokens | 1 per refresh |
| `GET /defi/token_trending` | Trending tokens by rank | 1 per refresh |
| `GET /defi/multi_price` | Batch live prices | 1 per refresh |
| `GET /defi/token_security` | Security analysis per token | ~15–30 per refresh |
| `GET /defi/token_overview` | Price, volume, MC, holders | ~15–30 per refresh |
| `GET /defi/history_price` | Sparkline price history | ~15 per refresh |
| `GET /defi/token_overview` | Deep scan detail | 1 per click |
| `GET /v1/token/holder` | Holder list | 1 per click |
| `GET /defi/v2/markets` | DEX markets | 1 per click |
| `GET /defi/txs/token` | Recent swaps | 1 per click |
| `GET /defi/ohlcv` | 1H OHLCV candles | 1 per click |
| `GET /defi/v2/tokens/top_traders` | Top trader wallets | 1 per click |

**Typical API call count per 30-second cycle:** 47–63 calls.

## Alpha Score Breakdown

| Component | Weight | Signal |
|---|---|---|
| Liquidity Depth | 0–20 | >$500K = max |
| Volume Momentum | 0–20 | >$1M 24h = max |
| Price Action | 0–15 | >100% 24h gain |
| Safety Signals | 0–25 | No honeypot, mint/freeze renounced, low owner % |
| Holder Distribution | 0–10 | Top holders < 20% |
| Market Cap Tier | 0–10 | Nano cap (<$1M) = highest potential |

Grades: **S** (80+) · **A** (65+) · **B** (50+) · **C** (35+) · **D** (<35)

## Risk Engine Flags

- 🍯 **Honeypot Detected** (+50 risk)
- 🔑 **Mint Authority Active** (+20 risk)
- 🧊 **Freeze Authority Active** (+15 risk)
- 👥 **Holder Concentration** (+10–20 risk)
- 💧 **Low Liquidity** (+10–20 risk)
- 📉 **Extreme Volatility** (+10 risk)
- 🆕 **Very New (<2h)** (+5 risk)

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: JavaScript (ESM)
- **Data**: Birdeye Data API
- **Deployment**: Vercel (one-click)

## Setup

```bash
# Clone
git clone https://github.com/yourusername/alphaleak
cd alphaleak

# Install
npm install

# Configure
cp .env.example .env.local
# Add your key: BIRDEYE_API_KEY=your_key_here

# Dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Deploy to Vercel

```bash
npx vercel
# Set BIRDEYE_API_KEY in Vercel env vars
```

## Environment Variables

| Variable | Description |
|---|---|
| `BIRDEYE_API_KEY` | Your Birdeye Data API key from [bds.birdeye.so](https://bds.birdeye.so) |

## Project Structure

```
alphaleak/
├── app/
│   ├── api/
│   │   ├── alpha/route.js      # New listings endpoint
│   │   ├── trending/route.js   # Trending tokens endpoint
│   │   └── scan/route.js       # Deep scan endpoint
│   ├── page.js                 # Main UI
│   ├── layout.js
│   └── globals.css
├── lib/
│   ├── birdeye.js              # API client (all endpoints)
│   ├── scorer.js               # Alpha scoring engine
│   ├── riskEngine.js           # Risk analysis engine
│   └── format.js               # Number formatters
└── README.md
```

---

Built for [Birdeye Data BIP Competition](https://bds.birdeye.so) · Sprint 1 · April 2026
