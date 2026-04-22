// app/api/scan/route.js
// Deep scan for a single token — called when user clicks into a token card.
// Fires: overview, security, holders, markets, trades, OHLCV = 6 API calls.

import {
  getTokenOverview,
  getTokenSecurity,
  getTokenHolders,
  getTokenMarkets,
  getRecentTrades,
  getOHLCV,
  getTopTraders,
} from "@/lib/birdeye";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const address = searchParams.get("address");

  if (!address) {
    return Response.json({ error: "address required" }, { status: 400 });
  }

  const [overviewRes, secRes, holdersRes, marketsRes, tradesRes, ohlcvRes, tradersRes] =
    await Promise.allSettled([
      getTokenOverview(address),
      getTokenSecurity(address),
      getTokenHolders(address),
      getTokenMarkets(address),
      getRecentTrades(address),
      getOHLCV(address),
      getTopTraders(address),
    ]);

  const get = (r) => (r.status === "fulfilled" ? r.value : null);

  return Response.json({
    overview: get(overviewRes)?.data ?? null,
    security: get(secRes)?.data ?? null,
    holders: get(holdersRes)?.data?.items ?? [],
    markets: get(marketsRes)?.data?.items ?? [],
    trades: get(tradesRes)?.data?.items ?? [],
    ohlcv: get(ohlcvRes)?.data?.items ?? [],
    topTraders: get(tradersRes)?.data?.items ?? [],
    fetchedAt: Date.now(),
  });
}
