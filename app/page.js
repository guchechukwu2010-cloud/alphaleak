'use client';
import { useEffect, useState, useCallback, useRef } from "react";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt$(n) {
  if (!n && n !== 0) return "—";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toExponential(2)}`;
}

function fmtPct(n) {
  if (!n && n !== 0) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

function fmtAge(ts) {
  if (!ts) return "—";
  const ms = Date.now() - new Date(ts).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function fmtNum(n) {
  if (!n && n !== 0) return "—";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.floor(n));
}

// ─── Sparkline ────────────────────────────────────────────────────────────────

function Sparkline({ data, width = 80, height = 28, color = "#00ff88" }) {
  if (!data || data.length < 2) {
    return <svg width={width} height={height}><line x1="0" y1={height/2} x2={width} y2={height/2} stroke="#333" strokeWidth="1"/></svg>;
  }
  const vals = data.map(d => d.v ?? d.value ?? d);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const pad = 2;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const pts = vals.map((v, i) => {
    const x = pad + (i / (vals.length - 1)) * w;
    const y = pad + h - ((v - min) / range) * h;
    return `${x},${y}`;
  });
  const isUp = vals[vals.length - 1] >= vals[0];
  const lineColor = isUp ? "#00ff88" : "#ff4444";
  const d = `M ${pts.join(" L ")}`;
  const fillD = `${d} L ${pad + w},${pad + h} L ${pad},${pad + h} Z`;
  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <defs>
        <linearGradient id={`sg-${vals[0]}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lineColor} stopOpacity="0.3"/>
          <stop offset="100%" stopColor={lineColor} stopOpacity="0.01"/>
        </linearGradient>
      </defs>
      <path d={fillD} fill={`url(#sg-${vals[0]})`}/>
      <path d={d} stroke={lineColor} strokeWidth="1.5" fill="none" strokeLinecap="round"/>
    </svg>
  );
}

// ─── Risk Badge ───────────────────────────────────────────────────────────────

function RiskBadge({ level }) {
  const colors = {
    CRITICAL: { bg: "rgba(255,0,0,0.15)", border: "#ff0000", text: "#ff4444" },
    HIGH:     { bg: "rgba(255,100,0,0.15)", border: "#ff6400", text: "#ff8c00" },
    MEDIUM:   { bg: "rgba(255,180,0,0.12)", border: "#ffb400", text: "#ffd700" },
    LOW:      { bg: "rgba(0,255,100,0.1)", border: "#00ff88", text: "#00ff88" },
  };
  const c = colors[level] ?? colors.MEDIUM;
  return (
    <span style={{
      background: c.bg, border: `1px solid ${c.border}`,
      color: c.text, fontSize: 10, padding: "2px 6px",
      borderRadius: 3, fontFamily: "monospace", fontWeight: 700,
      letterSpacing: 1,
    }}>
      {level}
    </span>
  );
}

// ─── Score Ring ───────────────────────────────────────────────────────────────

function ScoreRing({ score, color }) {
  const r = 20;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  return (
    <div style={{ position: "relative", width: 52, height: 52, flexShrink: 0 }}>
      <svg width="52" height="52" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="26" cy="26" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="4"/>
        <circle cx="26" cy="26" r={r} fill="none" stroke={color} strokeWidth="4"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div style={{
        position: "absolute", top: 0, left: 0, width: "100%", height: "100%",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 14, fontWeight: 800, color,
        fontFamily: "'Courier New', monospace",
      }}>
        {score}
      </div>
    </div>
  );
}

// ─── Risk Flags ───────────────────────────────────────────────────────────────

function RiskFlags({ flags }) {
  if (!flags?.length) return null;
  const typeColor = { critical: "#ff4444", high: "#ff8c00", medium: "#ffd700", low: "#00ccff" };
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
      {flags.map((f, i) => (
        <span key={i} style={{
          fontSize: 9, padding: "2px 5px",
          background: "rgba(255,255,255,0.04)",
          border: `1px solid ${typeColor[f.type] ?? "#555"}`,
          color: typeColor[f.type] ?? "#aaa",
          borderRadius: 2, fontFamily: "monospace",
        }}>
          {f.label}
        </span>
      ))}
    </div>
  );
}

// ─── Token Card ───────────────────────────────────────────────────────────────

function TokenCard({ token, rank, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const change = token.priceChange24h ?? 0;
  const isUp = change >= 0;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onSelect(token)}
      style={{
        background: hovered ? "rgba(0,255,136,0.03)" : "rgba(255,255,255,0.02)",
        border: `1px solid ${hovered ? "rgba(0,255,136,0.25)" : "rgba(255,255,255,0.06)"}`,
        borderRadius: 8,
        padding: "14px 16px",
        cursor: "pointer",
        transition: "all 0.2s ease",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Rank badge */}
      <div style={{
        position: "absolute", top: 10, right: 12,
        fontSize: 10, color: "#333", fontFamily: "monospace",
        fontWeight: 700,
      }}>
        #{rank}
      </div>

      {/* Top row */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <ScoreRing score={token.score} color={token.gradeColor ?? "#00ff88"} />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{
              fontSize: 15, fontWeight: 800, color: "#fff",
              fontFamily: "'Courier New', monospace", letterSpacing: 0.5,
            }}>
              {token.symbol}
            </span>
            <RiskBadge level={token.riskLevel} />
            {token.isHoneypot && (
              <span style={{
                fontSize: 9, background: "#ff000022", border: "1px solid #ff0000",
                color: "#ff4444", padding: "1px 5px", borderRadius: 2,
                fontFamily: "monospace",
              }}>🍯 HONEYPOT</span>
            )}
          </div>
          <div style={{ fontSize: 11, color: "#555", marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {token.name}
          </div>
        </div>

        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", fontFamily: "monospace" }}>
            {fmt$(token.price)}
          </div>
          <div style={{
            fontSize: 11, fontWeight: 700,
            color: isUp ? "#00ff88" : "#ff4444",
            fontFamily: "monospace",
          }}>
            {fmtPct(change)}
          </div>
        </div>
      </div>

      {/* Metrics row */}
      <div style={{
        display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr",
        gap: 8, marginBottom: 8,
      }}>
        {[
          ["LIQ", fmt$(token.liquidity)],
          ["VOL 24H", fmt$(token.volume24h)],
          ["MCAP", fmt$(token.mc)],
          ["AGE", fmtAge(token.createdAt)],
        ].map(([label, val]) => (
          <div key={label}>
            <div style={{ fontSize: 9, color: "#444", fontFamily: "monospace", letterSpacing: 0.8 }}>
              {label}
            </div>
            <div style={{ fontSize: 11, color: "#ccc", fontFamily: "monospace", fontWeight: 600 }}>
              {val}
            </div>
          </div>
        ))}
      </div>

      {/* Sparkline + grade */}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Sparkline data={token.priceHistory} width={80} height={26} />
        <div style={{ flex: 1 }}>
          <RiskFlags flags={token.riskFlags} />
        </div>
        <div style={{
          fontSize: 10, color: token.gradeColor,
          fontFamily: "monospace", textAlign: "right", whiteSpace: "nowrap",
        }}>
          {token.gradeLabel}
        </div>
      </div>

      {/* Safety pills + RugCheck */}
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
        <SafetyPill ok={!token.mintAuthority} yes="✓ Mint Renounced" no="✗ Mint Active" />
        <SafetyPill ok={!token.freezeAuthority} yes="✓ Freeze Renounced" no="✗ Freeze Active" />
        {token.holders > 0 && (
          <span style={{
            fontSize: 9, padding: "2px 6px",
            background: "rgba(0,200,255,0.06)",
            border: "1px solid rgba(0,200,255,0.2)",
            color: "#00ccff", borderRadius: 2, fontFamily: "monospace",
          }}>
            {fmtNum(token.holders)} HOLDERS
          </span>
        )}
        <a
          href={`https://rugcheck-beta.vercel.app/?address=${token.address}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={e => e.stopPropagation()}
          style={{
            fontSize: 9, padding: "2px 8px",
            background: "rgba(255,180,0,0.08)",
            border: "1px solid rgba(255,180,0,0.35)",
            color: "#ffb400", borderRadius: 2,
            fontFamily: "monospace", textDecoration: "none",
            fontWeight: 700, letterSpacing: 0.5,
            transition: "background 0.15s",
          }}
          onMouseEnter={e => e.currentTarget.style.background = "rgba(255,180,0,0.18)"}
          onMouseLeave={e => e.currentTarget.style.background = "rgba(255,180,0,0.08)"}
        >
          🛡 RUG CHECK ↗
        </a>
      </div>
    </div>
  );
}

function SafetyPill({ ok, yes, no }) {
  return (
    <span style={{
      fontSize: 9, padding: "2px 6px",
      background: ok ? "rgba(0,255,136,0.06)" : "rgba(255,68,68,0.06)",
      border: `1px solid ${ok ? "rgba(0,255,136,0.25)" : "rgba(255,68,68,0.2)"}`,
      color: ok ? "#00ff88" : "#ff4444",
      borderRadius: 2, fontFamily: "monospace",
    }}>
      {ok ? yes : no}
    </span>
  );
}

// ─── Scan Modal ───────────────────────────────────────────────────────────────

function ScanModal({ token, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/scan?address=${token.address}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [token.address]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
        zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center",
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: "#0a0a0a",
          border: "1px solid rgba(0,255,136,0.2)",
          borderRadius: 12,
          padding: 24,
          width: "min(680px, 95vw)",
          maxHeight: "85vh",
          overflowY: "auto",
          fontFamily: "'Courier New', monospace",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 900, color: "#00ff88" }}>{token.symbol}</div>
            <div style={{ fontSize: 12, color: "#555", marginTop: 2 }}>{token.address}</div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none", border: "1px solid #333", color: "#666",
              cursor: "pointer", padding: "4px 10px", borderRadius: 4, fontSize: 12,
            }}
          >ESC</button>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", color: "#333", padding: 40 }}>
            <ScanAnimation />
            <div style={{ marginTop: 12, fontSize: 12, color: "#444" }}>SCANNING CHAIN DATA...</div>
          </div>
        ) : data ? (
          <div>
            {/* Overview grid */}
            <div style={{
              display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20,
            }}>
              {[
                ["PRICE", fmt$(token.price)],
                ["24H CHANGE", fmtPct(token.priceChange24h)],
                ["MARKET CAP", fmt$(token.mc)],
                ["LIQUIDITY", fmt$(token.liquidity)],
                ["VOLUME 24H", fmt$(token.volume24h)],
                ["HOLDERS", fmtNum(token.holders)],
              ].map(([k, v]) => (
                <div key={k} style={{ background: "#111", borderRadius: 6, padding: "10px 12px" }}>
                  <div style={{ fontSize: 9, color: "#444", letterSpacing: 1 }}>{k}</div>
                  <div style={{ fontSize: 16, color: "#fff", fontWeight: 700, marginTop: 2 }}>{v}</div>
                </div>
              ))}
            </div>

            {/* Security report */}
            {data.security && (
              <div style={{ marginBottom: 20 }}>
                <SectionHeader>SECURITY REPORT</SectionHeader>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <SecurityItem label="Honeypot" value={data.security.is_honeypot} danger={data.security.is_honeypot} />
                  <SecurityItem label="Mint Authority" value={data.security.mint_authority ? "Active" : "Renounced"} danger={!!data.security.mint_authority} />
                  <SecurityItem label="Freeze Authority" value={data.security.freeze_authority ? "Active" : "Renounced"} danger={!!data.security.freeze_authority} />
                  <SecurityItem
                    label="Top Holders"
                    value={data.security.top10HolderPercent != null
                      ? `${(data.security.top10HolderPercent * 100).toFixed(1)}%`
                      : "—"}
                    danger={(data.security.top10HolderPercent ?? 0) > 0.5}
                  />
                </div>
              </div>
            )}

            {/* Top holders */}
            {data.holders?.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <SectionHeader>TOP HOLDERS</SectionHeader>
                {data.holders.slice(0, 5).map((h, i) => (
                  <div key={i} style={{
                    display: "flex", justifyContent: "space-between",
                    padding: "6px 0", borderBottom: "1px solid #111",
                    fontSize: 11, color: "#888",
                  }}>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "70%" }}>
                      {h.owner ?? h.address}
                    </span>
                    <span style={{ color: "#fff", fontWeight: 700 }}>
                      {h.uiAmountString ?? (h.percentage ? `${h.percentage.toFixed(2)}%` : "—")}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Markets */}
            {data.markets?.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <SectionHeader>MARKETS</SectionHeader>
                {data.markets.slice(0, 3).map((m, i) => (
                  <div key={i} style={{
                    display: "flex", justifyContent: "space-between",
                    padding: "6px 0", borderBottom: "1px solid #111",
                    fontSize: 11, color: "#888",
                  }}>
                    <span>{m.source ?? m.exchange ?? "—"}</span>
                    <span style={{ color: "#fff" }}>Liq: {fmt$(m.liquidity)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* OHLCV sparkline */}
            {data.ohlcv?.length > 1 && (
              <div>
                <SectionHeader>24H PRICE (1H CANDLES)</SectionHeader>
                <Sparkline
                  data={data.ohlcv.map(c => ({ v: c.c ?? c.close }))}
                  width={600}
                  height={60}
                />
              </div>
            )}
          </div>
        ) : (
          <div style={{ color: "#555", textAlign: "center", padding: 30 }}>Failed to load scan data.</div>
        )}

        <div style={{ marginTop: 16, display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
          <a
            href={`https://birdeye.so/token/${token.address}?chain=solana`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: "#00ff88", fontSize: 12, textDecoration: "none",
              border: "1px solid rgba(0,255,136,0.2)",
              padding: "6px 16px", borderRadius: 4,
              display: "inline-block",
            }}
          >
            VIEW ON BIRDEYE ↗
          </a>
          <a
            href={`https://rugcheck-beta.vercel.app/?address=${token.address}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: "#ffb400", fontSize: 12, textDecoration: "none",
              border: "1px solid rgba(255,180,0,0.3)",
              padding: "6px 16px", borderRadius: 4,
              display: "inline-block",
              fontFamily: "monospace",
            }}
          >
            🛡 RUG CHECK ↗
          </a>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ children }) {
  return (
    <div style={{
      fontSize: 9, color: "#444", letterSpacing: 2, marginBottom: 8,
      borderBottom: "1px solid #111", paddingBottom: 4,
    }}>
      {children}
    </div>
  );
}

function SecurityItem({ label, value, danger }) {
  return (
    <div style={{ background: "#111", borderRadius: 4, padding: "8px 10px" }}>
      <div style={{ fontSize: 9, color: "#444" }}>{label}</div>
      <div style={{ fontSize: 12, color: danger ? "#ff4444" : "#00ff88", fontWeight: 700 }}>
        {String(value ?? "—")}
      </div>
    </div>
  );
}

function ScanAnimation() {
  return (
    <div style={{ display: "inline-block" }}>
      <style>{`
        @keyframes scan { 0% { opacity: 0.2 } 50% { opacity: 1 } 100% { opacity: 0.2 } }
        .scan-dot { display: inline-block; width: 6px; height: 6px; borderRadius: 3px;
          background: #00ff88; margin: 0 2px; animation: scan 1.2s infinite; }
        .scan-dot:nth-child(2) { animation-delay: 0.2s; }
        .scan-dot:nth-child(3) { animation-delay: 0.4s; }
      `}</style>
      <div className="scan-dot" />
      <div className="scan-dot" />
      <div className="scan-dot" />
    </div>
  );
}

// ─── Stats Bar ────────────────────────────────────────────────────────────────

function StatsBar({ tokens }) {
  const safe = tokens.filter(t => !t.isHoneypot).length;
  const highAlpha = tokens.filter(t => t.score >= 65).length;
  const avgScore = tokens.length
    ? Math.round(tokens.reduce((a, t) => a + t.score, 0) / tokens.length)
    : 0;

  return (
    <div style={{
      display: "flex", gap: 24, flexWrap: "wrap",
      background: "rgba(0,255,136,0.03)",
      border: "1px solid rgba(0,255,136,0.08)",
      borderRadius: 6, padding: "10px 16px", marginBottom: 20,
    }}>
      {[
        ["TOKENS SCANNED", tokens.length],
        ["HIGH ALPHA", highAlpha],
        ["SAFE", safe],
        ["AVG SCORE", avgScore],
      ].map(([k, v]) => (
        <div key={k}>
          <div style={{ fontSize: 9, color: "#444", fontFamily: "monospace", letterSpacing: 1 }}>{k}</div>
          <div style={{ fontSize: 18, color: "#00ff88", fontFamily: "monospace", fontWeight: 800 }}>{v}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Home() {
  const [tab, setTab] = useState("new");         // "new" | "trending"
  const [newTokens, setNewTokens] = useState([]);
  const [trendTokens, setTrendTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("all");   // "all" | "safe" | "alpha"
  const [sortBy, setSortBy] = useState("score");  // "score" | "risk" | "volume" | "change"
  const timerRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const [newRes, trendRes] = await Promise.all([
        fetch("/api/alpha"),
        fetch("/api/trending"),
      ]);
      const [newData, trendData] = await Promise.all([newRes.json(), trendRes.json()]);
      if (newData.tokens) setNewTokens(newData.tokens);
      if (trendData.tokens) setTrendTokens(trendData.tokens);
      setLastUpdate(new Date());
    } catch (e) {
      console.error("Fetch error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    timerRef.current = setInterval(fetchData, 30_000);
    return () => clearInterval(timerRef.current);
  }, [fetchData]);

  const tokens = tab === "new" ? newTokens : trendTokens;

  const filtered = tokens
    .filter(t => {
      if (filter === "safe") return !t.isHoneypot && t.riskLevel !== "CRITICAL";
      if (filter === "alpha") return t.score >= 50;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "score")  return b.score - a.score;
      if (sortBy === "risk")   return a.riskScore - b.riskScore;
      if (sortBy === "volume") return (b.volume24h ?? 0) - (a.volume24h ?? 0);
      if (sortBy === "change") return (b.priceChange24h ?? 0) - (a.priceChange24h ?? 0);
      return 0;
    });

  return (
    <div style={{
      background: "#050505",
      minHeight: "100vh",
      color: "#fff",
      fontFamily: "'Courier New', monospace",
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #0a0a0a; }
        ::-webkit-scrollbar-thumb { background: #1a1a1a; border-radius: 2px; }
        @keyframes pulse { 0%,100%{opacity:0.4} 50%{opacity:1} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        .token-card-in { animation: fadeIn 0.3s ease forwards; }
        @keyframes scanline { 0%{top:-10%} 100%{top:110%} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
      `}</style>

      {/* Top bar */}
      <div style={{
        borderBottom: "1px solid #0f0f0f",
        padding: "0 24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: 52,
        position: "sticky",
        top: 0,
        background: "#050505",
        zIndex: 100,
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 8, height: 8, borderRadius: "50%",
            background: "#00ff88",
            animation: "pulse 2s infinite",
            boxShadow: "0 0 8px #00ff88",
          }} />
          <span style={{
            fontSize: 16, fontWeight: 900, letterSpacing: 3, color: "#00ff88",
          }}>
            ALPHALEAK
          </span>
          <span style={{ fontSize: 9, color: "#333", letterSpacing: 1 }}>v2.0</span>
        </div>

        {/* Live indicator */}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {lastUpdate && (
            <span style={{ fontSize: 10, color: "#333" }}>
              ↻ {lastUpdate.toLocaleTimeString()}
            </span>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{
              width: 6, height: 6, borderRadius: "50%",
              background: loading ? "#ff8c00" : "#00ff88",
              animation: loading ? "blink 0.8s infinite" : "pulse 3s infinite",
            }} />
            <span style={{ fontSize: 10, color: loading ? "#ff8c00" : "#00ff88" }}>
              {loading ? "SCANNING" : "LIVE"}
            </span>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "20px 16px" }}>

        {/* Title */}
        <div style={{ marginBottom: 20 }}>
          <h1 style={{
            fontSize: "clamp(22px, 4vw, 32px)",
            fontWeight: 900,
            letterSpacing: 2,
            color: "#fff",
            lineHeight: 1.1,
          }}>
            ONCHAIN ALPHA SCANNER
          </h1>
          <p style={{ fontSize: 12, color: "#444", marginTop: 6 }}>
            Real-time token discovery · Safety scoring · Risk analysis · Powered by Birdeye Data
          </p>
        </div>

        {/* Stats */}
        {!loading && <StatsBar tokens={tokens} />}

        {/* Tabs + Controls */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          flexWrap: "wrap", gap: 10, marginBottom: 16,
        }}>
          {/* Tabs */}
          <div style={{ display: "flex", gap: 0, border: "1px solid #111", borderRadius: 6, overflow: "hidden" }}>
            {[["new", "🆕 NEW LISTINGS"], ["trending", "🔥 TRENDING"]].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                style={{
                  background: tab === key ? "rgba(0,255,136,0.08)" : "transparent",
                  border: "none",
                  borderRight: "1px solid #111",
                  color: tab === key ? "#00ff88" : "#444",
                  padding: "7px 16px",
                  cursor: "pointer",
                  fontSize: 10,
                  fontFamily: "monospace",
                  letterSpacing: 1,
                  fontWeight: tab === key ? 800 : 400,
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Filter + Sort */}
          <div style={{ display: "flex", gap: 8 }}>
            <Select label="FILTER" value={filter} onChange={setFilter} options={[
              ["all", "ALL"],
              ["safe", "SAFE ONLY"],
              ["alpha", "HIGH ALPHA"],
            ]} />
            <Select label="SORT" value={sortBy} onChange={setSortBy} options={[
              ["score", "ALPHA SCORE"],
              ["risk", "LOWEST RISK"],
              ["volume", "VOLUME"],
              ["change", "PRICE CHANGE"],
            ]} />
          </div>
        </div>

        {/* Token grid */}
        {loading ? (
          <div style={{ textAlign: "center", padding: 60 }}>
            <ScanAnimation />
            <div style={{ marginTop: 16, fontSize: 12, color: "#333" }}>
              SCANNING BIRDEYE DATA...
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{
            textAlign: "center", padding: 60, color: "#333", fontSize: 13,
          }}>
            NO TOKENS MATCHED YOUR FILTER
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {filtered.map((token, i) => (
              <div key={token.address} className="token-card-in"
                style={{ animationDelay: `${i * 0.04}s`, opacity: 0 }}>
                <TokenCard token={token} rank={i + 1} onSelect={setSelected} />
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        <div style={{
          marginTop: 40, paddingTop: 16,
          borderTop: "1px solid #0f0f0f",
          display: "flex", justifyContent: "space-between",
          alignItems: "center", flexWrap: "wrap", gap: 8,
        }}>
          <span style={{ fontSize: 10, color: "#222" }}>
            AlphaLeak · Powered by{" "}
            <a href="https://bds.birdeye.so" target="_blank" rel="noopener noreferrer"
              style={{ color: "#333", textDecoration: "none" }}>
              Birdeye Data
            </a>
          </span>
          <span style={{ fontSize: 10, color: "#1a1a1a" }}>
            NOT FINANCIAL ADVICE · DYOR
          </span>
        </div>
      </div>

      {/* Modal */}
      {selected && (
        <ScanModal token={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

// ─── Select component ─────────────────────────────────────────────────────────

function Select({ label, value, onChange, options }) {
  return (
    <div style={{ position: "relative" }}>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          background: "#0a0a0a",
          border: "1px solid #111",
          color: "#888",
          padding: "6px 28px 6px 10px",
          fontSize: 10,
          fontFamily: "monospace",
          borderRadius: 4,
          appearance: "none",
          cursor: "pointer",
          letterSpacing: 0.5,
        }}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
      <span style={{
        position: "absolute", right: 8, top: "50%",
        transform: "translateY(-50%)",
        pointerEvents: "none", color: "#444", fontSize: 8,
      }}>▼</span>
    </div>
  );
}
