import { NextResponse } from "next/server";
import { getDb, type DocSectionRecord } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM docs_sections ORDER BY order_idx ASC")
      .all() as unknown as DocSectionRecord[];

    const sections = rows.map((r) => ({
      ...r,
      headings: JSON.parse(r.headings_json),
      blocks: JSON.parse(r.blocks_json),
    }));

    return NextResponse.json({ sections });
  } catch (err) {
    return NextResponse.json({ error: "Failed to load docs", detail: String(err) }, { status: 500 });
  }
}

