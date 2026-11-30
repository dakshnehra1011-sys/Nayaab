import { NextRequest, NextResponse } from "next/server";
import { createReceiptSignature, getDb, sha256Hex } from "@/lib/db";
import { runDeterministicVerification } from "@/lib/verify-engine";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code || "");
    if (!code.trim()) {
      return NextResponse.json({ error: "code or diff payload is required" }, { status: 400 });
    }

    const filename = String(body.filename || "src/sandbox/patch.ts").trim();
    const commitMessage = String(
      body.commitMessage || `verify(${filename}): live sandbox verification`
    ).trim();
    const branch = String(body.branch || "sandbox/live-verify").trim();
    const author = String(body.author || "sandbox@mainahq.com").trim();
    const repo = String(body.repo || "mainahq/sandbox").trim();
    const diffOnly = body.diffOnly !== false;

    const analysis = runDeterministicVerification(code, { filename, diffOnly });
    const now = new Date().toISOString();
    const hash = sha256Hex(`${code}:${commitMessage}:${branch}:${now}`);
    const shortHash = hash.slice(0, 12);
    const commitSha = hash.slice(12, 19);
    const signature = createReceiptSignature(hash, commitSha, analysis.status);

    const db = getDb();
    db.prepare(`
      INSERT INTO receipts (
        hash, short_hash, commit_sha, branch, author, repo, commit_message,
        status, score, additions, deletions, files_changed, tokens_before, tokens_after,
        duration_ms, diff_only_filtered, diff_payload, checks_json, signature, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      hash,
      shortHash,
      commitSha,
      branch,
      author,
      repo,
      commitMessage,
      analysis.status,
      analysis.score,
      analysis.additions,
      analysis.deletions,
      1,
      analysis.tokensBefore,
      analysis.tokensAfter,
      analysis.durationMs,
      analysis.diffOnlyFiltered,
      code,
      JSON.stringify(analysis.checks),
      signature,
      now
    );

    const today = now.slice(0, 10);
    const tokensSaved = Math.max(0, analysis.tokensBefore - analysis.tokensAfter);
    const existingDay = db
      .prepare("SELECT * FROM telemetry_daily WHERE date = ?")
      .get(today) as { date: string; commits_verified: number; tokens_saved: number } | undefined;

    if (existingDay) {
      db.prepare(
        "UPDATE telemetry_daily SET commits_verified = commits_verified + 1, tokens_saved = tokens_saved + ? WHERE date = ?"
      ).run(tokensSaved, today);
    } else {
      db.prepare(
        "INSERT INTO telemetry_daily (date, commits_verified, tokens_saved, cache_hit_rate, false_positive_rate, avg_duration_ms) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(today, 1, tokensSaved, 93.4, 0.8, analysis.durationMs);
    }

    return NextResponse.json(
      {
        receipt: {
          hash,
          short_hash: shortHash,
          commit_sha: commitSha,
          branch,
          author,
          repo,
          commit_message: commitMessage,
          status: analysis.status,
          score: analysis.score,
          additions: analysis.additions,
          deletions: analysis.deletions,
          files_changed: 1,
          tokens_before: analysis.tokensBefore,
          tokens_after: analysis.tokensAfter,
          duration_ms: analysis.durationMs,
          diff_only_filtered: analysis.diffOnlyFiltered,
          diff_payload: code,
          checks: analysis.checks,
          signature,
          created_at: now,
          false_positive_count: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Verification pipeline failed", detail: String(err) },
      { status: 500 }
    );
  }
}

