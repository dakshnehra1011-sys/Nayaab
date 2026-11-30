"use client";

import { useEffect, useState } from "react";
import { BarChart3, Cloud, KeyRound, Plus, Shield, Webhook } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";

interface CloudPolicy {
  id: number;
  name: string;
  rule_key: string;
  enforcement: "block" | "warn" | "ignore";
  enabled: number;
  description: string;
  updated_at: string;
}

interface CloudWebhook {
  id: number;
  name: string;
  endpoint_url: string;
  repo_pattern: string;
  events: string[];
  secret_prefix: string;
  status: string;
  created_at: string;
}

interface DailyTelemetry {
  date: string;
  commits_verified: number;
  tokens_saved: number;
  cache_hit_rate: number;
  false_positive_rate: number;
  avg_duration_ms: number;
}

export default function CloudPage() {
  const [policies, setPolicies] = useState<CloudPolicy[]>([]);
  const [webhooks, setWebhooks] = useState<CloudWebhook[]>([]);
  const [telemetry, setTelemetry] = useState<DailyTelemetry[]>([]);
  const [hookName, setHookName] = useState("");
  const [hookUrl, setHookUrl] = useState("https://api.github.com/repos/org/app/statuses");
  const [repoPattern, setRepoPattern] = useState("mainahq/*");
  const [generatedSecret, setGeneratedSecret] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const fetchCloud = async () => {
    const res = await fetch("/api/cloud");
    if (res.ok) {
      const data = await res.json();
      setPolicies(data.policies || []);
      setWebhooks(data.webhooks || []);
      setTelemetry(data.telemetry || []);
    }
  };

  useEffect(() => {
    fetchCloud();
  }, []);

  const updatePolicy = async (id: number, enforcement?: "block" | "warn" | "ignore") => {
    const res = await fetch("/api/cloud", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_policy", id, enforcement }),
    });
    if (res.ok) {
      const data = await res.json();
      setPolicies(data.policies);
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hookName.trim() || !hookUrl.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/cloud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_webhook",
          name: hookName,
          endpoint_url: hookUrl,
          repo_pattern: repoPattern,
          events: ["receipt.verified", "receipt.blocked"],
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setWebhooks(data.webhooks);
        setGeneratedSecret(data.generatedSecret);
        setHookName("");
      }
    } finally {
      setCreating(false);
    }
  };

  const maxTokens = Math.max(1, ...telemetry.map((t) => t.tokens_saved));
  const totalTokensSaved = telemetry.reduce((a, b) => a + b.tokens_saved, 0);
  const avgCacheHit =
    telemetry.length > 0
      ? (telemetry.reduce((a, b) => a + b.cache_hit_rate, 0) / telemetry.length).toFixed(1)
      : "92.0";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#F59E0B]">
            <Cloud className="h-3.5 w-3.5" />
            <span>MAINA CLOUD &amp; TEAM POLICY SYNC</span>
          </div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Team Constitution, Cache Analytics &amp; PR Webhooks
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Sync shared <code className="text-zinc-200">.maina/constitution.md</code> enforcement policies, inspect prompt KV cache savings, and issue signed webhook keys for GitHub PR checks.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex gap-3 w-full sm:w-auto">
          <div className="rounded-xl border border-white/[0.08] bg-[#11131A] px-4 py-2.5 font-mono">
            <div className="text-[10px] uppercase text-zinc-500">7d Tokens Saved</div>
            <div className="text-lg font-bold text-[#F59E0B]">
              {(totalTokensSaved / 1000000).toFixed(2)}M
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#11131A] px-4 py-2.5 font-mono">
            <div className="text-[10px] uppercase text-zinc-500">Avg KV Cache Hit</div>
            <div className="text-lg font-bold text-[#10B981]">{avgCacheHit}%</div>
          </div>
        </div>
      </div>

      {/* ANALYTICS CHARTS */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
              <BarChart3 className="h-4 w-4 text-[#F59E0B]" />
              <span>Daily Tokens Saved via Context Pruning</span>
            </div>
            <span className="font-mono text-[11px] text-zinc-400">Last 7 days</span>
          </div>
          <div className="flex h-44 items-end gap-2 pt-4">
            {telemetry.map((t) => {
              const hPct = Math.max(12, Math.round((t.tokens_saved / maxTokens) * 100));
              return (
                <div key={t.date} className="flex flex-1 flex-col items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-400">
                    {Math.round(t.tokens_saved / 1000)}k
                  </span>
                  <div className="w-full flex items-end h-28 rounded bg-white/[0.03] p-0.5">
                    <div
                      className="w-full rounded bg-gradient-to-t from-[#F59E0B]/70 to-[#F59E0B] transition-all"
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-zinc-500">{t.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
              <BarChart3 className="h-4 w-4 text-[#10B981]" />
              <span>Prompt KV Cache Hit Rate (%)</span>
            </div>
            <span className="font-mono text-[11px] text-[#10B981]">Target ≥ 90%</span>
          </div>
          <div className="flex h-44 items-end gap-2 pt-4">
            {telemetry.map((t) => (
              <div key={t.date} className="flex flex-1 flex-col items-center gap-2">
                <span className="font-mono text-[10px] text-[#10B981]">{t.cache_hit_rate}%</span>
                <div className="w-full flex items-end h-28 rounded bg-white/[0.03] p-0.5">
                  <div
                    className="w-full rounded bg-gradient-to-t from-[#10B981]/60 to-[#10B981] transition-all"
                    style={{ height: `${Math.min(100, t.cache_hit_rate)}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-zinc-500">{t.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SHARED CONSTITUTION POLICIES */}
      <section className="rounded-xl border border-white/[0.08] bg-[#11131A] p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <Shield className="h-4 w-4 text-[#38BDF8]" />
          <h2 className="font-mono text-sm font-semibold text-white">
            Shared Constitution Policies (Persisted in SQLite)
          </h2>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {policies.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-white">{p.name}</span>
                  <code className="rounded bg-[#090A0F] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                    {p.rule_key}
                  </code>
                </div>
                <p className="text-xs text-zinc-400">{p.description}</p>
              </div>

              <div className="flex items-center gap-2 font-mono text-xs">
                {(["block", "warn", "ignore"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updatePolicy(p.id, mode)}
                    className={`rounded border px-2.5 py-1 uppercase text-[10px] transition cursor-pointer ${
                      p.enforcement === mode
                        ? mode === "block"
                          ? "border-[#EF4444]/50 bg-[#EF4444]/20 text-[#EF4444]"
                          : mode === "warn"
                            ? "border-[#F59E0B]/50 bg-[#F59E0B]/20 text-[#F59E0B]"
                            : "border-zinc-500 bg-zinc-700/30 text-zinc-200"
                        : "border-white/10 bg-[#090A0F] text-zinc-500 hover:text-zinc-200"
                    }`}
                  >
                    {mode}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => updatePolicy(p.id)}
                  className={`ml-2 rounded border px-2.5 py-1 text-[10px] cursor-pointer ${
                    p.enabled
                      ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]"
                      : "border-white/10 bg-[#090A0F] text-zinc-500"
                  }`}
                >
                  {p.enabled ? "ENABLED" : "DISABLED"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* GITHUB PR WEBHOOK & API KEY GENERATOR */}
      <section className="rounded-xl border border-white/[0.08] bg-[#11131A] p-5 space-y-5">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
          <Webhook className="h-4 w-4 text-[#10B981]" />
          <h2 className="font-mono text-sm font-semibold text-white">
            GitHub PR Check Webhooks &amp; Signing Keys
          </h2>
        </div>

        <form onSubmit={handleCreateWebhook} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            value={hookName}
            onChange={(e) => setHookName(e.target.value)}
            placeholder="Webhook name (e.g. Prod PR Gate)"
            className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-[#10B981] focus:outline-none"
          />
          <input
            type="url"
            value={hookUrl}
            onChange={(e) => setHookUrl(e.target.value)}
            placeholder="Endpoint URL"
            className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-[#10B981] focus:outline-none"
          />
          <input
            type="text"
            value={repoPattern}
            onChange={(e) => setRepoPattern(e.target.value)}
            placeholder="Repo glob (e.g. org/*)"
            className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-200 focus:border-[#10B981] focus:outline-none"
          />
          <button
            type="submit"
            disabled={creating || !hookName.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-2 font-mono text-xs font-semibold text-black hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{creating ? "Generating..." : "Create Key & Webhook"}</span>
          </button>
        </form>

        {generatedSecret && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 font-mono text-xs">
            <div className="flex items-center gap-2 text-[#10B981]">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>New signing secret (copy once):</span>
              <code className="text-white">{generatedSecret}</code>
            </div>
            <CopyButton text={generatedSecret} label="Copy Key" />
          </div>
        )}

        <div className="space-y-2">
          {webhooks.map((w) => (
            <div
              key={w.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090A0F] px-4 py-3 font-mono text-xs"
            >
              <div>
                <div className="font-semibold text-white">{w.name}</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  {w.endpoint_url} · <span className="text-[#38BDF8]">{w.repo_pattern}</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-zinc-400">{w.secret_prefix}</span>
                <span className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 text-[10px] uppercase text-[#10B981]">
                  {w.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

