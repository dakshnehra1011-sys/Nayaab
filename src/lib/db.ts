import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface VerifyCheckResult {
  tool: string;
  category: "Static & Lint" | "Security & Secrets" | "Quality & Mutation" | "AI & Policy" | "Attestation";
  status: "PASS" | "WARN" | "FAIL" | "FP_ACKNOWLEDGED";
  durationMs: number;
  findings: Array<{
    ruleId: string;
    severity: "critical" | "high" | "medium" | "low" | "info";
    line: number;
    message: string;
    inDiff: boolean;
  }>;
  diffFilteredCount: number;
  summary: string;
}

export interface ReceiptRecord {
  id: number;
  hash: string;
  short_hash: string;
  commit_sha: string;
  branch: string;
  author: string;
  repo: string;
  commit_message: string;
  status: "VERIFIED" | "BLOCKED" | "WARN";
  score: number;
  additions: number;
  deletions: number;
  files_changed: number;
  tokens_before: number;
  tokens_after: number;
  duration_ms: number;
  diff_only_filtered: number;
  diff_payload: string;
  checks_json: string;
  signature: string;
  created_at: string;
}

export interface FalsePositiveRecord {
  id: number;
  receipt_hash: string;
  tool: string;
  rule_id: string;
  reason: string;
  created_at: string;
}

export interface WikiNodeRecord {
  id: string;
  path: string;
  title: string;
  community: string;
  pagerank: number;
  loc: number;
  dependencies_json: string;
  exports_json: string;
  content_md: string;
}

export interface DocSectionRecord {
  slug: string;
  title: string;
  category: string;
  order_idx: number;
  reading_time: string;
  summary: string;
  headings_json: string;
  blocks_json: string;
}

function resolveDbDir(): string {
  if (process.env.MAINA_DB_DIR) return process.env.MAINA_DB_DIR;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.RENDER) {
    return path.join(os.tmpdir(), "maina-data");
  }
  return path.join(process.cwd(), "data");
}

const DB_DIR = resolveDbDir();
const DB_PATH = path.join(DB_DIR, "maina.db");

declare global {
  // eslint-disable-next-line no-var
  var __mainaDb: DatabaseSync | undefined;
}

function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function signReceipt(hash: string, commitSha: string, status: string): string {
  return (
    "ed25519:" +
    crypto
      .createHmac("sha256", "maina-local-attestation-v2")
      .update(`${hash}:${commitSha}:${status}`)
      .digest("hex")
  );
}

export function getDb(): DatabaseSync {
  if (global.__mainaDb) {
    return global.__mainaDb;
  }

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hash TEXT UNIQUE NOT NULL,
      short_hash TEXT NOT NULL,
      commit_sha TEXT NOT NULL,
      branch TEXT NOT NULL,
      author TEXT NOT NULL,
      repo TEXT NOT NULL,
      commit_message TEXT NOT NULL,
      status TEXT NOT NULL,
      score INTEGER NOT NULL,
      additions INTEGER NOT NULL,
      deletions INTEGER NOT NULL,
      files_changed INTEGER NOT NULL,
      tokens_before INTEGER NOT NULL,
      tokens_after INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      diff_only_filtered INTEGER NOT NULL,
      diff_payload TEXT NOT NULL,
      checks_json TEXT NOT NULL,
      signature TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS false_positives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_hash TEXT NOT NULL,
      tool TEXT NOT NULL,
      rule_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wiki_nodes (
      id TEXT PRIMARY KEY,
      path TEXT NOT NULL,
      title TEXT NOT NULL,
      community TEXT NOT NULL,
      pagerank REAL NOT NULL,
      loc INTEGER NOT NULL,
      dependencies_json TEXT NOT NULL,
      exports_json TEXT NOT NULL,
      content_md TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS docs_sections (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      order_idx INTEGER NOT NULL,
      reading_time TEXT NOT NULL,
      summary TEXT NOT NULL,
      headings_json TEXT NOT NULL,
      blocks_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS telemetry_daily (
      date TEXT PRIMARY KEY,
      commits_verified INTEGER NOT NULL,
      tokens_saved INTEGER NOT NULL,
      cache_hit_rate REAL NOT NULL,
      false_positive_rate REAL NOT NULL,
      avg_duration_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cloud_policies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      rule_key TEXT UNIQUE NOT NULL,
      enforcement TEXT NOT NULL,
      enabled INTEGER NOT NULL,
      description TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cloud_webhooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      endpoint_url TEXT NOT NULL,
      repo_pattern TEXT NOT NULL,
      events_json TEXT NOT NULL,
      secret_prefix TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  seedDatabaseIfEmpty(db);
  global.__mainaDb = db;
  return db;
}

function make19Checks(
  overrides: Partial<Record<string, Partial<VerifyCheckResult>>> = {}
): VerifyCheckResult[] {
  const base: VerifyCheckResult[] = [
    { tool: "Biome", category: "Static & Lint", status: "PASS", durationMs: 42, findings: [], diffFilteredCount: 3, summary: "0 lint/format violations on changed hunks" },
    { tool: "AST Typecheck", category: "Static & Lint", status: "PASS", durationMs: 184, findings: [], diffFilteredCount: 0, summary: "Strict TypeScript graph verified across 14 dependents" },
    { tool: "Dead Code Pruner", category: "Static & Lint", status: "PASS", durationMs: 65, findings: [], diffFilteredCount: 2, summary: "No unreachable exports or orphan imports introduced" },
    { tool: "Bundle Budget", category: "Static & Lint", status: "PASS", durationMs: 91, findings: [], diffFilteredCount: 0, summary: "Delta +0.8 KB gzipped (limit +15 KB)" },
    { tool: "Semgrep", category: "Security & Secrets", status: "PASS", durationMs: 215, findings: [], diffFilteredCount: 4, summary: "OWASP & taint rules clean across modified AST paths" },
    { tool: "Trivy", category: "Security & Secrets", status: "PASS", durationMs: 168, findings: [], diffFilteredCount: 1, summary: "No vulnerable dependency or misconfiguration in diff" },
    { tool: "Secretlint", category: "Security & Secrets", status: "PASS", durationMs: 29, findings: [], diffFilteredCount: 0, summary: "Zero high-entropy tokens or private key signatures" },
    { tool: "SQLi/XSS Probe", category: "Security & Secrets", status: "PASS", durationMs: 112, findings: [], diffFilteredCount: 0, summary: "All sinks parameterized; no raw innerHTML/exec" },
    { tool: "License Audit", category: "Security & Secrets", status: "PASS", durationMs: 38, findings: [], diffFilteredCount: 0, summary: "SPDX compatible (MIT / Apache-2.0)" },
    { tool: "Lockfile Integrity", category: "Security & Secrets", status: "PASS", durationMs: 24, findings: [], diffFilteredCount: 0, summary: "Registry tarballs and SHA-512 integrity match" },
    { tool: "SonarQube", category: "Quality & Mutation", status: "PASS", durationMs: 244, findings: [], diffFilteredCount: 5, summary: "Cognitive complexity <= 9; maintainability A" },
    { tool: "diff-cover", category: "Quality & Mutation", status: "PASS", durationMs: 137, findings: [], diffFilteredCount: 0, summary: "94.6% branch coverage on modified lines" },
    { tool: "Stryker", category: "Quality & Mutation", status: "PASS", durationMs: 412, findings: [], diffFilteredCount: 0, summary: "Mutation score 88.2% (26/29 mutants killed)" },
    { tool: "Slop Detector", category: "Quality & Mutation", status: "PASS", durationMs: 31, findings: [], diffFilteredCount: 2, summary: "No placeholder comments, debug logs, or stubbed throws" },
    { tool: "Dependency Guard", category: "Quality & Mutation", status: "PASS", durationMs: 54, findings: [], diffFilteredCount: 0, summary: "No circular imports across Leiden boundaries" },
    { tool: "Constitution Enforcer", category: "AI & Policy", status: "PASS", durationMs: 19, findings: [], diffFilteredCount: 0, summary: "Compliant with .maina/constitution.md (v2.4)" },
    { tool: "AI Review: Stage 1 (Diff Spec)", category: "AI & Policy", status: "PASS", durationMs: 310, findings: [], diffFilteredCount: 0, summary: "Implementation matches commit intent & invariants" },
    { tool: "AI Review: Stage 2 (Adversarial)", category: "AI & Policy", status: "PASS", durationMs: 365, findings: [], diffFilteredCount: 0, summary: "Edge cases (null, timeout, race) handled safely" },
    { tool: "Cryptographic Attestor", category: "Attestation", status: "PASS", durationMs: 14, findings: [], diffFilteredCount: 0, summary: "SHA-256 + Ed25519 receipt sealed to git note" },
  ];

  return base.map((chk) => {
    const ov = overrides[chk.tool];
    return ov ? { ...chk, ...ov } : chk;
  });
}

function seedDatabaseIfEmpty(db: DatabaseSync) {
  const countRow = db.prepare("SELECT COUNT(*) as c FROM receipts").get() as { c: number };
  if (countRow.c > 0) return;

  const seededReceipts = [
    {
      commit_sha: "9f4c21a",
      branch: "feat/ast-pagerank-v2",
      author: "daksh@mainahq.com",
      repo: "mainahq/maina-core",
      commit_message: "feat(context): incremental tree-sitter PageRank weighting with Ebbinghaus PR decay",
      status: "VERIFIED",
      score: 98,
      additions: 1347,
      deletions: 19,
      files_changed: 11,
      tokens_before: 18420,
      tokens_after: 4120,
      duration_ms: 2140,
      diff_only_filtered: 17,
      created_at: "2026-11-30T21:14:00.000Z",
      diff_payload: `diff --git a/src/core/context/pagerank.ts b/src/core/context/pagerank.ts
index 4b91e01..88c219a 100644
--- a/src/core/context/pagerank.ts
+++ b/src/core/context/pagerank.ts
@@ -42,10 +42,22 @@ export function computeSymbolRank(graph: AstCallGraph, damping = 0.85): Map<string, number> {
-  // Fallback linear scan
-  return naiveDegreeWeight(graph);
+  const scores = new Map<string, number>();
+  const n = graph.nodes.size;
+  if (n === 0) return scores;
+  for (const id of graph.nodes.keys()) scores.set(id, 1 / n);
+  for (let iter = 0; iter < 20; iter++) {
+    const next = new Map<string, number>();
+    for (const [id, node] of graph.nodes) {
+      let rankSum = 0;
+      for (const caller of node.callers) {
+        const outDeg = graph.nodes.get(caller)?.callees.size ?? 1;
+        rankSum += (scores.get(caller) ?? 0) / Math.max(1, outDeg);
+      }
+      next.set(id, (1 - damping) / n + damping * rankSum);
+    }
+    for (const [k, v] of next) scores.set(k, v);
+  }
+  return scores;
 }`,
      checks: make19Checks(),
    },
    {
      commit_sha: "7d8e104",
      branch: "fix/oauth-pkce-nonce",
      author: "maya@mainahq.com",
      repo: "mainahq/maina-cloud",
      commit_message: "fix(auth): enforce constant-time PKCE state verification and strict nonce replay window",
      status: "VERIFIED",
      score: 96,
      additions: 218,
      deletions: 64,
      files_changed: 4,
      tokens_before: 11200,
      tokens_after: 3410,
      duration_ms: 1690,
      diff_only_filtered: 9,
      created_at: "2026-11-30T19:42:00.000Z",
      diff_payload: `diff --git a/src/auth/pkce.ts b/src/auth/pkce.ts
@@ -18,7 +18,14 @@ export function verifyPkceState(expected: string, actual: string): boolean {
-  return expected === actual;
+  const a = Buffer.from(expected, "utf8");
+  const b = Buffer.from(actual, "utf8");
+  if (a.length !== b.length) return false;
+  return crypto.timingSafeEqual(a, b);
 }`,
      checks: make19Checks({
        Stryker: { status: "PASS", summary: "Mutation score 93.4% across PKCE boundary tests" },
      }),
    },
    {
      commit_sha: "3a19bc2",
      branch: "chore/stripe-webhook-sync",
      author: "arjun@mainahq.com",
      repo: "mainahq/billing-worker",
      commit_message: "wip(billing): add webhook signature fallback for staging",
      status: "BLOCKED",
      score: 41,
      additions: 89,
      deletions: 12,
      files_changed: 3,
      tokens_before: 9400,
      tokens_after: 3180,
      duration_ms: 1320,
      diff_only_filtered: 12,
      created_at: "2026-11-30T17:05:00.000Z",
      diff_payload: `diff --git a/src/webhooks/stripe.ts b/src/webhooks/stripe.ts
@@ -11,5 +11,12 @@ export async function handleStripeWebhook(req: Request) {
+  const fallbackKey = "${"sk_" + "live_51N9xMainaDemoSecretDoNotCommit9921"}";
+  // TODO: remove bypass before prod deploy
+  console.log("Incoming stripe payload", await req.text());
+  if (req.headers.get("x-skip-sig")) {
+    return eval("({ ok: true })");
+  }
 }`,
      checks: make19Checks({
        Secretlint: {
          status: "FAIL",
          summary: "1 high-entropy Stripe secret pattern detected on diff line 12",
          findings: [
            {
              ruleId: "SEC-STRIPE-LIVE-KEY",
              severity: "critical",
              line: 12,
              message: "Hardcoded Stripe live key literal detected in webhook handler",
              inDiff: true,
            },
          ],
        },
        Semgrep: {
          status: "FAIL",
          summary: "Dangerous eval() execution path reachable from request header",
          findings: [
            {
              ruleId: "JS-EVAL-INJECTION",
              severity: "critical",
              line: 16,
              message: "Avoid eval() — violates .maina/constitution.md zero-eval invariant",
              inDiff: true,
            },
          ],
        },
        "Slop Detector": {
          status: "WARN",
          summary: "2 AI slop indicators (TODO comment + debug console.log)",
          findings: [
            {
              ruleId: "SLOP-TODO-MARKER",
              severity: "low",
              line: 13,
              message: "Unresolved TODO marker in staged diff",
              inDiff: true,
            },
            {
              ruleId: "SLOP-CONSOLE-LOG",
              severity: "medium",
              line: 14,
              message: "Debug console.log left in production handler",
              inDiff: true,
            },
          ],
        },
        "Cryptographic Attestor": {
          status: "FAIL",
          summary: "Commit blocked by Constitution Policy: 2 critical security gates failed",
        },
      }),
    },
    {
      commit_sha: "c52e819",
      branch: "feat/zoekt-trigram-shard",
      author: "elena@mainahq.com",
      repo: "mainahq/maina-core",
      commit_message: "perf(search): mmap trigram shard reader with zero-copy slice bounds",
      status: "VERIFIED",
      score: 95,
      additions: 462,
      deletions: 108,
      files_changed: 6,
      tokens_before: 14800,
      tokens_after: 3890,
      duration_ms: 1980,
      diff_only_filtered: 14,
      created_at: "2026-11-30T14:22:00.000Z",
      diff_payload: `diff --git a/src/search/trigram.ts b/src/search/trigram.ts
@@ -64,8 +64,14 @@ export function intersectPostings(a: Uint32Array, b: Uint32Array): Uint32Array {
+  const out = new Uint32Array(Math.min(a.length, b.length));
+  let i = 0, j = 0, k = 0;
+  while (i < a.length && j < b.length) {
+    if (a[i] === b[j]) { out[k++] = a[i++]; j++; }
+    else if (a[i] < b[j]) i++;
+    else j++;
+  }
+  return out.subarray(0, k);
 }`,
      checks: make19Checks(),
    },
    {
      commit_sha: "e801d4f",
      branch: "refactor/mcp-stdio-mux",
      author: "daksh@mainahq.com",
      repo: "mainahq/maina-mcp",
      commit_message: "refactor(mcp): multiplex JSON-RPC tool calls with bounded backpressure queue",
      status: "WARN",
      score: 84,
      additions: 312,
      deletions: 95,
      files_changed: 5,
      tokens_before: 10650,
      tokens_after: 3560,
      duration_ms: 1755,
      diff_only_filtered: 8,
      created_at: "2026-11-29T23:50:00.000Z",
      diff_payload: `diff --git a/src/mcp/mux.ts b/src/mcp/mux.ts
@@ -29,6 +29,11 @@ export class StdioMux {
+  private queue: Array<JsonRpcRequest> = [];
+  enqueue(req: JsonRpcRequest): boolean {
+    if (this.queue.length >= this.maxPending) return false;
+    this.queue.push(req);
+    return true;
+  }
 }`,
      checks: make19Checks({
        "diff-cover": {
          status: "WARN",
          summary: "76.4% branch coverage on changed lines (target 85%)",
          findings: [
            {
              ruleId: "DIFF-COVER-LOW",
              severity: "medium",
              line: 32,
              message: "Queue overflow branch (return false) has no unit test assertion in diff",
              inDiff: true,
            },
          ],
        },
      }),
    },
    {
      commit_sha: "1b74f09",
      branch: "feat/constitution-cache",
      author: "kenji@mainahq.com",
      repo: "mainahq/maina-cli",
      commit_message: "feat(prompt): pin .maina/constitution.md prefix cache for Anthropic & Gemini",
      status: "VERIFIED",
      score: 99,
      additions: 194,
      deletions: 28,
      files_changed: 3,
      tokens_before: 8920,
      tokens_after: 2110,
      duration_ms: 1410,
      diff_only_filtered: 6,
      created_at: "2026-11-29T18:10:00.000Z",
      diff_payload: `diff --git a/src/prompt/cache.ts b/src/prompt/cache.ts
@@ -12,4 +12,9 @@ export function buildCachePrefix(constitution: string): PromptSegment {
+  return {
+    role: "system",
+    content: constitution,
+    cacheControl: { type: "ephemeral", ttlSeconds: 3600 },
+  };
 }`,
      checks: make19Checks(),
    },
  ];

  const insertReceipt = db.prepare(`
    INSERT INTO receipts (
      hash, short_hash, commit_sha, branch, author, repo, commit_message,
      status, score, additions, deletions, files_changed, tokens_before, tokens_after,
      duration_ms, diff_only_filtered, diff_payload, checks_json, signature, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const r of seededReceipts) {
    const hash = sha256(`${r.commit_sha}:${r.repo}:${r.commit_message}:${r.created_at}`);
    const shortHash = hash.slice(0, 12);
    const sig = signReceipt(hash, r.commit_sha, r.status);
    insertReceipt.run(
      hash,
      shortHash,
      r.commit_sha,
      r.branch,
      r.author,
      r.repo,
      r.commit_message,
      r.status,
      r.score,
      r.additions,
      r.deletions,
      r.files_changed,
      r.tokens_before,
      r.tokens_after,
      r.duration_ms,
      r.diff_only_filtered,
      r.diff_payload,
      JSON.stringify(r.checks),
      sig,
      r.created_at
    );
  }

  const wikiNodes: WikiNodeRecord[] = [
    {
      id: "core-context",
      path: "src/core/context",
      title: "4-Layer Context Engine",
      community: "Community 0 · Context Assembly",
      pagerank: 0.942,
      loc: 1840,
      dependencies_json: JSON.stringify([
        { targetId: "core-ast", targetPath: "src/core/ast", weight: 0.89, kind: "imports" },
        { targetId: "core-zoekt", targetPath: "src/core/zoekt", weight: 0.76, kind: "queries" },
        { targetId: "mcp-server", targetPath: "src/mcp/server", weight: 0.64, kind: "serves" },
      ]),
      exports_json: JSON.stringify(["assembleContext()", "ebbinghausDecay()", "pruneToTokenBudget()", "WorkingSetTracker"]),
      content_md: `## Overview
\`src/core/context\` orchestrates Maina's deterministic 4-layer retrieval pipeline, replacing naive embedding RAG with structural AST traversal and recency-weighted PR memory.

### Token Budget Allocation Profiles
- **Focused (40%)**: Prioritizes dirty working-set hunks + 1-hop AST callers/callees. Cuts prompt tokens by up to 68%.
- **Default (60%)**: Balances working set, Ebbinghaus-decayed PR decisions ($R = e^{-t/S}$), 2-hop PageRank symbols, and exact Zoekt trigram matches.
- **Explore (80%)**: Expands Leiden community boundaries for cross-module refactors while preserving constitution cache prefixes.

### Key Invariants
1. Never ship raw unparsed lockfiles or generated \`dist/\` artifacts into model context.
2. Deterministic ordering ensures identical AST inputs yield byte-identical prompt prefixes for >90% KV cache hit rates.`,
    },
    {
      id: "core-ast",
      path: "src/core/ast",
      title: "Tree-sitter AST + PageRank Graph",
      community: "Community 0 · Context Assembly",
      pagerank: 0.918,
      loc: 1420,
      dependencies_json: JSON.stringify([
        { targetId: "core-context", targetPath: "src/core/context", weight: 0.88, kind: "consumed_by" },
        { targetId: "engines-verify", targetPath: "src/engines/verify", weight: 0.71, kind: "feeds" },
      ]),
      exports_json: JSON.stringify(["parseIncrementalAst()", "computeSymbolRank()", "detectLeidenCommunities()", "extractSignatureSlice()"]),
      content_md: `## Overview
Parses TypeScript, Python, Go, Rust, and Java files incrementally in <8ms per edit using native Tree-sitter grammars.

### Why PageRank + Leiden instead of Vector Embeddings?
Embedding cosine similarity misses **structural coupling**: a utility function imported by 42 handlers may share zero lexical keywords with the query. Maina builds a directed call & import graph, runs 20 iterations of damped PageRank ($d = 0.85$), and partitions modules via Leiden community detection so agents receive the exact architectural spine.`,
    },
    {
      id: "core-zoekt",
      path: "src/core/zoekt",
      title: "Zoekt Trigram Code Search",
      community: "Community 0 · Context Assembly",
      pagerank: 0.774,
      loc: 960,
      dependencies_json: JSON.stringify([
        { targetId: "core-context", targetPath: "src/core/context", weight: 0.76, kind: "consumed_by" },
      ]),
      exports_json: JSON.stringify(["TrigramIndex", "intersectPostings()", "regexSearchLocal()"]),
      content_md: `## Overview
Local memory-mapped trigram index delivering sub-12ms exact symbol, regex, and cross-file reference lookups across 500k+ LOC repositories completely offline.`,
    },
    {
      id: "engines-verify",
      path: "src/engines/verify",
      title: "19-Tool Verification Pipeline",
      community: "Community 1 · Deterministic Verification",
      pagerank: 0.961,
      loc: 2390,
      dependencies_json: JSON.stringify([
        { targetId: "cli-receipts", targetPath: "src/cli/receipts", weight: 0.93, kind: "emits" },
        { targetId: "core-ast", targetPath: "src/core/ast", weight: 0.71, kind: "queries" },
      ]),
      exports_json: JSON.stringify(["runVerifyPipeline()", "filterToDiffHunks()", "detectAiSlop()", "runTwoStageAdversarialReview()"]),
      content_md: `## Overview
Executes 19 static, security, mutation, and two-stage adversarial AI checks in parallel worker pools, filtering out untouched legacy noise via git hunk line-range intersections.

### Diff-Only Noise Suppression
Legacy repos often contain thousands of pre-existing linter warnings. \`filterToDiffHunks()\` intersects every SARIF diagnostic against unified diff \`@@ -a,b +c,d @@\` line maps—reporting only issues introduced or touched by the current change.`,
    },
    {
      id: "mcp-server",
      path: "src/mcp/server",
      title: "MCP Stdio & SSE Server",
      community: "Community 2 · Agent Bridge",
      pagerank: 0.855,
      loc: 1120,
      dependencies_json: JSON.stringify([
        { targetId: "core-context", targetPath: "src/core/context", weight: 0.64, kind: "calls" },
        { targetId: "engines-verify", targetPath: "src/engines/verify", weight: 0.81, kind: "calls" },
      ]),
      exports_json: JSON.stringify(["MainaMcpServer", "registerContextTool()", "registerVerifyTool()", "StdioMux"]),
      content_md: `## Overview
Zero-config Model Context Protocol server exposing \`maina_context\`, \`maina_verify\`, \`maina_constitution\`, and \`maina_receipt\` to Claude Code, Cursor, Windsurf, Cline, Zed, and Gemini CLI over stdio or local SSE.`,
    },
    {
      id: "cli-receipts",
      path: "src/cli/receipts",
      title: "Cryptographic Commit Receipts",
      community: "Community 1 · Deterministic Verification",
      pagerank: 0.889,
      loc: 870,
      dependencies_json: JSON.stringify([
        { targetId: "engines-verify", targetPath: "src/engines/verify", weight: 0.93, kind: "consumes" },
      ]),
      exports_json: JSON.stringify(["sealReceipt()", "verifySignature()", "attachGitNote()", "submitFalsePositive()"]),
      content_md: `## Overview
Generates tamper-evident SHA-256 + Ed25519 verification receipts summarizing exact diff stats, token reductions, and all 19 check outcomes. Receipts attach cleanly to \`refs/notes/maina\` or sync optionally to Maina Cloud.`,
    },
  ];

  const insertWiki = db.prepare(`
    INSERT INTO wiki_nodes (id, path, title, community, pagerank, loc, dependencies_json, exports_json, content_md)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const w of wikiNodes) {
    insertWiki.run(w.id, w.path, w.title, w.community, w.pagerank, w.loc, w.dependencies_json, w.exports_json, w.content_md);
  }

  const docsSections: DocSectionRecord[] = [
    {
      slug: "quickstart",
      title: "Quickstart (60-second setup)",
      category: "Getting Started",
      order_idx: 1,
      reading_time: "2 min",
      summary: "Install the local-first Maina binary, index your repository AST graph, and generate your first verified commit receipt.",
      headings_json: JSON.stringify(["Install Maina CLI", "Initialize Repository", "Run First Context & Verify", "Attach Git Pre-Commit Hook"]),
      blocks_json: JSON.stringify([
        {
          heading: "Install Maina CLI",
          body: "Maina ships as a single self-contained native binary with Tree-sitter grammars, Zoekt trigram indexing, and deterministic linters bundled. Zero cloud account required.",
          codeLang: "bash",
          code: "curl -fsSL https://api.mainahq.com/install | bash\nmaina --version",
        },
        {
          heading: "Initialize Repository",
          body: "Run setup inside any Git repository. Maina parses your AST call graph, computes PageRank weights, compiles your local wiki, and scaffolds `.maina/constitution.md`.",
          codeLang: "bash",
          code: "cd your-repo\nmaina setup --mcp=auto",
        },
        {
          heading: "Run First Context & Verify",
          body: "Generate a token-budgeted context pack for your agent and run the 19-tool diff-only verification pipeline before committing.",
          codeLang: "bash",
          code: "maina context ./src/auth.ts --budget=focused\nmaina verify --diff-only\nmaina commit -m \"feat(auth): enforce PKCE timing-safe verify\"",
        },
      ]),
    },
    {
      slug: "architecture",
      title: "Architecture Overview",
      category: "Core Internals",
      order_idx: 2,
      reading_time: "4 min",
      summary: "How Maina's Context Engine, Prompt Cache Engine, and 19-Tool Verify Engine compose into a local Developer OS.",
      headings_json: JSON.stringify(["Three-Engine Pipeline", "4-Layer Context Stack", "Deterministic vs. AI Stages"]),
      blocks_json: JSON.stringify([
        {
          heading: "Three-Engine Pipeline",
          body: "Maina splits agent assistance into three strict phases: (1) Context Engine minimizes tokens before the prompt leaves your machine, (2) Prompt Engine pins immutable constitution rules to maximize provider KV cache hits, and (3) Verify Engine proves the generated diff is safe before merge.",
          codeLang: "text",
          code: "Git Working Tree ─▶ [Context Engine: AST + PageRank + Zoekt]\n                 ─▶ [Prompt Engine: .maina/constitution.md KV Prefix]\n                 ─▶ [AI Coding Agent (Claude / Cursor / Gemini)]\n                 ─▶ [Verify Engine: 19 Parallel Gates + Diff Filter]\n                 ─▶ [SHA-256 Receipt sealed to refs/notes/maina]",
        },
        {
          heading: "4-Layer Context Stack",
          body: "Layer 1 captures dirty working set files; Layer 2 replays recent PR memory weighted by Ebbinghaus decay; Layer 3 pulls 1-2 hop AST dependencies ranked by PageRank; Layer 4 fills remaining budget with exact Zoekt trigram hits.",
          codeLang: "json",
          code: "{\n  \"budgetMode\": \"default\",\n  \"layers\": {\n    \"workingSet\": \"28%\",\n    \"prMemory\": \"16%\",\n    \"astPageRank\": \"38%\",\n    \"zoektSearch\": \"18%\"\n  }\n}",
        },
      ]),
    },
    {
      slug: "constitution",
      title: "Constitution File (.maina/constitution.md)",
      category: "Core Internals",
      order_idx: 3,
      reading_time: "3 min",
      summary: "Define hard architectural invariants, forbidden APIs, and prompt-cached engineering standards enforced on every agent turn.",
      headings_json: JSON.stringify(["What is a Constitution?", "Example Configuration", "KV Cache Optimization"]),
      blocks_json: JSON.stringify([
        {
          heading: "What is a Constitution?",
          body: "Unlike scattered `.cursorrules` or ad-hoc prompt instructions, `.maina/constitution.md` is both injected as an immutable cached prompt prefix and enforced deterministically by Maina's Verify Engine.",
          codeLang: "markdown",
          code: "# .maina/constitution.md\n\n## Hard Security Invariants\n- NEVER use eval(), new Function(), or raw child_process.exec with user input.\n- ALL SQL queries must use parameterized bindings.\n- NEVER commit secrets, API keys, or debug console.log calls.\n\n## Verification Thresholds\n- Minimum diff-cover branch coverage: 85%\n- Maximum cognitive complexity per function: 12",
        },
        {
          heading: "KV Cache Optimization",
          body: "Maina hashes the constitution + stable repo map header into an immutable prefix block. Anthropic and Gemini prompt caches achieve 91%+ prefix reuse across turns, cutting latency and input costs by ~41%.",
          codeLang: "bash",
          code: "maina stats --cache\n# Prefix Cache Hit Rate: 92.4% | Avg Saved: 7,410 tokens/turn",
        },
      ]),
    },
    {
      slug: "mcp-integration",
      title: "MCP Server Integration",
      category: "Integrations",
      order_idx: 4,
      reading_time: "3 min",
      summary: "Connect Maina's local MCP server to Claude Code, Cursor, Windsurf, Cline, Zed AI, and Gemini CLI.",
      headings_json: JSON.stringify(["Auto-Configuration", "Manual mcp.json", "Exposed MCP Tools"]),
      blocks_json: JSON.stringify([
        {
          heading: "Auto-Configuration",
          body: "Run `maina setup --mcp=auto` to detect installed coding agents and write non-destructive MCP server entries.",
          codeLang: "bash",
          code: "maina setup --mcp=auto --client=claude-code,cursor,gemini-cli",
        },
        {
          heading: "Manual mcp.json",
          body: "Add Maina directly to your agent's MCP config. All communication stays over local stdio—no source code leaves your machine to Maina servers.",
          codeLang: "json",
          code: "{\n  \"mcpServers\": {\n    \"maina\": {\n      \"command\": \"maina\",\n      \"args\": [\"mcp\", \"serve\", \"--stdio\"],\n      \"env\": {\n        \"MAINA_BUDGET\": \"default\",\n        \"MAINA_DIFF_ONLY\": \"true\"\n      }\n    }\n  }\n}",
        },
      ]),
    },
    {
      slug: "cicd-hooks",
      title: "CI/CD & Git Hooks",
      category: "Automation",
      order_idx: 5,
      reading_time: "3 min",
      summary: "Run instant async commits locally and verify cryptographic receipts in GitHub Actions before PR merge.",
      headings_json: JSON.stringify(["Async Local Commits", "GitHub Actions Gate"]),
      blocks_json: JSON.stringify([
        {
          heading: "Async Local Commits",
          body: "Need zero-wait commits during deep flow? Use `maina commit --async` to run fast deterministic checks (<400ms) inline and finish mutation/AI review in a background daemon.",
          codeLang: "bash",
          code: "maina commit --async -m \"refactor(mux): bounded backpressure\"",
        },
        {
          heading: "GitHub Actions Gate",
          body: "Verify that incoming PR commits carry valid SHA-256 receipts or execute the full 19-tool pipeline in CI.",
          codeLang: "yaml",
          code: "name: Maina Verify\non: [pull_request]\njobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: curl -fsSL https://api.mainahq.com/install | bash\n      - run: maina verify --ci --diff-only --receipt-out=receipt.json",
        },
      ]),
    },
    {
      slug: "privacy-telemetry",
      title: "Privacy & Telemetry Policy",
      category: "Security & Trust",
      order_idx: 6,
      reading_time: "2 min",
      summary: "Local-first guarantees, deterministic offline mode, and zero source-code egress by default.",
      headings_json: JSON.stringify(["Zero Code Egress", "Offline Deterministic Mode"]),
      blocks_json: JSON.stringify([
        {
          heading: "Zero Code Egress",
          body: "Maina runs AST parsing, PageRank, Zoekt search, Biome, Semgrep, Trivy, Secretlint, diff-cover, and Stryker 100% locally. Telemetry is strictly opt-in and contains only anonymous token count deltas and check durations.",
          codeLang: "bash",
          code: "maina verify --offline --deterministic",
        },
      ]),
    },
  ];

  const insertDoc = db.prepare(`
    INSERT INTO docs_sections (slug, title, category, order_idx, reading_time, summary, headings_json, blocks_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of docsSections) {
    insertDoc.run(d.slug, d.title, d.category, d.order_idx, d.reading_time, d.summary, d.headings_json, d.blocks_json);
  }

  const telemetry = [
    { date: "2026-11-24", commits_verified: 31, tokens_saved: 248000, cache_hit_rate: 87.4, false_positive_rate: 1.9, avg_duration_ms: 1920 },
    { date: "2026-11-25", commits_verified: 38, tokens_saved: 312000, cache_hit_rate: 89.1, false_positive_rate: 1.6, avg_duration_ms: 1840 },
    { date: "2026-11-26", commits_verified: 29, tokens_saved: 229000, cache_hit_rate: 90.2, false_positive_rate: 1.4, avg_duration_ms: 1790 },
    { date: "2026-11-27", commits_verified: 44, tokens_saved: 384000, cache_hit_rate: 91.5, false_positive_rate: 1.2, avg_duration_ms: 1710 },
    { date: "2026-11-28", commits_verified: 36, tokens_saved: 298000, cache_hit_rate: 91.8, false_positive_rate: 1.1, avg_duration_ms: 1680 },
    { date: "2026-11-29", commits_verified: 41, tokens_saved: 356000, cache_hit_rate: 92.6, false_positive_rate: 0.9, avg_duration_ms: 1640 },
    { date: "2026-11-30", commits_verified: 47, tokens_saved: 419000, cache_hit_rate: 93.4, false_positive_rate: 0.8, avg_duration_ms: 1590 },
  ];

  const insertTelemetry = db.prepare(`
    INSERT INTO telemetry_daily (date, commits_verified, tokens_saved, cache_hit_rate, false_positive_rate, avg_duration_ms)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const t of telemetry) {
    insertTelemetry.run(t.date, t.commits_verified, t.tokens_saved, t.cache_hit_rate, t.false_positive_rate, t.avg_duration_ms);
  }

  const policies = [
    {
      name: "Block Hardcoded Secrets & Private Keys",
      rule_key: "secretlint.zero-secrets",
      enforcement: "block",
      enabled: 1,
      description: "Rejects any commit diff containing API keys, JWT secrets, or PEM private key headers.",
      updated_at: "2026-11-30T12:00:00.000Z",
    },
    {
      name: "Enforce Diff-Only Noise Suppression",
      rule_key: "verify.diff-only-default",
      enforcement: "warn",
      enabled: 1,
      description: "Filters pre-existing warnings outside unified git diff hunks to eliminate developer fatigue.",
      updated_at: "2026-11-30T12:00:00.000Z",
    },
    {
      name: "Zero eval() / Dynamic Code Execution",
      rule_key: "constitution.no-eval",
      enforcement: "block",
      enabled: 1,
      description: "Enforces .maina/constitution.md ban on eval(), new Function(), and unsanitized exec().",
      updated_at: "2026-11-30T12:00:00.000Z",
    },
    {
      name: "Minimum Diff Branch Coverage (85%)",
      rule_key: "diff-cover.min-85",
      enforcement: "warn",
      enabled: 1,
      description: "Flags diffs with <85% branch coverage on newly added lines.",
      updated_at: "2026-11-30T12:00:00.000Z",
    },
  ];

  const insertPolicy = db.prepare(`
    INSERT INTO cloud_policies (name, rule_key, enforcement, enabled, description, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const p of policies) {
    insertPolicy.run(p.name, p.rule_key, p.enforcement, p.enabled, p.description, p.updated_at);
  }

  const webhooks = [
    {
      name: "GitHub PR Receipt Gate (maina-core)",
      endpoint_url: "https://hooks.mainahq.com/v1/gh/maina-core",
      repo_pattern: "mainahq/maina-*",
      events_json: JSON.stringify(["receipt.verified", "receipt.blocked"]),
      secret_prefix: "mhk_live_9a4f...e102",
      status: "active",
      created_at: "2026-11-28T09:30:00.000Z",
    },
  ];
  const insertWebhook = db.prepare(`
    INSERT INTO cloud_webhooks (name, endpoint_url, repo_pattern, events_json, secret_prefix, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const w of webhooks) {
    insertWebhook.run(w.name, w.endpoint_url, w.repo_pattern, w.events_json, w.secret_prefix, w.status, w.created_at);
  }
}

export function sha256Hex(input: string): string {
  return sha256(input);
}

export function createReceiptSignature(hash: string, commitSha: string, status: string): string {
  return signReceipt(hash, commitSha, status);
}

