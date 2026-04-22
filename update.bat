@echo off
echo ================================
echo  AlphaLeak - Applying fixes...
echo ================================
echo.

:: ── lib/birdeye.js ────────────────────────────────────────────────────────────
echo [1/3] Updating lib\birdeye.js...
(
echo // lib/birdeye.js
echo // Birdeye Data API client with rate-limit protection
echo.
echo const BASE = "https://public-api.birdeye.so";
echo.
echo const delay = ^(ms^) =^> new Promise^(^(res^) =^> setTimeout^(res, ms^)^);
echo.
echo export async function fetchBirdeye^(endpoint, options = {}^) {
echo   const { chain = "solana", timeout = 10000 } = options;
echo   const apiKey = process.env.BIRDEYE_API_KEY;
echo.
echo   if ^(!apiKey^) {
echo     console.error^("BIRDEYE_API_KEY is not set in .env.local"^);
echo     return null;
echo   }
echo.
echo   const controller = new AbortController^(^);
echo   const timer = setTimeout^(^(^) =^> controller.abort^(^), timeout^);
echo.
echo   try {
echo     const res = await fetch^(`${BASE}${endpoint}`, {
echo       headers: {
echo         "X-API-KEY": apiKey,
echo         "x-chain": chain,
echo         "Content-Type": "application/json",
echo       },
echo       signal: controller.signal,
echo     }^);
echo.
echo     clearTimeout^(timer^);
echo.
echo     if ^(res.status === 401^) {
echo       console.error^("401 Unauthorized - check your BIRDEYE_API_KEY in .env.local"^);
echo       return null;
echo     }
echo     if ^(res.status === 429^) {
echo       console.warn^(`429 Rate limited on ${endpoint} - backing off`^);
echo       return null;
echo     }
echo     if ^(!res.ok^) {
echo       console.error^(`Birdeye API error: ${res.status} for ${endpoint}`^);
echo       return null;
echo     }
echo.
echo     const text = await res.text^(^);
echo     try {
echo       return JSON.parse^(text^);
echo     } catch {
echo       console.error^(`Non-JSON response for ${endpoint}:`, text.slice^(0, 100^)^);
echo       return null;
echo     }
echo   } catch ^(err^) {
echo     clearTimeout^(timer^);
echo     if ^(err.name === "AbortError"^) {
echo       console.error^(`Timeout for ${endpoint}`^);
echo     } else {
echo       console.error^(`Birdeye fetch failed for ${endpoint}:`, err.message^);
echo     }
echo     return null;
echo   }
echo }
echo.
echo export async function batchProcess^(items, fn, batchSize = 3, delayMs = 300^) {
echo   const results = [];
echo   for ^(let i = 0; i ^< items.length; i += batchSize^) {
echo     const batch = items.slice^(i, i + batchSize^);
echo     const batchResults = await Promise.allSettled^(batch.map^(fn^)^);
echo     results.push^(...batchResults^);
echo     if ^(i + batchSize ^< items.length^) {
echo       await delay^(delayMs^);
echo     }
echo   }
echo   return results;
echo }
echo.
echo export const getNewListings = ^(limit = 20^) =^>
echo   fetchBirdeye^(`/v2/tokens/new_listing?limit=${limit}^&sort_by=created_time^&sort_type=desc`^);
echo.
echo export const getTrendingTokens = ^(limit = 20^) =^>
echo   fetchBirdeye^(`/defi/token_trending?sort_by=rank^&sort_type=asc^&offset=0^&limit=${limit}`^);
echo.
echo export const getTopTraders = ^(address^) =^>
echo   fetchBirdeye^(`/defi/v2/tokens/top_traders?address=${address}^&time_frame=24h^&sort_type=desc^&sort_by=volume^&offset=0^&limit=10`^);
echo.
echo export const getTokenOverview = ^(address^) =^>
echo   fetchBirdeye^(`/defi/token_overview?address=${address}`^);
echo.
echo export const getTokenSecurity = ^(address^) =^>
echo   fetchBirdeye^(`/defi/token_security?address=${address}`^);
echo.
echo export const getTokenMetadata = ^(address^) =^>
echo   fetchBirdeye^(`/defi/v3/token/meta-data/single?address=${address}`^);
echo.
echo export const getTokenHolders = ^(address^) =^>
echo   fetchBirdeye^(`/v1/token/holder?address=${address}^&offset=0^&limit=20`^);
echo.
echo export const getOHLCV = ^(address^) =^> {
echo   const to = Math.floor^(Date.now^(^) / 1000^);
echo   const from = to - 86400;
echo   return fetchBirdeye^(`/defi/ohlcv?address=${address}^&type=1H^&time_from=${from}^&time_to=${to}`^);
echo };
echo.
echo export const getRecentTrades = ^(address^) =^>
echo   fetchBirdeye^(`/defi/txs/token?address=${address}^&tx_type=swap^&offset=0^&limit=20^&sort_type=desc`^);
echo.
echo export const getPriceHistory = ^(address^) =^> {
echo   const to = Math.floor^(Date.now^(^) / 1000^);
echo   const from = to - 14400;
echo   return fetchBirdeye^(`/defi/history_price?address=${address}^&address_type=token^&type=15m^&time_from=${from}^&time_to=${to}`^);
echo };
echo.
echo export const getTokenMarkets = ^(address^) =^>
echo   fetchBirdeye^(`/defi/v2/markets?address=${address}^&sort_by=liquidity^&sort_type=desc^&offset=0^&limit=5`^);
echo.
echo export const getMultiPrice = ^(addresses^) =^> {
echo   const list = addresses.slice^(0, 100^).join^(","^);
echo   return fetchBirdeye^(`/defi/multi_price?list_address=${list}`^);
echo };
echo.
echo export const getWalletPortfolio = ^(walletAddress^) =^>
echo   fetchBirdeye^(`/v1/wallet/token_list?wallet=${walletAddress}`^);
) > lib\birdeye.js
echo    Done.

:: ── app/api/alpha/route.js ────────────────────────────────────────────────────
echo [2/3] Updating app\api\alpha\route.js...
(
echo // app/api/alpha/route.js
echo import {
echo   getNewListings,
echo   getTokenSecurity,
echo   getTokenOverview,
echo   getPriceHistory,
echo   getMultiPrice,
echo   batchProcess,
echo } from "@/lib/birdeye";
echo import { calculateScore, scoreGrade } from "@/lib/scorer";
echo import { calculateRisk } from "@/lib/riskEngine";
echo.
echo export const revalidate = 30;
echo.
echo export async function GET^(^) {
echo   try {
echo     const listingRes = await getNewListings^(20^);
echo     const tokens = listingRes?.data?.items ?? listingRes?.data ?? [];
echo.
echo     if ^(!tokens.length^) {
echo       return Response.json^({ error: "No tokens returned from Birdeye", tokens: [] }, { status: 200 }^);
echo     }
echo.
echo     const slice = tokens.slice^(0, 12^);
echo     const addresses = slice.map^(^(t^) =^> t.address^).filter^(Boolean^);
echo.
echo     const multiPriceRes = await getMultiPrice^(addresses^);
echo     const prices = multiPriceRes?.data ?? {};
echo.
echo     const results = await batchProcess^(
echo       slice,
echo       async ^(token^) =^> {
echo         const addr = token.address;
echo         if ^(!addr^) return null;
echo.
echo         const [secRes, overviewRes, historyRes] = await Promise.allSettled^([
echo           getTokenSecurity^(addr^),
echo           getTokenOverview^(addr^),
echo           getPriceHistory^(addr^),
echo         ]^);
echo.
echo         const security = secRes.status === "fulfilled" ? secRes.value?.data ?? {} : {};
echo         const overview = overviewRes.status === "fulfilled" ? overviewRes.value?.data ?? {} : {};
echo         const history  = historyRes.status === "fulfilled" ? historyRes.value?.data?.items ?? [] : [];
echo.
echo         const livePrice = prices[addr]?.value ?? overview.price ?? token.price ?? null;
echo.
echo         const enriched = {
echo           ...token,
echo           price: livePrice,
echo           liquidity: overview.liquidity ?? token.liquidity ?? 0,
echo           volume24h: overview.v24hUSD ?? token.volume24h ?? 0,
echo           priceChange24h: overview.priceChange24hPercent ?? token.priceChange24h ?? 0,
echo           mc: overview.mc ?? token.mc ?? 0,
echo           holders: overview.holder ?? token.holders ?? 0,
echo         };
echo.
echo         const score = calculateScore^(enriched, security, overview^);
echo         const { score: riskScore, flags, level } = calculateRisk^(enriched, security, overview^);
echo         const grade = scoreGrade^(score^);
echo.
echo         return {
echo           address: addr,
echo           symbol: token.symbol ?? overview.symbol ?? "???",
echo           name: token.name ?? overview.name ?? "",
echo           logoURI: overview.logoURI ?? token.logoURI ?? null,
echo           price: livePrice,
echo           liquidity: enriched.liquidity,
echo           volume24h: enriched.volume24h,
echo           priceChange24h: enriched.priceChange24h,
echo           mc: enriched.mc,
echo           holders: enriched.holders,
echo           createdAt: token.createdAt ?? overview.createdAt ?? null,
echo           mintAuthority: security.mint_authority ?? null,
echo           freezeAuthority: security.freeze_authority ?? null,
echo           isHoneypot: security.is_honeypot ?? false,
echo           holderConcentration: security.holder_concentration ?? security.top10HolderPercent ?? null,
echo           ownerPct: security.owner_percentage ?? null,
echo           score,
echo           grade: grade.grade,
echo           gradeLabel: grade.label,
echo           gradeColor: grade.color,
echo           riskScore,
echo           riskLevel: level,
echo           riskFlags: flags,
echo           priceHistory: history.slice^(-24^).map^(^(p^) =^> ^({ t: p.unixTime, v: p.value }^)^),
echo           updatedAt: Date.now^(^),
echo         };
echo       },
echo       3,
echo       350
echo     ^);
echo.
echo     const tokens_out = results
echo       .filter^(^(r^) =^> r.status === "fulfilled" ^&^& r.value^)
echo       .map^(^(r^) =^> r.value^)
echo       .sort^(^(a, b^) =^> b.score - a.score^);
echo.
echo     return Response.json^({ tokens: tokens_out, fetchedAt: Date.now^(^) }^);
echo   } catch ^(err^) {
echo     console.error^("Alpha API error:", err^);
echo     return Response.json^({ error: err.message, tokens: [] }, { status: 500 }^);
echo   }
echo }
) > app\api\alpha\route.js
echo    Done.

:: ── app/api/trending/route.js ─────────────────────────────────────────────────
echo [3/3] Updating app\api\trending\route.js...
(
echo // app/api/trending/route.js
echo import {
echo   getTrendingTokens,
echo   getTokenSecurity,
echo   getTokenOverview,
echo   getMultiPrice,
echo   batchProcess,
echo } from "@/lib/birdeye";
echo import { calculateScore, scoreGrade } from "@/lib/scorer";
echo import { calculateRisk } from "@/lib/riskEngine";
echo.
echo export const revalidate = 30;
echo.
echo export async function GET^(^) {
echo   try {
echo     const trendRes = await getTrendingTokens^(15^);
echo     const tokens = trendRes?.data?.tokens ?? trendRes?.data ?? [];
echo.
echo     if ^(!tokens.length^) {
echo       return Response.json^({ tokens: [] }^);
echo     }
echo.
echo     const slice = tokens.slice^(0, 12^);
echo     const addresses = slice.map^(^(t^) =^> t.address^).filter^(Boolean^);
echo.
echo     const multiPriceRes = await getMultiPrice^(addresses^);
echo     const prices = multiPriceRes?.data ?? {};
echo.
echo     const results = await batchProcess^(
echo       slice,
echo       async ^(token^) =^> {
echo         const addr = token.address;
echo         if ^(!addr^) return null;
echo.
echo         const [secRes, overviewRes] = await Promise.allSettled^([
echo           getTokenSecurity^(addr^),
echo           getTokenOverview^(addr^),
echo         ]^);
echo.
echo         const security = secRes.status === "fulfilled" ? secRes.value?.data ?? {} : {};
echo         const overview = overviewRes.status === "fulfilled" ? overviewRes.value?.data ?? {} : {};
echo         const livePrice = prices[addr]?.value ?? overview.price ?? token.price ?? null;
echo.
echo         const merged = {
echo           ...token,
echo           price: livePrice,
echo           liquidity: overview.liquidity ?? token.liquidity ?? 0,
echo           volume24h: overview.v24hUSD ?? token.volume24h ?? 0,
echo           priceChange24h: overview.priceChange24hPercent ?? token.priceChange24h ?? 0,
echo           mc: overview.mc ?? 0,
echo         };
echo.
echo         const score = calculateScore^(merged, security, overview^);
echo         const { score: riskScore, flags, level } = calculateRisk^(merged, security, overview^);
echo         const grade = scoreGrade^(score^);
echo.
echo         return {
echo           address: addr,
echo           symbol: token.symbol ?? "???",
echo           name: token.name ?? "",
echo           logoURI: overview.logoURI ?? null,
echo           price: livePrice,
echo           liquidity: merged.liquidity,
echo           volume24h: merged.volume24h,
echo           priceChange24h: merged.priceChange24h,
echo           mc: merged.mc,
echo           rank: token.rank ?? null,
echo           score,
echo           grade: grade.grade,
echo           gradeLabel: grade.label,
echo           gradeColor: grade.color,
echo           riskScore,
echo           riskLevel: level,
echo           riskFlags: flags,
echo           isHoneypot: security.is_honeypot ?? false,
echo           mintAuthority: security.mint_authority ?? null,
echo           freezeAuthority: security.freeze_authority ?? null,
echo         };
echo       },
echo       3,
echo       350
echo     ^);
echo.
echo     const tokens_out = results
echo       .filter^(^(r^) =^> r.status === "fulfilled" ^&^& r.value^)
echo       .map^(^(r^) =^> r.value^);
echo.
echo     return Response.json^({ tokens: tokens_out, fetchedAt: Date.now^(^) }^);
echo   } catch ^(err^) {
echo     console.error^("Trending API error:", err^);
echo     return Response.json^({ error: err.message, tokens: [] }, { status: 500 }^);
echo   }
echo }
) > app\api\trending\route.js
echo    Done.

echo.
echo ================================
echo  All 3 files updated!
echo  Now run: npm run dev
echo ================================
pause
