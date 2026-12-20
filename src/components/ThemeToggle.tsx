"use client";

// Light / Dark switch with pixel icons, drawn in the AlgoFrame wordmark's pixel style.
// The choice is saved, and a tiny script in the page head applies it before the page is drawn,
// so there's no flash of the wrong theme. Changing the theme uses a circular reveal.

import { useEffect, useState, type MouseEvent } from "react";
import { pauseMotion } from "@/lib/motion";

export type Theme = "dark" | "light";
export const THEME_KEY = "af-theme";

export function currentTheme(): Theme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/* ---------- pixel icons: 9 × 9 grids ----------
   "#" main colour, "+" highlight, "-" shade, "." empty. Drawn at 2 screen pixels per pixel. */

const ICONS: Record<Theme, string[]> = {
  light: [
    "....#....",
    ".#.....#.",
    "...###...",
    "..#++##..",
    "#.#+###.#",
    "..###-#..",
    "...#--...",
    ".#.....#.",
    "....#....",
  ],
  dark: [
    "...###...",
    ".##+#....",
    ".#++.....",
    "##+......",
    "##-......",
    "#-#......",
    ".##-.....",
    ".###-#...",
    "...###...",
  ],
};
const PALETTE: Record<Theme, Record<string, string>> = {
  light: { "#": "#ffc634", "+": "#fff0a8", "-": "#f08c1a" },
  dark: { "#": "#ffe29a", "+": "#fff7da", "-": "#d9ad55" },
};

function PixelIcon({ id, color }: { id: Theme; color: boolean }) {
  return (
    <svg viewBox="0 0 9 9" width="18" height="18" shapeRendering="crispEdges" aria-hidden="true">
      {ICONS[id].flatMap((row, y) =>
        [...row].map((ch, x) =>
          ch === "." ? null : (
            <rect key={`${x},${y}`} x={x} y={y} width="1.02" height="1.02" fill={color ? PALETTE[id][ch] : "currentColor"} />
          ),
        ),
      )}
    </svg>
  );
}

const OPTIONS: { id: Theme; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [pref, setPref] = useState<Theme>("dark");
  useEffect(() => setPref(currentTheme()), []);

  const paint = (t: Theme) => {
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "light" ? "#f7f5fb" : "#0b0a0f");
  };

  const choose = (next: Theme, e: MouseEvent<HTMLButtonElement>) => {
    setPref(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    const target = next;
    if (target === currentTheme()) return;
    // Circular reveal from the clicked button. The browser animates snapshots of the page,
    // so it stays smooth even with animations running. Older browsers just switch.
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
    };
    if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return paint(target);
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    // Canvas animations pause while the circle grows: Chrome draws clip-path on the main thread,
    // so busy canvas frames are what made it stutter.
    let release!: () => void;
    pauseMotion(new Promise<void>((r) => (release = r)));
    const vt = doc.startViewTransition(() => paint(target));
    vt.finished.then(release, release);
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 520, easing: "cubic-bezier(.22,.8,.3,1)", pseudoElement: "::view-transition-new(root)" },
      );
    }, release);
  };

  const idx = OPTIONS.findIndex((o) => o.id === pref);
  return (
    <div className={`theme-seg ${pref === "light" ? "is-light" : "is-dark"} ${className}`} role="radiogroup" aria-label="Theme">
      <span className="theme-seg-thumb" style={{ transform: `translateX(${idx * 100}%)` }} aria-hidden="true" />
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={pref === o.id}
          aria-label={`${o.label} theme`}
          className={`theme-seg-btn ${pref === o.id ? "on" : ""}`}
          onClick={(e) => choose(o.id, e)}
        >
          <PixelIcon id={o.id} color={pref === o.id} />
          <span className="theme-seg-tip pix" aria-hidden="true">
            {o.label}
          </span>
        </button>
      ))}
    </div>
  );
}
