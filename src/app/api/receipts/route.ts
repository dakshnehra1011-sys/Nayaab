import { NextRequest, NextResponse } from "next/server";
import { getDb, type ReceiptRecord } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const status = (searchParams.get("status") || "").trim().toUpperCase();
    const branch = (searchParams.get("branch") || "").trim();
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 25)));

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (status && ["VERIFIED", "BLOCKED", "WARN"].includes(status)) {
      where.push("status = ?");
      params.push(status);
    }
    if (branch) {
      where.push("branch = ?");
      params.push(branch);
    }
    if (q) {
      where.push(
        "(LOWER(hash) LIKE ? OR LOWER(commit_sha) LIKE ? OR LOWER(commit_message) LIKE ? OR LOWER(repo) LIKE ? OR LOWER(author) LIKE ? OR LOWER(branch) LIKE ?)"
      );
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const rows = db
      .prepare(`SELECT * FROM receipts ${whereClause} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(...params, limit) as unknown as ReceiptRecord[];

    const fpRows = db
      .prepare("SELECT receipt_hash, COUNT(*) as count FROM false_positives GROUP BY receipt_hash")
      .all() as unknown as Array<{ receipt_hash: string; count: number }>;

    const fpCounts: Record<string, number> = {};
    for (const r of fpRows) {
      fpCounts[r.receipt_hash] = r.count;
    }

    const receipts = rows.map((r) => ({
      ...r,
      checks: JSON.parse(r.checks_json),
      false_positive_count: fpCounts[r.hash] || 0,
    }));

    return NextResponse.json({
      receipts,
      total: receipts.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load receipts", detail: String(err) },
      { status: 500 }
    );
  }
}

