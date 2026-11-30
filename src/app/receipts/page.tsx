"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  GitBranch,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { Receipt } from "@/types/maina";
import { ReceiptModal } from "@/components/ReceiptModal";

const SAMPLE_SNIPPETS = [
  {
    label: "Clean Timing-Safe Auth",
    filename: "src/auth/verify.ts",
    branch: "feat/pkce-verify",
    commitMessage: "feat(auth): constant-time PKCE token validation with test coverage",
    code: `import crypto from "node:crypto";

export function verifyToken(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(actual, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Accompanying assertion
expect(verifyToken("abc", "abc")).toBe(true);`,
  },
  {
    label: "Secret Leak + Eval Exploit",
    filename: "src/webhooks/stripe.ts",
    branch: "hotfix/stripe-fallback",
    commitMessage: "wip(billing): temporary webhook secret fallback",
    code: `export async function handleWebhook(req: Request) {
  const stripeKey = "${"sk_" + "live_51N9xMainaTestSecret99281726"}";
  // TODO: remove before prod
  console.log("payload", stripeKey);
  if (req.headers.get("x-debug")) {
    return eval("({ status: 'ok' })");
  }
}`,
  },
  {
    label: "SQL Interpolation + Slop",
    filename: "src/db/users.ts",
    branch: "feat/user-lookup",
    commitMessage: "feat(db): dynamic user query helper",
    code: `export async function findUser(db: any, email: string) {
  // @ts-ignore legacy driver typing
  console.debug("Querying user", email);
  try {
    return await db.query(\`SELECT * FROM users WHERE email = '\${email}'\`);
  } catch (err) {}
}`,
  },
];

export default function ReceiptsPage() {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "VERIFIED" | "WARN" | "BLOCKED">("ALL");
  const [search, setSearch] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  // Live Sandbox form state
  const [code, setCode] = useState(SAMPLE_SNIPPETS[0].code);
  const [filename, setFilename] = useState(SAMPLE_SNIPPETS[0].filename);
  const [branch, setBranch] = useState(SAMPLE_SNIPPETS[0].branch);
  const [commitMessage, setCommitMessage] = useState(SAMPLE_SNIPPETS[0].commitMessage);
  const [diffOnly, setDiffOnly] = useState(true);
  const [running, setRunning] = useState(false);
  const [lastCreated, setLastCreated] = useState<Receipt | null>(null);

  const loadReceipts = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (search.trim()) params.set("q", search.trim());
    params.set("limit", "30");
    const res = await fetch(`/api/receipts?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setReceipts(data.receipts || []);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  const handleRunVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || running) return;
    setRunning(true);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          filename,
          branch,
          commitMessage,
          diffOnly,
        }),
      });
      const data = await res.json();
      if (res.ok && data.receipt) {
        setLastCreated(data.receipt);
        setSelectedReceipt(data.receipt);
        await loadReceipts();
      }
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-10">
      <div className="space-y-2 border-b border-white/[0.08] pb-6">
        <div className="inline-flex items-center gap-2 font-mono text-xs text-[#10B981]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>CRYPTOGRAPHIC VERIFICATION LEDGER &amp; SANDBOX</span>
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          Verification Receipts Ledger &amp; Live 19-Tool Sandbox
        </h1>
        <p className="max-w-2xl text-sm text-zinc-400">
          Paste any code snippet or unified diff below to run Maina&apos;s deterministic verification engine, compute a real SHA-256 + Ed25519 receipt, and persist it to SQLite.
        </p>
      </div>

      {/* LIVE DIFF VERIFICATION SANDBOX */}
      <section className="rounded-xl border border-white/[0.1] bg-[#11131A] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F59E0B]" />
            <h2 className="font-mono text-sm font-semibold text-white">
              Run Live Diff Verification Sandbox
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-zinc-500">Load preset:</span>
            {SAMPLE_SNIPPETS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setCode(s.code);
                  setFilename(s.filename);
                  setBranch(s.branch);
                  setCommitMessage(s.commitMessage);
                }}
                className="rounded border border-white/10 bg-[#090A0F] px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleRunVerify} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder="Target file path"
              className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-[#10B981] focus:outline-none"
            />
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="Git branch"
              className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-[#10B981] focus:outline-none"
            />
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder="Commit message"
              className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-[#10B981] focus:outline-none"
            />
          </div>

          <textarea
            rows={9}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste TypeScript, JS, Python, or git diff payload here..."
            className="w-full rounded-lg border border-white/10 bg-[#090A0F] p-4 font-mono text-xs leading-relaxed text-zinc-200 focus:border-[#10B981] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 font-mono text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={diffOnly}
                onChange={(e) => setDiffOnly(e.target.checked)}
                className="accent-[#10B981]"
              />
              <span>Enable Diff-Only Filter (strip untouched legacy warnings)</span>
            </label>

            <button
              type="submit"
              disabled={running || !code.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 font-mono text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{running ? "Executing 19 Tools..." : "Run 19-Tool Verify"}</span>
            </button>
          </div>
        </form>

        {lastCreated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-3 font-mono text-xs">
            <div className="flex items-center gap-2 text-zinc-100">
              {lastCreated.status === "VERIFIED" ? (
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-[#EF4444]" />
              )}
              <span>
                Persisted new receipt <strong>sha256:{lastCreated.short_hash}</strong> ({lastCreated.status} · {lastCreated.score}/100)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedReceipt(lastCreated)}
              className="text-[#38BDF8] underline cursor-pointer"
            >
              Inspect Receipt
            </button>
          </div>
        )}
      </section>

      {/* PERSISTENT LEDGER TABLE */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:flex-1 sm:max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hash, commit SHA, branch, repo..."
              className="w-full rounded-lg border border-white/10 bg-[#11131A] py-2 pl-9 pr-3 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-[#10B981] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-4 sm:flex items-center gap-1 rounded-lg border border-white/10 bg-[#11131A] p-1 font-mono text-[11px] sm:text-xs">
            {(["ALL", "VERIFIED", "WARN", "BLOCKED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded px-2 sm:px-2.5 py-1.5 sm:py-1 text-center transition cursor-pointer ${
                  statusFilter === st ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Card Ledger */}
        <div className="space-y-3 md:hidden">
          {receipts.map((r) => {
            const badge =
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
                className="w-full rounded-xl border border-white/[0.08] bg-[#11131A] p-4 text-left space-y-2.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${badge}`}>
                    {r.status} ({r.score})
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400">
                    sha256:{r.short_hash}
                  </span>
                </div>
                <div className="font-mono text-xs font-medium text-white">
                  {r.commit_message}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-400 pt-1 border-t border-white/[0.06]">
                  <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                    <GitBranch className="h-3 w-3" />
                    {r.branch}
                  </span>
                  <span>
                    <span className="text-[#10B981]">+{r.additions}</span>{" "}
                    <span className="text-[#EF4444]">-{r.deletions}</span> ·{" "}
                    <span className="text-[#F59E0B]">
                      {(r.tokens_after / 1000).toFixed(1)}k tok
                    </span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Desktop Table Ledger */}
        <div className="hidden md:block overflow-x-auto rounded-xl border border-white/[0.08] bg-[#11131A]">
          <table className="w-full min-w-[780px] text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#0B0D13] text-zinc-400">
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SHA-256 Receipt</th>
                <th className="px-4 py-3">Commit &amp; Branch</th>
                <th className="px-4 py-3">Diff</th>
                <th className="px-4 py-3">Tokens</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {receipts.map((r) => {
                const badge =
                  r.status === "VERIFIED"
                    ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]"
                    : r.status === "BLOCKED"
                      ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]"
                      : "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]";
                return (
                  <tr
                    key={r.hash}
                    onClick={() => setSelectedReceipt(r)}
                    className="hover:bg-white/[0.03] cursor-pointer transition"
                  >
                    <td className="px-4 py-3">
                      <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${badge}`}>
                        {r.status} ({r.score})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-200">{r.short_hash}</td>
                    <td className="px-4 py-3">
                      <div className="text-white truncate max-w-xs">{r.commit_message}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#38BDF8]">
                        <GitBranch className="h-3 w-3" />
                        <span>{r.branch}</span>
                        <span className="text-zinc-500">· {r.repo}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[#10B981]">+{r.additions}</span>{" "}
                      <span className="text-[#EF4444]">-{r.deletions}</span>
                    </td>
                    <td className="px-4 py-3 text-[#F59E0B]">
                      {(r.tokens_before / 1000).toFixed(1)}k → {(r.tokens_after / 1000).toFixed(1)}k
                    </td>
                    <td className="px-4 py-3 text-zinc-400">{(r.duration_ms / 1000).toFixed(2)}s</td>
                    <td className="px-4 py-3 text-right text-[#38BDF8]">Inspect →</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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

