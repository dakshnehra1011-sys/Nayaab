"use client";

import { useState } from "react";
import { CheckCircle2, EyeOff, Filter, Play, ShieldCheck, AlertTriangle } from "lucide-react";

interface PipelineTool {
  name: string;
  lane: "Static & Lint" | "Security & Secrets" | "Quality & Mutation" | "AI & Policy" | "Attestation";
  ms: number;
  untouchedNoise: number;
  diffFindings: number;
}

const TOOLS: PipelineTool[] = [
  { name: "Biome", lane: "Static & Lint", ms: 42, untouchedNoise: 14, diffFindings: 0 },
  { name: "AST Typecheck", lane: "Static & Lint", ms: 184, untouchedNoise: 0, diffFindings: 0 },
  { name: "Dead Code Pruner", lane: "Static & Lint", ms: 65, untouchedNoise: 6, diffFindings: 0 },
  { name: "Bundle Budget", lane: "Static & Lint", ms: 91, untouchedNoise: 0, diffFindings: 0 },
  { name: "Semgrep", lane: "Security & Secrets", ms: 215, untouchedNoise: 11, diffFindings: 0 },
  { name: "Trivy", lane: "Security & Secrets", ms: 168, untouchedNoise: 3, diffFindings: 0 },
  { name: "Secretlint", lane: "Security & Secrets", ms: 29, untouchedNoise: 0, diffFindings: 0 },
  { name: "SQLi/XSS Probe", lane: "Security & Secrets", ms: 112, untouchedNoise: 2, diffFindings: 0 },
  { name: "License Audit", lane: "Security & Secrets", ms: 38, untouchedNoise: 0, diffFindings: 0 },
  { name: "Lockfile Integrity", lane: "Security & Secrets", ms: 24, untouchedNoise: 0, diffFindings: 0 },
  { name: "SonarQube", lane: "Quality & Mutation", ms: 244, untouchedNoise: 19, diffFindings: 0 },
  { name: "diff-cover", lane: "Quality & Mutation", ms: 137, untouchedNoise: 0, diffFindings: 0 },
  { name: "Stryker", lane: "Quality & Mutation", ms: 412, untouchedNoise: 0, diffFindings: 0 },
  { name: "Slop Detector", lane: "Quality & Mutation", ms: 31, untouchedNoise: 8, diffFindings: 0 },
  { name: "Dependency Guard", lane: "Quality & Mutation", ms: 54, untouchedNoise: 1, diffFindings: 0 },
  { name: "Constitution Enforcer", lane: "AI & Policy", ms: 19, untouchedNoise: 0, diffFindings: 0 },
  { name: "AI Stage 1 (Diff Spec)", lane: "AI & Policy", ms: 310, untouchedNoise: 0, diffFindings: 0 },
  { name: "AI Stage 2 (Adversarial)", lane: "AI & Policy", ms: 365, untouchedNoise: 0, diffFindings: 0 },
  { name: "Cryptographic Attestor", lane: "Attestation", ms: 14, untouchedNoise: 0, diffFindings: 0 },
];

export function VerifyPipelineInspector() {
  const [diffOnly, setDiffOnly] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(19);

  const totalNoiseHidden = TOOLS.reduce((acc, t) => acc + t.untouchedNoise, 0);

  const handleRunParallel = async () => {
    if (simulating) return;
    setSimulating(true);
    setActiveIndex(0);
    for (let i = 1; i <= TOOLS.length; i++) {
      await new Promise((r) => setTimeout(r, 65));
      setActiveIndex(i);
    }
    setSimulating(false);
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-semibold text-white">
              19-Tool Verification Pipeline Inspector
            </h3>
            <p className="text-xs text-zinc-400">
              Parallel worker execution with AST hunk-line intersection to strip legacy repository noise
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setDiffOnly((v) => !v)}
            className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-[11px] sm:text-xs transition cursor-pointer ${
              diffOnly
                ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]"
                : "border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B]"
            }`}
          >
            {diffOnly ? <Filter className="h-3.5 w-3.5 shrink-0" /> : <EyeOff className="h-3.5 w-3.5 shrink-0" />}
            <span className="sm:hidden">
              Diff-Only: {diffOnly ? `ON (${totalNoiseHidden} hidden)` : `OFF (${totalNoiseHidden} shown)`}
            </span>
            <span className="hidden sm:inline">
              Diff-Only Filter: {diffOnly ? `ON (${totalNoiseHidden} noise warns hidden)` : `OFF (${totalNoiseHidden} legacy warns shown)`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleRunParallel}
            disabled={simulating}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#090A0F] px-3 py-1.5 font-mono text-[11px] sm:text-xs text-white hover:border-[#38BDF8]/50 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-3 w-3 text-[#38BDF8]" />
            <span>{simulating ? "Running..." : "Run Pipeline"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((tool, idx) => {
          const done = idx < activeIndex;
          const showNoise = !diffOnly && tool.untouchedNoise > 0;
          return (
            <div
              key={tool.name}
              className={`rounded-lg border p-3 transition ${
                !done
                  ? "border-white/[0.05] bg-[#090A0F]/60 opacity-50"
                  : showNoise
                    ? "border-[#F59E0B]/40 bg-[#F59E0B]/5"
                    : "border-white/[0.08] bg-[#090A0F]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-white truncate">
                  {tool.name}
                </span>
                {done ? (
                  showNoise ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                  )
                ) : (
                  <span className="h-2 w-2 rounded-full bg-zinc-600 animate-pulse" />
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px]">
                <span className="text-zinc-500">{tool.lane}</span>
                <span className="text-zinc-400">{tool.ms}ms</span>
              </div>
              <div className="mt-2 font-mono text-[10px]">
                {showNoise ? (
                  <span className="text-[#F59E0B]">
                    {tool.untouchedNoise} pre-existing file warnings
                  </span>
                ) : tool.untouchedNoise > 0 ? (
                  <span className="text-[#10B981]">
                    0 diff issues ({tool.untouchedNoise} untouched filtered)
                  </span>
                ) : (
                  <span className="text-[#10B981]">0 diff issues · verified</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

