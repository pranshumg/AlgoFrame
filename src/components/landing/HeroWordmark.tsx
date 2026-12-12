"use client";

// The giant "AlgoFrame" wordmark, drawn as a grid of cells (like pixels in a frame).
// On load the cells fly in from scattered positions and snap into the letters, left to right.
// They scatter away from the mouse, spring back, and a few cells flash at random.

import { useEffect, useRef } from "react";

type Cell = {
  tx: number; // target position
  ty: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  delay: number; // ms before this cell starts moving
  green: boolean; // part of "FRAME"
  flash: number;
  edge: boolean; // only cells on the bottom/right edge cast a shadow
};

const WORD = "AlgoFrame";
const FONT = (size: number) => `800 ${size}px "Bricolage Grotesque Variable", system-ui, sans-serif`;

const COLORS = {
  white: "#f3eff9",
  whiteShadow: "#3ee68a",
  green: "#3ee68a",
  greenShadow: "#157a43",
  flash: "#ff9a3c",
};

export default function HeroWordmark() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cells: Cell[] = [];
    let W = 0;
    let H = 0;
    let step = 6;
    let ext = 3;
    let pad = 0;
    // Empty space on the left and right of the word, so the canvas edge never touches a cell.
    let side = 0;
    let start = 0;
    let raf = 0;
    let visible = true;
    let disposed = false;
    const mouse = { x: -1e4, y: -1e4 };

    const build = async () => {
      try {
        await document.fonts.load(FONT(100));
      } catch {
        /* fall back to the next font in the stack */
      }
      if (disposed) return;
      W = Math.max(280, wrap.clientWidth);

      // Fit the word to the width.
      const off = document.createElement("canvas");
      const o = off.getContext("2d", { willReadFrequently: true })!;
      const setFont = (size: number) => {
        o.font = FONT(size);
        (o as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${-size * 0.01}px`;
      };
      setFont(100);
      const w100 = o.measureText(WORD).width;
      const size = (100 * W) / w100;
      setFont(size);
      const m = o.measureText(WORD);
      // Use the capital height as the top, so the tall lowercase "l" is trimmed to line up
      // with the tops of "A" and "F" instead of sticking out above them.
      const ascent = Math.ceil(o.measureText("AF").actualBoundingBoxAscent);
      const descent = Math.ceil(m.actualBoundingBoxDescent);
      const algoEnd = o.measureText("Algo").width;

      step = Math.max(4, Math.round(W / 165));
      side = step * 3;
      ext = Math.max(2, Math.round(step * 0.5));
      const textH = ascent + descent;
      // Extra room above and below so the scattered cells aren't clipped while they fly in.
      pad = Math.round(textH * 0.7);
      off.width = Math.ceil(W);
      off.height = textH + 4;
      setFont(size);
      o.fillStyle = "#fff";
      o.textBaseline = "alphabetic";
      o.fillText(WORD, (W - m.width) / 2, ascent + 2);

      const data = o.getImageData(0, 0, off.width, off.height).data;
      const next: Cell[] = [];
      for (let y = Math.floor(step / 2); y < off.height; y += step) {
        for (let x = Math.floor(step / 2); x < off.width; x += step) {
          if (data[(y * off.width + x) * 4 + 3] > 140) {
            // Whole-pixel targets so every gap between cells is exactly 1px.
            const tx = x - Math.floor(step / 2) + side;
            const ty = y - Math.floor(step / 2) + pad;
            next.push({
              tx,
              ty,
              x: reduce ? tx : tx + (Math.random() - 0.5) * W * 0.9,
              y: reduce ? ty : ty + (Math.random() - 0.5) * (textH + pad * 1.7),
              vx: 0,
              vy: 0,
              delay: reduce ? 0 : ((tx - side) / W) * 700 + Math.random() * 350,
              green: tx - side + step / 2 > (W - m.width) / 2 + algoEnd,
              flash: 0,
              edge: false,
            });
          }
        }
      }
      // Mark edge cells: a cell casts a shadow only if a neighbour to its right, below or
      // bottom-right is empty. Inside the letters the gaps then show the dark background,
      // which gives a clean, even grid instead of speckles.
      const key = (x: number, y: number) => `${x},${y}`;
      const filled = new Set(next.map((c) => key(c.tx, c.ty)));
      for (const c of next) {
        c.edge =
          !filled.has(key(c.tx + step, c.ty)) ||
          !filled.has(key(c.tx, c.ty + step)) ||
          !filled.has(key(c.tx + step, c.ty + step));
      }
      cells = next;
      H = off.height + ext + pad * 2;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      // Size the canvas in whole device pixels, and its CSS box to match exactly,
      // so the browser never has to resample it (resampling can leave a hairline at the edge).
      const fullW = Math.ceil(W + side * 2);
      H = Math.ceil(H);
      canvas.width = Math.round(fullW * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${fullW}px`;
      canvas.style.height = `${H}px`;
      canvas.style.margin = `${-pad}px ${-side}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      start = performance.now();
      if (reduce) draw(start);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, W + side * 2, H);
      const t = now - start;
      const s = step - 1;
      const R = Math.max(70, W * 0.07);

      // Random flashes (the "frame being re-rendered" shimmer).
      if (!reduce && t > 1400) {
        // Rare and calm: about one cell every few frames.
        if (Math.random() < 0.35) cells[(Math.random() * cells.length) | 0].flash = 1;
      }

      // Pass 1: extrusion (shadow) layer. Pass 2: face layer. Two passes keep shadows behind every face.
      for (let pass = 0; pass < 2; pass++) {
        for (const c of cells) {
          if (pass === 0 && !reduce) {
            if (t > c.delay) {
              c.vx = (c.vx + (c.tx - c.x) * 0.075) * 0.8;
              c.vy = (c.vy + (c.ty - c.y) * 0.075) * 0.8;
              const dx = c.x - mouse.x;
              const dy = c.y - mouse.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < R * R && d2 > 0.01) {
                const d = Math.sqrt(d2);
                const f = (1 - d / R) * 5.5;
                c.vx += (dx / d) * f;
                c.vy += (dy / d) * f;
              }
              c.x += c.vx;
              c.y += c.vy;
              // Settle exactly on the grid once a cell is nearly home.
              if (Math.abs(c.x - c.tx) < 0.4 && Math.abs(c.y - c.ty) < 0.4 && Math.abs(c.vx) + Math.abs(c.vy) < 0.3) {
                c.x = c.tx;
                c.y = c.ty;
                c.vx = c.vy = 0;
              }
            }
            c.flash *= 0.95;
          }
          const arrived = reduce || t > c.delay;
          const alpha = arrived ? 1 : 0.15;
          // Snap to whole pixels so every cell has crisp edges.
          const x = Math.round(c.x);
          const y = Math.round(c.y);
          // A cell that has flown away from its spot always gets a shadow, so it still looks solid.
          const away = Math.abs(c.x - c.tx) + Math.abs(c.y - c.ty) > 1;
          if (pass === 0) {
            if (!c.edge && !away) continue;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = c.green ? COLORS.greenShadow : COLORS.whiteShadow;
            ctx.fillRect(x + ext, y + ext, s, s);
          } else {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = c.green ? COLORS.green : COLORS.white;
            ctx.fillRect(x, y, s, s);
            if (c.flash > 0.04) {
              ctx.globalAlpha = c.flash;
              ctx.fillStyle = COLORS.flash;
              ctx.fillRect(x, y, s, s);
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      if (disposed) return;
      if (visible) draw(now);
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    const onLeave = () => {
      mouse.x = mouse.y = -1e4;
    };

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let lastW = 0;
    const ro = new ResizeObserver(() => {
      const w = wrap.clientWidth;
      if (Math.abs(w - lastW) < 2) return;
      lastW = w;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => build(), 150);
    });
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));

    lastW = wrap.clientWidth;
    build().then(() => {
      if (!reduce && !disposed) raf = requestAnimationFrame(loop);
    });
    ro.observe(wrap);
    io.observe(canvas);
    window.addEventListener("pointermove", onMove, { passive: true });

    document.addEventListener("pointerleave", onLeave);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);

      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={wrapRef} className="flex w-full justify-center">
      {/* pixelated: the bitmap is already 1:1 with screen pixels, and nearest-neighbour sampling
          stops Chrome from bleeding edge pixels into a hairline at the canvas border */}
      <canvas ref={canvasRef} aria-hidden="true" className="block shrink-0" style={{ imageRendering: "pixelated" }} />
    </div>
  );
}
