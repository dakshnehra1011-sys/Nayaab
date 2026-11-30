"use client";

import { useEffect, useState } from "react";
import { Cpu, FolderTree, GitFork, Network } from "lucide-react";

interface WikiNode {
  id: string;
  path: string;
  title: string;
  community: string;
  pagerank: number;
  loc: number;
  dependencies: Array<{ targetId: string; targetPath: string; weight: number; kind: string }>;
  exports: string[];
  content_md: string;
}

export default function WikiPage() {
  const [nodes, setNodes] = useState<WikiNode[]>([]);
  const [selectedId, setSelectedId] = useState<string>("core-context");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/wiki")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.nodes) && d.nodes.length > 0) {
          setNodes(d.nodes);
          setSelectedId(d.nodes[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const active = nodes.find((n) => n.id === selectedId) || nodes[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <div className="space-y-2 border-b border-white/[0.08] pb-6">
        <div className="inline-flex items-center gap-2 font-mono text-xs text-[#38BDF8]">
          <Network className="h-3.5 w-3.5" />
          <span>AUTO-COMPILED AST + PAGERANK + LEIDEN WIKI</span>
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          Repository Knowledge Graph &amp; Wiki Explorer
        </h1>
        <p className="max-w-2xl text-sm text-zinc-400">
          Compiled automatically from Tree-sitter AST call graphs, damped PageRank centrality scores, and Leiden community clustering.
        </p>
      </div>

      {loading ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-8 font-mono text-xs text-zinc-400">
          Loading AST wiki nodes from SQLite...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Mobile Horizontal Module Switcher */}
          <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {nodes.map((node) => {
              const isSelected = active?.id === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  className={`shrink-0 rounded-lg border px-3 py-2 text-left font-mono text-xs transition cursor-pointer ${
                    isSelected
                      ? "border-[#38BDF8]/60 bg-[#38BDF8]/10 text-white"
                      : "border-white/[0.08] bg-[#11131A] text-zinc-400"
                  }`}
                >
                  <div>{node.path}</div>
                  <div className="mt-0.5 text-[10px] text-[#38BDF8]">
                    PR {node.pagerank.toFixed(3)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Left Tree Explorer (Desktop) */}
          <aside className="hidden lg:block lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between font-mono text-xs text-zinc-400 px-1">
              <span className="flex items-center gap-1.5">
                <FolderTree className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Repository Modules ({nodes.length})</span>
              </span>
              <span>PageRank</span>
            </div>
            <div className="space-y-2">
              {nodes.map((node) => {
                const isSelected = active?.id === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      isSelected
                        ? "border-[#38BDF8]/60 bg-[#38BDF8]/10"
                        : "border-white/[0.08] bg-[#11131A] hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-white truncate">
                        {node.path}
                      </span>
                      <span className="rounded border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                        PR {node.pagerank.toFixed(3)}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-zinc-300">{node.title}</div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-500">
                      <span>{node.community}</span>
                      <span>{node.loc.toLocaleString()} LOC</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Rendered Wiki Node */}
          {active && (
            <div className="min-w-0 lg:col-span-8 space-y-5">
              <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div>
                    <div className="font-mono text-xs text-[#38BDF8]">{active.path}</div>
                    <h2 className="mt-1 text-xl font-bold text-white">{active.title}</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-[#10B981]">
                      PageRank {active.pagerank.toFixed(3)}
                    </span>
                    <span className="rounded border border-white/10 bg-[#090A0F] px-2.5 py-1 text-zinc-300">
                      {active.community}
                    </span>
                  </div>
                </div>

                {/* Exported Symbols */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    <Cpu className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>High-Centrality AST Exports</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {active.exports.map((sym) => (
                      <code
                        key={sym}
                        className="rounded border border-white/10 bg-[#090A0F] px-2.5 py-1 font-mono text-xs text-[#F59E0B]"
                      >
                        {sym}
                      </code>
                    ))}
                  </div>
                </div>

                {/* Interactive Dependency Links */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    <GitFork className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>AST Graph Edges (Click node to traverse)</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {active.dependencies.map((dep) => (
                      <button
                        key={`${dep.targetId}-${dep.kind}`}
                        type="button"
                        onClick={() => setSelectedId(dep.targetId)}
                        className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-300 hover:border-[#38BDF8]/50 hover:text-white cursor-pointer"
                      >
                        <span className="truncate">
                          <span className="text-zinc-500">{dep.kind} → </span>
                          {dep.targetPath}
                        </span>
                        <span className="text-[#38BDF8]">w={dep.weight}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Rendered Architectural Markdown */}
                <div className="border-t border-white/[0.08] pt-4 space-y-3">
                  {active.content_md.split("\n\n").map((para, idx) => {
                    if (para.startsWith("## ")) {
                      return (
                        <h3 key={idx} className="font-mono text-sm font-semibold text-white pt-1">
                          {para.replace("## ", "")}
                        </h3>
                      );
                    }
                    if (para.startsWith("### ")) {
                      const [head, ...rest] = para.split("\n");
                      return (
                        <div key={idx} className="space-y-1.5 pt-1">
                          <h4 className="font-mono text-xs font-semibold text-[#10B981]">
                            {head.replace("### ", "")}
                          </h4>
                          <p className="text-sm leading-relaxed text-zinc-300 whitespace-pre-line">
                            {rest.join("\n")}
                          </p>
                        </div>
                      );
                    }
                    return (
                      <p key={idx} className="text-sm leading-relaxed text-zinc-300 whitespace-pre-line">
                        {para}
                      </p>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

