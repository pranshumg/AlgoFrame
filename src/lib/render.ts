// AlgoFrame renderer: one layout pass shared by the Canvas (PNG) and SVG outputs.
// Later phases (animation, carousel) reuse layout() and drawFrame().

import type { Highlighted, Token } from "./highlight";
import type { Settings } from "./store";
import { GRADIENTS } from "./options";
import { PLATFORM_LABEL, cardColor, type ProblemCard } from "./problem";

export type RenderInput = {
  hl: Highlighted;
  s: Settings;
  fontStack: string;
  /** Loaded background image when s.background.kind === "image". */
  bgImage?: HTMLImageElement | null;
  /** Data URL of the same image, used by the SVG export. */
  bgImageUrl?: string | null;
  /** Per source line (0-based): a coloured band, for highlights. */
  marks?: (LineMark | null)[];
  /** Per source line: true = draw faded ("dim the other lines"). */
  dim?: boolean[];
  /** Added to every line number (carousel slides keep counting). */
  lineOffset?: number;
  /** Side notes linked to line ranges (1-based, inclusive). */
  notes?: Note[];
  /** Problem header card shown above the window. */
  problem?: ProblemCard;
};

export type LineMark = { kind: "hl"; color: string };
export type Note = { start: number; end: number; text: string; color: string };
export type PlacedNote = {
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  color: string;
  anchorY: number; // middle of the highlighted lines, where the connector starts
};

/** One visual row. `line` is the source line it came from (0-based); wrapped lines share it. */
export type Row = { num: number | null; tokens: Token[]; indent: number; line: number };

export type Layout = {
  W: number;
  H: number;
  P: number;
  fontSize: number;
  lineH: number;
  gutter: number;
  win: { x: number; y: number; w: number; h: number };
  headerH: number;
  codeX: number;
  codeY: number;
  rows: Row[];
  watermark: { x: number; y: number; inside: boolean; align: "left" | "center" | "right" } | null;
  notes: PlacedNote[];
  /** Where the problem card sits (above the window), if there is one. */
  card: { x: number; y: number; w: number; h: number } | null;
  wrapped: boolean;
};

const PADX = 24;
const MIN_FONT = 11;
const MIN_WIN = 420;
const RADIUS = 12;
const UI_FONT = `"Bricolage Grotesque Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;

export function codeFont(fontStack: string, size: number, style = 0): string {
  const italic = style & 1 ? "italic " : "";
  const bold = style & 2 ? "700 " : "400 ";
  return `${italic}${bold}${size}px ${fontStack}`;
}

let measureCtx: CanvasRenderingContext2D | null = null;
function mctx(): CanvasRenderingContext2D {
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d")!;
  return measureCtx;
}

/** Width of text at a given size. Measured at size 100 and scaled, with a cache. */
const widthCache = new Map<string, number>();
export function textWidth(text: string, fontStack: string, size: number): number {
  if (!text) return 0;
  const key = fontStack + "\u0000" + text;
  let w100 = widthCache.get(key);
  if (w100 === undefined) {
    const c = mctx();
    c.font = codeFont(fontStack, 100);
    w100 = c.measureText(text).width;
    if (widthCache.size > 20000) widthCache.clear();
    widthCache.set(key, w100);
  }
  return (w100 * size) / 100;
}

/** Call after a web font finishes loading: cached widths may be from the fallback font. */
export function clearMeasureCache() {
  widthCache.clear();
}

function lineWidth(line: Token[], fontStack: string, size: number) {
  let w = 0;
  for (const t of line) w += textWidth(t.content, fontStack, size);
  return w;
}

/** Split one source line into rows no wider than `avail`, breaking at spaces where possible. */
function wrapLine(line: Token[], avail: number, fontStack: string, size: number, indent = 0): Token[][] {
  const rows: Token[][] = [];
  let lim = avail;
  let cur: Token[] = [];
  let w = 0;
  const push = () => {
    rows.push(cur);
    cur = [];
    w = 0;
    lim = avail - indent;
  };
  for (const t of line) {
    for (const piece of t.content.split(/(\s+)/)) {
      if (!piece) continue;
      const pw = textWidth(piece, fontStack, size);
      // Let a trailing ";" or ")" overhang into the window's side padding rather than sit alone on a row.
      const overhang = piece.length <= 2 && !/[A-Za-z0-9_]/.test(piece) ? 16 : 0;
      if (w + pw <= lim + overhang) {
        cur.push({ ...t, content: piece });
        w += pw;
      } else if (/^\s+$/.test(piece)) {
        if (cur.length) push(); // break here and drop the space
      } else if (pw <= avail - indent) {
        push();
        cur.push({ ...t, content: piece });
        w = pw;
      } else {
        // A single word longer than the row: split it by character.
        let buf = "";
        for (const ch of Array.from(piece)) {
          const cw = textWidth(ch, fontStack, size);
          if (w + cw > lim && (cur.length || buf)) {
            if (buf) cur.push({ ...t, content: buf });
            push();
            buf = "";
          }
          buf += ch;
          w += cw;
        }
        if (buf) cur.push({ ...t, content: buf });
      }
    }
  }
  if (cur.length || rows.length === 0) rows.push(cur);
  return rows;
}

export function layout(inp: RenderInput): Layout {
  const { hl, s, fontStack } = inp;
  const P = s.background.kind === "none" ? 0 : s.padding;
  const headerH = s.showWindow ? 44 : 0;
  let codeTop = s.showWindow ? 4 : 22;
  let codeBottom = 22;

  const lines = hl.lines.length ? hl.lines : [[]];
  let fs = s.fontSize;
  const widestLabel = String(lines.length + (inp.lineOffset ?? 0)).length;
  const gutterAt = (size: number) => (s.lineNumbers ? textWidth("0".repeat(widestLabel), fontStack, size) + 22 : 0);
  const maxW100 = Math.max(0, ...lines.map((l) => lineWidth(l, fontStack, 100)));
  const maxAt = (size: number) => (maxW100 * size) / 100;

  let winW: number;
  let avail: number;
  if (s.width === "auto") {
    winW = Math.max(MIN_WIN, Math.ceil(2 * PADX + gutterAt(fs) + maxAt(fs)));
    avail = Infinity;
  } else {
    winW = s.width - 2 * P;
    if (s.autoFit) {
      for (let i = 0; i < 3; i++) {
        const a = winW - 2 * PADX - gutterAt(fs);
        const m = maxAt(fs);
        if (m <= a) break;
        fs = Math.max(MIN_FONT, Math.floor(((fs * a) / m) * 2) / 2);
      }
    }
    avail = winW - 2 * PADX - gutterAt(fs);
  }

  const rows: Row[] = [];
  let wrapped = false;
  lines.forEach((line, i) => {
    if (lineWidth(line, fontStack, fs) <= avail) {
      rows.push({ num: i + 1, tokens: line, indent: 0, line: i });
    } else {
      wrapped = true;
      // Continuation rows hang under the line's own indentation.
      const lead = /^\s*/.exec(line.map((t) => t.content).join(""))![0];
      const indent = Math.min(textWidth(lead, fontStack, fs), avail * 0.5);
      wrapLine(line, avail, fontStack, fs, indent).forEach((r, j) =>
        rows.push({ num: j === 0 ? i + 1 : null, tokens: r, indent: j === 0 ? 0 : indent, line: i }),
      );
    }
  });

  const hasWatermark = s.watermark.trim().length > 0;
  const pos = s.watermarkPos ?? "br";
  const wmTop = pos[0] === "t";
  // With little padding there's no room outside the window, so the watermark goes inside it.
  const wmInside = hasWatermark && P < 32;
  if (wmInside) {
    if (!wmTop) codeBottom += 16;
    else if (!s.showWindow) codeTop += 16; // with window controls it sits in the title bar instead
  }

  const lineH = Math.round(fs * 1.65);
  const winH = headerH + codeTop + rows.length * lineH + codeBottom;
  const hasNotes = !!inp.notes?.length;
  const W = winW + 2 * P + (hasNotes ? NOTE_GAP + NOTE_W : 0);
  let H = winH + 2 * P;
  const win = { x: P, y: P, w: winW, h: winH };
  // Problem card: sits on top, the window moves down below it.
  const cardH = inp.problem?.enabled ? problemCardHeight(inp.problem) : 0;
  const card = cardH ? { x: win.x, y: win.y, w: winW, h: cardH } : null;
  if (cardH) {
    win.y += cardH + CARD_GAP;
    H += cardH + CARD_GAP;
  }
  const codeY0 = win.y + headerH + codeTop;
  const notes = hasNotes ? placeNotes(inp.notes!, rows, win, codeY0, lineH) : [];
  if (notes.length) H = Math.max(H, Math.ceil(notes[notes.length - 1].y + notes[notes.length - 1].h) + Math.max(P, 16));
  const gutter = gutterAt(fs);

  let watermark: Layout["watermark"] = null;
  if (hasWatermark) {
    let h = pos[1] as "l" | "c" | "r";
    // In the title bar the centre belongs to the filename: move to the right instead.
    if (wmInside && wmTop && s.showWindow && h === "c" && s.filename.trim()) h = "r";
    const align = h === "l" ? "left" : h === "c" ? "center" : "right";
    let x: number;
    let y: number;
    if (wmInside) {
      const left = wmTop && s.showWindow ? win.x + 84 : win.x + PADX; // clear of the window dots
      x = h === "l" ? left : h === "c" ? win.x + win.w / 2 : win.x + win.w - PADX;
      y = wmTop ? (s.showWindow ? win.y + 22 : win.y + 16) : win.y + win.h - 14;
    } else {
      x = h === "l" ? P : h === "c" ? W / 2 : W - P;
      y = wmTop ? P / 2 : H - P / 2;
    }
    watermark = { x, y, inside: wmInside, align };
  }

  return {
    W,
    H,
    P,
    fontSize: fs,
    lineH,
    gutter,
    win,
    headerH,
    codeX: win.x + PADX + gutter,
    codeY: codeY0,
    rows,
    watermark,
    wrapped,
    notes,
    card,
  };
}

export const CARD_GAP = 12;

export function problemCardHeight(p: ProblemCard): number {
  return p.tags.some((t) => t.trim()) ? 100 : 70;
}

const CARD_FONT = UI_FONT;
const MONO = `"JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace`;

/** Trim text with an ellipsis so it fits a width, for the current ctx.font. */
function fitText(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t.trimEnd() + "…";
}

function ratingText(p: ProblemCard): string {
  if (p.platform === "lc" && p.difficulty) return p.difficulty;
  return p.rating ? `rating ${p.rating}` : "";
}

/** Draw the problem header card into a rectangle. */
export function drawProblemCard(ctx: CanvasRenderingContext2D, inp: RenderInput, r: { x: number; y: number; w: number; h: number }) {
  const p = inp.problem!;
  const { hl } = inp;
  const color = cardColor(p);
  ctx.save();
  if (inp.s.background.kind !== "none") {
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 12;
  }
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, RADIUS);
  ctx.fillStyle = hl.bg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, RADIUS);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(r.x, r.y, r.w, 3); // accent along the top
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, RADIUS);
  ctx.strokeStyle = hl.dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const x0 = r.x + 20;
  const x1 = r.x + r.w - 20;
  ctx.textBaseline = "middle";

  // Row 1: platform · code, and the rating/difficulty pill on the right.
  const y1 = r.y + 24;
  const rt = ratingText(p);
  let pillW = 0;
  if (rt) {
    ctx.font = `700 11.5px ${MONO}`;
    pillW = ctx.measureText(rt).width + 20;
    ctx.beginPath();
    ctx.roundRect(x1 - pillW, y1 - 11, pillW, 22, 11);
    ctx.fillStyle = withAlpha(color, 0.16);
    ctx.fill();
    ctx.strokeStyle = withAlpha(color, 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(rt, x1 - pillW / 2, y1 + 0.5);
  }
  ctx.textAlign = "left";
  ctx.font = `700 11px ${MONO}`;
  const plat = PLATFORM_LABEL[p.platform].toUpperCase();
  ctx.fillStyle = withAlpha(hl.fg, 0.5);
  ctx.fillText(plat, x0, y1);
  let cx = x0 + ctx.measureText(plat).width;
  if (p.code.trim()) {
    ctx.fillText("  ·  ", cx, y1);
    cx += ctx.measureText("  ·  ").width;
    ctx.font = `800 12.5px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(fitText(ctx, p.code.trim(), x1 - pillW - 12 - cx), cx, y1);
  }

  // Row 2: problem name.
  const y2 = r.y + 52;
  ctx.font = `700 18px ${CARD_FONT}`;
  ctx.fillStyle = hl.fg;
  ctx.fillText(fitText(ctx, p.name.trim() || "Untitled problem", x1 - x0), x0, y2);

  // Row 3: tags.
  if (r.h > 80) {
    const y3 = r.y + 80;
    const right = x1;
    ctx.font = `600 11px ${MONO}`;
    let tx = x0;
    for (const t of p.tags) {
      const label = t.trim();
      if (!label) continue;
      const w = ctx.measureText(label).width + 16;
      if (tx + w > right) break;
      ctx.beginPath();
      ctx.roundRect(tx, y3 - 11, w, 22, 6);
      ctx.fillStyle = withAlpha(hl.fg, 0.08);
      ctx.fill();
      ctx.fillStyle = withAlpha(hl.fg, 0.72);
      ctx.fillText(label, tx + 8, y3 + 0.5);
      tx += w + 6;
    }
  }
}

const NOTE_W = 240;
const NOTE_GAP = 40;
const NOTE_LINE = 18;

/** Wrap note text into lines that fit a card. */
function wrapNote(text: string): string[] {
  const c = mctx();
  c.font = `500 13px ${UI_FONT}`;
  const max = NOTE_W - 28;
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${word}` : word;
      if (c.measureText(next).width <= max || !cur) cur = next;
      else {
        out.push(cur);
        cur = word;
      }
    }
    out.push(cur);
  }
  return out.slice(0, 8);
}

/** Put each note card beside its lines, pushing cards down so they never overlap. */
function placeNotes(notes: Note[], rows: Row[], win: Layout["win"], codeY: number, lineH: number): PlacedNote[] {
  const placed: PlacedNote[] = [];
  const sorted = [...notes].sort((a, b) => a.start - b.start);
  let floor = win.y;
  for (const n of sorted) {
    if (!n.text.trim()) continue;
    const r0 = rows.findIndex((r) => r.line >= n.start - 1);
    let r1 = -1;
    rows.forEach((r, i) => r.line <= n.end - 1 && (r1 = i));
    if (r0 < 0 || r1 < r0) continue;
    const anchorY = codeY + ((r0 + r1 + 1) / 2) * lineH;
    const lines = wrapNote(n.text.trim());
    const h = 22 + lines.length * NOTE_LINE;
    const y = Math.max(floor, anchorY - h / 2);
    placed.push({ x: win.x + win.w + NOTE_GAP, y, w: NOTE_W, h, lines, color: n.color, anchorY });
    floor = y + h + 12;
  }
  return placed;
}

// ---------- shared colour helpers ----------

function withAlpha(hex: string, a: number): string {
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function isLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6;
}

function watermarkColor(inp: RenderInput, inside: boolean): string {
  const a = Math.min(1, Math.max(0.1, inp.s.watermarkOpacity ?? 0.8));
  // Inside the window: the theme's text colour, a little quieter. Outside: white, or black on a light colour.
  if (inside) return withAlpha(inp.hl.fg, a * 0.65);
  const b = inp.s.background;
  const dark = b.kind === "solid" && isLight(b.color);
  return dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
}

const DOTS = ["#ff5f57", "#febc2e", "#28c840"];

// ---------- Canvas ----------

/** One piece of text placed on the frame: a code token or a line number. Used by stills and animation. */
export type Glyph = {
  text: string;
  color: string;
  style: number; // Shiki font style bits: 1 italic, 2 bold, 4 underline
  x: number; // left edge (right edge for line numbers)
  y: number; // vertical centre
  size: number; // font size
  alpha: number;
  kind: "code" | "ln";
};

/** Every visible token and line number of a layout, with its position. Whitespace-only tokens are skipped. */
export function placeGlyphs(inp: RenderInput, L: Layout): Glyph[] {
  const { hl, s, fontStack } = inp;
  const out: Glyph[] = [];
  L.rows.forEach((row, i) => {
    const cy = L.codeY + i * L.lineH + L.lineH / 2;
    const fade = inp.dim?.[row.line] ? 0.3 : 1;
    if (s.lineNumbers && row.num !== null) {
      const label = String(row.num + (inp.lineOffset ?? 0));
      out.push({ text: label, color: hl.fg, style: 0, x: L.codeX - 22, y: cy, size: L.fontSize, alpha: 0.35 * fade, kind: "ln" });
    }
    let cx = L.codeX + row.indent;
    for (const t of row.tokens) {
      const tw = textWidth(t.content, fontStack, L.fontSize);
      if (t.content.trim()) {
        out.push({ text: t.content, color: t.color ?? hl.fg, style: t.fontStyle ?? 0, x: cx, y: cy, size: L.fontSize, alpha: fade, kind: "code" });
      }
      cx += tw;
    }
  });
  return out;
}

export function drawBackground(ctx: CanvasRenderingContext2D, inp: RenderInput, W: number, H: number) {
  const b = inp.s.background;
  if (b.kind === "gradient") {
    const g = GRADIENTS.find((x) => x.id === b.id) ?? GRADIENTS[0];
    const grad = ctx.createLinearGradient(0, 0, W, H);
    g.stops.forEach((c, i) => grad.addColorStop(i / (g.stops.length - 1), c));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  } else if (b.kind === "solid") {
    ctx.fillStyle = b.color;
    ctx.fillRect(0, 0, W, H);
  } else if (b.kind === "image" && inp.bgImage) {
    const img = inp.bgImage;
    const k = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    ctx.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);
  }
}

/** The code window: shadow, fill, hairline border, and the title bar (dots + filename). */
export function drawWindow(ctx: CanvasRenderingContext2D, inp: RenderInput, win: Layout["win"]) {
  const { hl, s } = inp;
  const { x, y, w, h } = win;
  ctx.save();
  if (s.background.kind !== "none") {
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 18;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, RADIUS);
  ctx.fillStyle = hl.bg;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, RADIUS);
  ctx.strokeStyle = hl.dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();

  if (s.showWindow) {
    DOTS.forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(x + 22 + i * 20, y + 22, 6, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });
    if (s.filename.trim()) {
      ctx.font = `500 13px ${UI_FONT}`;
      ctx.fillStyle = withAlpha(hl.fg, 0.6);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.filename.trim(), x + w / 2, y + 22, w - 160);
    }
  }
}

export function drawGlyphs(ctx: CanvasRenderingContext2D, glyphs: Glyph[], fontStack: string, dx = 0, dy = 0) {
  ctx.textBaseline = "middle";
  for (const g of glyphs) {
    if (g.alpha <= 0.003) continue;
    ctx.globalAlpha = Math.min(1, g.alpha);
    ctx.font = codeFont(fontStack, g.size, g.style);
    ctx.fillStyle = g.color;
    if (g.kind === "ln") {
      ctx.textAlign = "right";
      ctx.fillText(g.text, g.x + dx, g.y + dy);
    } else {
      ctx.textAlign = "left";
      ctx.fillText(g.text, g.x + dx, g.y + dy);
      if (g.style & 4) ctx.fillRect(g.x + dx, g.y + dy + g.size * 0.55, textWidth(g.text, fontStack, g.size), 1);
    }
  }
  ctx.globalAlpha = 1;
}

function withAlphaAny(color: string, a: number) {
  return color.startsWith("#") ? withAlpha(color, a) : color;
}

/** Coloured line bands (highlights), clipped to the window's rounded corners. */
export function drawMarks(ctx: CanvasRenderingContext2D, inp: RenderInput, L: Layout, dx = 0, dy = 0) {
  if (!inp.marks?.some(Boolean)) return;
  const { x, y, w, h } = L.win;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + dx, y + dy, w, h, RADIUS);
  ctx.clip();
  L.rows.forEach((row, i) => {
    const m = inp.marks![row.line];
    if (!m) return;
    const ry = L.codeY + i * L.lineH + dy;
    ctx.fillStyle = withAlphaAny(m.color, 0.13);
    ctx.fillRect(x + dx, ry, w, L.lineH);
    ctx.fillStyle = m.color;
    ctx.fillRect(x + dx, ry, 3, L.lineH);
  });
  ctx.restore();
}

/** Note cards beside the window, each joined to its lines by a curved connector. */
export function drawNotes(ctx: CanvasRenderingContext2D, inp: RenderInput, L: Layout) {
  const right = L.win.x + L.win.w;
  for (const n of L.notes) {
    const cy = n.y + n.h / 2;
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(right + 4, n.anchorY);
    const mid = right + (n.x - right) / 2;
    ctx.bezierCurveTo(mid, n.anchorY, mid, cy, n.x, cy);
    ctx.stroke();
    ctx.fillStyle = n.color;
    ctx.beginPath();
    ctx.arc(right + 4, n.anchorY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.beginPath();
    ctx.roundRect(n.x, n.y, n.w, n.h, 10);
    ctx.fillStyle = inp.hl.bg;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(n.x + 0.75, n.y + 0.75, n.w - 1.5, n.h - 1.5, 10);
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = n.color;
    ctx.fillRect(n.x + 12, n.y + 11, 3, n.h - 22);

    ctx.font = `500 13px ${UI_FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = inp.hl.fg;
    n.lines.forEach((line, i) => ctx.fillText(line, n.x + 24, n.y + 11 + NOTE_LINE / 2 + i * NOTE_LINE));
  }
}

export function drawWatermark(ctx: CanvasRenderingContext2D, inp: RenderInput, wm: NonNullable<Layout["watermark"]>) {
  ctx.font = `500 12px ${UI_FONT}`;
  ctx.textAlign = wm.align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = watermarkColor(inp, wm.inside);
  ctx.fillText(inp.s.watermark.trim(), wm.x, wm.y);
}

export function drawFrame(ctx: CanvasRenderingContext2D, inp: RenderInput, L: Layout, scale: number) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, L.W, L.H);
  drawBackground(ctx, inp, L.W, L.H);
  if (L.card && inp.problem) drawProblemCard(ctx, inp, L.card);
  drawWindow(ctx, inp, L.win);
  drawMarks(ctx, inp, L);
  drawGlyphs(ctx, placeGlyphs(inp, L), inp.fontStack);
  drawNotes(ctx, inp, L);
  if (L.watermark) drawWatermark(ctx, inp, L.watermark);
}

/** Render to a fresh canvas at the given pixel scale. */
export function renderToCanvas(inp: RenderInput, scale: number, canvas?: HTMLCanvasElement) {
  const L = layout(inp);
  const c = canvas ?? document.createElement("canvas");
  c.width = Math.round(L.W * scale);
  c.height = Math.round(L.H * scale);
  const ctx = c.getContext("2d")!;
  drawFrame(ctx, inp, L, scale);
  return { canvas: c, layout: L };
}

// ---------- SVG ----------

function esc(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderToSVG(inp: RenderInput): string {
  const L = layout(inp);
  const { hl, s, fontStack } = inp;
  const { x, y, w, h } = L.win;
  const parts: string[] = [];
  const defs: string[] = [];
  const b = s.background;

  if (b.kind === "gradient") {
    const g = GRADIENTS.find((q) => q.id === b.id) ?? GRADIENTS[0];
    defs.push(
      `<linearGradient id="bg" x1="0" y1="0" x2="${L.W}" y2="${L.H}" gradientUnits="userSpaceOnUse">` +
        g.stops.map((c, i) => `<stop offset="${i / (g.stops.length - 1)}" stop-color="${c}"/>`).join("") +
        `</linearGradient>`,
    );
    parts.push(`<rect width="${L.W}" height="${L.H}" fill="url(#bg)"/>`);
  } else if (b.kind === "solid") {
    parts.push(`<rect width="${L.W}" height="${L.H}" fill="${esc(b.color)}"/>`);
  } else if (b.kind === "image" && inp.bgImageUrl) {
    parts.push(
      `<image href="${esc(inp.bgImageUrl)}" width="${L.W}" height="${L.H}" preserveAspectRatio="xMidYMid slice"/>`,
    );
  }

  if (b.kind !== "none") {
    defs.push(
      `<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="24" flood-color="#000" flood-opacity="0.35"/></filter>`,
    );
  }
  if (L.card && inp.problem) parts.push(problemCardSVG(inp, L.card, b.kind !== "none"));
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${RADIUS}" fill="${hl.bg}"${b.kind !== "none" ? ' filter="url(#sh)"' : ""}/>`,
    `<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${RADIUS}" fill="none" stroke="${hl.dark ? "#ffffff" : "#000000"}" stroke-opacity="0.08"/>`,
  );

  if (s.showWindow) {
    DOTS.forEach((c, i) => parts.push(`<circle cx="${x + 22 + i * 20}" cy="${y + 22}" r="6" fill="${c}"/>`));
    if (s.filename.trim()) {
      parts.push(
        `<text x="${x + w / 2}" y="${y + 22}" text-anchor="middle" dominant-baseline="central" font-family='${esc(UI_FONT)}' font-size="13" font-weight="500" fill="${hl.fg}" fill-opacity="0.6">${esc(s.filename.trim())}</text>`,
      );
    }
  }

  if (inp.marks?.some(Boolean)) {
    defs.push(`<clipPath id="win"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${RADIUS}"/></clipPath>`);
    const bands: string[] = [];
    L.rows.forEach((row, i) => {
      const m = inp.marks![row.line];
      if (!m) return;
      const ry = (L.codeY + i * L.lineH).toFixed(2);
      bands.push(
        `<rect x="${x}" y="${ry}" width="${w}" height="${L.lineH}" fill="${m.color}" fill-opacity="0.13"/>`,
        `<rect x="${x}" y="${ry}" width="3" height="${L.lineH}" fill="${m.color}"/>`,
      );
    });
    parts.push(`<g clip-path="url(#win)">${bands.join("")}</g>`);
  }

  const lines: string[] = [];
  L.rows.forEach((row, i) => {
    const cy = +(L.codeY + i * L.lineH + L.lineH / 2).toFixed(2);
    const fade = inp.dim?.[row.line] ? 0.3 : 1;
    if (s.lineNumbers && row.num !== null) {
      const label = String(row.num + (inp.lineOffset ?? 0));
      lines.push(
        `<text x="${L.codeX - 22}" y="${cy}" text-anchor="end" fill="${hl.fg}" fill-opacity="${(0.35 * fade).toFixed(3)}">${esc(label)}</text>`,
      );
    }
    let cx = L.codeX + row.indent;
    const spans: string[] = [];
    for (const t of row.tokens) {
      const st = t.fontStyle ?? 0;
      const attrs = [
        `x="${cx.toFixed(2)}"`,
        `fill="${t.color ?? hl.fg}"`,
        st & 1 ? `font-style="italic"` : "",
        st & 2 ? `font-weight="700"` : "",
        st & 4 ? `text-decoration="underline"` : "",
      ].filter(Boolean);
      if (t.content.trim()) spans.push(`<tspan ${attrs.join(" ")}>${esc(t.content)}</tspan>`);
      cx += textWidth(t.content, fontStack, L.fontSize);
    }
    if (spans.length)
      lines.push(`<text y="${cy}" xml:space="preserve"${fade < 1 ? ` opacity="${fade}"` : ""}>${spans.join("")}</text>`);
  });
  parts.push(
    `<g font-family='${esc(fontStack)}' font-size="${L.fontSize}" dominant-baseline="central">${lines.join("")}</g>`,
  );

  const right = x + w;
  for (const n of L.notes) {
    const cy = n.y + n.h / 2;
    const mid = right + (n.x - right) / 2;
    parts.push(
      `<path d="M${right + 4} ${n.anchorY} C${mid} ${n.anchorY} ${mid} ${cy} ${n.x} ${cy}" fill="none" stroke="${n.color}" stroke-width="1.5"/>`,
      `<circle cx="${right + 4}" cy="${n.anchorY}" r="3.5" fill="${n.color}"/>`,
      `<rect x="${n.x + 0.75}" y="${n.y + 0.75}" width="${n.w - 1.5}" height="${n.h - 1.5}" rx="10" fill="${hl.bg}" stroke="${n.color}" stroke-width="1.5"/>`,
      `<rect x="${n.x + 12}" y="${n.y + 11}" width="3" height="${n.h - 22}" fill="${n.color}"/>`,
      ...n.lines.map(
        (line, i) =>
          `<text x="${n.x + 24}" y="${n.y + 11 + NOTE_LINE / 2 + i * NOTE_LINE}" dominant-baseline="central" font-family='${esc(UI_FONT)}' font-size="13" font-weight="500" fill="${hl.fg}">${esc(line)}</text>`,
      ),
    );
  }

  if (L.watermark) {
    const fill = watermarkColor(inp, L.watermark.inside);
    const anchor = L.watermark.align === "left" ? "start" : L.watermark.align === "center" ? "middle" : "end";
    parts.push(
      `<text x="${L.watermark.x}" y="${L.watermark.y}" text-anchor="${anchor}" dominant-baseline="central" font-family='${esc(UI_FONT)}' font-size="12" font-weight="500" fill="${fill}">${esc(s.watermark.trim())}</text>`,
    );
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L.W}" height="${L.H}" viewBox="0 0 ${L.W} ${L.H}">` +
    (defs.length ? `<defs>${defs.join("")}</defs>` : "") +
    parts.join("") +
    `</svg>`
  );
}

/** The problem card as SVG. Text widths are measured with the same canvas as the PNG. */
function problemCardSVG(inp: RenderInput, r: { x: number; y: number; w: number; h: number }, shadow: boolean): string {
  const p = inp.problem!;
  const { hl } = inp;
  const color = cardColor(p);
  const c = mctx();
  const out: string[] = [];
  out.push(
    `<clipPath id="cardclip"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${RADIUS}"/></clipPath>`,
    `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${RADIUS}" fill="${hl.bg}"${shadow ? ' filter="url(#sh)"' : ""}/>`,
    `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="3" fill="${color}" clip-path="url(#cardclip)"/>`,
    `<rect x="${r.x + 0.5}" y="${r.y + 0.5}" width="${r.w - 1}" height="${r.h - 1}" rx="${RADIUS}" fill="none" stroke="${hl.dark ? "#ffffff" : "#000000"}" stroke-opacity="0.08"/>`,
  );
  const x0 = r.x + 20;
  const x1 = r.x + r.w - 20;
  const t = (x: number, y: number, text: string, font: string, size: number, weight: number, fill: string, anchor = "start", op = 1) =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="central" font-family='${esc(font)}' font-size="${size}" font-weight="${weight}" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ""}>${esc(text)}</text>`;
  const y1 = r.y + 24;
  const rt = ratingText(p);
  let pillW = 0;
  if (rt) {
    c.font = `700 11.5px ${MONO}`;
    pillW = c.measureText(rt).width + 20;
    out.push(
      `<rect x="${x1 - pillW}" y="${y1 - 11}" width="${pillW}" height="22" rx="11" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-opacity="0.7"/>`,
      t(x1 - pillW / 2, y1, rt, MONO, 11.5, 700, color, "middle"),
    );
  }
  c.font = `700 11px ${MONO}`;
  const plat = PLATFORM_LABEL[p.platform].toUpperCase();
  out.push(t(x0, y1, plat, MONO, 11, 700, hl.fg, "start", 0.5));
  let cx = x0 + c.measureText(plat).width;
  if (p.code.trim()) {
    out.push(t(cx, y1, "  ·  ", MONO, 11, 700, hl.fg, "start", 0.5));
    cx += c.measureText("  ·  ").width;
    c.font = `800 12.5px ${MONO}`;
    out.push(t(cx, y1, fitText(c, p.code.trim(), x1 - pillW - 12 - cx), MONO, 12.5, 800, color));
  }
  c.font = `700 18px ${CARD_FONT}`;
  out.push(t(x0, r.y + 52, fitText(c, p.name.trim() || "Untitled problem", x1 - x0), CARD_FONT, 18, 700, hl.fg));
  if (r.h > 80) {
    const y3 = r.y + 80;
    const right = x1;
    c.font = `600 11px ${MONO}`;
    let tx = x0;
    for (const tag of p.tags) {
      const label = tag.trim();
      if (!label) continue;
      const w = c.measureText(label).width + 16;
      if (tx + w > right) break;
      out.push(
        `<rect x="${tx}" y="${y3 - 11}" width="${w}" height="22" rx="6" fill="${hl.fg}" fill-opacity="0.08"/>`,
        t(tx + 8, y3, label, MONO, 11, 600, hl.fg, "start", 0.72),
      );
      tx += w + 6;
    }
  }
  return out.join("");
}
