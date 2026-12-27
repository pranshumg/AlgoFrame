"use client";

// The navbar menu for phones and tablets (below 1024px, or 1280px in the studio), where the links don't fit.
// A pixel "burger" button opens a panel under the navbar with every link and the studio button.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FRAMES } from "@/lib/frames";
import { SCENES } from "@/lib/scenes";
import { WALLPAPERS } from "@/lib/wallpapers";
import { ThemeToggle } from "../ThemeToggle";
import { NavBadge, PAGES, hrefOf, type Page } from "./NavLinks";

const COUNT: Partial<Record<Page, number>> = { frames: FRAMES.length, scenes: SCENES.length + WALLPAPERS.length };

const BURGER = ["#######", ".......", "#######", ".......", "#######"];
const CROSS = ["##...##", ".##.##.", "...#...", ".##.##.", "##...##"];

function PixelGlyph({ rows }: { rows: string[] }) {
  return (
    <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} width="17" height="13" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((r, y) =>
        [...r].map((ch, x) => (ch === "#" ? <rect key={`${x},${y}`} x={x} y={y} width="1.02" height="1.02" fill="currentColor" /> : null)),
      )}
    </svg>
  );
}

/** `until`: the screen width from which the links fit in the bar itself. */
export function MobileMenu({ active, work, until = 1024 }: { active?: Page; work?: string; until?: 1024 | 1280 }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Close on Escape, on a tap outside, and when the screen gets wide enough for the full navbar.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const wide = window.matchMedia(`(min-width: ${until}px)`);
    const onWide = () => wide.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    wide.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      wide.removeEventListener("change", onWide);
    };
  }, [open, until]);

  const close = () => setOpen(false);
  const item = (on: boolean) =>
    `flex items-center justify-between rounded-[12px] px-4 py-3.5 text-[17px] font-[600] transition hover:bg-[var(--panel-2)] ${
      on ? "bg-[var(--panel-2)] text-[var(--text)]" : "text-[var(--nav)]"
    }`;

  return (
    <div ref={box} className={until === 1280 ? "xl:hidden" : "lg:hidden"}>
      <button
        type="button"
        className="menu-btn"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <PixelGlyph rows={open ? CROSS : BURGER} />
      </button>

      <div id="mobile-menu" className={`menu-panel ${open ? "is-open" : ""}`} aria-hidden={!open}>
        <nav className="flex flex-col gap-1 p-3" aria-label="Site">
          {PAGES.filter((p) => p.id !== "studio").map((p) => (
            <Link key={p.id} href={hrefOf(p, work)} className={item(active === p.id)} onClick={close} tabIndex={open ? 0 : -1}>
              <span className="flex items-center gap-2">
                {p.label}
                {p.badge && <NavBadge>{p.badge}</NavBadge>}
              </span>
              {COUNT[p.id] && <span className="pix text-[11px] text-[var(--faint)]">{COUNT[p.id]}</span>}
            </Link>
          ))}
          {/* the studio's bar has no room for the theme switch on a phone */}
          {active === "studio" && (
            <div className={`${item(false)} sm:hidden`}>
              Theme
              <ThemeToggle />
            </div>
          )}
          {active !== "studio" && (
            <Link href="/studio" className="btn btn-ac mt-2 h-12 justify-center text-[16px] font-[650]" onClick={close} tabIndex={open ? 0 : -1}>
              Open the studio <span aria-hidden="true">→</span>
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
