// AlgoFrame animation engine.
//
// An animation is a list of "steps" (versions of the code). It can open by typing out
// step 1, then morphs from each step to the next: tokens that exist in both versions glide
// from their old position to their new one, removed tokens fade out, new ones fade in, and
// the window resizes smoothly. Every frame is drawn with the same renderer as still images,
// so a paused animation looks exactly like an exported PNG.

import type { Highlighted } from "./highlight";
import type { ProblemCard } from "./problem";
import {
  CARD_GAP,
  drawProblemCard,
  drawBackground,
  drawForeground,
  drawGlyphs,
  drawWatermark,
  drawWindow,
  layout,
  placeGlyphs,
  textWidth,
  usesGlass,
  type Glyph,
  type Layout,
  type RenderInput,
} from "./render";
import type { AnimSettings, Settings } from "./store";

type Step = { inp: RenderInput; L: Layout; glyphs: Glyph[]; ox: number; oy: number };
type Pair = { a: number; b: number }; // indexes into step A / step B glyphs
type Transition = { pairs: Pair[]; goneA: number[]; newB: number[] };

export type Segment =
  | { kind: "type"; step: number; start: number; end: number }
  | { kind: "hold"; step: number; start: number; end: number }
  | { kind: "morph"; from: number; to: number; start: number; end: number };

export type Prepared = {
  steps: Step[];
  transitions: Transition[]; // transitions[i]: step i -> i+1
  segments: Segment[];
  duration: number; // seconds
  W: number;
  H: number;
  fontStack: string;
  typeChars: number; // characters typed in the opening
  still: boolean; // the code never moves, only the scene behind it
  fg?: HTMLCanvasElement; // still code, drawn once and reused for every frame
  typeRevealAt: number[]; // for each glyph of step 0: chars typed before it appears
};

// ---------- helpers ----------

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function parseColor(c: string): [number, number, number, number] {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c.trim());
  if (!m) return [212, 212, 212, 1];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) / 255 : 1];
}

function mixColor(a: string, b: string, t: number): string {
  if (a === b || t <= 0) return a;
  if (t >= 1) return b;
  const x = parseColor(a);
  const y = parseColor(b);
  const r = Math.round(lerp(x[0], y[0], t));
  const g = Math.round(lerp(x[1], y[1], t));
  const bl = Math.round(lerp(x[2], y[2], t));
  return `rgba(${r},${g},${bl},${lerp(x[3], y[3], t).toFixed(3)})`;
}

/** Longest common subsequence of two string lists. Returns matched index pairs. */
function lcs(a: string[], b: string[]): Pair[] {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return [];
  // Very large inputs: fall back to matching identical runs greedily to keep memory bounded.
  if (n * m > 6_000_000) {
    const pairs: Pair[] = [];
    let j = 0;
    for (let i = 0; i < n && j < m; i++) {
      const k = b.indexOf(a[i], j);
      if (k >= 0 && k - j < 60) {
        pairs.push({ a: i, b: k });
        j = k + 1;
      }
    }
    return pairs;
  }
  const dp = new Uint16Array((n + 1) * (m + 1));
  const w = m + 1;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a[i] === b[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }
  const pairs: Pair[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push({ a: i, b: j });
      i++;
      j++;
    } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) i++;
    else j++;
  }
  return pairs;
}

/** Group the code glyphs of a step into visual lines (by their y), top to bottom. */
function linesOf(G: Glyph[]): { y: number; idx: number[]; text: string }[] {
  const map = new Map<number, number[]>();
  G.forEach((g, i) => {
    if (g.kind !== "code") return;
    const key = Math.round(g.y * 2) / 2;
    const list = map.get(key);
    if (list) list.push(i);
    else map.set(key, [i]);
  });
  return [...map.entries()]
    .sort((x, y) => x[0] - y[0])
    .map(([y, idx]) => ({ y, idx, text: idx.map((i) => G[i].text).join("\u0001") }));
}

const isPunct = (t: string) => t.length <= 2 && !/[A-Za-z0-9_]/.test(t);

function matchSteps(A: Glyph[], B: Glyph[], lineH: number): Transition {
  // 1. Lines that are identical in both versions anchor the match (their tokens pair up 1:1).
  const la = linesOf(A);
  const lb = linesOf(B);
  const anchors = lcs(
    la.map((l) => l.text),
    lb.map((l) => l.text),
  );
  const pairs: Pair[] = [];
  const addRun = (ia: number[], ib: number[]) =>
    lcs(
      ia.map((i) => A[i].text),
      ib.map((i) => B[i].text),
    ).forEach((p) => pairs.push({ a: ia[p.a], b: ib[p.b] }));

  // 2. Between anchors, match tokens only within the changed region.
  let pa = 0;
  let pb = 0;
  for (const an of [...anchors, { a: la.length, b: lb.length }]) {
    const ia = la.slice(pa, an.a).flatMap((l) => l.idx);
    const ib = lb.slice(pb, an.b).flatMap((l) => l.idx);
    if (ia.length && ib.length) addRun(ia, ib);
    if (an.a < la.length && an.b < lb.length) {
      la[an.a].idx.forEach((i, k) => pairs.push({ a: i, b: lb[an.b].idx[k] }));
    }
    pa = an.a + 1;
    pb = an.b + 1;
  }

  // 3. Tiny punctuation shouldn't fly across the window: fade it instead.
  const kept = pairs.filter(({ a, b }) => {
    const ga = A[a];
    const gb = B[b];
    if (!isPunct(ga.text)) return true;
    return Math.abs(ga.y - gb.y) <= lineH * 1.2 && Math.abs(ga.x - gb.x) <= 160;
  });

  // Line numbers: matched by number.
  const lnB = new Map<string, number>();
  B.forEach((g, i) => g.kind === "ln" && lnB.set(g.text, i));
  A.forEach((g, i) => {
    if (g.kind !== "ln") return;
    const j = lnB.get(g.text);
    if (j !== undefined) kept.push({ a: i, b: j });
  });

  const usedA = new Set(kept.map((p) => p.a));
  const usedB = new Set(kept.map((p) => p.b));
  return {
    pairs: kept,
    goneA: A.map((_, i) => i).filter((i) => !usedA.has(i)),
    newB: B.map((_, i) => i).filter((i) => !usedB.has(i)),
  };
}

// ---------- preparation ----------

export function prepare(
  hls: Highlighted[],
  codes: string[],
  base: Settings,
  fontStack: string,
  anim: AnimSettings,
  problem?: ProblemCard,
  /** Highlights and notes, drawn when the code stays still. */
  marks?: Partial<RenderInput>,
): Prepared {
  const raw = hls.map((hl, i) => {
    const inp: RenderInput = { hl, s: { ...base, code: codes[i] }, fontStack, problem, ...(anim.typing ? {} : marks) };
    const L = layout(inp);
    return { inp, L, glyphs: placeGlyphs(inp, L) };
  });
  // The video is as big as the biggest step; smaller steps are centred inside it.
  const W = Math.max(...raw.map((r) => r.L.W));
  const H = Math.max(...raw.map((r) => r.L.H));
  const steps: Step[] = raw.map((r) => ({ ...r, ox: (W - r.L.W) / 2, oy: (H - r.L.H) / 2 }));

  const transitions: Transition[] = [];
  for (let i = 0; i + 1 < steps.length; i++)
    transitions.push(matchSteps(steps[i].glyphs, steps[i + 1].glyphs, Math.max(steps[i].L.lineH, steps[i + 1].L.lineH)));

  // Typing order for step 0: code glyphs in reading order; a line number appears with its line.
  const g0 = steps[0].glyphs;
  const typeRevealAt = new Array<number>(g0.length).fill(0);
  let chars = 0;
  g0.forEach((g, i) => {
    if (g.kind === "code") {
      typeRevealAt[i] = chars;
      chars += g.text.length;
    }
  });
  g0.forEach((g, i) => {
    if (g.kind !== "ln") return;
    const first = g0.findIndex((h) => h.kind === "code" && h.y >= g.y - 0.5);
    typeRevealAt[i] = first >= 0 ? typeRevealAt[first] : chars;
  });

  const segments: Segment[] = [];
  let t = 0;
  const push = (s: Segment) => {
    segments.push(s);
    t = s.end;
  };
  if (anim.typing && chars > 0) push({ kind: "type", step: 0, start: t, end: t + chars / anim.speed });
  push({ kind: "hold", step: 0, start: t, end: t + anim.hold });
  for (let i = 1; i < steps.length; i++) {
    push({ kind: "morph", from: i - 1, to: i, start: t, end: t + anim.morph });
    push({ kind: "hold", step: i, start: t, end: t + anim.hold });
  }

  return { steps, transitions, segments, duration: t, W, H, fontStack, typeChars: chars, typeRevealAt, still: segments.length === 1 };
}

export function segmentAt(P: Prepared, t: number): Segment {
  const tt = Math.max(0, Math.min(t, P.duration));
  return P.segments.find((s) => tt >= s.start && tt <= s.end) ?? P.segments[P.segments.length - 1];
}

/** Which step the playhead is on (or heading to, during a morph). For the UI. */
export function stepAt(P: Prepared, t: number): number {
  const s = segmentAt(P, t);
  return s.kind === "morph" ? (t - s.start) / (s.end - s.start) < 0.5 ? s.from : s.to : s.step;
}

// ---------- drawing ----------

const CARET = "#3ee68a";

/** Draw the frame at time t (seconds). sx/sy map frame units to canvas pixels. */
export function drawAnimFrame(ctx: CanvasRenderingContext2D, P: Prepared, t: number, sx: number, sy = sx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  const seg = segmentAt(P, t);
  const first = P.steps[0];
  drawBackground(ctx, { ...first.inp, time: t, loop: P.duration }, P.W, P.H);

  if (P.still) {
    // Glass blurs what's behind it, so it has to be redrawn whenever the scene moves.
    if (usesGlass(first.inp)) return drawForeground(ctx, first.inp, first.L);
    const { width, height } = ctx.canvas;
    if (!P.fg || P.fg.width !== width || P.fg.height !== height) {
      P.fg = document.createElement("canvas");
      P.fg.width = width;
      P.fg.height = height;
      const f = P.fg.getContext("2d")!;
      f.setTransform(sx, 0, 0, sy, 0, 0);
      drawForeground(f, first.inp, first.L);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(P.fg, 0, 0);
    return;
  }

  if (seg.kind === "hold" || seg.kind === "type") {
    const S = P.steps[seg.step];
    if (S.L.card && S.inp.problem) drawProblemCard(ctx, S.inp, { ...S.L.card, x: S.L.card.x + S.ox, y: S.L.card.y + S.oy });
    drawWindow(ctx, S.inp, offsetWin(S));
    if (seg.kind === "hold") {
      drawGlyphs(ctx, S.glyphs, P.fontStack, S.ox, S.oy);
    } else {
      const typed = Math.floor((t - seg.start) * ((P.typeChars || 1) / Math.max(0.001, seg.end - seg.start)));
      drawTyping(ctx, P, S, typed);
    }
    if (S.L.watermark) drawWatermark(ctx, S.inp, { ...S.L.watermark, x: S.L.watermark.x + S.ox, y: S.L.watermark.y + S.oy });
    return;
  }

  // Morph
  const A = P.steps[seg.from];
  const B = P.steps[seg.to];
  const p = clamp01((t - seg.start) / (seg.end - seg.start));
  const e = ease(p);
  const wa = offsetWin(A);
  const wb = offsetWin(B);
  const win = { x: lerp(wa.x, wb.x, e), y: lerp(wa.y, wb.y, e), w: lerp(wa.w, wb.w, e), h: lerp(wa.h, wb.h, e) };
  if (B.L.card && B.inp.problem) {
    const h = B.L.card.h;
    drawProblemCard(ctx, B.inp, { x: win.x, y: win.y - CARD_GAP - h, w: win.w, h });
  }
  drawWindow(ctx, B.inp, win);

  const tr = P.transitions[seg.from];
  const out: Glyph[] = [];
  for (const i of tr.goneA) {
    const g = A.glyphs[i];
    out.push({ ...g, x: g.x + A.ox, y: g.y + A.oy, alpha: g.alpha * (1 - clamp01(p * 2.6)) });
  }
  for (const { a, b } of tr.pairs) {
    const ga = A.glyphs[a];
    const gb = B.glyphs[b];
    out.push({
      ...gb,
      x: lerp(ga.x + A.ox, gb.x + B.ox, e),
      y: lerp(ga.y + A.oy, gb.y + B.oy, e),
      size: lerp(ga.size, gb.size, e),
      color: mixColor(ga.color, gb.color, e),
      alpha: lerp(ga.alpha, gb.alpha, e),
    });
  }
  for (const i of tr.newB) {
    const g = B.glyphs[i];
    out.push({ ...g, x: g.x + B.ox, y: g.y + B.oy, alpha: g.alpha * ease(clamp01((p - 0.5) / 0.5)) });
  }
  drawGlyphs(ctx, out, P.fontStack);

  const ma = A.L.watermark;
  const mb = B.L.watermark;
  if (mb) {
    const x = ma ? lerp(ma.x + A.ox, mb.x + B.ox, e) : mb.x + B.ox;
    const y = ma ? lerp(ma.y + A.oy, mb.y + B.oy, e) : mb.y + B.oy;
    drawWatermark(ctx, B.inp, { ...mb, x, y });
  }
}

function offsetWin(S: Step) {
  return { x: S.L.win.x + S.ox, y: S.L.win.y + S.oy, w: S.L.win.w, h: S.L.win.h };
}

function drawTyping(ctx: CanvasRenderingContext2D, P: Prepared, S: Step, typed: number) {
  const out: Glyph[] = [];
  let caret: { x: number; y: number; size: number } | null = null;
  S.glyphs.forEach((g, i) => {
    const at = P.typeRevealAt[i];
    if (g.kind === "ln") {
      if (typed >= at) out.push({ ...g, x: g.x + S.ox, y: g.y + S.oy });
      return;
    }
    if (typed <= at) return;
    const n = Math.min(g.text.length, typed - at);
    const text = g.text.slice(0, n);
    out.push({ ...g, text, x: g.x + S.ox, y: g.y + S.oy });
    caret = { x: g.x + S.ox + textWidth(text, P.fontStack, g.size), y: g.y + S.oy, size: g.size };
  });
  drawGlyphs(ctx, out, P.fontStack);
  const c = caret as { x: number; y: number; size: number } | null;
  if (c) {
    ctx.fillStyle = CARET;
    ctx.fillRect(c.x + 1, c.y - c.size * 0.62, Math.max(2, c.size * 0.14), c.size * 1.24);
  } else {
    // Nothing typed yet: caret at the start of the first line.
    const g = S.glyphs.find((x) => x.kind === "code");
    if (g) {
      ctx.fillStyle = CARET;
      ctx.fillRect(S.L.codeX + S.ox, g.y + S.oy - g.size * 0.62, Math.max(2, g.size * 0.14), g.size * 1.24);
    }
  }
}
