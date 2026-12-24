"use client";

// The hero's living background: an even grid of dots.
//  - a slow diagonal wave of light rolls through it,
//  - every couple of seconds a ring ripples out from a random spot (like a submission landing),
//  - around the cursor the dots bulge outward like a lens and glow green.

import { clearAll } from "@/lib/render";
import { useEffect, useRef } from "react";
import { introPlaying, motionPaused } from "@/lib/motion";

const GAP = 26;

export default function HeroParticles() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, k = 1;
    let cols = 0, rows = 0, ox = 0, oy = 0;
    let left = 0, top = 0; // where the canvas sits on the page
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
    type Ring = { x: number; y: number; t0: number; hue: number };
    let rings: Ring[] = [];

    const resize = () => {
      const r = c.getBoundingClientRect();
      k = Math.min(1.5, window.devicePixelRatio || 1);
      left = r.left + window.scrollX;
      top = r.top + window.scrollY;
      W = r.width;
      H = r.height;
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
      cols = Math.ceil(W / GAP) + 1;
      rows = Math.ceil(H / GAP) + 1;
      ox = (W - (cols - 1) * GAP) / 2;
      oy = (H - (rows - 1) * GAP) / 2;
    };
    resize();

    // Only remember the position here; the drawing loop does the work once per frame. (Measuring
    // the page or setting a style on the whole hero for every mouse event made it stutter.)
    const spot = c.parentElement?.querySelector<HTMLElement>(".hero2-spot");
    let movedAt = -1e4;
    const onMove = (e: PointerEvent) => {
      mouse.tx = e.pageX - left;
      mouse.ty = e.pageY - top;
      movedAt = performance.now();
    };
    const onLeave = () => ((mouse.tx = -9999), (mouse.ty = -9999));
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(c);

    // Dots that look alike are drawn together: a few dozen fills instead of thousands.
    const LEVELS = 24;
    const plain: number[][] = Array.from({ length: LEVELS + 1 }, () => []);

    const LENS = 170; // cursor radius
    let nextRing = performance.now() + 600;
    let raf = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      const t = now / 1000;
      // ease the lens toward the cursor so it feels smooth
      if (mouse.tx < -9000) {
        mouse.x = mouse.tx;
        mouse.y = mouse.ty;
      } else if (mouse.x < -9000) {
        mouse.x = mouse.tx;
        mouse.y = mouse.ty;
      } else {
        mouse.x += (mouse.tx - mouse.x) * 0.18;
        mouse.y += (mouse.ty - mouse.y) * 0.18;
      }
      if (!reduce && now > nextRing) {
        nextRing = now + 1700 + Math.random() * 1500;
        rings.push({ x: W * (0.1 + Math.random() * 0.8), y: H * (0.08 + Math.random() * 0.55), t0: t, hue: Math.random() < 0.5 ? 0 : 1 });
      }
      rings = rings.filter((r) => t - r.t0 < 2.6);

      ctx.setTransform(k, 0, 0, k, 0, 0);
      clearAll(ctx);
      const base = document.documentElement.dataset.theme === "light" ? [52, 44, 72] : [243, 239, 249];
      for (let j = 0; j < rows; j++) {
        const y0 = oy + j * GAP;
        // fade the field out toward the bottom, where the product shot sits
        const vfade = Math.max(0, 1 - Math.max(0, y0 / H - 0.45) * 1.9);
        if (vfade <= 0) continue;
        for (let i = 0; i < cols; i++) {
          const x0 = ox + i * GAP;
          let x = x0, y = y0;
          // rolling diagonal wave
          const wave = reduce ? 0 : Math.max(0, Math.sin((x0 * 0.6 + y0) * 0.006 - t * 1.1)) ** 6;
          let glow = 0.09 + wave * 0.28;
          let g = 0, v = 0, b = 0; // extra colour: green, violet, blue
          // ripples
          for (const r of rings) {
            const age = t - r.t0;
            const rad = age * 260;
            const d = Math.hypot(x0 - r.x, y0 - r.y);
            const band = Math.max(0, 1 - Math.abs(d - rad) / 34) * (1 - age / 2.6);
            if (band > 0) {
              glow += band * 0.7;
              if (r.hue) v += band;
              else b += band;
              // a little outward push on the ring
              const push = band * 4;
              x += ((x0 - r.x) / (d || 1)) * push;
              y += ((y0 - r.y) / (d || 1)) * push;
            }
          }
          // cursor lens
          const dx = x0 - mouse.x, dy = y0 - mouse.y;
          const dm = Math.hypot(dx, dy);
          let size = 1.3;
          if (dm < LENS) {
            const f = 1 - dm / LENS;
            const e = f * f * (3 - 2 * f);
            const push = Math.sin(f * Math.PI) * 9; // strongest halfway out, zero at the centre
            x += (dx / (dm || 1)) * push;
            y += (dy / (dm || 1)) * push;
            glow += e * 0.85;
            g += e;
            size += e * 1.6;
          }
          const a = Math.min(1, glow) * vfade;
          if (a < 0.03) continue;
          if (g + v + b === 0) {
            plain[Math.max(1, Math.round(a * LEVELS))].push(x, y);
            continue;
          }
          // mix: white base → green (cursor), violet / blue (ripples)
          const mix = Math.min(1, g + v + b);
          // base dot colour: near-white on dark, ink on light
          const [r0, g0, b0] = base;
          const R = Math.round(r0 - mix * r0 + v * 143 + b * 89 + g * 62);
          const G = Math.round(g0 - mix * g0 + v * 109 + b * 201 + g * 230);
          const B = Math.round(b0 - mix * b0 + v * 255 + b * 255 + g * 138);
          ctx.globalAlpha = a;
          ctx.fillStyle = `rgb(${Math.min(255, R)},${Math.min(255, G)},${Math.min(255, B)})`;
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
      for (let l = 1; l <= LEVELS; l++) {
        const p = plain[l];
        if (!p.length) continue;
        ctx.globalAlpha = l / LEVELS;
        ctx.beginPath();
        for (let q = 0; q < p.length; q += 2) ctx.rect(p[q] - 1.15, p[q + 1] - 1.15, 2.3, 2.3);
        ctx.fill();
        p.length = 0;
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (motionPaused()) return;
      if (!seen || document.hidden) return;
      if (lastDraw && introPlaying()) return;
      // Every frame while the mouse moves, so the dots keep up with it; otherwise 30 a second.
      const active = now - movedAt < 700;
      if (!active && now - lastDraw < 30) return;
      if (active && spot && mouse.tx > -9000) spot.style.transform = `translate(${mouse.tx}px, ${mouse.ty}px)`;
      lastDraw = now;
      draw(now);
    };
    if (reduce) draw(performance.now());
    else raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 -z-[1] h-full w-full" aria-hidden="true" />;
}
