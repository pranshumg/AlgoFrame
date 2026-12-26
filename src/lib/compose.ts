// Carousel: the code split across fixed-size slides, built from the same renderer.

import {
  drawBackground,
  drawGlyphs,
  drawMarks,
  drawWindow,
  isLight,
  isLightBackground,
  layout,
  placeGlyphs,
  type Layout,
  type RenderInput,
  clearAll,
} from "./render";
import { frameById, hasBar, NO_INSET } from "./frames";

const UI_FONT = `"Bricolage Grotesque Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;

// ---------------------------------------------------------------- carousel

export type Ratio = "square" | "portrait";
/** `fit` scales and places the window on the slide (only phones need it). */
export type Slide = { inp: RenderInput; L: Layout; from: number; to: number; fit: { k: number; x: number; y: number } };
export type Deck = { slides: Slide[]; W: number; H: number };

const SLIDE_W = 540; // CSS px; exported at 2x = 1080
const FOOT = 40; // room for the slide counter

const sliceArr = <T,>(a: T[] | undefined, from: number, to: number) => (a ? a.slice(from, to) : undefined);

/** Split the code into slides of a fixed size, breaking at blank lines where possible. */
export function buildDeck(inp: RenderInput, ratio: Ratio): Deck {
  const W = SLIDE_W;
  const H = ratio === "square" ? 540 : 675;
  const P = inp.s.background.kind === "none" ? 0 : Math.min(40, Math.max(20, inp.s.padding));
  // Slides are read on phones: keep text at 13–15px and wrap long lines instead of shrinking
  // everything to fit the longest one. Every slide uses the same size.
  const fontSize = Math.max(13, Math.min(15, inp.s.fontSize));
  // Phones are taller than a slide: lay them out on their own, then scale the whole phone to fit.
  const frame = frameById(inp.s.frame);
  const phone = hasBar(inp.s) ? frame.phone : undefined;
  const s = { ...inp.s, width: W, autoFit: false, fontSize, padding: phone ? 0 : P, watermark: "", size: "auto" as const };
  const full = layout({ ...inp, s, notes: undefined, problem: undefined });
  const chrome = full.H - full.rows.length * full.lineH; // padding, title bar, code margins
  const phoneH = phone ? Math.round(phone.w * phone.ratio) : 0;
  const ins = frame.inset ?? NO_INSET;
  const room = phone ? phoneH - ins.t - ins.b - frame.headerH - 30 : H - FOOT - chrome;
  const perSlide = Math.max(4, Math.floor(room / full.lineH));

  const rowsPerLine = new Map<number, number>();
  full.rows.forEach((r) => rowsPerLine.set(r.line, (rowsPerLine.get(r.line) ?? 0) + 1));
  const lineCount = inp.hl.lines.length || 1;
  const blank = (i: number) => (inp.hl.lines[i] ?? []).every((t) => !t.content.trim());

  const ranges: [number, number][] = [];
  let start = 0;
  let used = 0;
  for (let i = 0; i < lineCount; i++) {
    const r = rowsPerLine.get(i) ?? 1;
    // A blank line late in a slide is a natural place to break.
    if (i > start && blank(i) && used >= perSlide * 0.6) {
      ranges.push([start, i]);
      start = i + 1;
      used = 0;
      continue;
    }
    if (used + r > perSlide && i > start) {
      ranges.push([start, i]);
      start = i;
      used = 0;
    }
    used += r;
  }
  if (start < lineCount) ranges.push([start, lineCount]);
  // Don't start a slide with blank lines.
  const trimmed = ranges
    .map(([a, b]) => {
      while (a < b && blank(a)) a++;
      return [a, b] as [number, number];
    })
    .filter(([a, b]) => a < b);
  if (!trimmed.length) trimmed.push([0, 1]); // no code yet: still show one slide

  const slides = trimmed.map(([from, to]) => {
    const part: RenderInput = {
      ...inp,
      s: { ...s, code: "" },
      hl: { ...inp.hl, lines: inp.hl.lines.slice(from, to) },
      marks: sliceArr(inp.marks, from, to),
      dim: sliceArr(inp.dim, from, to),
      lineOffset: (inp.lineOffset ?? 0) + from,
      notes: undefined,
      problem: undefined,
    };
    const L = layout(part);
    if (!phone) return { inp: part, L, from, to, fit: { k: 1, x: 0, y: 0 } };
    const top = 24;
    const k = Math.min((H - FOOT - top) / L.H, (W - 40) / L.W);
    return { inp: part, L, from, to, fit: { k, x: (W - L.W * k) / 2, y: top + (H - FOOT - top - L.H * k) / 2 } };
  });
  return { slides, W, H };
}

export function drawSlide(ctx: CanvasRenderingContext2D, deck: Deck, i: number, base: RenderInput, scale: number) {
  const { W, H } = deck;
  const { inp, L, fit } = deck.slides[i];
  const n = deck.slides.length;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  clearAll(ctx);
  // Slides are full pages, so "no background" uses the theme's own colour (a PDF would turn it black).
  const bg = base.s.background;
  const back = base.hl.bg;
  const ink = (bg.kind === "none" ? isLight(back) : isLightBackground(bg)) ? "0,0,0" : "255,255,255"; // footer text that stays readable
  if (bg.kind === "none") {
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, W, H);
  } else drawBackground(ctx, base, W, H);
  ctx.save();
  ctx.translate(fit.x, fit.y);
  ctx.scale(fit.k, fit.k);
  drawWindow(ctx, inp, L.win);
  drawMarks(ctx, inp, L);
  drawGlyphs(ctx, placeGlyphs(inp, L), inp.fontStack);
  ctx.restore();

  // Footer: counter on the left, "swipe" on the right (watermark on the last slide).
  const y = H - Math.max(22, FOOT / 2 + 2);
  const left = Math.max(fit.x > 0 ? 0 : L.win.x, 20);
  const right = W - left;
  const counter = `${i + 1} / ${n}`;
  ctx.font = `700 12px "JetBrains Mono Variable", ui-monospace, monospace`;
  const cw = ctx.measureText(counter).width + 20;
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.roundRect(left, y - 12, cw, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(counter, left + cw / 2, y + 0.5);

  const wm = base.s.watermark.trim();
  const tail = i < n - 1 ? "swipe →" : wm;
  if (tail) {
    ctx.font = `600 12.5px ${UI_FONT}`;
    ctx.textAlign = "right";
    ctx.fillStyle = `rgba(${ink},0.9)`;
    ctx.fillText(tail, right, y + 0.5);
  }
  if (wm && i < n - 1) {
    ctx.font = `500 12px ${UI_FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = `rgba(${ink},0.7)`;
    ctx.fillText(wm, W / 2, y + 0.5);
  }
}

export function renderSlide(deck: Deck, i: number, base: RenderInput, scale: number, canvas?: HTMLCanvasElement) {
  const c = canvas ?? document.createElement("canvas");
  c.width = Math.round(deck.W * scale);
  c.height = Math.round(deck.H * scale);
  drawSlide(c.getContext("2d")!, deck, i, base, scale);
  return c;
}
