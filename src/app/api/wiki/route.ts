import { NextResponse } from "next/server";
import { getDb, type WikiNodeRecord } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM wiki_nodes ORDER BY pagerank DESC")
      .all() as unknown as WikiNodeRecord[];

    const nodes = rows.map((r) => ({
      ...r,
      dependencies: JSON.parse(r.dependencies_json),
      exports: JSON.parse(r.exports_json),
    }));

    return NextResponse.json({ nodes });
  } catch (err) {
    return NextResponse.json({ error: "Failed to load wiki nodes", detail: String(err) }, { status: 500 });
  }
}

