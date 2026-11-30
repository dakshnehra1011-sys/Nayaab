import { NextRequest, NextResponse } from "next/server";
import { getDb, type FalsePositiveRecord, type ReceiptRecord, type VerifyCheckResult } from "@/lib/db";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ hash: string }> }
) {
  try {
    const { hash } = await context.params;
    const body = await req.json();
    const tool = String(body.tool || "").trim();
    const ruleId = String(body.ruleId || "GENERAL-RULE").trim();
    const reason = String(body.reason || "Flagged as benign / false positive by reviewer").trim();

    if (!tool) {
      return NextResponse.json({ error: "tool is required" }, { status: 400 });
    }

    const db = getDb();
    const receipt = db
      .prepare("SELECT * FROM receipts WHERE hash = ? OR short_hash = ? LIMIT 1")
      .get(hash, hash) as unknown as ReceiptRecord | undefined;

    if (!receipt) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO false_positives (receipt_hash, tool, rule_id, reason, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(receipt.hash, tool, ruleId, reason, now);

    const checks: VerifyCheckResult[] = JSON.parse(receipt.checks_json);
    const updatedChecks = checks.map((chk) => {
      if (chk.tool === tool) {
        return {
          ...chk,
          status: "FP_ACKNOWLEDGED" as const,
          summary: `${chk.summary} (False positive logged: ${ruleId})`,
        };
      }
      return chk;
    });

    db.prepare("UPDATE receipts SET checks_json = ? WHERE hash = ?").run(
      JSON.stringify(updatedChecks),
      receipt.hash
    );

    const falsePositives = db
      .prepare("SELECT * FROM false_positives WHERE receipt_hash = ? ORDER BY created_at DESC")
      .all(receipt.hash) as unknown as FalsePositiveRecord[];

    return NextResponse.json({
      ok: true,
      receipt: {
        ...receipt,
        checks_json: JSON.stringify(updatedChecks),
        checks: updatedChecks,
      },
      falsePositives,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to record false positive feedback", detail: String(err) },
      { status: 500 }
    );
  }
}

