import { NextRequest, NextResponse } from "next/server";

type BudgetMode = "focused" | "default" | "explore";

const BUDGET_CONFIG: Record<BudgetMode, { pct: number; maxTokens: number; label: string }> = {
  focused: { pct: 40, maxTokens: 3200, label: "40% Focused" },
  default: { pct: 60, maxTokens: 4800, label: "60% Default" },
  explore: { pct: 80, maxTokens: 7400, label: "80% Explore" },
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const filePath = String(body.filePath || "src/auth.ts").trim();
    const modeRaw = String(body.budgetMode || "default").toLowerCase();
    const budgetMode: BudgetMode =
      modeRaw === "focused" || modeRaw === "explore" ? modeRaw : "default";
    const decayHalfLifeDays = Math.min(60, Math.max(1, Number(body.decayHalfLifeDays ?? 7)));

    const cfg = BUDGET_CONFIG[budgetMode];

    // Deterministic baseline calculation
    const pathHash = filePath.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const baselineTokens = 11200 + (pathHash % 3800);

    // Ebbinghaus retention R = exp(-t / S) for sample PR memories (ages: 1d, 4d, 11d, 21d)
    const prMemories = [
      { pr: "#412", title: "Timing-safe PKCE state compare", ageDays: 1 },
      { pr: "#398", title: "Session rotation middleware", ageDays: 4 },
      { pr: "#361", title: "OAuth provider retry backoff", ageDays: 11 },
      { pr: "#319", title: "Legacy cookie migration shim", ageDays: 21 },
    ].map((item) => {
      const retention = Math.exp(-item.ageDays / decayHalfLifeDays);
      return {
        ...item,
        retention: Number(retention.toFixed(3)),
        included: retention >= 0.28,
        tokens: retention >= 0.28 ? Math.round(420 * retention) : 0,
      };
    });

    const workingSetTokens = budgetMode === "focused" ? 1180 : budgetMode === "default" ? 1420 : 1850;
    const prMemoryTokens = prMemories.reduce((acc, m) => acc + m.tokens, 0);
    const astTokens = budgetMode === "focused" ? 1120 : budgetMode === "default" ? 1890 : 3240;
    const zoektTokens = budgetMode === "focused" ? 410 : budgetMode === "default" ? 760 : 1490;

    const totalOptimizedTokens = workingSetTokens + prMemoryTokens + astTokens + zoektTokens;
    const reductionPct = Math.round(((baselineTokens - totalOptimizedTokens) / baselineTokens) * 100);

    const astNodes = [
      { symbol: `${filePath} :: verifySession()`, pagerank: 0.94, hop: 0, tokens: 540, included: true },
      { symbol: "src/core/crypto/timing.ts :: timingSafeEqual()", pagerank: 0.89, hop: 1, tokens: 310, included: true },
      { symbol: "src/db/sessions.ts :: rotateRefreshToken()", pagerank: 0.81, hop: 1, tokens: 420, included: true },
      { symbol: "src/middleware/ratelimit.ts :: checkBurst()", pagerank: 0.67, hop: 2, tokens: 380, included: budgetMode !== "focused" },
      { symbol: "src/audit/logger.ts :: emitAuthEvent()", pagerank: 0.44, hop: 2, tokens: 290, included: budgetMode === "explore" },
    ];

    return NextResponse.json({
      filePath,
      budgetMode,
      budgetLabel: cfg.label,
      decayHalfLifeDays,
      baselineTokens,
      optimizedTokens: totalOptimizedTokens,
      reductionPct,
      kvCacheHitEstimatePct: budgetMode === "focused" ? 94.2 : budgetMode === "default" ? 91.8 : 86.5,
      layers: [
        {
          id: "working-set",
          name: "Layer 1 · Working Set",
          tokens: workingSetTokens,
          rawTokens: 2800,
          description: "Uncommitted git diff hunks + active editor AST scope",
        },
        {
          id: "pr-memory",
          name: "Layer 2 · PR Memory (Ebbinghaus Decay)",
          tokens: prMemoryTokens,
          rawTokens: 2450,
          description: `R = exp(-t / ${decayHalfLifeDays}d) — prunes stale PR rationale automatically`,
        },
        {
          id: "ast-pagerank",
          name: "Layer 3 · Tree-sitter AST + PageRank",
          tokens: astTokens,
          rawTokens: 4320,
          description: "Signature-sliced callers/callees weighted by PageRank & Leiden cluster",
        },
        {
          id: "zoekt-search",
          name: "Layer 4 · Zoekt Trigram Search",
          tokens: zoektTokens,
          rawTokens: 2980,
          description: "Sub-12ms exact symbol & error-code cross-references",
        },
      ],
      prMemories,
      astNodes,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to simulate context", detail: String(err) },
      { status: 500 }
    );
  }
}

