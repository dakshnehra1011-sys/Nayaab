import { NextRequest, NextResponse } from "next/server";
import { getDb, type FalsePositiveRecord, type ReceiptRecord } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ hash: string }> }
) {
  try {
    const { hash } = await context.params;
    const db = getDb();

    const row = db
      .prepare("SELECT * FROM receipts WHERE hash = ? OR short_hash = ? OR commit_sha = ? LIMIT 1")
      .get(hash, hash, hash) as unknown as ReceiptRecord | undefined;

    if (!row) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    const falsePositives = db
      .prepare("SELECT * FROM false_positives WHERE receipt_hash = ? ORDER BY created_at DESC")
      .all(row.hash) as unknown as FalsePositiveRecord[];

    return NextResponse.json({
      receipt: {
        ...row,
        checks: JSON.parse(row.checks_json),
      },
      falsePositives,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to fetch receipt", detail: String(err) },
      { status: 500 }
    );
  }
}

