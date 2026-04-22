// lib/scorer.js
// Composite alpha scoring system — 0 to 100

/**
 * Calculates an alpha score based on token fundamentals + security data.
 * Higher = more promising opportunity (not financial advice).
 *
 * Breakdown:
 *  - Liquidity depth        (0–20)
 *  - Volume momentum        (0–20)
 *  - Price action           (0–15)
 *  - Safety signals         (0–25)
 *  - Holder distribution    (0–10)
 *  - Market cap tier        (0–10)
 */
export function calculateScore(token, security, overview) {
  let score = 0;
  const t = token || {};
  const s = security || {};
  const o = overview || {};

  // ── Liquidity (0–20) ────────────────────────────────────────────────────────
  const liq = t.liquidity ?? o.liquidity ?? 0;
  if (liq > 500_000) score += 20;
  else if (liq > 100_000) score += 15;
  else if (liq > 50_000) score += 10;
  else if (liq > 20_000) score += 5;

  // ── Volume momentum (0–20) ──────────────────────────────────────────────────
  const vol = t.volume24h ?? o.v24hUSD ?? 0;
  if (vol > 1_000_000) score += 20;
  else if (vol > 500_000) score += 15;
  else if (vol > 100_000) score += 10;
  else if (vol > 50_000) score += 5;

  // ── Price action (0–15) ─────────────────────────────────────────────────────
  const change = t.priceChange24h ?? o.priceChange24hPercent ?? 0;
  if (change > 100) score += 15;
  else if (change > 50) score += 12;
  else if (change > 20) score += 8;
  else if (change > 5) score += 4;

  // ── Safety (0–25) ───────────────────────────────────────────────────────────
  if (!s.is_honeypot) score += 10;
  if (!s.mint_authority) score += 5;     // mint authority renounced
  if (!s.freeze_authority) score += 5;   // freeze authority renounced
  if (s.owner_percentage !== undefined && s.owner_percentage < 5) score += 5;

  // ── Holder distribution (0–10) ──────────────────────────────────────────────
  const holderConc = s.holder_concentration ?? s.top10HolderPercent ?? 1;
  if (holderConc < 0.2) score += 10;
  else if (holderConc < 0.4) score += 5;
  else if (holderConc < 0.6) score += 2;

  // ── Market cap tier (0–10) ──────────────────────────────────────────────────
  const mc = o.mc ?? t.mc ?? 0;
  if (mc > 0 && mc < 1_000_000) score += 10;        // nano cap — moonshot potential
  else if (mc < 10_000_000) score += 7;              // micro cap
  else if (mc < 50_000_000) score += 4;              // small cap

  return Math.min(score, 100);
}

/**
 * Assign a letter grade label for display
 */
export function scoreGrade(score) {
  if (score >= 80) return { grade: "S", label: "🔥 Strong Alpha", color: "#00ff88" };
  if (score >= 65) return { grade: "A", label: "⚡ High Potential", color: "#7cfc00" };
  if (score >= 50) return { grade: "B", label: "👀 Watch List",    color: "#ffd700" };
  if (score >= 35) return { grade: "C", label: "⚠️ Caution",       color: "#ff8c00" };
  return                    { grade: "D", label: "🚨 High Risk",     color: "#ff4444" };
}
