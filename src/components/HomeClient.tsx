"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Database,
  FileCode2,
  GitBranch,
  Layers,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import type { Receipt } from "@/types/maina";
import { CopyButton } from "./CopyButton";
import { TerminalSimulator } from "./TerminalSimulator";
import { ContextVisualizer } from "./ContextVisualizer";
import { VerifyPipelineInspector } from "./VerifyPipelineInspector";
import { ReceiptModal } from "./ReceiptModal";

const INSTALL_CMD = "curl -fsSL https://api.mainahq.com/install | bash";

const MCP_CLIENTS = [
  {
    id: "claude-code",
    name: "Claude Code",
    tag: "Native Hooks + MCP",
    path: "~/.claude.json",
    snippet: `{
  "mcpServers": {
    "maina": {
      "command": "maina",
      "args": ["mcp", "serve", "--stdio", "--client=claude-code"],
      "env": { "MAINA_BUDGET": "focused", "MAINA_DIFF_ONLY": "true" }
    }
  }
}`,
  },
  {
    id: "cursor",
    name: "Cursor",
    tag: "MCP Stdio",
    path: ".cursor/mcp.json",
    snippet: `{
  "mcpServers": {
    "maina": {
      "command": "maina",
      "args": ["mcp", "serve", "--stdio"],
      "env": { "MAINA_CONSTITUTION": ".maina/constitution.md" }
    }
  }
}`,
  },
  {
    id: "windsurf",
    name: "Windsurf",
    tag: "Cascade MCP",
    path: "~/.codeium/windsurf/mcp_config.json",
    snippet: `{
  "mcpServers": {
    "maina": {
      "command": "maina",
      "args": ["mcp", "serve", "--stdio", "--cache-prefix"]
    }
  }
}`,
  },
  {
    id: "cline",
    name: "Cline",
    tag: "VS Code Extension",
    path: "cline_mcp_settings.json",
    snippet: `{
  "mcpServers": {
    "maina": {
      "command": "maina",
      "args": ["mcp", "serve", "--stdio"],
      "alwaysAllow": ["maina_context", "maina_verify"]
    }
  }
}`,
  },
  {
    id: "copilot",
    name: "GitHub Copilot",
    tag: "Agent Mode MCP",
    path: ".vscode/mcp.json",
    snippet: `{
  "servers": {
    "maina": {
      "type": "stdio",
      "command": "maina",
      "args": ["mcp", "serve", "--stdio"]
    }
  }
}`,
  },
  {
    id: "gemini-cli",
    name: "Gemini CLI",
    tag: "KV Cache Pinned",
    path: "~/.gemini/settings.json",
    snippet: `{
  "mcpServers": {
    "maina": {
      "command": "maina",
      "args": ["mcp", "serve", "--stdio", "--cache=gemini"]
    }
  }
}`,
  },
  {
    id: "continue",
    name: "Continue",
    tag: "Context Provider",
    path: "~/.continue/config.yaml",
    snippet: `mcpServers:
  - name: maina
    command: maina
    args: ["mcp", "serve", "--stdio"]`,
  },
  {
    id: "zed",
    name: "Zed AI",
    tag: "Context Server",
    path: "~/.config/zed/settings.json",
    snippet: `{
  "context_servers": {
    "maina": {
      "command": { "path": "maina", "args": ["mcp", "serve", "--stdio"] }
    }
  }
}`,
  },
  {
    id: "roo-code",
    name: "Roo Code",
    tag: "Autonomous Modes",
    path: ".roo/mcp.json",
    snippet: `{
  "mcpServers": {
    "maina": {
      "command": "maina",
      "args": ["mcp", "serve", "--stdio", "--budget=default"]
    }
  }
}`,
  },
  {
    id: "openhands",
    name: "OpenHands",
    tag: "Sandbox Runtime",
    path: "config.toml",
    snippet: `[mcp]
stdio_servers = [
  { name = "maina", command = "maina", args = ["mcp", "serve", "--stdio"] }
]`,
  },
];

const FAQS = [
  {
    q: "Does Maina upload my repository or source diffs to the cloud?",
    a: "No. Maina is strictly local-first. Tree-sitter AST parsing, PageRank, Zoekt trigram search, Biome, Semgrep, Trivy, Secretlint, diff-cover, and Stryker run locally on your machine. Telemetry is opt-in and only transmits anonymized token-delta counts and check latencies—never source code.",
  },
  {
    q: "Can I run Maina completely offline in deterministic mode?",
    a: "Yes. Pass `maina verify --offline --deterministic` to execute the deterministic 17-tool static, security, mutation, and constitution gates with zero network calls. Only the optional Two-Stage AI Adversarial Review requires an LLM endpoint (or local Ollama).",
  },
  {
    q: "How fast is `maina commit --async` during active coding?",
    a: "`maina commit --async` runs fast deterministic checks (Secretlint, AST syntax, Biome, Constitution) inline in under 380ms so your git commit returns immediately, while mutation testing and Two-Stage AI review complete in the background daemon and attach the signed SHA-256 receipt to `refs/notes/maina`.",
  },
  {
    q: "Why AST + PageRank + Leiden instead of standard vector RAG?",
    a: "Vector embeddings chunk files arbitrarily and miss structural call chains. Maina parses real AST symbol graphs, ranks hubs via damped PageRank (d=0.85), detects module boundaries via Leiden clustering, and delivers exact type signatures—cutting input tokens by ~41–68% while eliminating hallucinated internal APIs.",
  },
];

const CONSTITUTION_SAMPLE = `# .maina/constitution.md (v2.4 — KV-Cached System Prefix)
## 1. Security & Secrets
- NEVER call eval(), new Function(), or unsanitized child_process.exec().
- ALL SQL statements must use parameterized queries.
- Zero hardcoded API keys, JWT secrets, or PEM private keys.

## 2. Diff Quality & Testing
- Minimum diff-cover branch coverage: 85%
- No leftover console.log, debugger, TODO, or @ts-ignore pragmas.
- Max cognitive complexity per changed function: 12`;

export function HomeClient({
  initialStats,
  initialReceipts,
}: {
  initialStats: {
    totalCommitsVerified: number;
    totalTestsPassing: number;
    verifyToolsCount: number;
    avgTokenReductionPct: number;
    cacheHitRatePct: number;
  };
  initialReceipts: Receipt[];
}) {
  const [stats, setStats] = useState(initialStats);
  const [receipts, setReceipts] = useState<Receipt[]>(initialReceipts);
  const [receiptFilter, setReceiptFilter] = useState<"ALL" | "VERIFIED" | "WARN" | "BLOCKED">("ALL");
  const [receiptSearch, setReceiptSearch] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [selectedClient, setSelectedClient] = useState(MCP_CLIENTS[0]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [cacheWarm, setCacheWarm] = useState(true);

  const refreshData = useCallback(async () => {
    try {
      const [sRes, rRes] = await Promise.all([
        fetch("/api/stats"),
        fetch(`/api/receipts?status=${receiptFilter === "ALL" ? "" : receiptFilter}&q=${encodeURIComponent(receiptSearch)}&limit=6`),
      ]);
      if (sRes.ok) {
        const sData = await sRes.json();
        setStats(sData);
      }
      if (rRes.ok) {
        const rData = await rRes.json();
        setReceipts(rData.receipts);
      }
    } catch {
      /* noop */
    }
  }, [receiptFilter, receiptSearch]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  return (
    <div className="bg-terminal-grid">
      {/* HERO SECTION */}
      <section className="relative border-b border-white/[0.08] py-10 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 font-mono text-[11px] sm:text-xs text-[#10B981]">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#10B981] animate-pulse" />
                <span>LOCAL-FIRST DEVELOPER OS · MAINAHQ.COM</span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
                Your AI keeps sending the{" "}
                <span className="text-[#F59E0B]">wrong context</span>. Maina gives it what
                matters — and{" "}
                <span className="text-[#10B981]">proves the diff is correct</span> before it
                merges.
              </h1>

              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-zinc-400">
                Maina pairs a deterministic <strong className="text-zinc-200">Tree-sitter AST + PageRank + Zoekt</strong> context engine with a parallel <strong className="text-zinc-200">19-tool cryptographic verification pipeline</strong>. Every verified commit emits a signed SHA-256 receipt.
              </p>

              {/* One-line install box */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.12] bg-[#11131A] p-2.5 pl-3.5 sm:pl-4">
                <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-xs text-zinc-200 sm:text-sm">
                  <span className="text-[#10B981] select-none">$ </span>
                  {INSTALL_CMD}
                </code>
                <div className="shrink-0">
                  <CopyButton text={INSTALL_CMD} label="Copy" />
                </div>
              </div>

              {/* Action links */}
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <Link
                  href="/receipts"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 font-mono text-xs font-semibold text-black transition hover:bg-emerald-400"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Open Live Verify Sandbox</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/commands"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#11131A] px-4 py-2.5 font-mono text-xs font-medium text-zinc-200 transition hover:border-white/30"
                >
                  <Terminal className="h-4 w-4 text-[#38BDF8]" />
                  <span>CLI Flag Playground</span>
                </Link>
              </div>

              {/* Live Stats Ticker */}
              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                <div className="rounded-lg border border-white/[0.08] bg-[#11131A]/80 p-3">
                  <div className="font-mono text-lg font-bold text-white">
                    {stats.totalCommitsVerified}+
                  </div>
                  <div className="font-mono text-[10px] uppercase text-zinc-400">
                    Self-Verified Commits
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#11131A]/80 p-3">
                  <div className="font-mono text-lg font-bold text-[#10B981]">
                    {stats.totalTestsPassing.toLocaleString()}+
                  </div>
                  <div className="font-mono text-[10px] uppercase text-zinc-400">
                    Passing Tests
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#11131A]/80 p-3">
                  <div className="font-mono text-lg font-bold text-[#38BDF8]">
                    {stats.verifyToolsCount}
                  </div>
                  <div className="font-mono text-[10px] uppercase text-zinc-400">
                    Verify Tools
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#11131A]/80 p-3">
                  <div className="font-mono text-lg font-bold text-[#F59E0B]">
                    {stats.avgTokenReductionPct}%
                  </div>
                  <div className="font-mono text-[10px] uppercase text-zinc-400">
                    Token Reduction
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Interactive Live Terminal Emulator */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="min-w-0 lg:col-span-6"
            >
              <TerminalSimulator onReceiptCreated={refreshData} />
            </motion.div>
          </div>
        </div>
      </section>

      {/* PROBLEM CARDS */}
      <section className="border-b border-white/[0.08] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[#EF4444]">
              Why AI Coding Breaks at Scale
            </span>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Three failure modes every AI-native engineering team hits
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 space-y-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]">
                <AlertOctagon className="h-4 w-4" />
              </div>
              <h3 className="font-mono text-base font-semibold text-white">
                Hallucinated SDK APIs
              </h3>
              <p className="text-sm leading-relaxed text-zinc-400">
                Chunk-based RAG misses downstream callers and exact TypeScript signatures. Agents invent phantom methods that fail at runtime or silently drift from internal abstractions.
              </p>
              <div className="pt-2 font-mono text-xs text-[#10B981]">
                Fix → Tree-sitter AST + PageRank exact signature slicing
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 space-y-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]">
                <Zap className="h-4 w-4" />
              </div>
              <h3 className="font-mono text-base font-semibold text-white">
                Bloated Token Bills
              </h3>
              <p className="text-sm leading-relaxed text-zinc-400">
                Dumping 40k tokens of stale files and mutating system prompts busts provider KV caches on every turn, multiplying latency and API spend by 3–5×.
              </p>
              <div className="pt-2 font-mono text-xs text-[#10B981]">
                Fix → Ebbinghaus PR Decay + KV-Pinned Constitution Prefix
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 space-y-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <h3 className="font-mono text-base font-semibold text-white">
                Broken Prod after LGTM
              </h3>
              <p className="text-sm leading-relaxed text-zinc-400">
                AI reviewers praise plausible diffs while missing hardcoded secrets, SQL interpolation, empty catch blocks, and untested edge-case branches.
              </p>
              <div className="pt-2 font-mono text-xs text-[#10B981]">
                Fix → 19 Parallel Gates + Diff-Only Filter + SHA-256 Receipt
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* THREE CORE ENGINES DEEP-DIVE */}
      <section className="border-b border-white/[0.08] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[#38BDF8]">
              Core Architecture
            </span>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Three Deterministic Engines Working in Lockstep
            </h2>
          </div>

          {/* Engine 1: Context Visualizer */}
          <ContextVisualizer />

          {/* Engine 2: Prompt Engine (.maina/constitution.md & Cache Hit Simulator) */}
          <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]">
                  <FileCode2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-mono text-sm font-semibold text-white">
                    Prompt Engine · .maina/constitution.md &amp; KV Cache Simulator
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Immutable prefix pinning preserves 92%+ Anthropic &amp; Gemini prompt cache hit rates
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090A0F] p-1 font-mono text-[11px] sm:text-xs w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setCacheWarm(false)}
                  className={`rounded px-2.5 py-1.5 sm:py-1 text-center cursor-pointer ${
                    !cacheWarm ? "bg-[#EF4444]/20 text-[#EF4444]" : "text-zinc-400"
                  }`}
                >
                  Cold (Unpinned)
                </button>
                <button
                  type="button"
                  onClick={() => setCacheWarm(true)}
                  className={`rounded px-2.5 py-1.5 sm:py-1 text-center cursor-pointer ${
                    cacheWarm ? "bg-[#10B981]/20 text-[#10B981]" : "text-zinc-400"
                  }`}
                >
                  Warm (Pinned)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7 relative">
                <div className="absolute right-3 top-3">
                  <CopyButton text={CONSTITUTION_SAMPLE} label="Copy" />
                </div>
                <pre className="h-full overflow-x-auto rounded-lg border border-white/[0.08] bg-[#090A0F] p-4 font-mono text-xs leading-relaxed text-zinc-300">
                  {CONSTITUTION_SAMPLE}
                </pre>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-lg border border-white/[0.08] bg-[#090A0F] p-4 font-mono text-xs">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>Cache Mode</span>
                    <span className={cacheWarm ? "text-[#10B981]" : "text-[#EF4444]"}>
                      {cacheWarm ? "EPHEMERAL_PREFIX_HIT" : "CACHE_MISS_RECOMPUTE"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>KV Prefix Hit Rate</span>
                    <span className="text-lg font-bold text-white">
                      {cacheWarm ? `${stats.cacheHitRatePct}%` : "14.2%"}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full transition-all duration-300 ${
                        cacheWarm ? "bg-[#10B981]" : "bg-[#EF4444]"
                      }`}
                      style={{ width: cacheWarm ? `${stats.cacheHitRatePct}%` : "14%" }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="rounded border border-white/[0.08] bg-[#11131A] p-2.5">
                      <div className="text-[10px] text-zinc-500">TTFT Latency</div>
                      <div className="mt-0.5 text-sm text-white">
                        {cacheWarm ? "310 ms" : "1,840 ms"}
                      </div>
                    </div>
                    <div className="rounded border border-white/[0.08] bg-[#11131A] p-2.5">
                      <div className="text-[10px] text-zinc-500">Input Cost / Turn</div>
                      <div className="mt-0.5 text-sm text-[#F59E0B]">
                        {cacheWarm ? "$0.0042" : "$0.0290"}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="rounded border border-white/[0.06] bg-[#11131A] p-2.5 text-[11px] text-zinc-400">
                  Constitution hash <span className="text-[#38BDF8]">sha256:4a9c01e8</span> stays pinned at byte 0 of every agent request; volatile diff hunks append strictly at the tail.
                </div>
              </div>
            </div>
          </div>

          {/* Engine 3: 19-Tool Verification Pipeline */}
          <VerifyPipelineInspector />
        </div>
      </section>

      {/* LIVE RECENT VERIFICATIONS FEED */}
      <section className="border-b border-white/[0.08] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="font-mono text-xs uppercase tracking-wider text-[#10B981]">
                SQLite Attestation Ledger
              </span>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                Live Recent Verifications
              </h2>
              <p className="text-sm text-zinc-400">
                Click any commit receipt to inspect its signed SHA-256 JSON payload, diff hunks, and 19-tool breakdown.
              </p>
            </div>

            <Link
              href="/receipts"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#38BDF8] hover:underline"
            >
              <span>View full ledger &amp; live diff sandbox</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Search & Status Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:flex-1 sm:max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={receiptSearch}
                onChange={(e) => setReceiptSearch(e.target.value)}
                placeholder="Filter by hash, branch, repo, or commit message..."
                className="w-full rounded-lg border border-white/10 bg-[#11131A] py-2 pl-9 pr-3 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-4 sm:flex items-center gap-1 rounded-lg border border-white/10 bg-[#11131A] p-1 font-mono text-[11px] sm:text-xs">
              {(["ALL", "VERIFIED", "WARN", "BLOCKED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReceiptFilter(st)}
                  className={`rounded px-2 sm:px-2.5 py-1.5 sm:py-1 text-center transition cursor-pointer ${
                    receiptFilter === st
                      ? "bg-white/10 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Receipt Cards Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {receipts.map((r) => {
              const badgeCls =
                r.status === "VERIFIED"
                  ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]"
                  : r.status === "BLOCKED"
                    ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]"
                    : "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]";

              return (
                <button
                  key={r.hash}
                  type="button"
                  onClick={() => setSelectedReceipt(r)}
                  className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#11131A] p-4 text-left transition hover:border-[#38BDF8]/50 hover:bg-[#141720] cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${badgeCls}`}>
                        {r.status} · {r.score}/100
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">
                        sha256:{r.short_hash}
                      </span>
                    </div>

                    <div className="font-mono text-xs font-medium text-white line-clamp-2 group-hover:text-[#38BDF8] transition">
                      {r.commit_message}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                        <GitBranch className="h-3 w-3" />
                        {r.branch}
                      </span>
                      <span>
                        <span className="text-[#10B981]">+{r.additions}</span>{" "}
                        <span className="text-[#EF4444]">-{r.deletions}</span>
                      </span>
                      <span>{(r.duration_ms / 1000).toFixed(2)}s</span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 font-mono text-[11px] text-zinc-500">
                    <span>{r.repo}</span>
                    <span className="text-zinc-300 group-hover:text-white">
                      Inspect Receipt →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* STACK FIT & MCP ECOSYSTEM GRID */}
      <section className="border-b border-white/[0.08] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[#F59E0B]">
              Universal Agent Compatibility
            </span>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              One Local MCP Server for Every AI Coding Client
            </h2>
            <p className="text-sm text-zinc-400">
              Click any agent below to view its exact <code className="text-zinc-200">mcp.json</code> configuration.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:col-span-7">
              {MCP_CLIENTS.map((client) => {
                const active = selectedClient.id === client.id;
                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => setSelectedClient(client)}
                    className={`flex flex-col items-start justify-between rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      active
                        ? "border-[#10B981] bg-[#10B981]/10"
                        : "border-white/[0.08] bg-[#11131A] hover:border-white/25"
                    }`}
                  >
                    <Cpu className={`h-4 w-4 ${active ? "text-[#10B981]" : "text-zinc-400"}`} />
                    <div className="mt-3">
                      <div className="font-mono text-xs font-semibold text-white">
                        {client.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                        {client.tag}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-4 lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono text-xs font-semibold text-white">
                    {selectedClient.name} Config
                  </div>
                  <div className="font-mono text-[11px] text-zinc-400">
                    {selectedClient.path}
                  </div>
                </div>
                <CopyButton text={selectedClient.snippet} label="Copy Config" />
              </div>
              <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#090A0F] p-3.5 font-mono text-xs leading-relaxed text-[#38BDF8]">
                {selectedClient.snippet}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* COMPARISON MATRIX */}
      <section className="border-b border-white/[0.08] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[#38BDF8]">
              Benchmark Matrix
            </span>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Maina vs. Cloud Reviewers &amp; Manual LGTM
            </h2>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#11131A]">
            <table className="w-full min-w-[680px] text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0B0D13] text-zinc-400">
                  <th className="px-4 py-3.5">Capability</th>
                  <th className="px-4 py-3.5 text-[#10B981]">Maina (Local OS)</th>
                  <th className="px-4 py-3.5">CodeRabbit</th>
                  <th className="px-4 py-3.5">DeepSource</th>
                  <th className="px-4 py-3.5">Manual Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-zinc-300">
                {[
                  ["Pre-commit Local Execution", "Yes (<2s parallel)", "No (PR Cloud only)", "CI / Cloud only", "Slow"],
                  ["AST + PageRank Context Engine", "4-Layer + Ebbinghaus", "No", "No", "N/A"],
                  ["Prompt KV Cache Pinning", "92%+ Hit Rate", "No", "No", "N/A"],
                  ["Verification Gates", "19 Deterministic + AI", "LLM Comments", "Static Rules", "Ad-hoc"],
                  ["Diff-Only Noise Filtering", "Built-in AST Hunk Map", "Partial", "Partial", "Manual"],
                  ["Cryptographic SHA-256 Receipts", "Ed25519 + Git Notes", "No", "No", "No"],
                  ["Zero Source Code Egress", "100% Local Default", "Cloud Upload", "Cloud Upload", "Local"],
                ].map(([cap, maina, cr, ds, manual]) => (
                  <tr key={cap} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-medium text-white">{cap}</td>
                    <td className="px-4 py-3 text-[#10B981] font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {maina}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">{cr}</td>
                    <td className="px-4 py-3 text-zinc-400">{ds}</td>
                    <td className="px-4 py-3 text-zinc-500">{manual}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* TECHNICAL FAQ ACCORDION */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-8">
          <div className="space-y-2 text-center">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#10B981]">
              <Lock className="h-3.5 w-3.5" /> Technical FAQ
            </span>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Security, Speed, &amp; Architecture Guarantees
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#11131A]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-mono text-sm font-medium text-white hover:bg-white/[0.02] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
                        open ? "rotate-180 text-[#10B981]" : ""
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="border-t border-white/[0.06] px-5 py-4 text-sm leading-relaxed text-zinc-400">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <ReceiptModal
        receipt={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
        onUpdated={(updated) => {
          setSelectedReceipt(updated);
          setReceipts((prev) => prev.map((r) => (r.hash === updated.hash ? updated : r)));
        }}
      />
    </div>
  );
}

