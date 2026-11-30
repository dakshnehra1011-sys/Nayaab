import Link from "next/link";
import { ShieldCheck, Terminal } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#090A0F] py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded border border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]">
                <Terminal className="h-3.5 w-3.5" />
              </div>
              <span className="font-mono text-sm font-semibold text-white">
                mainahq.com
              </span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Local-first, verification-first Developer OS. Deterministic AST + PageRank
              context assembly paired with a 19-tool cryptographic diff verification engine.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded border border-white/[0.08] bg-[#11131A] px-2.5 py-1 font-mono text-[11px] text-[#10B981]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>ZERO CODE EGRESS · LOCAL SQLITE</span>
            </div>
          </div>

          <div>
            <h4 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Platform
            </h4>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <Link href="/" className="hover:text-white transition">
                  Engine Overview
                </Link>
              </li>
              <li>
                <Link href="/receipts" className="hover:text-white transition">
                  Receipts Ledger &amp; Sandbox
                </Link>
              </li>
              <li>
                <Link href="/wiki" className="hover:text-white transition">
                  AST Knowledge Wiki
                </Link>
              </li>
              <li>
                <Link href="/cloud" className="hover:text-white transition">
                  Maina Cloud &amp; Policies
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Developer Reference
            </h4>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <Link href="/docs" className="hover:text-white transition">
                  Quickstart &amp; Architecture
                </Link>
              </li>
              <li>
                <Link href="/commands" className="hover:text-white transition">
                  CLI Command Playground
                </Link>
              </li>
              <li>
                <Link href="/docs?section=constitution" className="hover:text-white transition">
                  .maina/constitution.md Spec
                </Link>
              </li>
              <li>
                <Link href="/docs?section=mcp-integration" className="hover:text-white transition">
                  MCP Server Setup
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Attestation &amp; Spec
            </h4>
            <div className="space-y-2 rounded-lg border border-white/[0.08] bg-[#11131A] p-3 font-mono text-[11px] text-zinc-400">
              <div className="flex justify-between">
                <span>CLI Release</span>
                <span className="text-zinc-200">v2.4.1</span>
              </div>
              <div className="flex justify-between">
                <span>Verify Gates</span>
                <span className="text-[#10B981]">19 / 19 Active</span>
              </div>
              <div className="flex justify-between">
                <span>Receipt Alg</span>
                <span className="text-[#38BDF8]">SHA-256 + Ed25519</span>
              </div>
              <div className="flex justify-between">
                <span>Prompt Cache</span>
                <span className="text-[#F59E0B]">Prefix-Pinned</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/[0.08] pt-6 font-mono text-[11px] text-zinc-500 sm:flex-row sm:items-center">
          <span>© 2026 Maina Systems (mainahq.com). Built for verifiable AI engineering.</span>
          <span>Local DB: SQLite WAL · Deterministic Engine Ready</span>
        </div>
      </div>
    </footer>
  );
}

