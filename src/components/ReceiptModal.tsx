"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Flag,
  GitBranch,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import type { Receipt, VerifyCheck } from "@/types/maina";
import { CopyButton } from "./CopyButton";

interface ReceiptModalProps {
  receipt: Receipt | null;
  onClose: () => void;
  onUpdated?: (updated: Receipt) => void;
}

export function ReceiptModal({ receipt, onClose, onUpdated }: ReceiptModalProps) {
  const [viewMode, setViewMode] = useState<"inspector" | "json">("inspector");
  const [diffOnly, setDiffOnly] = useState(true);
  const [reportingTool, setReportingTool] = useState<string | null>(null);
  const [fpReason, setFpReason] = useState("");
  const [fpRuleId, setFpRuleId] = useState("");
  const [submittingFp, setSubmittingFp] = useState(false);
  const [fpMessage, setFpMessage] = useState<string | null>(null);

  if (!receipt) return null;

  const statusColor =
    receipt.status === "VERIFIED"
      ? "text-[#10B981] border-[#10B981]/40 bg-[#10B981]/10"
      : receipt.status === "BLOCKED"
        ? "text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10"
        : "text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10";

  const reductionPct = Math.round(
    ((receipt.tokens_before - receipt.tokens_after) / Math.max(1, receipt.tokens_before)) * 100
  );

  const handleReportFalsePositive = async (check: VerifyCheck) => {
    setSubmittingFp(true);
    setFpMessage(null);
    try {
      const res = await fetch(`/api/receipts/${receipt.hash}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool: check.tool,
          ruleId: fpRuleId || check.findings[0]?.ruleId || `${check.tool.toUpperCase()}-FP`,
          reason: fpReason || "Reviewer marked finding as intentional / false positive",
        }),
      });
      const data = await res.json();
      if (res.ok && data.receipt) {
        setFpMessage(`False positive logged in SQLite for ${check.tool}`);
        setReportingTool(null);
        setFpReason("");
        setFpRuleId("");
        onUpdated?.({
          ...receipt,
          checks: data.receipt.checks,
          false_positive_count: (receipt.false_positive_count ?? 0) + 1,
        });
      }
    } finally {
      setSubmittingFp(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] sm:max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl sm:rounded-xl border border-white/[0.12] bg-[#090A0F] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] bg-[#11131A] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded border px-2 py-0.5 font-mono text-[11px] sm:text-xs font-semibold ${statusColor}`}>
                {receipt.status} · {receipt.score}/100
              </span>
              <span className="font-mono text-[11px] sm:text-xs text-zinc-400">
                SHA-256: <span className="text-zinc-200">{receipt.short_hash}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] sm:text-xs text-[#38BDF8]">
                <GitBranch className="h-3 w-3" />
                {receipt.branch}
              </span>
            </div>
            <h3 className="font-mono text-xs sm:text-sm font-medium text-white break-words">
              {receipt.commit_message}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex rounded-md border border-white/10 bg-[#090A0F] p-0.5 font-mono text-[11px] sm:text-xs">
              <button
                type="button"
                onClick={() => setViewMode("inspector")}
                className={`rounded px-2 sm:px-2.5 py-1 cursor-pointer ${
                  viewMode === "inspector" ? "bg-white/10 text-white" : "text-zinc-400"
                }`}
              >
                Inspector
              </button>
              <button
                type="button"
                onClick={() => setViewMode("json")}
                className={`rounded px-2 sm:px-2.5 py-1 cursor-pointer ${
                  viewMode === "json" ? "bg-white/10 text-white" : "text-zinc-400"
                }`}
              >
                JSON
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/10 p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
              aria-label="Close receipt modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Metadata strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-white/[0.08] bg-[#11131A] p-3">
              <div className="font-mono text-[10px] uppercase text-zinc-500">Diff Stats</div>
              <div className="mt-1 font-mono text-sm">
                <span className="text-[#10B981]">+{receipt.additions}</span>{" "}
                <span className="text-[#EF4444]">-{receipt.deletions}</span>{" "}
                <span className="text-xs text-zinc-400">({receipt.files_changed}f)</span>
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#11131A] p-3">
              <div className="font-mono text-[10px] uppercase text-zinc-500">Token Delta</div>
              <div className="mt-1 font-mono text-sm text-[#F59E0B]">
                {(receipt.tokens_before / 1000).toFixed(1)}k → {(receipt.tokens_after / 1000).toFixed(1)}k{" "}
                <span className="text-xs text-[#10B981]">(-{reductionPct}%)</span>
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#11131A] p-3">
              <div className="font-mono text-[10px] uppercase text-zinc-500">Verify Duration</div>
              <div className="mt-1 font-mono text-sm text-zinc-100">
                {(receipt.duration_ms / 1000).toFixed(2)}s{" "}
                <span className="text-xs text-zinc-400">(19 tools)</span>
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#11131A] p-3">
              <div className="font-mono text-[10px] uppercase text-zinc-500">Diff-Only Filtered</div>
              <div className="mt-1 font-mono text-sm text-[#38BDF8]">
                {receipt.diff_only_filtered} noise warns
              </div>
            </div>
          </div>

          {/* Cryptographic signature bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#11131A] px-3.5 py-2.5 font-mono text-xs">
            <div className="flex items-center gap-2 overflow-hidden">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
              <span className="text-zinc-400">Attestation:</span>
              <span className="truncate text-zinc-200">{receipt.signature}</span>
            </div>
            <CopyButton text={receipt.hash} label="Copy SHA-256" />
          </div>

          {fpMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3.5 py-2 font-mono text-xs text-[#38BDF8]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{fpMessage}</span>
            </div>
          )}

          {viewMode === "json" ? (
            <div className="relative">
              <div className="absolute right-3 top-3">
                <CopyButton text={JSON.stringify(receipt, null, 2)} label="Copy JSON" />
              </div>
              <pre className="max-h-[460px] overflow-auto rounded-lg border border-white/[0.08] bg-[#0B0D13] p-4 font-mono text-xs leading-relaxed text-zinc-300">
                {JSON.stringify(receipt, null, 2)}
              </pre>
            </div>
          ) : (
            <>
              {/* Diff payload preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-mono text-xs text-zinc-300">
                    <Code2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>Verified Diff Payload ({receipt.repo})</span>
                  </div>
                  <label className="flex items-center gap-2 font-mono text-xs text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={diffOnly}
                      onChange={(e) => setDiffOnly(e.target.checked)}
                      className="accent-[#10B981]"
                    />
                    <span>Diff-Only Filter ({receipt.diff_only_filtered} hidden)</span>
                  </label>
                </div>
                <pre className="max-h-52 overflow-auto rounded-lg border border-white/[0.08] bg-[#0B0D13] p-3 font-mono text-xs leading-5">
                  {receipt.diff_payload.split("\n").map((line, i) => {
                    const cls = line.startsWith("+")
                      ? "text-[#10B981] bg-[#10B981]/5 block px-1"
                      : line.startsWith("-")
                        ? "text-[#EF4444] bg-[#EF4444]/5 block px-1"
                        : line.startsWith("@@")
                          ? "text-[#38BDF8] block px-1"
                          : "text-zinc-400 block px-1";
                    return (
                      <span key={i} className={cls}>
                        {line || " "}
                      </span>
                    );
                  })}
                </pre>
              </div>

              {/* 19-tool breakdown */}
              <div className="space-y-2">
                <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  19-Tool Pipeline Breakdown
                </h4>
                <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#11131A]">
                  {receipt.checks.map((chk) => {
                    const badge =
                      chk.status === "PASS"
                        ? "text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30"
                        : chk.status === "FAIL"
                          ? "text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30"
                          : chk.status === "FP_ACKNOWLEDGED"
                            ? "text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/30"
                            : "text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30";

                    return (
                      <div key={chk.tool} className="p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            {chk.status === "PASS" ? (
                              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                            ) : chk.status === "FAIL" ? (
                              <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                            )}
                            <span className="font-mono text-xs font-semibold text-white">
                              {chk.tool}
                            </span>
                            <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                              {chk.category}
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${badge}`}>
                              {chk.status}
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            {diffOnly && chk.diffFilteredCount > 0 && (
                              <span className="font-mono text-[11px] text-zinc-500">
                                {chk.diffFilteredCount} untouched filtered
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-zinc-400">
                              {chk.durationMs}ms
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setReportingTool(reportingTool === chk.tool ? null : chk.tool)
                              }
                              className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-0.5 font-mono text-[11px] text-zinc-400 hover:border-[#F59E0B]/40 hover:text-[#F59E0B] cursor-pointer"
                            >
                              <Flag className="h-3 w-3" />
                              <span>Report FP</span>
                            </button>
                          </div>
                        </div>

                        <p className="pl-6 text-xs text-zinc-400">{chk.summary}</p>

                        {chk.findings && chk.findings.length > 0 && (
                          <div className="ml-6 space-y-1.5">
                            {chk.findings.map((f, idx) => (
                              <div
                                key={idx}
                                className="rounded border border-white/[0.06] bg-[#090A0F] px-2.5 py-1.5 font-mono text-[11px]"
                              >
                                <span className="text-[#EF4444]">[{f.ruleId}]</span>{" "}
                                <span className="text-zinc-400">L{f.line}:</span>{" "}
                                <span className="text-zinc-200">{f.message}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {reportingTool === chk.tool && (
                          <div className="ml-6 mt-2 flex flex-col gap-2 rounded-lg border border-[#F59E0B]/30 bg-[#090A0F] p-3 sm:flex-row sm:items-center">
                            <input
                              type="text"
                              value={fpRuleId}
                              onChange={(e) => setFpRuleId(e.target.value)}
                              placeholder={chk.findings[0]?.ruleId || "Rule ID (optional)"}
                              className="rounded border border-white/10 bg-[#11131A] px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-[#F59E0B] focus:outline-none sm:w-44"
                            />
                            <input
                              type="text"
                              value={fpReason}
                              onChange={(e) => setFpReason(e.target.value)}
                              placeholder="Why is this finding benign / false positive?"
                              className="flex-1 rounded border border-white/10 bg-[#11131A] px-2.5 py-1.5 font-mono text-xs text-zinc-200 focus:border-[#F59E0B] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={submittingFp}
                              onClick={() => handleReportFalsePositive(chk)}
                              className="rounded bg-[#F59E0B] px-3 py-1.5 font-mono text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                            >
                              {submittingFp ? "Saving..." : "Submit FP"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

