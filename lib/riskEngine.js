// lib/riskEngine.js
// Multi-factor risk engine — produces 0–100 risk score + flag breakdown

/**
 * Risk flags are returned alongside numeric score so the UI
 * can show WHY something is risky, not just that it is.
 */
export function calculateRisk(token, security, overview) {
  const t = token || {};
  const s = security || {};
  const o = overview || {};

  let risk = 0;
  const flags = [];

  // ── Honeypot (catastrophic) ──────────────────────────────────────────────
  if (s.is_honeypot) {
    risk += 50;
    flags.push({ type: "critical", label: "Honeypot Detected" });
  }

  // ── Mint authority not renounced ─────────────────────────────────────────
  if (s.mint_authority) {
    risk += 20;
    flags.push({ type: "high", label: "Mint Authority Active" });
  }

  // ── Freeze authority not renounced ──────────────────────────────────────
  if (s.freeze_authority) {
    risk += 15;
    flags.push({ type: "high", label: "Freeze Authority Active" });
  }

  // ── Holder concentration ─────────────────────────────────────────────────
  const conc = s.holder_concentration ?? s.top10HolderPercent ?? 0;
  if (conc > 0.7) {
    risk += 20;
    flags.push({ type: "high", label: `Top holders: ${(conc * 100).toFixed(0)}%` });
  } else if (conc > 0.4) {
    risk += 10;
    flags.push({ type: "medium", label: `Concentrated holders: ${(conc * 100).toFixed(0)}%` });
  }

  // ── Low liquidity ────────────────────────────────────────────────────────
  const liq = t.liquidity ?? o.liquidity ?? 0;
  if (liq < 10_000) {
    risk += 20;
    flags.push({ type: "high", label: "Very Low Liquidity" });
  } else if (liq < 30_000) {
    risk += 10;
    flags.push({ type: "medium", label: "Low Liquidity" });
  }

  // ── Extreme price volatility ─────────────────────────────────────────────
  const change = Math.abs(t.priceChange24h ?? o.priceChange24hPercent ?? 0);
  if (change > 500) {
    risk += 10;
    flags.push({ type: "medium", label: `Extreme Volatility: ${change.toFixed(0)}%` });
  }

  // ── Very new token ───────────────────────────────────────────────────────
  const ageHours = t.createdAt
    ? (Date.now() - new Date(t.createdAt).getTime()) / 3_600_000
    : null;
  if (ageHours !== null && ageHours < 2) {
    risk += 5;
    flags.push({ type: "low", label: `Very New: ${ageHours.toFixed(1)}h old` });
  }

  // ── Owner percentage ─────────────────────────────────────────────────────
  if (s.owner_percentage > 20) {
    risk += 15;
    flags.push({ type: "high", label: `Owner holds ${s.owner_percentage.toFixed(1)}%` });
  }

  return {
    score: Math.min(risk, 100),
    flags,
    level: risk >= 70 ? "CRITICAL" : risk >= 40 ? "HIGH" : risk >= 20 ? "MEDIUM" : "LOW",
  };
}
