export interface VerifyFinding {
  ruleId: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  line: number;
  message: string;
  inDiff: boolean;
}

export interface VerifyCheck {
  tool: string;
  category: string;
  status: "PASS" | "WARN" | "FAIL" | "FP_ACKNOWLEDGED";
  durationMs: number;
  findings: VerifyFinding[];
  diffFilteredCount: number;
  summary: string;
}

export interface Receipt {
  id?: number;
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
  checks: VerifyCheck[];
  signature: string;
  created_at: string;
  false_positive_count?: number;
}

export interface FalsePositive {
  id: number;
  receipt_hash: string;
  tool: string;
  rule_id: string;
  reason: string;
  created_at: string;
}

export interface ContextSimulation {
  filePath: string;
  budgetMode: "focused" | "default" | "explore";
  budgetLabel: string;
  decayHalfLifeDays: number;
  baselineTokens: number;
  optimizedTokens: number;
  reductionPct: number;
  kvCacheHitEstimatePct: number;
  layers: Array<{
    id: string;
    name: string;
    tokens: number;
    rawTokens: number;
    description: string;
  }>;
  prMemories: Array<{
    pr: string;
    title: string;
    ageDays: number;
    retention: number;
    included: boolean;
    tokens: number;
  }>;
  astNodes: Array<{
    symbol: string;
    pagerank: number;
    hop: number;
    tokens: number;
    included: boolean;
  }>;
}

