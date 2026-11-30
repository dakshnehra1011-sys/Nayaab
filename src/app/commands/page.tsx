"use client";

import { useMemo, useState } from "react";
import { SlidersHorizontal, Terminal } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";

interface CommandDef {
  id: string;
  name: string;
  usage: string;
  summary: string;
  defaultTarget?: string;
  flags: Array<{
    flag: string;
    label: string;
    desc: string;
    defaultOn?: boolean;
  }>;
}

const COMMANDS: CommandDef[] = [
  {
    id: "setup",
    name: "maina setup",
    usage: "maina setup [flags]",
    summary:
      "Indexes repository AST + PageRank call graph, builds local Zoekt trigram shards, scaffolds .maina/constitution.md, and auto-configures MCP clients.",
    flags: [
      { flag: "--mcp=auto", label: "Auto-configure MCP", desc: "Detect Claude Code, Cursor, Gemini CLI, Zed", defaultOn: true },
      { flag: "--wiki", label: "Compile Wiki", desc: "Generate Leiden community markdown docs", defaultOn: true },
      { flag: "--json", label: "JSON Output", desc: "Emit machine-readable setup telemetry" },
    ],
  },
  {
    id: "context",
    name: "maina context",
    usage: "maina context <file-or-symbol> [flags]",
    summary:
      "Assembles a deterministic 4-layer token-budgeted context bundle (Working Set, Ebbinghaus PR Memory, Tree-sitter AST+PageRank, Zoekt).",
    defaultTarget: "./src/auth.ts",
    flags: [
      { flag: "--budget=focused", label: "Focused (40%)", desc: "Strict token cap for narrow edits", defaultOn: true },
      { flag: "--budget=explore", label: "Explore (80%)", desc: "Expand 2-hop Leiden neighborhood" },
      { flag: "--decay=7d", label: "7d PR Decay", desc: "Ebbinghaus half-life S=7 days", defaultOn: true },
      { flag: "--json", label: "JSON Output", desc: "Return structured layer metrics & symbols" },
    ],
  },
  {
    id: "verify",
    name: "maina verify",
    usage: "maina verify [flags]",
    summary:
      "Runs all 19 verification tools in parallel (Biome, Semgrep, Trivy, Secretlint, SonarQube, diff-cover, Stryker, Slop Detector, 2-Stage AI Review) and signs a SHA-256 receipt.",
    flags: [
      { flag: "--diff-only", label: "Diff-Only Filter", desc: "Hide warnings on untouched legacy lines", defaultOn: true },
      { flag: "--offline", label: "Offline Deterministic", desc: "Zero network calls; skip remote AI stage" },
      { flag: "--strict", label: "Strict Constitution", desc: "Fail on WARN-level complexity or coverage" },
      { flag: "--json", label: "JSON Receipt", desc: "Print signed SHA-256 receipt JSON to stdout" },
    ],
  },
  {
    id: "commit",
    name: "maina commit",
    usage: "maina commit -m \"<msg>\" [flags]",
    summary:
      "Executes verification gates and seals the cryptographic receipt into git notes (refs/notes/maina) alongside your commit.",
    defaultTarget: "-m \"feat(auth): enforce PKCE timingSafeEqual\"",
    flags: [
      { flag: "--async", label: "Async Background", desc: "Fast inline gates (<380ms); finish mutation/AI async", defaultOn: true },
      { flag: "--diff-only", label: "Diff-Only Filter", desc: "Only check staged diff hunks", defaultOn: true },
      { flag: "--json", label: "JSON Output", desc: "Output commit SHA + receipt hash" },
    ],
  },
  {
    id: "stats",
    name: "maina stats",
    usage: "maina stats [flags]",
    summary:
      "Displays local SQLite analytics for verified commits, average token reduction, prompt KV cache hit rate, and false-positive trends.",
    flags: [
      { flag: "--cache", label: "KV Cache Metrics", desc: "Include Anthropic/Gemini prefix hit breakdown", defaultOn: true },
      { flag: "--since=7d", label: "Last 7 Days", desc: "Window aggregation over 7 days" },
      { flag: "--json", label: "JSON Output", desc: "Print metrics as JSON" },
    ],
  },
  {
    id: "apply-fix",
    name: "maina apply-fix",
    usage: "maina apply-fix <receipt-hash> [flags]",
    summary:
      "Applies deterministic AST codemods or Biome/Slop cleanups proposed by the latest verification receipt.",
    defaultTarget: "9f4c21a8e2b0",
    flags: [
      { flag: "--safe-only", label: "Safe Codemods Only", desc: "Skip behavior-changing refactors", defaultOn: true },
      { flag: "--reverify", label: "Auto Re-verify", desc: "Re-run 19-tool pipeline after patching", defaultOn: true },
      { flag: "--json", label: "JSON Output", desc: "Emit patched file summary as JSON" },
    ],
  },
];

export default function CommandsPage() {
  const [selectedId, setSelectedId] = useState<string>("context");
  const activeCmd = COMMANDS.find((c) => c.id === selectedId) || COMMANDS[0];

  const [enabledFlags, setEnabledFlags] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const cmd of COMMANDS) {
      for (const f of cmd.flags) {
        init[`${cmd.id}:${f.flag}`] = Boolean(f.defaultOn);
      }
    }
    return init;
  });

  const toggleFlag = (cmdId: string, flag: string) => {
    const key = `${cmdId}:${flag}`;
    setEnabledFlags((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Mutually exclusive budgets
      if (flag === "--budget=focused" && next[key]) next[`${cmdId}:--budget=explore`] = false;
      if (flag === "--budget=explore" && next[key]) next[`${cmdId}:--budget=focused`] = false;
      return next;
    });
  };

  const activeFlagList = activeCmd.flags
    .filter((f) => enabledFlags[`${activeCmd.id}:${f.flag}`])
    .map((f) => f.flag);

  const builtCommand = [activeCmd.name, activeCmd.defaultTarget, ...activeFlagList]
    .filter(Boolean)
    .join(" ");

  const sampleOutput = useMemo(() => {
    const isJson = activeFlagList.includes("--json");
    const isDiffOnly = activeFlagList.includes("--diff-only");
    const isExplore = activeFlagList.includes("--budget=explore");
    const isAsync = activeFlagList.includes("--async");
    const isOffline = activeFlagList.includes("--offline");

    if (isJson) {
      return JSON.stringify(
        {
          command: activeCmd.name,
          status: "OK",
          flags: activeFlagList,
          metrics:
            activeCmd.id === "context"
              ? {
                  baselineTokens: 12480,
                  packedTokens: isExplore ? 6940 : 3410,
                  reductionPct: isExplore ? 44 : 73,
                  kvCacheHitEstimate: isExplore ? 0.865 : 0.942,
                }
              : {
                  toolsExecuted: isOffline ? 17 : 19,
                  diffOnlyFiltered: isDiffOnly ? 17 : 0,
                  asyncDaemon: isAsync,
                  receiptSha256: "e3b0c44298fc1c149afbf4c8996fb924",
                },
        },
        null,
        2
      );
    }

    if (activeCmd.id === "context") {
      return `maina context · ${isExplore ? "80% Explore" : "40% Focused"}
├─ Working Set           : ${isExplore ? "1,850" : "1,180"} tokens
├─ PR Memory (Ebbinghaus): ${activeFlagList.includes("--decay=7d") ? "362" : "890"} tokens
├─ Tree-sitter AST+PR    : ${isExplore ? "3,240" : "1,120"} tokens
├─ Zoekt Trigram Search  : ${isExplore ? "1,490" : "410"} tokens
└─ Packed Total          : 12.5k → ${isExplore ? "6.9k (-44%)" : "3.1k (-75%)"} tokens`;
    }

    if (activeCmd.id === "verify") {
      return `maina verify · ${isOffline ? "17 deterministic gates (offline)" : "19 parallel gates"}
├─ Diff-Only Filter : ${isDiffOnly ? "ON (17 pre-existing legacy warns suppressed)" : "OFF (showing all repo diagnostics)"}
├─ Biome / Semgrep / Secretlint / Trivy : PASS
├─ diff-cover (94.6%) / Stryker (88.2%)  : PASS
${isOffline ? "├─ Two-Stage AI Review                   : SKIPPED (--offline)" : "├─ Two-Stage AI Adversarial Review       : PASS"}
└─ Receipt Sealed   : sha256:9f4c21a8e2b0 (score 98/100)`;
    }

    if (activeCmd.id === "commit") {
      return isAsync
        ? `[inline 312ms] Secretlint + AST Typecheck + Biome + Constitution: PASS
[git commit] Created commit 7d8e104 on feat/auth
[daemon] Background Stryker + 2-Stage AI Review queued -> will seal refs/notes/maina`
        : `[sync 1,890ms] All 19 verification tools: PASS (score 98/100)
[git commit] Created commit 7d8e104 with SHA-256 note attached`;
    }

    if (activeCmd.id === "setup") {
      return `✓ Tree-sitter AST parsed 142 files (6 Leiden communities)
✓ Zoekt trigram index written to .maina/index.zkt
${activeFlagList.includes("--wiki") ? "✓ Auto-compiled 6 architectural wiki pages (/wiki)\n" : ""}${activeFlagList.includes("--mcp=auto") ? "✓ Configured MCP server in Claude Code, Cursor, Gemini CLI" : "ℹ Skipped MCP auto-config"}`;
    }

    if (activeCmd.id === "stats") {
      return `Maina Local Telemetry (${activeFlagList.includes("--since=7d") ? "Last 7d" : "All Time"})
├─ Commits Verified : 250+
├─ Token Reduction  : 41% avg
${activeFlagList.includes("--cache") ? "├─ KV Cache Hit Rate: 92.4% (prefix pinned)\n" : ""}└─ False Positives  : 0.8%`;
    }

    return `Inspecting receipt ${activeCmd.defaultTarget}...
├─ Applying 2 deterministic AST / Biome fixes (${activeFlagList.includes("--safe-only") ? "safe-only" : "full"})
${activeFlagList.includes("--reverify") ? "└─ Re-running 19-tool verify... PASS (100/100)" : "└─ Patch written to working tree"}`;
  }, [activeCmd, activeFlagList]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <div className="space-y-2 border-b border-white/[0.08] pb-6">
        <div className="inline-flex items-center gap-2 font-mono text-xs text-[#38BDF8]">
          <Terminal className="h-3.5 w-3.5" />
          <span>CLI REFERENCE &amp; FLAG PLAYGROUND</span>
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          Maina CLI Commands &amp; Interactive Flag Builder
        </h1>
        <p className="max-w-2xl text-sm text-zinc-400">
          Select any command and toggle CLI flags to preview the exact invocation and deterministic terminal or JSON output in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Mobile Compact Command Picker */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:hidden">
          {COMMANDS.map((cmd) => {
            const active = cmd.id === activeCmd.id;
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => setSelectedId(cmd.id)}
                className={`rounded-lg border px-3 py-2 text-left font-mono text-xs transition cursor-pointer ${
                  active
                    ? "border-[#10B981]/60 bg-[#10B981]/10 text-[#10B981] font-semibold"
                    : "border-white/[0.08] bg-[#11131A] text-zinc-300"
                }`}
              >
                {cmd.name}
              </button>
            );
          })}
        </div>

        {/* Desktop Command Selector */}
        <div className="hidden lg:block space-y-2 lg:col-span-4">
          {COMMANDS.map((cmd) => {
            const active = cmd.id === activeCmd.id;
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => setSelectedId(cmd.id)}
                className={`w-full rounded-xl border p-4 text-left transition cursor-pointer ${
                  active
                    ? "border-[#10B981]/60 bg-[#10B981]/10"
                    : "border-white/[0.08] bg-[#11131A] hover:border-white/20"
                }`}
              >
                <div className="font-mono text-sm font-semibold text-white">{cmd.name}</div>
                <div className="mt-1 text-xs text-zinc-400 line-clamp-2">{cmd.summary}</div>
              </button>
            );
          })}
        </div>

        {/* Flag Builder & Live Preview */}
        <div className="min-w-0 space-y-5 lg:col-span-8">
          <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-mono text-lg font-bold text-white">{activeCmd.name}</h2>
                <p className="text-xs text-zinc-400 mt-1">{activeCmd.summary}</p>
              </div>
              <span className="rounded border border-white/10 bg-[#090A0F] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
                {activeCmd.usage}
              </span>
            </div>

            {/* Interactive Flag Toggles */}
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-2 font-mono text-xs text-zinc-300">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Toggle Flags</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {activeCmd.flags.map((f) => {
                  const checked = Boolean(enabledFlags[`${activeCmd.id}:${f.flag}`]);
                  return (
                    <button
                      key={f.flag}
                      type="button"
                      onClick={() => toggleFlag(activeCmd.id, f.flag)}
                      className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-left transition cursor-pointer ${
                        checked
                          ? "border-[#38BDF8]/50 bg-[#38BDF8]/10"
                          : "border-white/[0.08] bg-[#090A0F] hover:border-white/20"
                      }`}
                    >
                      <div>
                        <div className="font-mono text-xs font-semibold text-white">
                          {f.flag}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-400">{f.desc}</div>
                      </div>
                      <span
                        className={`mt-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          checked ? "bg-[#38BDF8] text-black font-semibold" : "bg-white/10 text-zinc-400"
                        }`}
                      >
                        {checked ? "ON" : "OFF"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Built Command Box */}
            <div className="space-y-1.5 pt-2">
              <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Live Command Preview
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#10B981]/40 bg-[#090A0F] px-4 py-3">
                <code className="font-mono text-xs text-[#10B981] sm:text-sm break-all">
                  $ {builtCommand}
                </code>
                <CopyButton text={builtCommand} label="Copy" />
              </div>
            </div>

            {/* Live Sample Output */}
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Simulated Output ({activeFlagList.includes("--json") ? "JSON" : "Terminal"})
              </div>
              <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#090A0F] p-4 font-mono text-xs leading-relaxed text-zinc-200">
                {sampleOutput}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

