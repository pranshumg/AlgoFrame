"use client";

// The hero's product shot: three real AlgoFrame images, drawn with the studio's renderer,
// fanned out in 3D. They float and lean toward the mouse (parallax).

import { useEffect, useRef, useState } from "react";
import { highlight } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { clearMeasureCache, drawBackground, drawForeground, layout, type Layout, type RenderInput, clearAll } from "@/lib/render";
import { fontStack } from "@/lib/options";
import { DEFAULTS, type Settings } from "@/lib/store";
import { EMPTY_PROBLEM } from "@/lib/problem";
import type { FrameId } from "@/lib/frames";
import type { SceneId } from "@/lib/scenes";
import { motionPaused } from "@/lib/motion";

type Shot = { frame: FrameId; scene: SceneId; theme: string; file: string; lang: string; code: string };

const SHOTS: Shot[] = [
  {
    frame: "iphone",
    scene: "wormhole",
    theme: "catppuccin-mocha",
    file: "gcd.py",
    lang: "python",
    code: `def gcd(a, b):
    while b:
        a, b = b, a % b
    return a

print(gcd(84, 36))  # 12`,
  },
  {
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
  },
  {
    frame: "comic",
    scene: "dunes",
    theme: "dracula",
    file: "dsu.ts",
    lang: "typescript",
    code: `const find = (x: number): number =>
  p[x] === x ? x : (p[x] = find(p[x]));

function unite(a: number, b: number) {
  a = find(a); b = find(b);
  if (a !== b) p[a] = b;
}`,
  },
];

export default function HeroFan() {
  const box = useRef<HTMLDivElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([null, null, null]);
  const [ready, setReady] = useState([false, false, false]);

  // Build the three shots, then keep their scenes moving. Each window is drawn once and reused;
  // only the scene behind it is repainted every frame.
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    if (box.current) io.observe(box.current);
    const shots: { inp: RenderInput; L: Layout; fg: HTMLCanvasElement; k: number }[] = [];
    const paint = (i: number, time?: number) => {
      const sh = shots[i];
      const c = canvases.current[i];
      if (!sh || !c) return;
      const ctx = c.getContext("2d")!;
      ctx.setTransform(sh.k, 0, 0, sh.k, 0, 0);
      clearAll(ctx);
      drawBackground(ctx, { ...sh.inp, time, loop: 12 }, sh.L.W, sh.L.H);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(sh.fg, 0, 0);
    };
    (async () => {
      // Start the font and all three highlights at once instead of one after another.
      const fontReady = ensureFont(DEFAULTS.font);
      const hls = SHOTS.map((sh) => highlight(sh.code, sh.lang, sh.theme));
      if (await fontReady) clearMeasureCache();
      const build = async (i: number) => {
        const sh = SHOTS[i];
        const hl = await hls[i];
        if (cancelled) return;
        const s: Settings = {
          ...DEFAULTS,
          code: sh.code,
          filename: sh.file,
          lang: sh.lang,
          theme: sh.theme,
          frame: sh.frame,
          background: { kind: "scene", id: sh.scene },
          liveBg: true,
          padding: i === 0 ? 22 : 48,
          width: i === 1 ? 600 : 520,
          autoFit: true,
          fontSize: 14,
          watermark: "",
          highlights: [],
          problem: EMPTY_PROBLEM,
          lineNumbers: true,
          showWindow: true,
        };
        const inp: RenderInput = { hl, s, fontStack: fontStack(DEFAULTS.font) };
        const L = layout(inp);
        const k = Math.min(2, window.devicePixelRatio || 1) * (i === 1 ? 1.15 : 0.9);
        const c = canvases.current[i];
        if (!c) return;
        c.width = Math.round(L.W * k);
        c.height = Math.round(L.H * k);
        const fg = document.createElement("canvas");
        fg.width = c.width;
        fg.height = c.height;
        const f = fg.getContext("2d")!;
        f.setTransform(k, 0, 0, k, 0, 0);
        drawForeground(f, inp, L);
        shots[i] = { inp, L, fg, k };
        paint(i, 0);
        setReady((r) => r.map((x, j) => (j === i ? true : x)));
      };
      await Promise.all([1, 0, 2].map(build));
    })();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t0 = performance.now();
      let last = 0;
      let frame = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (motionPaused()) return;
        if (!seen || document.hidden || now - last < 33) return;
        last = now;
        const t = (now - t0) / 1000;
        frame++;
        paint(1, t + 3);
        // the side shots are smaller and dimmer: half the frame rate is plenty
        if (window.innerWidth >= 768 && frame % 2 === 0) {
          paint(0, t);
          paint(2, t + 6);
        }
      };
      raf = requestAnimationFrame(tick);
    }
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
              {/* A picture of the first frame, so the card shows instantly; the live canvas fades in over it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/hero/shot-${i}.webp`} alt="" className="block h-auto w-full rounded-[18px]" draggable={false} fetchPriority="high" />
              <canvas
                ref={(el) => {
                  canvases.current[i] = el;
                }}
                className={`absolute inset-0 h-full w-full rounded-[18px] transition-opacity duration-500 ${ready[i] ? "opacity-100" : "opacity-0"}`}
              />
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
