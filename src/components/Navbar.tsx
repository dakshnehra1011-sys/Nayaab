"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Check, Copy, Menu, Star, Terminal, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/commands", label: "Commands" },
  { href: "/wiki", label: "Wiki" },
  { href: "/receipts", label: "Receipts" },
  { href: "/cloud", label: "Cloud" },
];

const INSTALL_CMD = "curl -fsSL https://api.mainahq.com/install | bash";

export function Navbar() {
  const pathname = usePathname();
  const [copied, setCopied] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [starred, setStarred] = useState(false);

  const handleCopyInstall = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_CMD);
    } catch {
      /* noop */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090A0F]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981] transition group-hover:border-[#10B981] group-hover:shadow-[0_0_12px_rgba(16,185,129,0.3)]">
              <Terminal className="h-4 w-4" />
            </div>
            <span className="font-mono text-sm font-semibold tracking-tight text-white">
              maina
            </span>
            <span className="hidden rounded border border-white/10 bg-[#11131A] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-block">
              v2.4.1
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href || pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs transition ${
                    active
                      ? "bg-white/[0.08] text-white"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          <button
            type="button"
            onClick={() => setStarred((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#11131A] px-2.5 py-1.5 font-mono text-xs text-zinc-300 transition hover:border-white/20 hover:text-white cursor-pointer"
            title="Star Maina repository"
          >
            <Star
              className={`h-3.5 w-3.5 ${
                starred ? "fill-[#F59E0B] text-[#F59E0B]" : "text-zinc-400"
              }`}
            />
            <span>GitHub</span>
            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-zinc-300">
              {starred ? "4,813" : "4,812"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyInstall}
            className="inline-flex items-center gap-2 rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-1.5 font-mono text-xs font-medium text-[#10B981] transition hover:bg-[#10B981]/20 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied install cmd</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Install CLI</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="inline-flex items-center justify-center rounded-md border border-white/10 p-1.5 text-zinc-300 md:hidden cursor-pointer"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#11131A] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`rounded-md px-3 py-2 font-mono text-sm ${
                pathname === "/" ? "bg-white/[0.08] text-white" : "text-zinc-400"
              }`}
            >
              Home
            </Link>
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href || pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-md px-3 py-2 font-mono text-sm ${
                    active ? "bg-white/[0.08] text-white" : "text-zinc-400"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStarred((s) => !s)}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/[0.08] bg-[#090A0F] px-3 py-2 font-mono text-xs text-zinc-300 cursor-pointer"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    starred ? "fill-[#F59E0B] text-[#F59E0B]" : "text-zinc-400"
                  }`}
                />
                <span>{starred ? "4,813" : "4,812"}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyInstall}
                className="flex flex-1 min-w-0 items-center justify-between gap-2 rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 font-mono text-xs text-[#10B981] cursor-pointer"
              >
                <span className="truncate">{copied ? "Copied install script!" : INSTALL_CMD}</span>
                {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

