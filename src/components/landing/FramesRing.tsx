"use client";

// A slowly turning 3D ring of real frame designs, drawn with the studio's own renderer.
// Hover to pause, drag to spin, click a frame to open the gallery.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { highlight } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { clearMeasureCache, renderToCanvas } from "@/lib/render";
import { fontStack, GRADIENTS } from "@/lib/options";
import { DEFAULTS, type Settings } from "@/lib/store";
import { EMPTY_PROBLEM } from "@/lib/problem";
import { frameById, type FrameId } from "@/lib/frames";
import { motionPaused } from "@/lib/motion";

const PICKS: { frame: FrameId; theme: string; bg: string }[] = [
  { frame: "macbook", theme: "tokyo-night", bg: "aurora" },
  { frame: "iphone", theme: "catppuccin-mocha", bg: "candy" },
  { frame: "gaming", theme: "synthwave-84", bg: "royal" },
  { frame: "folder", theme: "catppuccin-mocha", bg: "ocean" },
  { frame: "comic", theme: "dracula", bg: "ember" },
  { frame: "glass", theme: "rose-pine", bg: "candy" },
  { frame: "polaroid", theme: "github-dark", bg: "peach" },
  { frame: "cyber", theme: "poimandres", bg: "midnight" },
  { frame: "mac", theme: "night-owl", bg: "lime" },
  { frame: "android", theme: "github-dark", bg: "ocean" },
  { frame: "arcade", theme: "monokai", bg: "grape" },
  { frame: "terminal", theme: "vitesse-dark", bg: "forest" },
  { frame: "ticket", theme: "kanagawa-wave", bg: "mango" },
  { frame: "blueprint", theme: "material-theme-ocean", bg: "ice" },
];

const CODE = `int best = 0;
for (int x : a)
    best = max(best, x);`;

const TILE = 250;

/** Tile backgrounds behind the tall phone images, matching their gradients. */
const GRAD: Record<string, string> = Object.fromEntries(
  GRADIENTS.map((g) => [g.id, `linear-gradient(135deg, ${g.stops.join(", ")})`]),
);

export default function FramesRing() {
  const [thumbs, setThumbs] = useState<(string | null)[]>(() => PICKS.map(() => null));
  const ring = useRef<HTMLDivElement>(null);
  const angle = useRef(0);
  const vel = useRef(0);
  const drag = useRef<{ x: number; a: number } | null>(null);
  const hover = useRef(false);

  // Draw the thumbnails one by one so the page stays responsive.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const font = DEFAULTS.font;
      if (await ensureFont(font)) clearMeasureCache();
      for (let i = 0; i < PICKS.length; i++) {
        if (cancelled) return;
        const p = PICKS[i];
        const hl = await highlight(CODE, "cpp", p.theme);
        const s: Settings = {
          ...DEFAULTS,
          code: CODE,
          filename: "main.cpp",
          theme: p.theme,
          frame: p.frame,
          background: { kind: "gradient", id: p.bg },
          padding: frameById(p.frame).phone ? 20 : 32,
          fontSize: 13,
          width: 340,
          autoFit: false,
          lineNumbers: false,
          showWindow: true,
          watermark: "",
          highlights: [],
          problem: EMPTY_PROBLEM,
        };
        const { canvas } = renderToCanvas({ hl, s, fontStack: fontStack(font) }, 1.6);
        const url = canvas.toDataURL("image/png");
        if (cancelled) return;
        setThumbs((t) => t.map((x, k) => (k === i ? url : x)));
        await new Promise((r) => setTimeout(r, 16));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Spin: a slow drift, faster after a flick, paused while hovered.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    let seen = false;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { rootMargin: "150px" });
    if (ring.current?.parentElement) io.observe(ring.current.parentElement);
    const tick = (now: number) => {
      if (motionPaused() || !seen) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!drag.current) {
        const drift = reduce || hover.current ? 0 : 9; // degrees per second
        vel.current += (drift - vel.current) * Math.min(1, dt * 2);
        angle.current += vel.current * dt;
      }
      if (ring.current) ring.current.style.transform = `rotateX(-7deg) translateZ(calc(var(--ring-r) * -1)) rotateY(${angle.current}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  const n = PICKS.length;
  return (
    <div
      className="ring-stage relative mx-auto select-none"
      onPointerEnter={() => (hover.current = true)}
      onPointerLeave={() => {
        hover.current = false;
        drag.current = null;
      }}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, a: angle.current };
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const next = drag.current.a + (e.clientX - drag.current.x) * 0.25;
        vel.current = (next - angle.current) * 30;
        angle.current = next;
      }}
      onPointerUp={() => (drag.current = null)}
    >
      <div ref={ring} className="ring" style={{ ["--ring-n" as string]: n }}>
        {PICKS.map((p, i) => (
          <Link
            key={p.frame}
            href="/frames"
            draggable={false}
            className="ring-item group"
            style={{ transform: `rotateY(${(360 / n) * i}deg) translateZ(var(--ring-r))`, width: TILE }}
            onClick={(e) => Math.abs(vel.current) > 40 && e.preventDefault()}
          >
            <span className="ring-card block overflow-hidden rounded-[16px] border border-white/10 bg-[var(--panel-2)]">
              {thumbs[i] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumbs[i]!}
                  alt={`${frameById(p.frame).label} frame`}
                  className={`block h-[170px] w-full ${frameById(p.frame).phone ? "object-contain" : "object-cover"}`}
                  style={frameById(p.frame).phone ? { background: GRAD[p.bg] } : undefined}
                  draggable={false}
                />
              ) : (
                <span className="block h-[170px] w-full animate-pulse bg-[var(--panel-3)]" />
              )}
              <span className="flex items-center justify-between px-3 py-2">
                <span className="text-[13px] font-semibold text-[var(--text)]">{frameById(p.frame).label}</span>
                <span className="pix text-[9px] text-[var(--muted)] transition group-hover:text-[var(--ac-text)]">use →</span>
              </span>
            </span>
          </Link>
        ))}
      </div>
      <div className="ring-floor" aria-hidden="true" />
    </div>
  );
}
