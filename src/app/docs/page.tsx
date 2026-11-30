"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronRight, FileText, Hash, Search } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";

interface DocBlock {
  heading: string;
  body: string;
  codeLang: string;
  code: string;
}

interface DocSection {
  slug: string;
  title: string;
  category: string;
  order_idx: number;
  reading_time: string;
  summary: string;
  headings: string[];
  blocks: DocBlock[];
}

export default function DocsPage() {
  const [sections, setSections] = useState<DocSection[]>([]);
  const [activeSlug, setActiveSlug] = useState<string>("quickstart");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initial = params.get("section");
    if (initial) setActiveSlug(initial);

    fetch("/api/docs")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.sections)) {
          setSections(data.sections);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.blocks.some(
          (b) =>
            b.heading.toLowerCase().includes(q) ||
            b.body.toLowerCase().includes(q) ||
            b.code.toLowerCase().includes(q)
        )
    );
  }, [sections, search]);

  const activeDoc =
    filteredSections.find((s) => s.slug === activeSlug) ||
    filteredSections[0] ||
    sections[0];

  const categories = Array.from(new Set(filteredSections.map((s) => s.category)));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#10B981]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>DOCUMENTATION · MAINA OS v2.4</span>
          </div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Developer Documentation &amp; Spec
          </h1>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search docs, flags, constitution..."
            className="w-full rounded-lg border border-white/10 bg-[#11131A] py-2 pl-9 pr-3 font-mono text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-[#10B981] focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-8 font-mono text-xs text-zinc-400">
          Loading documentation from SQLite...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Mobile Section Selector & Jump Menu */}
          <div className="space-y-3 lg:hidden">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {filteredSections.map((sec) => {
                const active = activeDoc?.slug === sec.slug;
                return (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => setActiveSlug(sec.slug)}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 font-mono text-xs transition cursor-pointer ${
                      active
                        ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]"
                        : "border-white/10 bg-[#11131A] text-zinc-400"
                    }`}
                  >
                    {sec.title}
                  </button>
                );
              })}
            </div>
            {activeDoc && activeDoc.blocks.length > 0 && (
              <details className="rounded-lg border border-white/[0.08] bg-[#11131A] px-3.5 py-2.5">
                <summary className="font-mono text-xs text-zinc-300 cursor-pointer">
                  On this page ({activeDoc.blocks.length} sections)
                </summary>
                <ul className="mt-2.5 space-y-1.5 border-l border-white/[0.08] pl-3">
                  {activeDoc.blocks.map((b) => {
                    const anchorId = b.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                    return (
                      <li key={anchorId}>
                        <a
                          href={`#${anchorId}`}
                          className="block font-mono text-xs text-zinc-400 hover:text-[#10B981]"
                        >
                          {b.heading}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}
          </div>

          {/* Left Sidebar Navigation (Desktop) */}
          <aside className="hidden lg:block lg:col-span-3 space-y-5">
            {categories.map((cat) => (
              <div key={cat} className="space-y-1.5">
                <div className="px-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {cat}
                </div>
                <div className="space-y-1">
                  {filteredSections
                    .filter((s) => s.category === cat)
                    .map((sec) => {
                      const active = activeDoc?.slug === sec.slug;
                      return (
                        <button
                          key={sec.slug}
                          type="button"
                          onClick={() => setActiveSlug(sec.slug)}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-mono text-xs transition cursor-pointer ${
                            active
                              ? "border border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]"
                              : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{sec.title}</span>
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </aside>

          {/* Main Doc Content */}
          <article className="min-w-0 lg:col-span-6 space-y-6">
            {activeDoc ? (
              <>
                <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 space-y-3">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#38BDF8]">
                    <span>{activeDoc.category}</span>
                    <span>·</span>
                    <span>{activeDoc.reading_time} read</span>
                  </div>
                  <h2 className="text-2xl font-bold text-white">{activeDoc.title}</h2>
                  <p className="text-sm leading-relaxed text-zinc-400">{activeDoc.summary}</p>
                </div>

                {activeDoc.blocks.map((block, i) => {
                  const anchorId = block.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                  return (
                    <section
                      key={i}
                      id={anchorId}
                      className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 space-y-4 scroll-mt-20"
                    >
                      <h3 className="flex items-center gap-2 font-mono text-base font-semibold text-white">
                        <Hash className="h-4 w-4 text-[#10B981]" />
                        <span>{block.heading}</span>
                      </h3>
                      <p className="text-sm leading-relaxed text-zinc-300">{block.body}</p>
                      <div className="relative">
                        <div className="flex items-center justify-between rounded-t-lg border border-b-0 border-white/[0.08] bg-[#0B0D13] px-3.5 py-2 font-mono text-[11px] text-zinc-400">
                          <span>{block.codeLang}</span>
                          <CopyButton text={block.code} label="Copy" />
                        </div>
                        <pre className="overflow-x-auto rounded-b-lg border border-white/[0.08] bg-[#090A0F] p-4 font-mono text-xs leading-relaxed text-zinc-200">
                          {block.code}
                        </pre>
                      </div>
                    </section>
                  );
                })}
              </>
            ) : (
              <div className="rounded-xl border border-white/[0.08] bg-[#11131A] p-6 font-mono text-xs text-zinc-400">
                No documentation matches &ldquo;{search}&rdquo;.
              </div>
            )}
          </article>

          {/* Right-hand "On this page" TOC (Desktop) */}
          <aside className="hidden lg:block lg:col-span-3">
            {activeDoc && (
              <div className="sticky top-20 rounded-xl border border-white/[0.08] bg-[#11131A] p-4 space-y-3">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  On this page
                </div>
                <ul className="space-y-2 border-l border-white/[0.08] pl-3">
                  {activeDoc.blocks.map((b) => {
                    const anchorId = b.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                    return (
                      <li key={anchorId}>
                        <a
                          href={`#${anchorId}`}
                          className="block font-mono text-xs text-zinc-400 hover:text-[#10B981] transition"
                        >
                          {b.heading}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

