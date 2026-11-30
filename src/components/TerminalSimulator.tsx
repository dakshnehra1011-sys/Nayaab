"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Terminal as TerminalIcon } from "lucide-react";

interface TermLine {
  id: string;
  text: string;
  tone?: "default" | "green" | "amber" | "cyan" | "red" | "muted";
}

const PRESET_COMMANDS = [
  "maina setup",
  "maina context ./src/auth.ts",
  "maina verify",
  "maina commit",
];

export function TerminalSimulator({
  onReceiptCreated,
}: {
  onReceiptCreated?: () => void;
}) {
  const [lines, setLines] = useState<TermLine[]>([
    { id: "init-1", text: "maina-os v2.4.1 (local-first engine · sqlite WAL active)", tone: "muted" },
    { id: "init-2", text: "Type a command or click a preset below to stream live execution.", tone: "muted" },
    { id: "init-3", text: "$ maina context ./src/auth.ts --budget=focused", tone: "cyan" },
    { id: "init-4", text: "├─ Working Set: 1,180 tok · PR Memory (7d): 362 tok", tone: "default" },
    { id: "init-5", text: "├─ Tree-sitter AST + PageRank (d=0.85): 1,120 tok · Zoekt: 410 tok", tone: "default" },
    { id: "init-6", text: "└─ Budget packed: 11.2k → 3.4k tokens (-70%) · KV Cache Hit 94.2%", tone: "green" },
  ]);
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [tokenMeters, setTokenMeters] = useState({ before: 11200, after: 3400 });
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines, progress]);

  const appendLinesGradually = async (items: Array<{ text: string; tone?: TermLine["tone"]; delay?: number; prog?: number }>) => {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.prog !== undefined) setProgress(item.prog);
      await new Promise((r) => setTimeout(r, item.delay ?? 110));
      setLines((prev) => [
        ...prev,
        { id: `${Date.now()}-${i}-${Math.random()}`, text: item.text, tone: item.tone },
      ]);
    }
    setProgress(null);
  };

  const runCommand = async (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd || running) return;

    if (cmd === "clear") {
      setLines([{ id: "clr", text: "Terminal cleared. Try: maina setup | maina context ./src/auth.ts | maina verify | maina commit", tone: "muted" }]);
      setInput("");
      return;
    }

    setRunning(true);
    setInput("");
    setLines((prev) => [...prev, { id: `cmd-${Date.now()}`, text: `$ ${cmd}`, tone: "cyan" }]);

    try {
      if (cmd.startsWith("maina setup")) {
        await appendLinesGradually([
          { text: "[1/4] Scanning git tree (142 files, 18.4k LOC)...", tone: "default", prog: 25 },
          { text: "[2/4] Building Tree-sitter AST + PageRank call graph (6 Leiden clusters)...", tone: "cyan", prog: 55 },
          { text: "[3/4] Memory-mapping Zoekt trigram index (.maina/index.zkt · 11ms)...", tone: "default", prog: 82 },
          { text: "[4/4] Detected MCP clients: Claude Code, Cursor, Gemini CLI -> patched mcp.json", tone: "amber", prog: 100 },
          { text: "✓ Setup complete. .maina/constitution.md pinned for KV prefix caching.", tone: "green" },
        ]);
      } else if (cmd.startsWith("maina context")) {
        const target = cmd.split(/\s+/)[2] || "./src/auth.ts";
        const res = await fetch("/api/context/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filePath: target, budgetMode: "focused", decayHalfLifeDays: 7 }),
        });
        const sim = await res.json();
        setTokenMeters({ before: sim.baselineTokens, after: sim.optimizedTokens });
        await appendLinesGradually([
          { text: `Resolving AST neighborhood for ${target}...`, tone: "default", prog: 30 },
          { text: `├─ ${sim.layers[0].name}: ${sim.layers[0].tokens.toLocaleString()} tokens`, tone: "default", prog: 50 },
          { text: `├─ ${sim.layers[1].name}: ${sim.layers[1].tokens.toLocaleString()} tokens`, tone: "amber", prog: 70 },
          { text: `├─ ${sim.layers[2].name}: ${sim.layers[2].tokens.toLocaleString()} tokens`, tone: "cyan", prog: 90 },
          { text: `├─ ${sim.layers[3].name}: ${sim.layers[3].tokens.toLocaleString()} tokens`, tone: "default", prog: 100 },
          {
            text: `✓ Packed ${(sim.baselineTokens / 1000).toFixed(1)}k → ${(sim.optimizedTokens / 1000).toFixed(1)}k tokens (-${sim.reductionPct}%) | Cache hit est: ${sim.kvCacheHitEstimatePct}%`,
            tone: "green",
          },
        ]);
      } else if (cmd.startsWith("maina verify") || cmd.startsWith("maina commit")) {
        const isCommit = cmd.startsWith("maina commit");
        const sampleCode = `export async function verifySession(token: string, expected: string) {\n  const a = Buffer.from(token);\n  const b = Buffer.from(expected);\n  if (a.length !== b.length) return false;\n  return crypto.timingSafeEqual(a, b);\n}`;
        await appendLinesGradually([
          { text: "Spawning 19 parallel verification workers (diff-only filter ON)...", tone: "default", prog: 20 },
          { text: "├─ Static & Lint: Biome, AST Typecheck, Dead Code Pruner, Bundle Budget [PASS]", tone: "green", prog: 45 },
          { text: "├─ Security & Secrets: Semgrep, Trivy, Secretlint, SQLi/XSS, License [PASS]", tone: "green", prog: 70 },
          { text: "├─ Quality & AI: SonarQube, diff-cover (94%), Stryker, Slop Detector, 2-Stage AI [PASS]", tone: "cyan", prog: 90 },
        ]);
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: sampleCode,
            filename: "src/auth/verify.ts",
            commitMessage: isCommit
              ? "feat(auth): constant-time session token verification"
              : "verify(sandbox): terminal simulator check",
            branch: "feat/terminal-verify",
          }),
        });
        const data = await res.json();
        const r = data.receipt;
        setTokenMeters({ before: r.tokens_before, after: r.tokens_after });
        await appendLinesGradually([
          {
            text: `✓ Receipt sealed: sha256:${r.short_hash}... (${r.score}/100 · ${r.duration_ms}ms · ${r.diff_only_filtered} legacy warns hidden)`,
            tone: "green",
            prog: 100,
          },
          {
            text: isCommit
              ? `✓ Committed to ${r.branch} with git note refs/notes/maina -> ${r.commit_sha}`
              : `✓ Stored in SQLite ledger (/receipts). Signature: ${r.signature.slice(0, 32)}...`,
            tone: "amber",
          },
        ]);
        onReceiptCreated?.();
      } else if (cmd.startsWith("maina stats")) {
        const res = await fetch("/api/stats");
        const s = await res.json();
        await appendLinesGradually([
          { text: `Commits Self-Verified : ${s.totalCommitsVerified}`, tone: "green", prog: 40 },
          { text: `Avg Token Reduction   : ${s.avgTokenReductionPct}%`, tone: "amber", prog: 70 },
          { text: `Prompt KV Cache Hit   : ${s.cacheHitRatePct}%`, tone: "cyan", prog: 100 },
          { text: `Verify Pipeline       : ${s.verifyToolsCount} tools active`, tone: "default" },
        ]);
      } else if (cmd === "help") {
        await appendLinesGradually([
          { text: "Available commands: maina setup | maina context ./src/auth.ts | maina verify | maina commit | maina stats | clear", tone: "amber" },
        ]);
      } else {
        await appendLinesGradually([
          { text: `Unknown command '${cmd}'. Try: maina setup, maina context ./src/auth.ts, maina verify, maina commit, or help`, tone: "red" },
        ]);
      }
    } catch (e) {
      setLines((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, text: `Error executing command: ${String(e)}`, tone: "red" },
      ]);
    } finally {
      setRunning(false);
    }
  };

  const toneColor = (tone?: TermLine["tone"]) => {
    switch (tone) {
      case "green":
        return "text-[#10B981]";
      case "amber":
        return "text-[#F59E0B]";
      case "cyan":
        return "text-[#38BDF8]";
      case "red":
        return "text-[#EF4444]";
      case "muted":
        return "text-zinc-500";
      default:
        return "text-zinc-200";
    }
  };

  const reductionPct = Math.round(((tokenMeters.before - tokenMeters.after) / tokenMeters.before) * 100);

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0D13] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
      {/* Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#11131A] px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#EF4444]/80" />
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#F59E0B]/80" />
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#10B981]/80" />
          <span className="ml-1.5 flex items-center gap-1.5 font-mono text-[11px] sm:text-xs text-zinc-400 truncate">
            <TerminalIcon className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
            <span className="truncate">maina-cli — zsh</span>
          </span>
        </div>

        {/* Live Token Reduction Meter */}
        <div className="flex items-center gap-1.5 rounded border border-white/[0.08] bg-[#090A0F] px-2 py-1 font-mono text-[10px] sm:text-[11px]">
          <span className="hidden sm:inline text-zinc-400">Context:</span>
          <span className="text-zinc-500 line-through">{(tokenMeters.before / 1000).toFixed(1)}k</span>
          <span className="text-[#10B981] font-semibold">
            {(tokenMeters.after / 1000).toFixed(1)}k (-{reductionPct}%)
          </span>
        </div>
      </div>

      {/* Preset clickable chips */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.06] bg-[#0E1017] px-3 py-2 sm:px-4">
        <span className="mr-0.5 font-mono text-[11px] text-zinc-500">Run:</span>
        {PRESET_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            disabled={running}
            onClick={() => runCommand(cmd)}
            className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#11131A] px-2 py-1 font-mono text-[10px] sm:text-[11px] text-zinc-300 transition hover:border-[#10B981]/50 hover:text-[#10B981] disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-2.5 w-2.5 text-[#10B981]" />
            <span>{cmd}</span>
          </button>
        ))}
        <button
          type="button"
          disabled={running}
          onClick={() => runCommand("clear")}
          className="ml-auto inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1 font-mono text-[10px] sm:text-[11px] text-zinc-400 hover:text-white cursor-pointer"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Output Log */}
      <div
        ref={scrollRef}
        className="h-64 sm:h-72 overflow-y-auto overflow-x-auto p-3 sm:p-4 font-mono text-[11px] sm:text-xs leading-relaxed space-y-1.5"
      >
        {lines.map((line) => (
          <div key={line.id} className={`${toneColor(line.tone)} whitespace-pre-wrap break-words`}>
            {line.text}
          </div>
        ))}

        {progress !== null && (
          <div className="pt-2">
            <div className="flex items-center justify-between text-[11px] text-[#38BDF8] mb-1">
              <span>Executing pipeline...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#10B981] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Interactive Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(input);
        }}
        className="flex items-center gap-2 border-t border-white/[0.08] bg-[#11131A] px-3 py-2.5 sm:px-4 font-mono text-xs"
      >
        <span className="shrink-0 text-[#10B981] font-semibold">❯</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={running}
          placeholder="Type command (maina verify, stats...)"
          className="min-w-0 flex-1 bg-transparent text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={running || !input.trim()}
          className="shrink-0 rounded border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
        >
          Enter
        </button>
      </form>
    </div>
  );
}

