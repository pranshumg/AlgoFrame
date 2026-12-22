import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "AlgoFrame: Page Not Found" };

// A missing page, told as a judge verdict.
export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col bg-[var(--ink)] text-[var(--text)]">
      <header className="flex h-[64px] items-center px-4 sm:px-6">
        <Logo />
      </header>
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
        <span className="pix rounded-[8px] border-[1.5px] border-[var(--wa)] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--wa-text,var(--wa))]">
          Wrong answer on test 404
        </span>
        <h1 className="display mt-6 text-[clamp(64px,16vw,150px)] leading-[0.9] tracking-[-0.04em]">
          4<span className="text-[var(--ac)]">0</span>4
        </h1>
        <p className="mt-5 max-w-[420px] text-[16px] leading-relaxed text-[var(--muted)]">
          This page doesn&apos;t exist. The link may be old, or there&apos;s a typo in it.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/studio" className="btn btn-ac h-11 px-5 text-[15px] font-[650]">
            Open the studio
          </Link>
          <Link href="/" className="btn h-11 px-5 text-[15px] font-[650]">
            Back home
          </Link>
        </div>
      </div>
    </main>
  );
}
