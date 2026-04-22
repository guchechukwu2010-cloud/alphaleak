// lib/birdeye.js
// Birdeye Data API client with rate-limit protection

const BASE = "https://public-api.birdeye.so";

const delay = (ms) => new Promise((res) => setTimeout(res, ms));

export async function fetchBirdeye(endpoint, options = {}) {
  const { chain = "solana", timeout = 10000 } = options;
  const apiKey = process.env.BIRDEYE_API_KEY;

  if (!apiKey) {
    console.error("BIRDEYE_API_KEY is not set in .env.local");
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(`${BASE}${endpoint}`, {
      headers: {
        "X-API-KEY": apiKey,
        "x-chain": chain,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (res.status === 401) {
      console.error("401 Unauthorized - check your BIRDEYE_API_KEY in .env.local");
      return null;
    }
    if (res.status === 429) {
      console.warn(`429 Rate limited on ${endpoint} - backing off`);
      return null;
    }
    if (!res.ok) {
      console.error(`Birdeye API error: ${res.status} for ${endpoint}`);
      return null;
    }

    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      console.error(`Non-JSON response for ${endpoint}:`, text.slice(0, 100));
      return null;
    }
  } catch (err) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      console.error(`Timeout for ${endpoint}`);
    } else {
      console.error(`Birdeye fetch failed for ${endpoint}:`, err.message);
    }
    return null;
  }
}

export async function batchProcess(items, fn, batchSize = 3, delayMs = 300) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(batch.map(fn));
    results.push(...batchResults);
    if (i + batchSize < items.length) {
      await delay(delayMs);
    }
  }
  return results;
}

export const getNewListings = (limit = 20) =>
  fetchBirdeye(`/v2/tokens/new_listing?limit=${limit}&sort_by=created_time&sort_type=desc`);

export const getTrendingTokens = (limit = 20) =>
  fetchBirdeye(`/defi/token_trending?sort_by=rank&sort_type=asc&offset=0&limit=${limit}`);

export const getTopTraders = (address) =>
  fetchBirdeye(`/defi/v2/tokens/top_traders?address=${address}&time_frame=24h&sort_type=desc&sort_by=volume&offset=0&limit=10`);

export const getTokenOverview = (address) =>
  fetchBirdeye(`/defi/token_overview?address=${address}`);

export const getTokenSecurity = (address) =>
  fetchBirdeye(`/defi/token_security?address=${address}`);

export const getTokenMetadata = (address) =>
  fetchBirdeye(`/defi/v3/token/meta-data/single?address=${address}`);

export const getTokenHolders = (address) =>
  fetchBirdeye(`/v1/token/holder?address=${address}&offset=0&limit=20`);

export const getOHLCV = (address) => {
  const to = Math.floor(Date.now() / 1000);
  const from = to - 86400;
  return fetchBirdeye(`/defi/ohlcv?address=${address}&type=1H&time_from=${from}&time_to=${to}`);
};

export const getRecentTrades = (address) =>
  fetchBirdeye(`/defi/txs/token?address=${address}&tx_type=swap&offset=0&limit=20&sort_type=desc`);

export const getPriceHistory = (address) => {
  const to = Math.floor(Date.now() / 1000);
  const from = to - 14400;
  return fetchBirdeye(`/defi/history_price?address=${address}&address_type=token&type=15m&time_from=${from}&time_to=${to}`);
};

export const getTokenMarkets = (address) =>
  fetchBirdeye(`/defi/v2/markets?address=${address}&sort_by=liquidity&sort_type=desc&offset=0&limit=5`);

export const getMultiPrice = (addresses) => {
  const list = addresses.slice(0, 100).join(",");
  return fetchBirdeye(`/defi/multi_price?list_address=${list}`);
};

export const getWalletPortfolio = (walletAddress) =>
  fetchBirdeye(`/v1/wallet/token_list?wallet=${walletAddress}`);
