"use client";

// The giant "AlgoFrame" wordmark, drawn as a grid of cells (like pixels in a frame).
// On load the cells fly in from scattered positions and snap into the letters, left to right.
// They scatter away from the mouse, spring back, and a few cells flash at random.

import { useEffect, useRef } from "react";
import { endIntro, startIntro, whenShown } from "@/lib/motion";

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

const DARK_COLORS = {
  white: "#f3eff9",
  whiteShadow: "#3ee68a",
  green: "#3ee68a",
  greenShadow: "#157a43",
  flash: "#ff9a3c",
};
// light mode: the "white" letters become ink, with the green shadow kept
const LIGHT_COLORS = { ...DARK_COLORS, white: "#17131f", green: "#1fbf6a", greenShadow: "#0f6e3b" };
let COLORS = DARK_COLORS;

/** Resolve once the page has loaded and had a moment to settle (at most about a second). */
function pageSettled(): Promise<void> {
  const loaded = new Promise<void>((r) => (document.readyState === "complete" ? r() : window.addEventListener("load", () => r(), { once: true })));
  const settled = loaded.then(
    () => new Promise<void>((r) => ("requestIdleCallback" in window ? window.requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 100))),
  );
  return Promise.race([settled, new Promise<void>((r) => setTimeout(r, 1200))]);
}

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
    let started = false;
    let last = 0; // time of the previous frame
    let acc = 0; // time not yet simulated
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
      still = null;
      settled = false;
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
      place();
      if (!started) {
        // Let the page finish loading first, so the fly-in doesn't compete with start-up work.
        await pageSettled();
        await whenShown();
        if (disposed) return;
        started = true;
        start = performance.now();
        if (!reduce) startIntro(); // counts from here, however long the page took to appear
      }
      last = performance.now();
      if (reduce) draw(start);
    };

    // Where the canvas sits on the page, so mouse events don't have to measure it each time.
    let left = 0;
    let top = 0;
    const place = () => {
      const r = canvas.getBoundingClientRect();
      left = r.left + window.scrollX;
      top = r.top + window.scrollY;
    };

    const STEP = 1000 / 60;

    // Once every cell is home, the word is one saved picture plus a few flashes, which is far
    // cheaper than drawing thousands of squares again on every frame.
    let settled = false;
    let still: HTMLCanvasElement | null = null;
    let stillKey = "";
    let flashing = false;

    // One physics step. Run at a fixed 60 steps per second, however many frames the screen shows,
    // so a dropped frame makes the letters jump ahead instead of slowing down.
    const update = (t: number) => {
      const R = Math.max(70, W * 0.07);
      // Random flashes (the "frame being re-rendered" shimmer): rare and calm.
      if (t > 1400 && Math.random() < 0.35) cells[(Math.random() * cells.length) | 0].flash = 1;
      let home = cells.length > 0;
      for (const c of cells) {
        if (t <= c.delay) home = false;
        else {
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
        if (c.x !== c.tx || c.y !== c.ty) home = false;
        c.flash *= 0.95;
      }
      if (home && !settled) endIntro();
      settled = home;
    };

    const drawStill = () => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(still!, 0, 0);
      ctx.restore();
    };

    const drawFlashes = (list: Cell[]) => {
      ctx.fillStyle = COLORS.flash;
      for (const c of list) {
        ctx.globalAlpha = c.flash;
        ctx.fillRect(Math.round(c.x), Math.round(c.y), step - 1, step - 1);
      }
      ctx.globalAlpha = 1;
    };

    // Draw every cell. Cells are grouped by colour into a few paths, so the whole word takes
    // about 8 fill calls instead of thousands.
    const draw = (now: number) => {
      COLORS = document.documentElement.dataset.theme === "light" ? LIGHT_COLORS : DARK_COLORS;
      const theme = document.documentElement.dataset.theme ?? "";
      const key = `${theme}|${canvas.width}x${canvas.height}|${cells.length}`;
      if (settled) {
        const flashes = cells.filter((c) => c.flash > 0.04);
        if (still && stillKey === key) {
          if (!flashes.length && !flashing) return; // the picture on screen is already right
          drawStill();
          drawFlashes(flashes);
          flashing = flashes.length > 0;
          return;
        }
      }
      // The mouse only disturbs one area: keep the saved picture and redraw just that part.
      let near = cells;
      let part = false;
      if (still && stillKey === key && !settled) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const c of cells) {
          if (c.x === c.tx && c.y === c.ty) continue;
          x0 = Math.min(x0, c.x, c.tx);
          y0 = Math.min(y0, c.y, c.ty);
          x1 = Math.max(x1, c.x, c.tx);
          y1 = Math.max(y1, c.y, c.ty);
        }
        const m = step + ext + 1;
        x0 = Math.floor(x0 - m);
        y0 = Math.floor(y0 - m);
        x1 = Math.ceil(x1 + m);
        y1 = Math.ceil(y1 + m);
        if (x1 - x0 < W * 0.7) {
          part = true;
          near = cells.filter((c) => c.x + m > x0 && c.x - m < x1 && c.y + m > y0 && c.y - m < y1);
          drawStill();
          ctx.save();
          ctx.beginPath();
          ctx.rect(x0, y0, x1 - x0, y1 - y0);
          ctx.clip();
          ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
      // Clear every device pixel. (Clearing W + side*2 missed the last partial column, since the
      // canvas is rounded up, so pixels passing through it built up into a line at the right edge.)
      if (!part) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
      const t = now - start;
      const s = step - 1;
      const paths = {
        shadowW: new Path2D(), shadowG: new Path2D(), faceW: new Path2D(), faceG: new Path2D(),
        shadowWf: new Path2D(), shadowGf: new Path2D(), faceWf: new Path2D(), faceGf: new Path2D(),
      };
      const flashes: Cell[] = [];
      for (const c of near) {
        const arrived = reduce || t > c.delay;
        const x = Math.round(c.x);
        const y = Math.round(c.y);
        // A cell that has flown away from its spot always gets a shadow, so it still looks solid.
        const away = Math.abs(c.x - c.tx) + Math.abs(c.y - c.ty) > 1;
        if (c.edge || away) (c.green ? (arrived ? paths.shadowG : paths.shadowGf) : arrived ? paths.shadowW : paths.shadowWf).rect(x + ext, y + ext, s, s);
        (c.green ? (arrived ? paths.faceG : paths.faceGf) : arrived ? paths.faceW : paths.faceWf).rect(x, y, s, s);
        if (c.flash > 0.04) flashes.push(c);
      }
      // shadows first, then faces, so shadows sit behind every face
      const fills: [Path2D, string, number][] = [
        [paths.shadowWf, COLORS.whiteShadow, 0.15], [paths.shadowGf, COLORS.greenShadow, 0.15],
        [paths.shadowW, COLORS.whiteShadow, 1], [paths.shadowG, COLORS.greenShadow, 1],
        [paths.faceWf, COLORS.white, 0.15], [paths.faceGf, COLORS.green, 0.15],
        [paths.faceW, COLORS.white, 1], [paths.faceG, COLORS.green, 1],
      ];
      for (const [path, color, alpha] of fills) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fill(path);
      }
      ctx.globalAlpha = 1;
      if (part) ctx.restore();
      if (settled) {
        still = document.createElement("canvas");
        still.width = canvas.width;
        still.height = canvas.height;
        still.getContext("2d")!.drawImage(canvas, 0, 0);
        stillKey = key;
      }
      const lit = part ? cells.filter((c) => c.flash > 0.04) : flashes;
      drawFlashes(lit);
      flashing = lit.length > 0 || !settled;
    };

    const loop = (now: number) => {
      if (disposed) return;
      acc += Math.min(250, now - last);
      last = now;
      // catch up in fixed steps (capped, so a long pause doesn't fast-forward)
      let n = 0;
      while (acc >= STEP && n < 8) {
        update(now - start - (acc - STEP));
        acc -= STEP;
        n++;
      }
      if (n === 8) acc = 0;
      if (visible) draw(now);
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      // The scatter is for a mouse or trackpad only: touches on phones and tablets don't push pixels.
      if (e.pointerType !== "mouse") return;
      mouse.x = e.pageX - left;
      mouse.y = e.pageY - top;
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
    // Only on devices with a real mouse or trackpad (laptops and desktops).
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      window.addEventListener("pointermove", onMove, { passive: true });
    }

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
    <div ref={wrapRef} className="flex aspect-[11/2] w-full justify-center">
      {/* The wrapper keeps the word's space and the canvas starts flat, so nothing jumps when it appears. */}
      {/* pixelated: the bitmap is already 1:1 with screen pixels, and nearest-neighbour sampling
          stops Chrome from bleeding edge pixels into a hairline at the canvas border */}
      <canvas ref={canvasRef} aria-hidden="true" className="block shrink-0" style={{ imageRendering: "pixelated", height: 0 }} />
    </div>
  );
}
