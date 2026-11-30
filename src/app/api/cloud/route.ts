import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const policies = db.prepare("SELECT * FROM cloud_policies ORDER BY id ASC").all();
    const webhooks = db
      .prepare("SELECT * FROM cloud_webhooks ORDER BY id DESC")
      .all()
      .map((w: Record<string, unknown>) => ({
        ...w,
        events: JSON.parse(String(w.events_json || "[]")),
      }));
    const telemetry = db.prepare("SELECT * FROM telemetry_daily ORDER BY date ASC").all();
    return NextResponse.json({ policies, webhooks, telemetry });
  } catch (err) {
    return NextResponse.json({ error: "Failed to load cloud data", detail: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDb();

    if (body.action === "toggle_policy") {
      const id = Number(body.id);
      const enforcement = body.enforcement ? String(body.enforcement) : null;
      const now = new Date().toISOString();
      if (enforcement && ["block", "warn", "ignore"].includes(enforcement)) {
        db.prepare("UPDATE cloud_policies SET enforcement = ?, updated_at = ? WHERE id = ?").run(
          enforcement,
          now,
          id
        );
      } else {
        db.prepare(
          "UPDATE cloud_policies SET enabled = CASE WHEN enabled = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?"
        ).run(now, id);
      }
      const policies = db.prepare("SELECT * FROM cloud_policies ORDER BY id ASC").all();
      return NextResponse.json({ ok: true, policies });
    }

    if (body.action === "create_webhook") {
      const name = String(body.name || "").trim();
      const endpointUrl = String(body.endpoint_url || "").trim();
      const repoPattern = String(body.repo_pattern || "mainahq/*").trim();
      const events = Array.isArray(body.events) && body.events.length > 0 ? body.events : ["receipt.verified", "receipt.blocked"];

      if (!name || !endpointUrl) {
        return NextResponse.json({ error: "name and endpoint_url are required" }, { status: 400 });
      }

      const rawKey = `mhk_live_${crypto.randomBytes(16).toString("hex")}`;
      const prefix = `${rawKey.slice(0, 13)}...${rawKey.slice(-4)}`;
      const now = new Date().toISOString();

      db.prepare(
        "INSERT INTO cloud_webhooks (name, endpoint_url, repo_pattern, events_json, secret_prefix, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(name, endpointUrl, repoPattern, JSON.stringify(events), prefix, "active", now);

      const webhooks = db
        .prepare("SELECT * FROM cloud_webhooks ORDER BY id DESC")
        .all()
        .map((w: Record<string, unknown>) => ({
          ...w,
          events: JSON.parse(String(w.events_json || "[]")),
        }));

      return NextResponse.json({ ok: true, generatedSecret: rawKey, webhooks }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: "Cloud update failed", detail: String(err) }, { status: 500 });
  }
}

