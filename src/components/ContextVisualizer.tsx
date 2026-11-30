"use client";

import { useEffect, useState } from "react";
import { Cpu, GitCommit, Layers, Search, Sliders } from "lucide-react";
import type { ContextSimulation } from "@/types/maina";

const TARGET_FILES = [
  "src/auth.ts",
  "src/core/context/pagerank.ts",
  "src/webhooks/stripe.ts",
  "src/mcp/mux.ts",
];

const BUDGET_MODES: Array<{ id: "focused" | "default" | "explore"; label: string; pct: string }> = [
  { id: "focused", label: "Focused", pct: "40%" },
  { id: "default", label: "Default", pct: "60%" },
  { id: "explore", label: "Explore", pct: "80%" },
];

export function ContextVisualizer() {
  const [filePath, setFilePath] = useState("src/auth.ts");
  const [budgetMode, setBudgetMode] = useState<"focused" | "default" | "explore">("default");
  const [decayDays, setDecayDays] = useState(7);
  const [sim, setSim] = useState<ContextSimulation | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/context/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filePath, budgetMode, decayHalfLifeDays: decayDays }),
        });
        const data = await res.json();
        if (active && res.ok) setSim(data);
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [filePath, budgetMode, decayDays]);

  const layerColors: Record<string, string> = {
    "working-set": "bg-[#10B981]",
    "pr-memory": "bg-[#F59E0B]",
    "ast-pagerank": "bg-[#38BDF8]",
    "zoekt-search": "bg-violet-400",
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-semibold text-white">
              4-Layer Context Engine Visualizer
            </h3>
            <p className="text-xs text-zinc-400">
              Live token budget allocation across Working Set, Ebbinghaus PR Memory, AST+PageRank, and Zoekt
            </p>
          </div>
        </div>

        {sim && (
          <div className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-[#090A0F] px-3 py-1.5 font-mono text-xs">
            <span className="text-zinc-500 line-through">
              {sim.baselineTokens.toLocaleString()} tok
            </span>
            <span className="text-[#10B981] font-semibold">
              {sim.optimizedTokens.toLocaleString()} tok (-{sim.reductionPct}%)
            </span>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-1.5">
          <label className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            Target File
          </label>
          <select
            value={filePath}
            onChange={(e) => setFilePath(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-[#38BDF8] focus:outline-none"
          >
            {TARGET_FILES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            Token Budget Profile
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#090A0F] p-1">
            {BUDGET_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setBudgetMode(m.id)}
                className={`rounded-md px-1.5 py-1.5 font-mono text-[11px] sm:text-xs transition cursor-pointer truncate ${
                  budgetMode === m.id
                    ? "bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {m.pct} {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            <span className="flex items-center gap-1">
              <Sliders className="h-3 w-3 text-[#F59E0B]" />
              Ebbinghaus Half-Life (S)
            </span>
            <span className="text-[#F59E0B]">{decayDays} days</span>
          </div>
          <input
            type="range"
            min={1}
            max={30}
            value={decayDays}
            onChange={(e) => setDecayDays(Number(e.target.value))}
            className="w-full accent-[#F59E0B] cursor-pointer"
          />
          <div className="flex justify-between font-mono text-[10px] text-zinc-500">
            <span>1d (strict recency)</span>
            <span>30d (long memory)</span>
          </div>
        </div>
      </div>

      {/* 4 Layer Bars */}
      {sim && (
        <div className={`grid grid-cols-1 gap-4 lg:grid-cols-2 transition-opacity ${loading ? "opacity-75" : "opacity-100"}`}>
          <div className="space-y-3 rounded-lg border border-white/[0.08] bg-[#090A0F] p-4">
            <div className="flex items-center justify-between font-mono text-xs text-zinc-300">
              <span>Token Allocation by Layer</span>
              <span className="text-[#10B981]">KV Cache Est: {sim.kvCacheHitEstimatePct}%</span>
            </div>
            <div className="space-y-3">
              {sim.layers.map((layer) => {
                const widthPct = Math.min(100, Math.round((layer.tokens / sim.optimizedTokens) * 100));
                return (
                  <div key={layer.id} className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-zinc-200">{layer.name}</span>
                      <span className="text-zinc-400">
                        <strong className="text-white">{layer.tokens.toLocaleString()}</strong> tok{" "}
                        <span className="text-[10px] text-zinc-500">
                          (raw {layer.rawTokens.toLocaleString()})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full transition-all duration-300 ${layerColors[layer.id] || "bg-[#38BDF8]"}`}
                        style={{ width: `${Math.max(6, widthPct)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-zinc-500">{layer.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            {/* Ebbinghaus PR Decay Table */}
            <div className="rounded-lg border border-white/[0.08] bg-[#090A0F] p-4 space-y-2.5">
              <div className="flex items-center justify-between font-mono text-xs text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <GitCommit className="h-3.5 w-3.5 text-[#F59E0B]" />
                  PR Memory Retention (R = e^(-t/{decayDays}))
                </span>
                <span className="text-[10px] text-zinc-500">Cutoff: R ≥ 0.28</span>
              </div>
              <div className="space-y-1.5">
                {sim.prMemories.map((pr) => (
                  <div
                    key={pr.pr}
                    className={`flex items-center justify-between rounded border px-2.5 py-1.5 font-mono text-[11px] ${
                      pr.included
                        ? "border-[#F59E0B]/30 bg-[#F59E0B]/5 text-zinc-200"
                        : "border-white/[0.05] bg-white/[0.02] text-zinc-500 line-through"
                    }`}
                  >
                    <span className="truncate">
                      {pr.pr} · {pr.title} ({pr.ageDays}d)
                    </span>
                    <span className={pr.included ? "text-[#F59E0B]" : "text-zinc-600"}>
                      R={pr.retention} · {pr.included ? `${pr.tokens}t` : "pruned"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* AST + PageRank Graph Nodes */}
            <div className="rounded-lg border border-white/[0.08] bg-[#090A0F] p-4 space-y-2.5">
              <div className="flex items-center justify-between font-mono text-xs text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 text-[#38BDF8]" />
                  AST + PageRank Nodes Included
                </span>
                <span className="flex items-center gap-1 text-[10px] text-zinc-500">
                  <Search className="h-3 w-3" /> Zoekt Ready
                </span>
              </div>
              <div className="space-y-1.5">
                {sim.astNodes.map((n) => (
                  <div
                    key={n.symbol}
                    className={`flex items-center justify-between rounded border px-2.5 py-1.5 font-mono text-[11px] ${
                      n.included
                        ? "border-[#38BDF8]/30 bg-[#38BDF8]/5 text-zinc-200"
                        : "border-white/[0.05] text-zinc-500 opacity-60"
                    }`}
                  >
                    <span className="truncate">{n.symbol}</span>
                    <span className="shrink-0 pl-2 text-[#38BDF8]">
                      PR {n.pagerank.toFixed(2)} · {n.included ? `${n.tokens}t` : "budget-cut"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

