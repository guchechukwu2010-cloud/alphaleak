// app/api/alpha/route.js
import {
  getNewListings,
  getTokenSecurity,
  getTokenOverview,
  getPriceHistory,
  getMultiPrice,
  batchProcess,
} from "@/lib/birdeye";
import { calculateScore, scoreGrade } from "@/lib/scorer";
import { calculateRisk } from "@/lib/riskEngine";

export const revalidate = 30;

export async function GET() {
  try {
    const listingRes = await getNewListings(20);
    const tokens = listingRes?.data?.items ?? listingRes?.data ?? [];

    if (!tokens.length) {
      return Response.json({ error: "No tokens returned from Birdeye", tokens: [] }, { status: 200 });
    }

    const slice = tokens.slice(0, 12);
    const addresses = slice.map((t) => t.address).filter(Boolean);

    const multiPriceRes = await getMultiPrice(addresses);
    const prices = multiPriceRes?.data ?? {};

    const results = await batchProcess(
      slice,
      async (token) => {
        const addr = token.address;
        if (!addr) return null;

        const [secRes, overviewRes, historyRes] = await Promise.allSettled([
          getTokenSecurity(addr),
          getTokenOverview(addr),
          getPriceHistory(addr),
        ]);

        const security = secRes.status === "fulfilled" ? secRes.value?.data ?? {} : {};
        const overview = overviewRes.status === "fulfilled" ? overviewRes.value?.data ?? {} : {};
        const history  = historyRes.status === "fulfilled" ? historyRes.value?.data?.items ?? [] : [];

        const livePrice = prices[addr]?.value ?? overview.price ?? token.price ?? null;

        const enriched = {
          ...token,
          price: livePrice,
          liquidity: overview.liquidity ?? token.liquidity ?? 0,
          volume24h: overview.v24hUSD ?? token.volume24h ?? 0,
          priceChange24h: overview.priceChange24hPercent ?? token.priceChange24h ?? 0,
          mc: overview.mc ?? token.mc ?? 0,
          holders: overview.holder ?? token.holders ?? 0,
        };

        const score = calculateScore(enriched, security, overview);
        const { score: riskScore, flags, level } = calculateRisk(enriched, security, overview);
        const grade = scoreGrade(score);

        return {
          address: addr,
          symbol: token.symbol ?? overview.symbol ?? "???",
          name: token.name ?? overview.name ?? "",
          logoURI: overview.logoURI ?? token.logoURI ?? null,
          price: livePrice,
          liquidity: enriched.liquidity,
          volume24h: enriched.volume24h,
          priceChange24h: enriched.priceChange24h,
          mc: enriched.mc,
          holders: enriched.holders,
          createdAt: token.createdAt ?? overview.createdAt ?? null,
          mintAuthority: security.mint_authority ?? null,
          freezeAuthority: security.freeze_authority ?? null,
          isHoneypot: security.is_honeypot ?? false,
          holderConcentration: security.holder_concentration ?? security.top10HolderPercent ?? null,
          ownerPct: security.owner_percentage ?? null,
          score,
          grade: grade.grade,
          gradeLabel: grade.label,
          gradeColor: grade.color,
          riskScore,
          riskLevel: level,
          riskFlags: flags,
          priceHistory: history.slice(-24).map((p) => ({ t: p.unixTime, v: p.value })),
          updatedAt: Date.now(),
        };
      },
      3,
      350
    );

    const tokens_out = results
      .filter((r) => r.status === "fulfilled" && r.value)
      .map((r) => r.value)
      .sort((a, b) => b.score - a.score);

    return Response.json({ tokens: tokens_out, fetchedAt: Date.now() });
  } catch (err) {
    console.error("Alpha API error:", err);
    return Response.json({ error: err.message, tokens: [] }, { status: 500 });
  }
}
