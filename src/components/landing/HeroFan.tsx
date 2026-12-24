"use client";

// The hero's product shot: three real AlgoFrame images fanned out in 3D, the middle one live. They float and lean toward the mouse (parallax).

import { useEffect, useRef, useState } from "react";
import { highlight } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { clearMeasureCache, drawBackground, drawForeground, layout, type Layout, type RenderInput, clearAll } from "@/lib/render";
import { fontStack } from "@/lib/options";
import { DEFAULTS, type Settings } from "@/lib/store";
import { introPlaying, motionPaused } from "@/lib/motion";

// Only the middle shot is live. Three moving scenes at once were half of the hero's whole work,
// and the side ones are small, tilted and dimmed, so they are pictures.
const LIVE = 1;
const SHOT = {
  frame: "macbook",
  scene: "outrun",
  theme: "tokyo-night",
  file: "binary_search.cpp",
  lang: "cpp",
  code: `long long lo = 1, hi = 1e18;
while (lo < hi) {
    long long mid = lo + (hi - lo) / 2;
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
}
cout << lo << "\\n";`,
} as const;

export default function HeroFan() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  // Build the live shot, then keep its scene moving. The window is drawn once and reused; only the
  // scene behind it is repainted. All of it waits for the title's intro, behind its picture.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // the picture is enough
    let cancelled = false;
    let raf = 0;
    let seen = true;
    let building = false;
    let shot: { inp: RenderInput; L: Layout; fg: HTMLCanvasElement; k: number } | null = null;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    if (box.current) io.observe(box.current);

    const build = async () => {
      const hls = highlight(SHOT.code, SHOT.lang, SHOT.theme);
      if (await ensureFont(DEFAULTS.font)) clearMeasureCache();
      const hl = await hls;
      const c = canvas.current;
      if (cancelled || !c) return;
      const s: Settings = {
        ...DEFAULTS,
        code: SHOT.code,
        filename: SHOT.file,
        lang: SHOT.lang,
        theme: SHOT.theme,
        frame: SHOT.frame,
        background: { kind: "scene", id: SHOT.scene },
        padding: 48,
        width: 600,
        fontSize: 14,
      };
      const inp: RenderInput = { hl, s, fontStack: fontStack(DEFAULTS.font) };
      const L = layout(inp);
      const k = Math.min(2, window.devicePixelRatio || 1) * 1.15;
      c.width = Math.round(L.W * k);
      c.height = Math.round(L.H * k);
      const fg = document.createElement("canvas");
      fg.width = c.width;
      fg.height = c.height;
      const f = fg.getContext("2d")!;
      f.setTransform(k, 0, 0, k, 0, 0);
      drawForeground(f, inp, L);
      shot = { inp, L, fg, k };
    };

    const paint = (time: number) => {
      const ctx = canvas.current?.getContext("2d");
      if (!shot || !ctx) return;
      ctx.setTransform(shot.k, 0, 0, shot.k, 0, 0);
      clearAll(ctx);
      drawBackground(ctx, { ...shot.inp, time, loop: 12 }, shot.L.W, shot.L.H);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(shot.fg, 0, 0);
    };

    const t0 = performance.now();
    let last = 0;
    let shown = false;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // The intro only starts once the page has settled, so give it time to begin.
      if (motionPaused() || !seen || document.hidden || introPlaying() || (!building && now - t0 < 1500)) return;
      if (!building) {
        building = true;
        build();
      }
      if (!shot || now - last < 33) return;
      last = now;
      paint((now - t0) / 1000);
      if (!shown) {
        shown = true;
        setReady(true);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  // Parallax: follow the mouse anywhere over the hero.
  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    const on = (e: PointerEvent) => {
      target.x = e.clientX / window.innerWidth - 0.5;
      target.y = e.clientY / window.innerHeight - 0.5;
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) < 0.0005) return; // nothing to move
      cur.x += (target.x - cur.x) * 0.06;
      cur.y += (target.y - cur.y) * 0.06;
      el.style.setProperty("--px", cur.x.toFixed(4));
      el.style.setProperty("--py", cur.y.toFixed(4));
    };
    window.addEventListener("pointermove", on, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", on);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={box} className="hero-fan relative mx-auto w-full max-w-[1100px]">
      {[0, 2, 1].map((i) => (
        <div key={i} className={`hero-shot hero-shot-${i} ${i === 0 ? "is-phone" : ""}`} aria-hidden="true">
          <div className="hero-shot-float" style={{ animationDelay: `${i * -1.7}s` }}>
            <div className="relative">
              {/* A picture, so the card shows instantly. On the middle one the live canvas fades in over it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/hero/shot-${i}.webp`} alt="" className="block h-auto w-full rounded-[18px]" draggable={false} fetchPriority="high" />
              {i === LIVE && (
                <canvas
                  ref={canvas}
                  className={`absolute inset-0 h-full w-full rounded-[18px] transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
                />
              )}
            </div>
          </div>
        </div>
      ))}
      <HeroToasts />
      <div className="hero-fan-glow" aria-hidden="true" />
    </div>
  );
}

/** Little notifications popping up around the product shot, one after another. */
const TOASTS = [
  { icon: "✓", color: "#3ee68a", title: "Accepted", sub: "binary_search.cpp · 46 ms", pos: "left-[24%] top-[4%]" },
  { icon: "↓", color: "#59c9ff", title: "Exported PNG", sub: "2400 × 1500 · 4x", pos: "right-[1%] top-[2%]" },
  { icon: "▶", color: "#8f6dff", title: "MP4 ready", sub: "Desert dunes · loops forever", pos: "right-[3%] top-[52%]" },
  { icon: "📱", color: "#ff9a3c", title: "Story size", sub: "iPhone · 9:16", pos: "left-[3%] top-[22%]" },
];

function HeroToasts() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setN((x) => x + 1), 1700);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] hidden md:block" aria-hidden="true">
      {TOASTS.map((t, i) => {
        // each toast shows for two beats out of four, staggered
        const on = (n - i) % 4 === 0 || (n - i) % 4 === 1;
        return (
          <div key={t.title} className={`hero-toast absolute ${t.pos} ${on && n >= i ? "hero-toast-on" : ""}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-[14px] font-bold text-[var(--ink)]" style={{ background: t.color }}>
              {t.icon}
            </span>
            <span className="text-left">
              <b className="block text-[13px] text-white">{t.title}</b>
              <span className="block font-mono text-[11px] text-white/60">{t.sub}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
