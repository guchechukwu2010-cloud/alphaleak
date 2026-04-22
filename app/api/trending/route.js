// app/api/trending/route.js
import {
  getTrendingTokens,
  getTokenSecurity,
  getTokenOverview,
  getMultiPrice,
  batchProcess,
} from "@/lib/birdeye";
import { calculateScore, scoreGrade } from "@/lib/scorer";
import { calculateRisk } from "@/lib/riskEngine";

export const revalidate = 30;

export async function GET() {
  try {
    const trendRes = await getTrendingTokens(15);
    const tokens = trendRes?.data?.tokens ?? trendRes?.data ?? [];

    if (!tokens.length) {
      return Response.json({ tokens: [] });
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

        const [secRes, overviewRes] = await Promise.allSettled([
          getTokenSecurity(addr),
          getTokenOverview(addr),
        ]);

        const security = secRes.status === "fulfilled" ? secRes.value?.data ?? {} : {};
        const overview = overviewRes.status === "fulfilled" ? overviewRes.value?.data ?? {} : {};
        const livePrice = prices[addr]?.value ?? overview.price ?? token.price ?? null;

        const merged = {
          ...token,
          price: livePrice,
          liquidity: overview.liquidity ?? token.liquidity ?? 0,
          volume24h: overview.v24hUSD ?? token.volume24h ?? 0,
          priceChange24h: overview.priceChange24hPercent ?? token.priceChange24h ?? 0,
          mc: overview.mc ?? 0,
        };

        const score = calculateScore(merged, security, overview);
        const { score: riskScore, flags, level } = calculateRisk(merged, security, overview);
        const grade = scoreGrade(score);

        return {
          address: addr,
          symbol: token.symbol ?? "???",
          name: token.name ?? "",
          logoURI: overview.logoURI ?? null,
          price: livePrice,
          liquidity: merged.liquidity,
          volume24h: merged.volume24h,
          priceChange24h: merged.priceChange24h,
          mc: merged.mc,
          rank: token.rank ?? null,
          score,
          grade: grade.grade,
          gradeLabel: grade.label,
          gradeColor: grade.color,
          riskScore,
          riskLevel: level,
          riskFlags: flags,
          isHoneypot: security.is_honeypot ?? false,
          mintAuthority: security.mint_authority ?? null,
          freezeAuthority: security.freeze_authority ?? null,
        };
      },
      3,
      350
    );

    const tokens_out = results
      .filter((r) => r.status === "fulfilled" && r.value)
      .map((r) => r.value);

    return Response.json({ tokens: tokens_out, fetchedAt: Date.now() });
  } catch (err) {
    console.error("Trending API error:", err);
    return Response.json({ error: err.message, tokens: [] }, { status: 500 });
  }
}
