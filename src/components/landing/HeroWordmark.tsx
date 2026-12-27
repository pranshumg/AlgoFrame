"use client";

// The giant "AlgoFrame" wordmark, drawn as a grid of cells (like pixels in a frame).
// On load the cells fly in from scattered positions and snap into the letters, left to right.
// They scatter away from the mouse, spring back, and a few cells flash at random.

import { useEffect, useRef } from "react";
import { endIntro, startIntro, whenShown } from "@/lib/motion";

/** Everything is in device pixels, so every square and every gap is exactly the same size on any screen. */
type Cell = {
  tx: number; // target position
  ty: number;
  x: number;
  y: number;
  px: number; // where it was one step ago, to draw in between two steps
  py: number;
  vx: number;
  vy: number;
  delay: number; // ms before this cell starts moving
  green: boolean; // part of "FRAME"
  flash: number;
  edge: boolean; // only cells on the bottom/right edge cast a shadow
};

const WORD = "AlgoFrame";
const FONT = (size: number) => `800 ${size}px "Bricolage Grotesque Variable", system-ui, sans-serif`;

type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

const DARK_COLORS = { white: rgb("#f3eff9"), whiteShadow: rgb("#3ee68a"), green: rgb("#3ee68a"), greenShadow: rgb("#157a43"), flash: rgb("#ff9a3c") };
// light mode: the "white" letters become ink, with the green shadow kept
const LIGHT_COLORS = { ...DARK_COLORS, white: rgb("#17131f"), green: rgb("#1fbf6a"), greenShadow: rgb("#0f6e3b") };

/** Collects squares of one size and draws them together. `from`: how many of the last ones to keep as they are. */
type Squares = { keeps: boolean; begin: (size: number, max: number, from: number) => void; add: (x: number, y: number, c: Rgb, alpha: number) => void; end: () => void };

/** Thousands of squares in one call to the graphics card, instead of thousands of shapes on the main thread. */
function glSquares(canvas: HTMLCanvasElement): Squares | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
  if (!gl) return null;
  let uSize: WebGLUniformLocation | null = null;
  let uRes: WebGLUniformLocation | null = null;
  const setup = () => {
    const program = gl.createProgram()!;
    const add = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
    };
    add(gl.VERTEX_SHADER, "attribute vec2 p;attribute vec4 c;uniform vec2 r;uniform float s;varying vec4 v;void main(){vec2 q=(p+s*.5)/r*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);gl_PointSize=s;v=vec4(c.rgb*c.a,c.a);}");
    add(gl.FRAGMENT_SHADER, "precision mediump float;varying vec4 v;void main(){gl_FragColor=v;}");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    for (const [name, size, type, norm, at] of [["p", 2, gl.FLOAT, false, 0], ["c", 4, gl.UNSIGNED_BYTE, true, 8]] as const) {
      const loc = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, type, norm, 12, at);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    uSize = gl.getUniformLocation(program, "s");
    uRes = gl.getUniformLocation(program, "r");
    return true;
  };
  if (!setup()) return null;
  // the computer can take the graphics card away for a moment, like after sleep
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", setup);
  let floats = new Float32Array(0);
  let bytes = new Uint8Array(0);
  let n = 0;
  let kept = 0;
  return {
    keeps: true,
    begin(size, max, from) {
      if (floats.length < max * 3) {
        floats = new Float32Array(max * 3);
        bytes = new Uint8Array(floats.buffer);
      }
      n = kept = from;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uSize, size);
    },
    add(x, y, c, alpha) {
      floats[n * 3] = x;
      floats[n * 3 + 1] = y;
      const at = n * 12 + 8;
      bytes[at] = c[0];
      bytes[at + 1] = c[1];
      bytes[at + 2] = c[2];
      bytes[at + 3] = alpha * 255;
      n++;
    },
    end() {
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (kept) gl.bufferSubData(gl.ARRAY_BUFFER, kept * 12, floats.subarray(kept * 3, n * 3));
      else gl.bufferData(gl.ARRAY_BUFFER, floats, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, n);
    },
  };
}

/** The same with a normal canvas, for browsers without WebGL. */
function canvasSquares(canvas: HTMLCanvasElement): Squares {
  const ctx = canvas.getContext("2d")!;
  let s = 1;
  return {
    keeps: false,
    begin(size) {
      s = size;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    add(x, y, c, alpha) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.fillRect(x, y, s, s);
    },
    end() {},
  };
}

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
    const squares = glSquares(canvas) ?? canvasSquares(canvas);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cells: Cell[] = [];
    let W = 0;
    let k = 1; // device pixels per CSS pixel
    let step = 6;
    let size = 5; // of one square, without the gap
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
      k = Math.min(2, window.devicePixelRatio || 1);
      W = Math.round(Math.max(280, wrap.clientWidth) * k);

      // Fit the word to the width.
      const off = document.createElement("canvas");
      const o = off.getContext("2d", { willReadFrequently: true })!;
      const setFont = (size: number) => {
        o.font = FONT(size);
        (o as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${-size * 0.01}px`;
      };
      setFont(100);
      const w100 = o.measureText(WORD).width;
      const fontSize = (100 * W) / w100;
      setFont(fontSize);
      const m = o.measureText(WORD);
      // Use the capital height as the top, so the tall lowercase "l" is trimmed to line up
      // with the tops of "A" and "F" instead of sticking out above them.
      const ascent = Math.ceil(o.measureText("AF").actualBoundingBoxAscent);
      const descent = Math.ceil(m.actualBoundingBoxDescent);
      const algoEnd = o.measureText("Algo").width;

      step = Math.max(Math.round(4 * k), Math.round(W / 165));
      size = step - Math.max(1, Math.round(k));
      side = step * 3;
      ext = Math.max(2, Math.round(step * 0.5));
      const textH = ascent + descent;
      // Extra room above and below so the scattered cells aren't clipped while they fly in.
      pad = Math.round(textH * 0.7);
      off.width = Math.ceil(W);
      off.height = textH + 4;
      setFont(fontSize);
      o.fillStyle = "#fff";
      o.textBaseline = "alphabetic";
      o.fillText(WORD, (W - m.width) / 2, ascent + 2);

      const data = o.getImageData(0, 0, off.width, off.height).data;
      let next: Cell[] = [];
      // Rows are counted up from the line the letters stand on, so their feet and tops are flat.
      const topRow = ascent + 2 - Math.round(ascent / step) * step + Math.floor(step / 2);
      for (let y = topRow; y < off.height; y += step) {
        for (let x = Math.floor(step / 2); x < off.width; x += step) {
          if (data[(y * off.width + x) * 4 + 3] > 140) {
            const tx = x - Math.floor(step / 2) + side;
            const ty = y - Math.floor(step / 2) + pad;
            const x0 = reduce ? tx : tx + (Math.random() - 0.5) * W * 0.9;
            const y0 = reduce ? ty : ty + (Math.random() - 0.5) * (textH + pad * 1.7);
            next.push({
              tx,
              ty,
              x: x0,
              y: y0,
              px: x0,
              py: y0,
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
      // The tall lowercase "l" can reach one row above the "A": cut it level.
      const aEnd = side + (W - m.width) / 2 + o.measureText("A").width - step;
      const top = next.reduce((y, c) => (c.tx < aEnd ? Math.min(y, c.ty) : y), 1e9);
      next = next.filter((c) => c.ty >= top);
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
      settled = false;
      // The CSS box matches the pixels exactly, so the browser never has to resample them
      // (resampling can leave a hairline at the edge).
      canvas.width = W + side * 2;
      canvas.height = off.height + ext + pad * 2;
      canvas.style.width = `${canvas.width / k}px`;
      canvas.style.height = `${canvas.height / k}px`;
      canvas.style.margin = `${-pad / k}px ${-side / k}px`;
      place();
      if (!started) {
        // Let the page finish loading first, so the fly-in doesn't compete with start-up work.
        await pageSettled();
        await whenShown();
        if (disposed) return;
        started = true;
        start = performance.now();
        // Counts from here, however long the page took to appear. The title is built by then, even if
        // the mouse is over it and keeps pushing some pixels away.
        if (!reduce) startIntro(2600);
      }
      last = performance.now();
      if (reduce) draw(1);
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

    let settled = false; // every cell is home
    let resting = { key: "", count: 0 }; // the squares of the word at rest, so only the flashes are new each frame
    let drawn = ""; // what the picture on screen shows, once settled and not flashing

    // One physics step. Run at a fixed 60 steps per second, however many frames the screen shows,
    // so a dropped frame makes the letters jump ahead instead of slowing down.
    const update = (t: number) => {
      const R = Math.max(70 * k, W * 0.07);
      // Random flashes (the "frame being re-rendered" shimmer): rare and calm.
      if (t > 1400 && Math.random() < 0.35) cells[(Math.random() * cells.length) | 0].flash = 1;
      let home = cells.length > 0;
      for (const c of cells) {
        c.px = c.x;
        c.py = c.y;
        if (t <= c.delay) home = false;
        else {
          c.vx = (c.vx + (c.tx - c.x) * 0.075) * 0.8;
          c.vy = (c.vy + (c.ty - c.y) * 0.075) * 0.8;
          const dx = c.x - mouse.x;
          const dy = c.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / R) * 5.5 * k;
            c.vx += (dx / d) * f;
            c.vy += (dy / d) * f;
          }
          c.x += c.vx;
          c.y += c.vy;
          // Settle exactly on the grid once a cell is nearly home.
          if (Math.abs(c.x - c.tx) < 0.4 * k && Math.abs(c.y - c.ty) < 0.4 * k && Math.abs(c.vx) + Math.abs(c.vy) < 0.3 * k) {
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

    /** `part`: how far the time is between the last step and the next one, so the movement looks even. */
    const draw = (part: number) => {
      const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      const COLORS = theme === "light" ? LIGHT_COLORS : DARK_COLORS;
      const flashes = cells.filter((c) => c.flash > 0.04);
      // At rest, once nothing moved in the last step either (the picture is drawn in between two steps).
      const rest = settled && cells.every((c) => c.px === c.x && c.py === c.y) ? `${theme} ${canvas.width}x${canvas.height}` : "";
      if (rest && rest === drawn && !flashes.length) return; // the picture on screen is already right
      const t = performance.now() - start;
      const at = (from: number, to: number) => Math.round(from + (to - from) * part);
      const keep = squares.keeps && rest && resting.key === rest ? resting.count : 0;
      squares.begin(size, cells.length * 3, keep);
      let count = keep;
      // shadows first, then faces, so shadows sit behind every face
      if (!keep) {
        for (const c of cells) {
          // A cell that has flown away from its spot always gets a shadow, so it still looks solid.
          if (!c.edge && Math.abs(c.x - c.tx) + Math.abs(c.y - c.ty) <= k) continue;
          squares.add(at(c.px, c.x) + ext, at(c.py, c.y) + ext, c.green ? COLORS.greenShadow : COLORS.whiteShadow, reduce || t > c.delay ? 1 : 0.15);
          count++;
        }
        for (const c of cells) squares.add(at(c.px, c.x), at(c.py, c.y), c.green ? COLORS.green : COLORS.white, reduce || t > c.delay ? 1 : 0.15);
        count += cells.length;
      }
      resting = { key: rest, count };
      for (const c of flashes) squares.add(at(c.px, c.x), at(c.py, c.y), COLORS.flash, c.flash);
      squares.end();
      drawn = flashes.length ? "" : rest;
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
      if (visible) draw(acc / STEP);
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      // The scatter is for a mouse or trackpad only: touches on phones and tablets don't push pixels.
      if (e.pointerType !== "mouse") return;
      mouse.x = (e.pageX - left) * k;
      mouse.y = (e.pageY - top) * k;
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
    const redraw = () => {
      drawn = resting.key = "";
      if (reduce) draw(1);
    };
    canvas.addEventListener("webglcontextrestored", redraw);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);

      document.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextrestored", redraw);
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
