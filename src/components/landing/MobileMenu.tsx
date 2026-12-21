"use client";

// The navbar menu for phones and tablets (below 1024px), where the links don't fit.
// A pixel "burger" button opens a panel under the navbar with every link and the studio button.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FRAMES } from "@/lib/frames";
import { SCENES } from "@/lib/scenes";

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

export function MobileMenu({ active }: { active?: "frames" | "scenes" }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Close on Escape, on a tap outside, and when the screen gets wide enough for the full navbar.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    wide.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const close = () => setOpen(false);
  const item = (on: boolean) =>
    `flex items-center justify-between rounded-[12px] px-4 py-3.5 text-[17px] font-[600] transition hover:bg-[var(--panel-2)] ${
      on ? "bg-[var(--panel-2)] text-[var(--text)]" : "text-[var(--nav)]"
    }`;

  return (
    <div ref={box} className="lg:hidden">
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
          <Link href="/frames" className={item(active === "frames")} onClick={close} tabIndex={open ? 0 : -1}>
            Frames <span className="pix text-[11px] text-[var(--faint)]">{FRAMES.length}</span>
          </Link>
          <Link href="/scenes" className={item(active === "scenes")} onClick={close} tabIndex={open ? 0 : -1}>
            <span className="flex items-center gap-2">
              Scenes
              <b className="pix rounded-[4px] bg-[var(--ac)] px-1.5 py-1 text-[9px] uppercase leading-none tracking-[0.04em] text-[var(--ink)]">
                live
              </b>
            </span>
            <span className="pix text-[11px] text-[var(--faint)]">{SCENES.length}</span>
          </Link>
          <a href="/#features" className={item(false)} onClick={close} tabIndex={open ? 0 : -1}>
            Features
          </a>
          <a href="/#how" className={item(false)} onClick={close} tabIndex={open ? 0 : -1}>
            How it works
          </a>
          <Link href="/studio" className="btn btn-ac mt-2 h-12 justify-center text-[16px] font-[650]" onClick={close} tabIndex={open ? 0 : -1}>
            Open the studio <span aria-hidden="true">→</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
