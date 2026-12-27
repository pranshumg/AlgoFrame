// AlgoFrame renderer: one layout pass shared by the Canvas (PNG) and SVG outputs.
// Later phases (animation, carousel) reuse layout() and drawFrame().

import { isScene, paintScene, sceneDataUrl } from "./scenes";
import type { Highlighted, Token } from "./highlight";
import type { Settings } from "./store";
import { CLOUD_FADE, GRADIENTS, POST_SIZES, fontWeight, hasItalics } from "./options";
import { WALLPAPERS, paintWallpaper, wallpaperDataUrl } from "./wallpapers";
import type { Background } from "./store";
import { PLATFORM_LABEL, cardColor, ratingLabel, type ProblemCard } from "./problem";
import { applyGlass, frameById, hasBar, opsToSVG, paintOps, shadowScale, NO_INSET, PIXEL_FONT_STACK, UI_FONT_STACK, type FrameCtx, type FrameDef } from "./frames";

export type RenderInput = {
  hl: Highlighted;
  /** Seconds, for live scene backgrounds (leave out for a still). */
  time?: number;
  /** Loop length in seconds that live backgrounds repeat over. */
  loop?: number;
  s: Settings;
  fontStack: string;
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
  /** Curve the corners of the picture itself (see cornerRadius). */
  round?: boolean;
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
  /** The code panel inside the frame (same as win unless the frame has a border, like Polaroid). */
  inner: { x: number; y: number; w: number; h: number };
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
const PHONE_MIN_FONT = 9;
const MIN_WIN = 420;
/** Widest the code area gets with Width on "auto" before long lines wrap. */
const MAX_AUTO_W = 1800;
const UI_FONT = `"Bricolage Grotesque Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;

export function codeFont(fontStack: string, size: number, style = 0): string {
  const italic = style & 1 && hasItalics(fontStack) ? "italic " : "";
  return `${italic}${style & 2 ? 700 : fontWeight(fontStack)} ${size}px ${fontStack}`;
}

/** Space Mono squeezes "fi" and "fl" into one letter, which breaks the columns: an invisible mark keeps them apart. */
const apart = (text: string, fontStack: string) => (fontStack.startsWith('"Space Mono"') ? text.replace(/f(?=[filj])/g, "f\u200c") : text);

let measureCtx: CanvasRenderingContext2D | null = null;
function mctx(): CanvasRenderingContext2D {
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d")!;
  return measureCtx;
}

/** Width of a piece of frame UI text (title bars, tabs). */
function measureUI(
  text: string,
  size: number,
  weight: number,
  mono: boolean | undefined,
  pixel: boolean | undefined,
  fontStack: string,
): number {
  const c = mctx();
  c.font = `${weight} ${size}px ${pixel ? PIXEL_FONT_STACK : mono ? fontStack : UI_FONT_STACK}`;
  return c.measureText(text).width;
}

/** The window's frame design, plus everything it needs to draw itself. */
function frameFor(inp: RenderInput): { def: FrameDef; ctx: FrameCtx } {
  const def = frameById(inp.s.frame);
  return {
    def,
    ctx: {
      hl: inp.hl,
      title: inp.s.filename.trim(),
      bar: hasBar(inp.s),
      hasBg: inp.s.background.kind !== "none",
      measure: (t, size, weight, mono, pixel) => measureUI(t, size, weight, mono, pixel, inp.fontStack),
    },
  };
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
    w100 = c.measureText(apart(text, fontStack)).width;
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
  const frame = frameById(s.frame);
  const headerH = hasBar(s) ? frame.headerH : 0;
  const ins = frame.inset ?? NO_INSET;
  const insX = ins.l + ins.r;
  let codeTop = hasBar(s) ? 4 : 22;
  let codeBottom = 22;

  const lines = hl.lines.length ? hl.lines : [[]];
  let fs = s.fontSize;
  const widestLabel = String(lines.length + (inp.lineOffset ?? 0)).length;
  const gutterAt = (size: number) => (s.lineNumbers ? textWidth("0".repeat(widestLabel), fontStack, size) + 22 : 0);
  const maxW100 = Math.max(0, ...lines.map((l) => lineWidth(l, fontStack, 100)));
  const maxAt = (size: number) => (maxW100 * size) / 100;

  let winW: number;
  let avail: number;
  const phone = hasBar(s) ? frame.phone : undefined;
  const padX = phone ? 15 : PADX; // phones are narrow: slimmer side margins leave more room for code
  if (phone) {
    // Phones: fixed width. With Auto-fit on, shrink the font (a little further than usual) so
    // lines fit; with it off, keep your font size and wrap long lines instead.
    winW = phone.w;
    const a0 = () => winW - insX - 2 * padX - gutterAt(fs);
    if (s.autoFit) {
      for (let i = 0; i < 3; i++) {
        const m = maxAt(fs);
        if (m <= a0()) break;
        fs = Math.max(PHONE_MIN_FONT, Math.floor(((fs * a0()) / m) * 2) / 2);
      }
      // Short code: enlarge it (up to 1.5x your font size) while it still fits the screen.
      const room = winW * phone.ratio - ins.t - ins.b - headerH - 60;
      while (fs + 0.5 <= s.fontSize * 1.5) {
        const next = fs + 0.5;
        if (maxAt(next) > winW - insX - 2 * padX - gutterAt(next)) break;
        if (lines.length * Math.round(next * 1.65) > room) break;
        fs = next;
      }
    }
    avail = a0();
  } else if (s.width === "auto") {
    // Grows with the code, up to a limit; longer lines wrap instead of making a giant image.
    const want = Math.ceil(2 * PADX + gutterAt(fs) + maxAt(fs));
    winW = Math.max(MIN_WIN, Math.min(MAX_AUTO_W, want)) + insX;
    avail = want > MAX_AUTO_W ? MAX_AUTO_W - 2 * PADX - gutterAt(fs) : Infinity;
  } else {
    winW = s.width - 2 * P;
    if (s.autoFit) {
      for (let i = 0; i < 3; i++) {
        const a = winW - insX - 2 * PADX - gutterAt(fs);
        const m = maxAt(fs);
        if (m <= a) break;
        fs = Math.max(MIN_FONT, Math.floor(((fs * a) / m) * 2) / 2);
      }
    }
    avail = winW - insX - 2 * PADX - gutterAt(fs);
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
  let pos = s.watermarkPos ?? "br";
  // With little padding there's no room outside the window, so the watermark goes inside it.
  const wmInside = hasWatermark && P < 32;
  // Some frames fill their whole title bar; a top watermark moves to the bottom there.
  if (wmInside && hasBar(s) && frame.barBusy && pos[0] === "t") pos = ("b" + pos[1]) as typeof pos;
  const wmTop = pos[0] === "t";
  if (wmInside) {
    if (!wmTop) codeBottom += 16;
    else if (!hasBar(s)) codeTop += 16; // with window controls it sits in the title bar instead
  }

  const lineH = Math.round(fs * 1.65);
  let winH = ins.t + headerH + codeTop + rows.length * lineH + codeBottom + ins.b;
  let drop = 0;
  if (phone) {
    // A real phone shape. Code that doesn't fill the screen sits a little above its middle.
    const tall = Math.max(winH, Math.round(winW * phone.ratio));
    drop = Math.floor((tall - winH) * 0.42);
    winH = tall;
  }
  const hasNotes = !!inp.notes?.length;
  let W = winW + 2 * P + (hasNotes ? NOTE_GAP + NOTE_W : 0);
  let H = winH + 2 * P;
  const win = { x: P, y: P, w: winW, h: winH };
  // Phones get a 9:16 canvas (stories, reels, status): widen or heighten the space around it.
  if (s.size === "auto" && phone && P > 0 && !hasNotes && !inp.problem?.enabled) {
    if (H / W < 16 / 9) {
      const extra = Math.round((W * 16) / 9 - H);
      win.y += Math.floor(extra / 2);
      H += extra;
    } else {
      const extra = Math.round((H * 9) / 16 - W);
      win.x += Math.floor(extra / 2);
      W += extra;
    }
  }
  // Problem card: sits on top, the window moves down below it.
  const cardH = inp.problem?.enabled ? problemCardHeight(inp.problem) : 0;
  const card = cardH ? { x: win.x, y: win.y, w: winW, h: cardH } : null;
  if (cardH) {
    win.y += cardH + CARD_GAP;
    H += cardH + CARD_GAP;
  }
  let codeY0 = win.y + ins.t + headerH + codeTop + drop;
  const inner = { x: win.x + ins.l, y: win.y + ins.t, w: win.w - insX, h: win.h - ins.t - ins.b };
  let notes = hasNotes ? placeNotes(inp.notes!, rows, win, codeY0, lineH) : [];
  if (notes.length) H = Math.max(H, Math.ceil(notes[notes.length - 1].y + notes[notes.length - 1].h) + Math.max(P, 16));
  const gutter = gutterAt(fs);

  // Post size: add background on two sides until the canvas has the chosen shape. Nothing is cropped.
  const post = POST_SIZES.find((p) => p.id === s.size);
  if (post?.w) {
    const w0 = W, h0 = H;
    if (H * post.w < W * post.h) H = Math.round((W * post.h) / post.w);
    else W = Math.round((H * post.w) / post.h);
    const dx = Math.floor((W - w0) / 2), dy = Math.floor((H - h0) / 2);
    for (const r of [win, inner, card]) if (r) (r.x += dx), (r.y += dy);
    codeY0 += dy;
    if (hasNotes) notes = placeNotes(inp.notes!, rows, win, codeY0, lineH);
  }

  let watermark: Layout["watermark"] = null;
  if (hasWatermark) {
    let h = pos[1] as "l" | "c" | "r";
    // In the title bar, keep clear of the filename and of the window's own controls.
    if (wmInside && wmTop && hasBar(s)) {
      const titled = !!s.filename.trim() || frame.id === "tab";
      if (titled && ((h === "c" && frame.titleAlign === "center") || (h === "l" && frame.titleAlign === "left"))) h = "r";
      if (h === "r" && frame.rightW > 0) h = titled && frame.titleAlign === "center" ? "l" : "c";
    }
    const align = h === "l" ? "left" : h === "c" ? "center" : "right";
    let x: number;
    let y: number;
    if (wmInside) {
      const inBar = wmTop && hasBar(s);
      const left = inBar ? inner.x + Math.max(PADX, frame.leftW) : inner.x + PADX; // clear of the window dots
      x = h === "l" ? left : h === "c" ? inner.x + inner.w / 2 : inner.x + inner.w - PADX;
      y = wmTop ? (inBar ? inner.y + headerH / 2 : inner.y + 16) : inner.y + inner.h - 14;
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
    inner,
    headerH,
    codeX: inner.x + padX + gutter,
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
  return 70 + (hasTags(p) ? 30 : 0);
}
const hasTags = (p: ProblemCard) => p.tags.some((t) => t.trim());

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
  return ratingLabel(p);
}

/** Draw the problem header card into a rectangle. */
export function drawProblemCard(ctx: CanvasRenderingContext2D, inp: RenderInput, r: { x: number; y: number; w: number; h: number }) {
  const p = inp.problem!;
  const { hl } = inp;
  const color = cardColor(p);
  ctx.save();
  if (inp.s.background.kind !== "none") {
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 36 * shadowScale(ctx);
    ctx.shadowOffsetY = 12 * shadowScale(ctx);
  }
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, frameById(inp.s.frame).radius);
  ctx.fillStyle = hl.bg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, frameById(inp.s.frame).radius);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(r.x, r.y, r.w, 3); // accent along the top
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, frameById(inp.s.frame).radius);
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
  if (hasTags(p)) {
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
  hex = hex.replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i, "#$1$1$2$2$3$3");
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export function isLight(hex: string): boolean {
  hex = hex.replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])[0-9a-f]?$/i, "#$1$1$2$2$3$3"); // #fff -> #ffffff
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6;
}

/** Is the background so light that text drawn straight on it should be dark? */
export function isLightBackground(b: Background): boolean {
  if (b.kind === "solid") return isLight(b.color);
  if (b.kind === "gradient") return GRADIENTS.find((g) => g.id === b.id)?.light === true;
  if (b.kind === "wallpaper") return WALLPAPERS.find((w) => w.id === b.id)?.light === true;
  return false;
}

function watermarkColor(inp: RenderInput, inside: boolean): string {
  const a = Math.min(1, Math.max(0.1, inp.s.watermarkOpacity ?? 0.8));
  // Inside the window: the theme's text colour, a little quieter. Outside: white, or black on a light colour.
  if (inside) return withAlpha(inp.hl.fg, a * 0.65);
  return isLightBackground(inp.s.background) ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
}


/** The watermark outside the window: a small glass pill with your handle. */
type Badge = { x: number; y: number; w: number; h: number; r: number; text: string; tx: number };
const BADGE_FONT = 12.5;
function watermarkBadge(inp: RenderInput, wm: NonNullable<Layout["watermark"]>): Badge {
  const text = inp.s.watermark.trim();
  const tw = measureUI(text, BADGE_FONT, 650, false, false, inp.fontStack);
  const h = 26, pad = 12;
  const w = tw + pad * 2;
  const x = wm.align === "left" ? wm.x : wm.align === "center" ? wm.x - w / 2 : wm.x - w;
  const y = wm.y - h / 2;
  return { x, y, w, h, r: h / 2, text, tx: x + pad };
}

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
    for (const [x, y, r, color] of g.clouds ?? []) {
      ctx.save();
      ctx.scale(W, H); // round clouds stretch with the picture
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
      for (const [t, a] of CLOUD_FADE) cloud.addColorStop(t, color + a);
      ctx.fillStyle = cloud;
      ctx.fillRect(0, 0, 1, 1);
      ctx.restore();
    }
  } else if (b.kind === "solid") {
    ctx.fillStyle = b.color;
    ctx.fillRect(0, 0, W, H);
  } else if (b.kind === "wallpaper") {
    paintWallpaper(ctx, b.id, W, H, inp.s.liveBg !== false && inp.time !== undefined ? { time: inp.time, loop: inp.loop } : {});
  } else if (b.kind === "scene") {
    const live = inp.s.liveBg !== false && inp.time !== undefined;
    paintScene(ctx, isScene(b.id) ? b.id : "space", W, H, live ? { time: inp.time, loop: inp.loop } : {});
  }
}

/** The code window, drawn in the chosen frame design (see frames.ts). */
export function drawWindow(ctx: CanvasRenderingContext2D, inp: RenderInput, win: Layout["win"]) {
  const { def, ctx: fc } = frameFor(inp);
  const amount = glassAmount(inp);
  const g = applyGlass(def.ops(win, fc), amount, def.glassScreen);
  paintOps(ctx, g.ops, { monoStack: inp.fontStack, frost: amount ? GLASS_BLUR : 0, body: g.body });
}

/** Glass effect strength, 0 – 0.9 (only with a background behind the window). */
const GLASS_BLUR = 18;
function glassAmount(inp: RenderInput) {
  if (inp.s.background.kind === "none") return 0;
  const fixed = frameById(inp.s.frame).fixedGlass; // the Glass frame is always glass
  const amount = fixed ?? Math.min(0.9, Math.max(0, (inp.s.glass ?? 0) / 100));
  if (!amount) return 0;
  // A dark theme over a light background (or the other way round) turns grey and the code fades into
  // it. `most` is how see-through the window can get before that happens, so the slider ends there.
  const own = brightness(inp.hl.bg), behind = backgroundBrightness(inp);
  const limit = own < 0.5 ? 0.25 : 0.78;
  const most = own < 0.5 === behind > limit ? (limit - own) / (behind - own) : 1;
  return Math.min(amount, most * (amount / 0.9) ** 0.6);
}

function brightness(hex: string): number {
  const h = hex.length < 7 ? "#" + [...hex.slice(1, 4)].map((c) => c + c).join("") : hex;
  const n = parseInt(h.slice(1, 7), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** Average brightness of the background, 0 – 1, from a tiny picture of it. */
const brightnessCache = new Map<string, number>();
function backgroundBrightness(inp: RenderInput): number {
  const key = JSON.stringify(inp.s.background);
  let v = brightnessCache.get(key);
  if (v === undefined) {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 20;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    drawBackground(ctx, { ...inp, time: undefined }, 32, 20);
    const d = ctx.getImageData(0, 0, 32, 20).data;
    v = 0;
    for (let i = 0; i < d.length; i += 4) v += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    v /= (d.length / 4) * 255;
    if (brightnessCache.size > 200) brightnessCache.clear();
    brightnessCache.set(key, v);
  }
  return v;
}

export function drawGlyphs(ctx: CanvasRenderingContext2D, glyphs: Glyph[], fontStack: string, dx = 0, dy = 0) {
  ctx.textBaseline = "middle";
  ctx.textRendering = "geometricPrecision"; // letters sit exactly where they were measured, at any size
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
      ctx.fillText(apart(g.text, fontStack), g.x + dx, g.y + dy);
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
  const { x, y, w, h } = L.inner;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + dx, y + dy, w, h, frameById(inp.s.frame).radius);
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
    ctx.shadowBlur = 24 * shadowScale(ctx);
    ctx.shadowOffsetY = 8 * shadowScale(ctx);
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
  const text = inp.s.watermark.trim();
  if (wm.inside) {
    // Inside the window it stays quiet: plain text in the theme's colour.
    ctx.font = `600 12px ${UI_FONT}`;
    ctx.textAlign = wm.align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = watermarkColor(inp, true);
    ctx.fillText(text, wm.x, wm.y);
    return;
  }
  const b = watermarkBadge(inp, wm);
  const a = Math.min(1, Math.max(0.1, inp.s.watermarkOpacity ?? 0.8));
  ctx.save();
  ctx.globalAlpha = a;
  // pill
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 14 * shadowScale(ctx);
  ctx.shadowOffsetY = 4 * shadowScale(ctx);
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, b.r);
  ctx.fillStyle = "rgba(14,12,22,0.66)";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.roundRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, b.r - 0.5);
  ctx.stroke();
  // handle
  ctx.fillStyle = "#ffffff";
  ctx.font = `650 ${BADGE_FONT}px ${UI_FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(b.text, b.tx, b.y + b.h / 2 + 0.5);
  ctx.restore();
}

export function drawFrame(ctx: CanvasRenderingContext2D, inp: RenderInput, L: Layout, scale: number) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  clearAll(ctx);
  drawBackground(ctx, inp, L.W, L.H);
  drawForeground(ctx, inp, L);
}

/** True when the window blurs what's behind it, so it must be redrawn whenever the background moves. */
export function usesGlass(inp: RenderInput) {
  return glassAmount(inp) > 0;
}

/** Everything except the background (window, code, notes, watermark). */
export function drawForeground(ctx: CanvasRenderingContext2D, inp: RenderInput, L: Layout) {
  if (L.card && inp.problem) drawProblemCard(ctx, inp, L.card);
  drawWindow(ctx, inp, L.win);
  drawMarks(ctx, inp, L);
  drawGlyphs(ctx, placeGlyphs(inp, L), inp.fontStack);
  drawNotes(ctx, inp, L);
  if (L.watermark) drawWatermark(ctx, inp, L.watermark);
}

/** Render to a fresh canvas at the given pixel scale. */
/** Erases every pixel of a canvas, whatever transform is set. (Clearing by the unrounded layout
 *  size can miss the last partial row or column, which then collects stray pixels.) */
export function clearAll(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

// Browsers can't draw canvases past these sizes (they come out blank), so big images are drawn
// at a lower scale instead.
const MAX_SIDE = 16384;
const MAX_AREA = 120_000_000;
const IOS_AREA = 16_777_216; // iPhones and iPads allow 4096 × 4096 pixels at most
/** iPads call themselves Macs, but Macs have no touch screen. */
const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
export function safeScale(W: number, H: number, scale: number) {
  const area = isIOS() ? IOS_AREA - 20_000 : MAX_AREA; // a little spare, since sizes are rounded
  return Math.min(scale, MAX_SIDE / W, MAX_SIDE / H, Math.sqrt(area / (W * H)));
}

/**
 * How far the corners of the picture are curved. The post sizes keep theirs sharp: they are made to fill
 * the screen, where a see-through corner would show up black or white.
 */
export function cornerRadius(inp: RenderInput): number {
  return inp.round && inp.s.size === "auto" && inp.s.background.kind !== "none" ? 16 : 0;
}

export function renderToCanvas(inp: RenderInput, scale: number, canvas?: HTMLCanvasElement) {
  const L = layout(inp);
  const k = safeScale(L.W, L.H, scale);
  const c = canvas ?? document.createElement("canvas");
  c.width = Math.round(L.W * k);
  c.height = Math.round(L.H * k);
  const ctx = c.getContext("2d")!;
  drawFrame(ctx, inp, L, k);
  const corner = cornerRadius(inp);
  const r = corner * k;
  if (r) {
    // keep only what is inside the curved shape
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "destination-in";
    ctx.beginPath();
    ctx.roundRect(0, 0, c.width, c.height, r);
    ctx.fill();
    ctx.restore();
  }
  return { canvas: c, layout: L, scale: k, corner };
}

// ---------- SVG ----------

function esc(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderToSVG(inp: RenderInput): string {
  const L = layout(inp);
  const { hl, s, fontStack } = inp;
  const { x, y, w, h } = L.inner;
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
    const box = `width="${L.W}" height="${L.H}"`;
    const clouds = (g.clouds ?? []).map(([x, y, r, color], i) => {
      defs.push(
        `<radialGradient id="bg${i}" cx="${x}" cy="${y}" r="${r}">` +
          CLOUD_FADE.map(([t, a]) => `<stop offset="${t}" stop-color="${color}" stop-opacity="${(parseInt(a, 16) / 255).toFixed(3)}"/>`).join("") +
          `</radialGradient>`,
      );
      return `<rect ${box} fill="url(#bg${i})"/>`;
    });
    parts.push(`<g id="bgfill"><rect ${box} fill="url(#bg)"/>${clouds.join("")}</g>`);
  } else if (b.kind === "solid") {
    parts.push(`<rect id="bgfill" width="${L.W}" height="${L.H}" fill="${esc(b.color)}"/>`);
  } else if (b.kind === "wallpaper") {
    parts.push(`<image id="bgfill" href="${wallpaperDataUrl(b.id, L.W, L.H, 2)}" width="${L.W}" height="${L.H}" preserveAspectRatio="none"/>`);
  } else if (b.kind === "scene") {
    const url = sceneDataUrl(isScene(b.id) ? b.id : "space", L.W, L.H, 2);
    parts.push(`<image id="bgfill" href="${url}" width="${L.W}" height="${L.H}" preserveAspectRatio="none"/>`);
  }

  if (b.kind !== "none") {
    defs.push(
      `<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#000" flood-opacity="0.32"/></filter>`,
    );
  }
  if (L.card && inp.problem) parts.push(problemCardSVG(inp, L.card, b.kind !== "none"));
  {
    const { def, ctx: fc } = frameFor(inp);
    const amount = glassAmount(inp);
    const g = applyGlass(def.ops(L.win, fc), amount, def.glassScreen);
    parts.push(
      opsToSVG(g.ops, defs, {
        monoStack: fontStack,
        frost: amount ? GLASS_BLUR : 0,
        body: g.body,
        bgRef: b.kind !== "none" ? "bgfill" : null,
      }),
    );
  }

  if (inp.marks?.some(Boolean)) {
    defs.push(`<clipPath id="win"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${frameById(s.frame).radius}"/></clipPath>`);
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
        st & 1 && hasItalics(fontStack) ? `font-style="italic"` : "",
        st & 2 ? `font-weight="700"` : "",
        st & 4 ? `text-decoration="underline"` : "",
      ].filter(Boolean);
      if (t.content.trim()) spans.push(`<tspan ${attrs.join(" ")}>${esc(apart(t.content, fontStack))}</tspan>`);
      cx += textWidth(t.content, fontStack, L.fontSize);
    }
    if (spans.length)
      lines.push(`<text y="${cy}" xml:space="preserve"${fade < 1 ? ` opacity="${fade}"` : ""}>${spans.join("")}</text>`);
  });
  parts.push(
    `<g font-family='${esc(fontStack)}' font-weight="${fontWeight(fontStack)}" font-size="${L.fontSize}" dominant-baseline="central">${lines.join("")}</g>`,
  );

  const right = x + w;
  for (const n of L.notes) {
    const cy = n.y + n.h / 2;
    const mid = right + (n.x - right) / 2;
    parts.push(
      `<path d="M${right + 4} ${n.anchorY} C${mid} ${n.anchorY} ${mid} ${cy} ${n.x} ${cy}" fill="none" stroke="${n.color}" stroke-width="1.5"/>`,
      `<circle cx="${right + 4}" cy="${n.anchorY}" r="3.5" fill="${n.color}"/>`,
      `<rect x="${n.x + 0.75}" y="${n.y + 0.75}" width="${n.w - 1.5}" height="${n.h - 1.5}" rx="10" fill="${hl.bg}" stroke="${n.color}" stroke-width="1.5" filter="url(#nsh)"/>`,
      `<rect x="${n.x + 12}" y="${n.y + 11}" width="3" height="${n.h - 22}" fill="${n.color}"/>`,
      ...n.lines.map(
        (line, i) =>
          `<text x="${n.x + 24}" y="${n.y + 11 + NOTE_LINE / 2 + i * NOTE_LINE}" dominant-baseline="central" font-family='${esc(UI_FONT)}' font-size="13" font-weight="500" fill="${hl.fg}">${esc(line)}</text>`,
      ),
    );
  }

  if (L.notes.length)
    defs.push(
      `<filter id="nsh" x="-20%" y="-50%" width="140%" height="220%"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000" flood-opacity="0.35"/></filter>`,
    );

  if (L.watermark) {
    const text = esc(s.watermark.trim());
    if (L.watermark.inside) {
      const fill = watermarkColor(inp, true);
      const anchor = L.watermark.align === "left" ? "start" : L.watermark.align === "center" ? "middle" : "end";
      parts.push(
        `<text x="${L.watermark.x}" y="${L.watermark.y}" text-anchor="${anchor}" dominant-baseline="central" font-family='${esc(UI_FONT)}' font-size="12" font-weight="600" fill="${fill}">${text}</text>`,
      );
    } else {
      const b = watermarkBadge(inp, L.watermark);
      const a = Math.min(1, Math.max(0.1, inp.s.watermarkOpacity ?? 0.8));
      const cy = b.y + b.h / 2;
      defs.push(
        `<filter id="wmsh" x="-20%" y="-50%" width="140%" height="220%"><feDropShadow dx="0" dy="2" stdDeviation="3.5" flood-color="#000" flood-opacity="0.35"/></filter>`,
      );
      parts.push(
        `<g opacity="${a}">` +
          `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}" fill="rgba(14,12,22,0.66)" filter="url(#wmsh)"/>` +
          `<rect x="${b.x + 0.5}" y="${b.y + 0.5}" width="${b.w - 1}" height="${b.h - 1}" rx="${b.r - 0.5}" fill="none" stroke="rgba(255,255,255,0.16)"/>` +
          `<text x="${b.tx}" y="${cy + 0.5}" dominant-baseline="central" font-family='${esc(UI_FONT)}' font-size="${BADGE_FONT}" font-weight="650" fill="#fff">${text}</text>` +
          `</g>`,
      );
    }
  }

  const corner = cornerRadius(inp);
  if (corner) defs.push(`<clipPath id="corner"><rect width="${L.W}" height="${L.H}" rx="${corner}"/></clipPath>`);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L.W}" height="${L.H}" viewBox="0 0 ${L.W} ${L.H}">` +
    (defs.length ? `<defs>${defs.join("")}</defs>` : "") +
    (corner ? `<g clip-path="url(#corner)">${parts.join("")}</g>` : parts.join("")) +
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
    `<clipPath id="cardclip"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${frameById(inp.s.frame).radius}"/></clipPath>`,
    `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${frameById(inp.s.frame).radius}" fill="${hl.bg}"${shadow ? ' filter="url(#sh)"' : ""}/>`,
    `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="3" fill="${color}" clip-path="url(#cardclip)"/>`,
    `<rect x="${r.x + 0.5}" y="${r.y + 0.5}" width="${r.w - 1}" height="${r.h - 1}" rx="${frameById(inp.s.frame).radius}" fill="none" stroke="${hl.dark ? "#ffffff" : "#000000"}" stroke-opacity="0.08"/>`,
  );
  const x0 = r.x + 20;
  const x1 = r.x + r.w - 20;
  const t = (x: number, y: number, text: string, font: string, size: number, weight: number, fill: string, anchor = "start", op = 1) =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="central" xml:space="preserve" font-family='${esc(font)}' font-size="${size}" font-weight="${weight}" fill="${fill}"${op < 1 ? ` fill-opacity="${op}"` : ""}>${esc(text)}</text>`;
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
  if (hasTags(p)) {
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
