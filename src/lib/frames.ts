// Window frame designs.
//
// Each frame describes its window as a short list of shapes (rects, circles, lines, text).
// The same list is painted on a canvas (PNG, animation, carousel) and written out as SVG,
// so every export looks identical.

import type { Highlighted } from "./highlight";

export type FrameId =
  | "classic"
  | "arcade"
  | "brutal"
  | "window"
  | "tab"
  | "retro"
  | "terminal"
  | "polaroid"
  | "sticker"
  | "cyber"
  | "blueprint"
  | "bit8"
  | "clean"
  | "browser"
  | "ticket"
  | "comic"
  | "aurora"
  | "folder"
  | "banner"
  | "notebook"
  | "glass"
  | "mac"
  | "macbook"
  | "gaming"
  | "iphone"
  | "android"
  | "monitor";

export type FrameCategory = "clean" | "bold" | "retro" | "glow" | "device";

type Shadow = { dx: number; dy: number; blur: number; color: string; opacity: number };
type Radii = number | [number, number, number, number]; // tl, tr, br, bl
type Grad = { x1: number; y1: number; x2: number; y2: number; stops: [number, string][] };

/** Shared by all filled shapes. role "body" is the window's main shape (glass applies to it),
 *  "panel" is a second surface that also turns see-through, "shadow" is a hard shadow that
 *  must not show through a glass window. */
type ShapeStyle = {
  fill?: string;
  fillOpacity?: number;
  /** Gradient fill. `fill` is still needed: it casts the shadow and is the fallback colour. */
  fillGrad?: Grad;
  stroke?: string;
  strokeGrad?: Grad;
  sw?: number;
  strokeOpacity?: number;
  shadow?: Shadow;
  dash?: number[];
  role?: "body" | "panel" | "shadow";
  /** Fill with the even-odd rule (lets a shape have a hole, e.g. a device bezel around a glass screen). */
  evenodd?: boolean;
};

export type Op =
  | ({ t: "rect"; x: number; y: number; w: number; h: number; r: Radii } & ShapeStyle)
  | ({ t: "poly"; pts: [number, number][] } & ShapeStyle)
  | ({ t: "path"; d: string } & ShapeStyle)
  | { t: "circle"; cx: number; cy: number; r: number; fill?: string; stroke?: string; sw?: number; opacity?: number }
  | {
      t: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      sw: number;
      opacity?: number;
      round?: boolean;
      dash?: number[];
    }
  | {
      t: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      weight: number;
      mono?: boolean;
      /** Silkscreen pixel font */
      pixel?: boolean;
      fill: string;
      opacity?: number;
      align: "left" | "center" | "right";
    };

type ShapeOp = Extract<Op, { t: "rect" | "poly" | "path" }>;

export type FrameCtx = {
  hl: Highlighted;
  title: string;
  /** Title bar on (the "Window controls" switch). */
  bar: boolean;
  /** There is a background behind the window (shadows only make sense then). */
  hasBg: boolean;
  /** Width of a piece of UI text, for laying out tabs and title boxes. */
  measure: (text: string, size: number, weight: number, mono?: boolean, pixel?: boolean) => number;
};

export type Inset = { t: number; r: number; b: number; l: number };

export type FrameDef = {
  id: FrameId;
  label: string;
  /** One line for the gallery. */
  blurb: string;
  category: FrameCategory;
  /** Extra border around the code panel (e.g. the white edge of a photo print). */
  inset?: Inset;
  /** Title bar height when the bar is on. */
  headerH: number;
  radius: number;
  /** Where the title sits in the bar, so the watermark can avoid it. */
  titleAlign: "center" | "left";
  /** Space taken by controls at the left/right of the bar. */
  leftW: number;
  /** The bar is fully decorated (no room for a watermark in it). */
  barBusy?: boolean;
  /** Frames that are glass by design use this strength, and the studio's Glass switch is hidden. */
  fixedGlass?: number;
  /** Devices: the glass effect goes on the screen only; the case stays solid. */
  glassScreen?: boolean;
  /** The top area is part of the shape (a phone, a folder's tab), so "Window controls" can't remove it. */
  alwaysBar?: boolean;
  /** Phones: a fixed body width, a tall screen (height = width × ratio) and a 9:16 canvas. */
  phone?: { w: number; ratio: number };
  rightW: number;
  ops: (win: { x: number; y: number; w: number; h: number }, c: FrameCtx) => Op[];
};

const MAC = ["#ff5f57", "#febc2e", "#28c840"];
const INK = "#0b0a0f";
const GREEN = "#3ee68a";
const VIOLET = "#8f6dff";

const hair = (c: FrameCtx) => (c.hl.dark ? "#ffffff" : "#000000");

/** Cut text down with an ellipsis so it fits in maxW. */
function fit(c: FrameCtx, text: string, size: number, weight: number, maxW: number, mono?: boolean, pixel?: boolean) {
  if (maxW <= 0) return "";
  if (c.measure(text, size, weight, mono, pixel) <= maxW) return text;
  let t = text;
  while (t.length > 1 && c.measure(t + "…", size, weight, mono, pixel) > maxW) t = t.slice(0, -1);
  return t + "…";
}

/** A faint reflection across a screen: one soft diagonal band, light enough to keep code readable. */
function sheen(x: number, y: number, w: number, h: number, r: number): Op[] {
  const a = w * 0.52, b = w * 0.3; // where the band ends along the top and the bottom edge
  return [
    {
      t: "path",
      d: `M${x + r},${y}H${x + a}L${x + b},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`,
      fill: "#ffffff",
      fillGrad: { x1: x, y1: y, x2: x, y2: y + h, stops: [[0, "rgba(255,255,255,0.05)"], [0.85, "rgba(255,255,255,0)"], [1, "rgba(255,255,255,0)"]] },
    },
  ];
}

const ALL_FRAMES: FrameDef[] = [
  {
    id: "classic",
    label: "Classic",
    blurb: "The familiar macOS window with soft depth.",
    category: "clean",
    headerH: 44,
    radius: 12,
    titleAlign: "center",
    leftW: 84,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 12, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 18, blur: 48, color: "#000", opacity: 0.35 } : undefined,
        },
        { t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 12, stroke: hair(c), sw: 1, strokeOpacity: 0.08 },
      ];
      if (c.bar) {
        MAC.forEach((col, i) => o.push({ t: "circle", cx: x + 22 + i * 20, cy: y + 22, r: 6, fill: col }));
        if (c.title)
          o.push({
            t: "text", x: x + w / 2, y: y + 22, text: fit(c, c.title, 13, 500, w - 180), size: 13, weight: 500,
            fill: c.hl.fg, opacity: 0.6, align: "center",
          });
      }
      return o;
    },
  },
  {
    // Square lights, a mono title on the left and a solid green offset shadow.
    id: "arcade",
    label: "Arcade",
    blurb: "Square lights and a solid green offset shadow.",
    category: "bold",
    headerH: 46,
    radius: 16,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [];
      if (c.hasBg) o.push({ t: "rect", x: x + 10, y: y + 10, w, h, r: 16, fill: GREEN, role: "shadow" });
      o.push(
        { t: "rect", x, y, w, h, r: 16, fill: c.hl.bg, role: "body" },
        { t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 16, stroke: hair(c), sw: 1, strokeOpacity: 0.1 },
      );
      if (c.bar) {
        const cy = y + 23;
        ["#ff6b4a", "#ffc93c", GREEN].forEach((col, i) =>
          o.push({ t: "rect", x: x + 20 + i * 18, y: cy - 6, w: 12, h: 12, r: 0, fill: col }),
        );
        if (c.title)
          o.push({
            t: "text", x: x + 90, y: cy, text: fit(c, c.title, 13, 500, w - 110, true), size: 13, weight: 500, mono: true,
            fill: c.hl.fg, opacity: 0.55, align: "left",
          });
        o.push({ t: "line", x1: x, y1: y + 46, x2: x + w, y2: y + 46, stroke: hair(c), sw: 1, opacity: 0.08 });
      }
      return o;
    },
  },
  {
    // Thick black outline and a hard black shadow.
    id: "brutal",
    label: "Brutal",
    blurb: "Thick black outline and a hard shadow.",
    category: "bold",
    headerH: 48,
    radius: 6,
    titleAlign: "center",
    leftW: 88,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [];
      if (c.hasBg) o.push({ t: "rect", x: x + 9, y: y + 9, w, h, r: 6, fill: INK, role: "shadow" });
      o.push({ t: "rect", x, y, w, h, r: 6, fill: c.hl.bg, role: "body" });
      if (c.bar) {
        MAC.forEach((col, i) =>
          o.push({ t: "circle", cx: x + 24 + i * 22, cy: y + 24, r: 7, fill: col, stroke: INK, sw: 2.5 }),
        );
        if (c.title)
          o.push({
            t: "text", x: x + w / 2, y: y + 24, text: fit(c, c.title, 14, 750, w - 190), size: 14, weight: 750,
            fill: c.hl.fg, opacity: 0.9, align: "center",
          });
        o.push({ t: "line", x1: x, y1: y + 48, x2: x + w, y2: y + 48, stroke: INK, sw: 3 });
      }
      o.push({ t: "rect", x: x + 1.5, y: y + 1.5, w: w - 3, h: h - 3, r: 5, stroke: INK, sw: 3 });
      return o;
    },
  },
  {
    // Desktop-app window: title on the left, minimise / maximise / close on the right.
    id: "window",
    label: "Desktop",
    blurb: "A desktop app window with real title-bar buttons.",
    category: "device",
    headerH: 40,
    radius: 8,
    titleAlign: "left",
    leftW: 0,
    rightW: 140,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 8, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 14, blur: 36, color: "#000", opacity: 0.32 } : undefined,
        },
      ];
      if (c.bar) {
        o.push({ t: "rect", x, y, w, h: 40, r: [8, 8, 0, 0], fill: hair(c), fillOpacity: c.hl.dark ? 0.05 : 0.04 });
        o.push({ t: "rect", x: x + 16, y: y + 15, w: 10, h: 10, r: 2, fill: "#5b8dff" });
        if (c.title)
          o.push({
            t: "text", x: x + 36, y: y + 20, text: fit(c, c.title, 12.5, 500, w - 190), size: 12.5, weight: 500,
            fill: c.hl.fg, opacity: 0.75, align: "left",
          });
        const fg = c.hl.fg;
        const cx = (i: number) => x + w - 23 - i * 46;
        // close ✕
        o.push(
          { t: "line", x1: cx(0) - 5, y1: y + 15, x2: cx(0) + 5, y2: y + 25, stroke: fg, sw: 1.3, opacity: 0.75, round: true },
          { t: "line", x1: cx(0) + 5, y1: y + 15, x2: cx(0) - 5, y2: y + 25, stroke: fg, sw: 1.3, opacity: 0.75, round: true },
        );
        // maximise □
        o.push({ t: "rect", x: cx(1) - 5, y: y + 15, w: 10, h: 10, r: 1.5, stroke: fg, sw: 1.3, strokeOpacity: 0.75 });
        // minimise —
        o.push({ t: "line", x1: cx(2) - 5, y1: y + 20, x2: cx(2) + 5, y2: y + 20, stroke: fg, sw: 1.3, opacity: 0.75, round: true });
      }
      o.push({ t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 8, stroke: hair(c), sw: 1, strokeOpacity: 0.1 });
      return o;
    },
  },
  {
    // Code-editor look: a darker tab strip with the file open in a tab.
    id: "tab",
    label: "Editor tab",
    blurb: "Your file open in a code-editor tab.",
    category: "device",
    headerH: 42,
    radius: 10,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 10, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 16, blur: 40, color: "#000", opacity: 0.32 } : undefined,
        },
      ];
      if (c.bar) {
        o.push({ t: "rect", x, y, w, h: 42, r: [10, 10, 0, 0], fill: "#000000", fillOpacity: c.hl.dark ? 0.24 : 0.07 });
        const name = c.title || "untitled";
        const label = fit(c, name, 12.5, 500, w - 90, true);
        const tw = Math.min(w - 20, c.measure(label, 12.5, 500, true) + 58);
        o.push({ t: "rect", x: x + 10, y: y + 8, w: tw, h: 34, r: [8, 8, 0, 0], fill: c.hl.bg });
        o.push({ t: "rect", x: x + 10, y: y + 8, w: tw, h: 2, r: [8, 8, 0, 0], fill: GREEN });
        o.push({ t: "circle", cx: x + 26, cy: y + 25, r: 3.5, fill: GREEN });
        o.push({
          t: "text", x: x + 38, y: y + 25, text: label, size: 12.5, weight: 500, mono: true,
          fill: c.hl.fg, opacity: 0.85, align: "left",
        });
        const xx = x + 10 + tw - 16;
        o.push(
          { t: "line", x1: xx - 3.5, y1: y + 21.5, x2: xx + 3.5, y2: y + 28.5, stroke: c.hl.fg, sw: 1.2, opacity: 0.4, round: true },
          { t: "line", x1: xx + 3.5, y1: y + 21.5, x2: xx - 3.5, y2: y + 28.5, stroke: c.hl.fg, sw: 1.2, opacity: 0.4, round: true },
        );
      }
      o.push({ t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 10, stroke: hair(c), sw: 1, strokeOpacity: 0.09 });
      return o;
    },
  },
  {
    // Old-school desktop window: striped title bar, close box, and a title in a clear box.
    id: "retro",
    label: "Retro",
    blurb: "Striped title bar straight out of 1991.",
    category: "retro",
    headerH: 30,
    radius: 3,
    titleAlign: "center",
    leftW: 40,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const edge = c.hl.dark ? "#e9e4f5" : INK;
      const o: Op[] = [];
      if (c.hasBg) o.push({ t: "rect", x: x + 6, y: y + 6, w, h, r: 3, fill: INK, role: "shadow" });
      o.push({ t: "rect", x, y, w, h, r: 3, fill: c.hl.bg, role: "body" });
      if (c.bar) {
        for (let i = 0; i < 6; i++) {
          const ly = y + 8 + i * 3;
          o.push({ t: "line", x1: x + 8, y1: ly, x2: x + w - 8, y2: ly, stroke: c.hl.fg, sw: 1, opacity: 0.4 });
        }
        o.push({ t: "rect", x: x + 12, y: y + 8, w: 15, h: 15, r: 0, fill: c.hl.bg, stroke: edge, sw: 1.5 });
        if (c.title) {
          const t = fit(c, c.title, 13, 700, w - 120);
          const tw = c.measure(t, 13, 700) + 22;
          o.push({ t: "rect", x: x + w / 2 - tw / 2, y: y + 5, w: tw, h: 21, r: 0, fill: c.hl.bg });
          o.push({ t: "text", x: x + w / 2, y: y + 15.5, text: t, size: 13, weight: 700, fill: c.hl.fg, opacity: 0.9, align: "center" });
        }
        o.push({ t: "line", x1: x, y1: y + 30, x2: x + w, y2: y + 30, stroke: edge, sw: 2 });
      }
      o.push({ t: "rect", x: x + 1, y: y + 1, w: w - 2, h: h - 2, r: 3, stroke: edge, sw: 2 });
      return o;
    },
  },
  {
    // A shell window: prompt-style title and a thin green edge.
    id: "terminal",
    label: "Terminal",
    blurb: "A shell prompt as the title and a thin green edge.",
    category: "device",
    headerH: 38,
    radius: 10,
    titleAlign: "left",
    leftW: 0,
    rightW: 60,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 10, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 16, blur: 40, color: "#000", opacity: 0.35 } : undefined,
        },
      ];
      if (c.bar) {
        o.push({ t: "rect", x, y, w, h: 38, r: [10, 10, 0, 0], fill: "#000000", fillOpacity: c.hl.dark ? 0.3 : 0.06 });
        const path = `~/${c.title || "main"}`;
        o.push({ t: "text", x: x + 18, y: y + 19, text: "➜", size: 13, weight: 700, mono: true, fill: GREEN, align: "left" });
        o.push({
          t: "text", x: x + 38, y: y + 19, text: fit(c, path, 12.5, 600, w - 120, true), size: 12.5, weight: 600, mono: true,
          fill: c.hl.dark ? "#7dd3fc" : "#2563eb", align: "left",
        });
        o.push({ t: "text", x: x + w - 18, y: y + 19, text: "zsh", size: 11.5, weight: 500, mono: true, fill: c.hl.fg, opacity: 0.4, align: "right" });
      }
      o.push({ t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 10, stroke: GREEN, sw: 1, strokeOpacity: 0.35 });
      return o;
    },
  },
  {
    // A photo print: white border, the filename written as a caption underneath.
    id: "polaroid",
    label: "Polaroid",
    blurb: "A photo print with your filename as the caption.",
    category: "retro",
    inset: { t: 14, r: 14, b: 50, l: 14 },
    headerH: 8,
    radius: 6,
    titleAlign: "center",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const paper = "#f7f4ec";
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 6, fill: paper, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 18, blur: 44, color: "#000", opacity: 0.35 } : undefined,
        },
        { t: "rect", x: x + 14, y: y + 14, w: w - 28, h: h - 64, r: 3, fill: c.hl.bg, role: "panel" },
      ];
      const cap = c.title || "untitled";
      o.push({
        t: "text", x: x + w / 2, y: y + h - 25, text: fit(c, cap, 16, 650, w - 60), size: 16, weight: 650,
        fill: "#2a2438", opacity: 0.85, align: "center",
      });
      return o;
    },
  },
  {
    // A die-cut sticker: thick white outline around the whole window.
    id: "sticker",
    label: "Sticker",
    blurb: "A die-cut sticker with a thick white edge.",
    category: "bold",
    headerH: 44,
    radius: 16,
    titleAlign: "center",
    leftW: 84,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x: x - 7, y: y - 7, w: w + 14, h: h + 14, r: 23, fill: "#ffffff", role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 12, blur: 28, color: "#000", opacity: 0.35 } : undefined,
        },
        { t: "rect", x, y, w, h, r: 16, fill: c.hl.bg, role: "panel" },
      ];
      if (c.bar) {
        MAC.forEach((col, i) => o.push({ t: "circle", cx: x + 22 + i * 20, cy: y + 22, r: 6, fill: col }));
        if (c.title)
          o.push({
            t: "text", x: x + w / 2, y: y + 22, text: fit(c, c.title, 13, 600, w - 180), size: 13, weight: 600,
            fill: c.hl.fg, opacity: 0.65, align: "center",
          });
      }
      return o;
    },
  },
  {
    // Cut corners, a cyan edge and a HUD-style title.
    id: "cyber",
    label: "Cyber",
    blurb: "Cut corners and a cyan HUD edge.",
    category: "glow",
    headerH: 44,
    radius: 2,
    titleAlign: "left",
    leftW: 0,
    rightW: 90,
    ops: ({ x, y, w, h }, c) => {
      const k = 18;
      const cyan = "#2fd6d0";
      const pts: [number, number][] = [
        [x + k, y], [x + w, y], [x + w, y + h - k], [x + w - k, y + h], [x, y + h], [x, y + k],
      ];
      const o: Op[] = [
        {
          t: "poly", pts, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 0, blur: 30, color: cyan, opacity: 0.55 } : undefined,
        },
        { t: "poly", pts, stroke: cyan, sw: 1.5, strokeOpacity: 0.9 },
      ];
      if (c.bar) {
        o.push({
          t: "text", x: x + 26, y: y + 22, text: `[ ${fit(c, c.title || "main", 12.5, 700, w - 160, true)} ]`, size: 12.5,
          weight: 700, mono: true, fill: cyan, align: "left",
        });
        [0, 1, 2].forEach((i) =>
          o.push({ t: "rect", x: x + w - 36 - i * 20, y: y + 19, w: 14, h: 5, r: 0, fill: cyan, fillOpacity: 0.9 - i * 0.28 }),
        );
        o.push({ t: "line", x1: x + 12, y1: y + 44, x2: x + w - 12, y2: y + 44, stroke: cyan, sw: 1, opacity: 0.25 });
      }
      return o;
    },
  },
  {
    // Technical drawing: dashed edge, crop marks at the corners, a figure label.
    id: "blueprint",
    label: "Blueprint",
    blurb: "Dashed edges, crop marks and a figure label.",
    category: "clean",
    headerH: 42,
    radius: 4,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const sky = "#59c9ff";
      const o: Op[] = [{ t: "rect", x, y, w, h, r: 4, fill: c.hl.bg, role: "body" }];
      // crop marks just outside each corner
      const m = 7, L = 12;
      for (const [cx, cy, sx, sy] of [
        [x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1],
      ] as const) {
        o.push(
          { t: "line", x1: cx + sx * m, y1: cy, x2: cx + sx * (m + L), y2: cy, stroke: sky, sw: 1.5, opacity: c.hasBg ? 0.95 : 0.6 },
          { t: "line", x1: cx, y1: cy + sy * m, x2: cx, y2: cy + sy * (m + L), stroke: sky, sw: 1.5, opacity: c.hasBg ? 0.95 : 0.6 },
        );
      }
      if (c.bar) {
        o.push({ t: "text", x: x + 20, y: y + 21, text: "FIG. 01", size: 11.5, weight: 700, mono: true, fill: sky, align: "left" });
        if (c.title)
          o.push({
            t: "text", x: x + 82, y: y + 21, text: fit(c, `— ${c.title}`, 12.5, 500, w - 110, true), size: 12.5, weight: 500,
            mono: true, fill: c.hl.fg, opacity: 0.6, align: "left",
          });
        o.push({ t: "line", x1: x, y1: y + 42, x2: x + w, y2: y + 42, stroke: sky, sw: 1, opacity: 0.5, dash: [5, 4] });
      }
      o.push({ t: "rect", x: x + 0.75, y: y + 0.75, w: w - 1.5, h: h - 1.5, r: 4, stroke: sky, sw: 1.5, dash: [7, 5] });
      return o;
    },
  },
  {
    // 8-bit: stepped pixel corners, a black outline, pixel lights and a pixel-font title.
    id: "bit8",
    label: "8-bit",
    blurb: "Stepped pixel corners and a pixel-font title.",
    category: "retro",
    headerH: 44,
    radius: 0,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const st = 5;
      const step = (ox: number, oy: number): [number, number][] => {
        const X = x + ox, Y = y + oy;
        return [
          [X + 2 * st, Y], [X + w - 2 * st, Y], [X + w - 2 * st, Y + st], [X + w - st, Y + st], [X + w - st, Y + 2 * st],
          [X + w, Y + 2 * st], [X + w, Y + h - 2 * st], [X + w - st, Y + h - 2 * st], [X + w - st, Y + h - st],
          [X + w - 2 * st, Y + h - st], [X + w - 2 * st, Y + h], [X + 2 * st, Y + h], [X + 2 * st, Y + h - st],
          [X + st, Y + h - st], [X + st, Y + h - 2 * st], [X, Y + h - 2 * st], [X, Y + 2 * st], [X + st, Y + 2 * st],
          [X + st, Y + st], [X + 2 * st, Y + st],
        ];
      };
      const o: Op[] = [];
      if (c.hasBg) o.push({ t: "poly", pts: step(8, 8), fill: INK, role: "shadow" });
      o.push({ t: "poly", pts: step(0, 0), fill: c.hl.bg, role: "body", stroke: INK, sw: 3 });
      if (c.bar) {
        ["#ff5c7a", "#ffd84d", GREEN].forEach((col, i) =>
          o.push({ t: "rect", x: x + 20 + i * 18, y: y + 16, w: 12, h: 12, r: 0, fill: col }),
        );
        if (c.title)
          o.push({
            t: "text", x: x + 88, y: y + 23, text: fit(c, c.title.toUpperCase(), 13, 400, w - 110, false, true), size: 13,
            weight: 400, pixel: true, fill: c.hl.fg, opacity: 0.8, align: "left",
          });
        o.push({ t: "line", x1: x + 3, y1: y + 44, x2: x + w - 3, y2: y + 44, stroke: c.hl.fg, sw: 2, opacity: 0.12, dash: [4, 4] });
      }
      return o;
    },
  },
  {
    // As little as possible: a hairline, no lights, a quiet filename.
    id: "clean",
    label: "Minimal",
    blurb: "Just a hairline and a quiet filename.",
    category: "clean",
    headerH: 40,
    radius: 12,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        { t: "rect", x, y, w, h, r: 12, fill: c.hl.bg, role: "body" },
        { t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 12, stroke: hair(c), sw: 1, strokeOpacity: 0.14 },
      ];
      if (c.bar && c.title)
        o.push({
          t: "text", x: x + 24, y: y + 22, text: fit(c, c.title, 12, 500, w - 60, true), size: 12, weight: 500, mono: true,
          fill: c.hl.fg, opacity: 0.45, align: "left",
        });
      return o;
    },
  },
  {
    // A browser window: lights, then an address bar showing your file as a URL.
    id: "browser",
    label: "Browser",
    blurb: "An address bar that shows your file as a URL.",
    category: "device",
    headerH: 52,
    radius: 12,
    titleAlign: "center",
    leftW: 84,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 12, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 18, blur: 46, color: "#000", opacity: 0.35 } : undefined,
        },
        { t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 12, stroke: hair(c), sw: 1, strokeOpacity: 0.09 },
      ];
      if (c.bar) {
        MAC.forEach((col, i) => o.push({ t: "circle", cx: x + 22 + i * 19, cy: y + 26, r: 5.5, fill: col }));
        const ux = x + 90, uw = Math.max(80, w - 140);
        o.push({ t: "rect", x: ux, y: y + 13, w: uw, h: 26, r: 13, fill: c.hl.fg, fillOpacity: 0.07 });
        // padlock
        o.push({ t: "rect", x: ux + 13, y: y + 25, w: 8, h: 7, r: 1.5, fill: GREEN });
        o.push({ t: "path", d: `M${ux + 14.5},${y + 25.5}V${y + 23}A2.5,2.5 0 0 1 ${ux + 19.5},${y + 23}V${y + 25.5}`, stroke: GREEN, sw: 1.4 });
        // In a narrow window the address doesn't fit, so only the file name shows.
        const room = uw - 30 - 14;
        const title = c.title || "main";
        const site = "algoframe.pranshumg.dev/";
        const siteW = c.measure(site, 12, 500, true);
        const host = siteW + Math.min(48, c.measure(title, 12, 600, true)) <= room ? site : "";
        const hw = host ? siteW : 0;
        const file = fit(c, title, 12, 600, room - hw, true);
        if (host) o.push({ t: "text", x: ux + 30, y: y + 26, text: host, size: 12, weight: 500, mono: true, fill: c.hl.fg, opacity: 0.45, align: "left" });
        o.push({ t: "text", x: ux + 30 + hw, y: y + 26, text: file, size: 12, weight: 600, mono: true, fill: c.hl.fg, opacity: 0.85, align: "left" });
        // menu
        [0, 1, 2].forEach((i) =>
          o.push({ t: "circle", cx: x + w - 22, cy: y + 20 + i * 6, r: 1.6, fill: c.hl.fg, opacity: 0.5 }),
        );
        o.push({ t: "line", x1: x, y1: y + 52, x2: x + w, y2: y + 52, stroke: hair(c), sw: 1, opacity: 0.07 });
      }
      return o;
    },
  },
  {
    // A ticket stub: punched notches on both sides and a perforated tear line.
    id: "ticket",
    label: "Ticket",
    blurb: "Punched notches and a perforated tear line.",
    category: "retro",
    headerH: 50,
    radius: 12,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const R = 12, n = 11;
      const ny = c.bar ? y + 50 : y + h / 2;
      const d =
        `M${x + R},${y}H${x + w - R}A${R},${R} 0 0 1 ${x + w},${y + R}V${ny - n}` +
        `A${n},${n} 0 0 0 ${x + w},${ny + n}V${y + h - R}A${R},${R} 0 0 1 ${x + w - R},${y + h}` +
        `H${x + R}A${R},${R} 0 0 1 ${x},${y + h - R}V${ny + n}A${n},${n} 0 0 0 ${x},${ny - n}` +
        `V${y + R}A${R},${R} 0 0 1 ${x + R},${y}Z`;
      const amber = "#ff9a3c";
      const o: Op[] = [
        { t: "path", d, fill: c.hl.bg, role: "body", shadow: c.hasBg ? { dx: 0, dy: 16, blur: 40, color: "#000", opacity: 0.35 } : undefined },
        { t: "path", d, stroke: amber, sw: 1.5, strokeOpacity: 0.55 },
      ];
      if (c.bar) {
        // the tear line sits under the title; without one it would run through the code
        o.push({ t: "line", x1: x + n + 8, y1: ny, x2: x + w - n - 8, y2: ny, stroke: amber, sw: 2, opacity: 0.55, dash: [2, 6], round: true });
        o.push({ t: "text", x: x + 22, y: y + 25, text: "ADMIT ONE", size: 12, weight: 400, pixel: true, fill: amber, align: "left" });
        o.push({
          t: "text", x: x + w - 22, y: y + 25, text: fit(c, c.title || "main", 12.5, 600, w - 180, true), size: 12.5, weight: 600,
          mono: true, fill: c.hl.fg, opacity: 0.75, align: "right",
        });
      }
      return o;
    },
  },
  {
    // A comic speech bubble: ink outline, a tail at the bottom, and a "!" burst.
    id: "comic",
    label: "Comic",
    blurb: "A speech bubble with an ink outline and a ! burst.",
    category: "bold",
    headerH: 48,
    radius: 14,
    titleAlign: "left",
    leftW: 0,
    rightW: 60,
    ops: ({ x, y, w, h }, c) => {
      const R = 14;
      const bubble = (ox: number, oy: number) => {
        const X = x + ox, Y = y + oy;
        return (
          `M${X + R},${Y}H${X + w - R}A${R},${R} 0 0 1 ${X + w},${Y + R}V${Y + h - R}A${R},${R} 0 0 1 ${X + w - R},${Y + h}` +
          `H${X + 74}L${X + 36},${Y + h + 20}L${X + 46},${Y + h}H${X + R}A${R},${R} 0 0 1 ${X},${Y + h - R}V${Y + R}A${R},${R} 0 0 1 ${X + R},${Y}Z`
        );
      };
      const o: Op[] = [];
      if (c.hasBg) o.push({ t: "path", d: bubble(7, 7), fill: INK, role: "shadow" });
      o.push({ t: "path", d: bubble(0, 0), fill: c.hl.bg, role: "body" });
      if (c.bar) {
        if (c.title)
          o.push({
            t: "text", x: x + 22, y: y + 25, text: fit(c, c.title.toUpperCase(), 15, 800, w - 110), size: 15, weight: 800,
            fill: c.hl.fg, opacity: 0.92, align: "left",
          });
        // "!" burst
        const cx = x + w - 32, cy = y + 24;
        const pts: [number, number][] = [];
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
          const rr = i % 2 ? 9 : 15;
          pts.push([+(cx + Math.cos(a) * rr).toFixed(2), +(cy + Math.sin(a) * rr).toFixed(2)]);
        }
        o.push({ t: "poly", pts, fill: "#ffd84d", stroke: INK, sw: 2 });
        o.push({ t: "text", x: cx, y: cy + 0.5, text: "!", size: 15, weight: 900, fill: INK, align: "center" });
        o.push({ t: "line", x1: x, y1: y + 48, x2: x + w, y2: y + 48, stroke: INK, sw: 3 });
      }
      o.push({ t: "path", d: bubble(0, 0), stroke: INK, sw: 3 });
      return o;
    },
  },
  {
    // A glowing gradient edge in the AlgoFrame colours.
    id: "aurora",
    label: "Aurora",
    blurb: "A glowing gradient edge from green to cyan, violet and pink.",
    category: "glow",
    headerH: 44,
    radius: 16,
    titleAlign: "center",
    leftW: 84,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const stops: [number, string][] = [[0, GREEN], [0.35, "#2fd6d0"], [0.7, VIOLET], [1, "#ff5c7a"]];
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 16, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 18, blur: 50, color: VIOLET, opacity: 0.5 } : undefined,
        },
        { t: "rect", x: x + 1.25, y: y + 1.25, w: w - 2.5, h: h - 2.5, r: 15, sw: 2.5, strokeGrad: { x1: x, y1: y, x2: x + w, y2: y + h, stops } },
      ];
      if (c.bar) {
        [GREEN, "#2fd6d0", VIOLET].forEach((col, i) => o.push({ t: "circle", cx: x + 22 + i * 20, cy: y + 22, r: 6, fill: col }));
        if (c.title)
          o.push({
            t: "text", x: x + w / 2, y: y + 22, text: fit(c, c.title, 13, 600, w - 180), size: 13, weight: 600,
            fill: c.hl.fg, opacity: 0.7, align: "center",
          });
      }
      return o;
    },
  },
  {
    // A file folder: the filename sits on the folder's tab.
    id: "folder",
    alwaysBar: true,
    label: "Folder",
    blurb: "A file folder with your filename on the tab.",
    category: "clean",
    headerH: 50,
    radius: 12,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const R = 12, T = 30;
      const label = fit(c, c.title || "untitled", 12.5, 600, w - 140, true);
      const tw = Math.min(w - 60, c.measure(label, 12.5, 600, true) + 54);
      const d =
        `M${x + R},${y}H${x + tw - 10}Q${x + tw - 2},${y} ${x + tw + 3},${y + 7}L${x + tw + 13},${y + T - 7}` +
        `Q${x + tw + 17},${y + T} ${x + tw + 25},${y + T}H${x + w - R}A${R},${R} 0 0 1 ${x + w},${y + T + R}` +
        `V${y + h - R}A${R},${R} 0 0 1 ${x + w - R},${y + h}H${x + R}A${R},${R} 0 0 1 ${x},${y + h - R}V${y + R}A${R},${R} 0 0 1 ${x + R},${y}Z`;
      const o: Op[] = [
        { t: "path", d, fill: c.hl.bg, role: "body", shadow: c.hasBg ? { dx: 0, dy: 16, blur: 40, color: "#000", opacity: 0.34 } : undefined },
        { t: "path", d, stroke: hair(c), sw: 1, strokeOpacity: 0.1 },
      ];
      // little folder icon + name on the tab
      o.push({ t: "path", d: `M${x + 16},${y + 10}h5l2,2h7v9h-14Z`, fill: "#ffc93c" });
      o.push({ t: "text", x: x + 38, y: y + 16, text: label, size: 12.5, weight: 600, mono: true, fill: c.hl.fg, opacity: 0.8, align: "left" });
      return o;
    },
  },
  {
    // A solid violet title bar with the filename in white.
    id: "banner",
    label: "Banner",
    blurb: "A bold violet title bar with a white filename.",
    category: "bold",
    headerH: 44,
    radius: 12,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 12, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 16, blur: 40, color: "#000", opacity: 0.35 } : undefined,
        },
      ];
      if (c.bar) {
        o.push({ t: "rect", x, y, w, h: 44, r: [12, 12, 0, 0], fill: VIOLET });
        o.push({ t: "path", d: `M${x + 18},${y + 14}h8l4,4v12h-12Z`, fill: "#ffffff", fillOpacity: 0.9 });
        o.push({
          t: "text", x: x + 40, y: y + 22, text: fit(c, c.title || "untitled", 13.5, 700, w - 120), size: 13.5, weight: 700,
          fill: "#ffffff", align: "left",
        });
        [0, 1, 2].forEach((i) => o.push({ t: "circle", cx: x + w - 22 - i * 14, cy: y + 22, r: 4, fill: "#ffffff", opacity: 0.35 + i * 0.2 }));
      }
      o.push({ t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 12, stroke: hair(c), sw: 1, strokeOpacity: 0.08 });
      return o;
    },
  },
  {
    // A spiral notebook: wire rings along the top, the filename written underneath.
    id: "notebook",
    label: "Notebook",
    blurb: "Spiral wire rings along the top, like a notepad.",
    category: "retro",
    headerH: 54,
    radius: 10,
    titleAlign: "left",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 10, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 16, blur: 40, color: "#000", opacity: 0.35 } : undefined,
        },
        { t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 10, stroke: hair(c), sw: 1, strokeOpacity: 0.1 },
      ];
      if (c.bar) {
        const gap = 24;
        const count = Math.floor((w - 40) / gap);
        const start = x + (w - (count - 1) * gap) / 2;
        for (let i = 0; i < count; i++) {
          const cx = start + i * gap;
          o.push({ t: "circle", cx, cy: y + 13, r: 4, fill: "#000000", opacity: c.hl.dark ? 0.55 : 0.18 });
          // a wire loop that wraps over the top edge
          o.push({ t: "path", d: `M${cx - 2},${y + 13}C${cx - 5},${y - 11} ${cx + 7},${y - 11} ${cx + 4},${y + 6}`, stroke: "#d6d0e2", sw: 2.5 });
        }
        o.push({
          t: "text", x: x + 24, y: y + 38, text: fit(c, c.title || "notes", 12.5, 600, w - 60, true), size: 12.5, weight: 600,
          mono: true, fill: c.hl.fg, opacity: 0.6, align: "left",
        });
        o.push({ t: "line", x1: x + 24, y1: y + 50, x2: x + w - 24, y2: y + 50, stroke: "#ff5c7a", sw: 1, opacity: 0.45 });
      }
      return o;
    },
  },
  {
    // Frosted glass by design: the background blurs and glows through.
    id: "glass",
    label: "Glass",
    blurb: "Frosted glass, so your background glows through.",
    category: "glow",
    fixedGlass: 0.32,
    headerH: 44,
    radius: 18,
    titleAlign: "center",
    leftW: 84,
    rightW: 0,
    ops: ({ x, y, w, h }, c) => {
      const o: Op[] = [
        {
          t: "rect", x, y, w, h, r: 18, fill: c.hl.bg, role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 24, blur: 60, color: "#000", opacity: 0.3 } : undefined,
        },
        // light catching the top edge: follows both corners and fades down the sides
        {
          t: "path",
          d: `M${x + 1},${y + 52}V${y + 18}A17,17 0 0 1 ${x + 18},${y + 1}H${x + w - 18}A17,17 0 0 1 ${x + w - 1},${y + 18}V${y + 52}`,
          strokeGrad: { x1: x, y1: y, x2: x, y2: y + 52, stops: [[0, "rgba(255,255,255,0.7)"], [0.35, "rgba(255,255,255,0.28)"], [1, "rgba(255,255,255,0)"]] },
          sw: 1.25,
        },
      ];
      if (c.bar) {
        [0.6, 0.42, 0.26].forEach((a, i) =>
          o.push({ t: "circle", cx: x + 22 + i * 20, cy: y + 22, r: 6, fill: c.hl.dark ? "#ffffff" : c.hl.fg, opacity: c.hl.dark ? a : a * 0.6 }),
        );
        if (c.title)
          o.push({
            t: "text", x: x + w / 2, y: y + 22, text: fit(c, c.title, 13, 500, w - 180), size: 13, weight: 500,
            fill: c.hl.fg, opacity: 0.75, align: "center",
          });
      }
      return o;
    },
  },
  {
    // An all-in-one desktop: thin bezel, a brushed silver chin and an aluminium stand.
    id: "mac",
    label: "Mac",
    blurb: "An all-in-one desktop with a silver chin and stand.",
    category: "device",
    glassScreen: true,
    inset: { t: 16, r: 16, b: 118, l: 16 },
    headerH: 8,
    radius: 18,
    titleAlign: "center",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const bodyH = h - 50; // the stand takes the last 50px
      const chin = 52;
      const cx = x + w / 2, by = y + bodyH, foot = y + h - 9;
      const sx = x + 16, sy = y + 16, sw = w - 32, sh = h - 134;
      const o: Op[] = [
        // stand: a neck with curved sides, darkest right under the screen
        {
          t: "path",
          d: `M${cx - 50},${by - 4}H${cx + 50}C${cx + 51},${by + 18} ${cx + 54},${foot - 8} ${cx + 66},${foot + 1}H${cx - 66}C${cx - 54},${foot - 8} ${cx - 51},${by + 18} ${cx - 50},${by - 4}Z`,
          fill: "#c3c8d1",
          fillGrad: { x1: cx, y1: by - 4, x2: cx, y2: foot + 1, stops: [[0, "#7f858f"], [0.35, "#b4b9c3"], [0.8, "#dfe2e8"], [1, "#c4c9d2"]] },
        },
        // foot: a thin plate with a bright top edge
        {
          t: "rect", x: cx - 88, y: foot - 1, w: 176, h: 8, r: [3, 3, 4, 4], fill: "#b6bcc6",
          fillGrad: { x1: cx, y1: foot - 1, x2: cx, y2: foot + 7, stops: [[0, "#f3f5f8"], [0.3, "#cdd2da"], [1, "#8f959f"]] },
          shadow: c.hasBg ? { dx: 0, dy: 8, blur: 16, color: "#000", opacity: 0.38 } : undefined,
        },
        // body: white bezel, shading off slightly toward the bottom
        {
          t: "rect", x, y, w, h: bodyH, r: 18, fill: "#f3f4f6", role: "body",
          fillGrad: { x1: x, y1: y, x2: x, y2: by, stops: [[0, "#ffffff"], [1, "#eceef2"]] },
          shadow: c.hasBg ? { dx: 0, dy: 24, blur: 56, color: "#000", opacity: 0.4 } : undefined,
        },
        // chin: aluminium, lit from above
        {
          t: "rect", x, y: by - chin, w, h: chin, r: [0, 0, 18, 18], fill: "#d4d9e1",
          fillGrad: { x1: x, y1: by - chin, x2: x, y2: by, stops: [[0, "#e6e9ee"], [0.55, "#d3d7df"], [1, "#b3b9c4"]] },
        },
        { t: "line", x1: x, y1: by - chin, x2: x + w, y2: by - chin, stroke: "#000000", sw: 1, opacity: 0.1 },
        { t: "line", x1: x, y1: by - chin + 1, x2: x + w, y2: by - chin + 1, stroke: "#ffffff", sw: 1, opacity: 0.7 },
        // rim light around the case
        {
          t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: bodyH - 1, r: 17.5, sw: 1,
          strokeGrad: { x1: x, y1: y, x2: x, y2: by, stops: [[0, "#ffffff"], [0.7, "#d5d9e0"], [1, "#949aa6"]] },
        },
        { t: "rect", x: sx, y: sy, w: sw, h: sh, r: 4, fill: c.hl.bg, role: "panel" },
        ...sheen(sx, sy, sw, sh, 4),
        { t: "rect", x: sx - 0.5, y: sy - 0.5, w: sw + 1, h: sh + 1, r: 4.5, stroke: "#000000", sw: 1, strokeOpacity: 0.35 },
        { t: "circle", cx, cy: y + 8, r: 2.4, fill: "#2b2b30" },
        { t: "circle", cx: cx - 0.6, cy: y + 7.4, r: 0.8, fill: "#5a6a9a" },
      ];
      return o;
    },
  },
  {
    // A laptop: black bezel with a notch, a sliver of keyboard, and the silver front edge.
    id: "macbook",
    label: "MacBook",
    blurb: "A laptop with a notch, a keyboard and a silver body.",
    category: "device",
    glassScreen: true,
    inset: { t: 16, r: 34, b: 50, l: 34 },
    headerH: 16,
    radius: 14,
    titleAlign: "center",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const lidH = h - 34;
      const cx = x + w / 2, dy = y + lidH; // dy: where the lid meets the keyboard
      const kbH = 13, lip = 12;
      const back = { l: x + 15, r: x + w - 15 }, front = { l: x, r: x + w };
      const at = (side: "l" | "r", t: number) => back[side] + (front[side] - back[side]) * t;
      const sx = x + 34, sy = y + 16, sw = w - 68, sh = h - 66;
      // the key well, seen almost edge-on, with two rows of keys in it
      const wt = 0.16, wb = 0.72, wi = 44;
      const well: [number, number][] = [
        [at("l", wt) + wi, dy + kbH * wt], [at("r", wt) - wi, dy + kbH * wt],
        [at("r", wb) - wi, dy + kbH * wb], [at("l", wb) + wi, dy + kbH * wb],
      ];
      const keys: Op[] = [0.32, 0.56].map((t, i) => {
        const yy = dy + kbH * t;
        return { t: "path", d: `M${at("l", t) + wi + 4},${yy}H${at("r", t) - wi - 4}`, stroke: "#3d4048", sw: 1.9 + i * 0.3, dash: [9 + i, 3.2] } as Op;
      });
      const o: Op[] = [
        // lid with a black bezel
        {
          t: "rect", x: x + 18, y, w: w - 36, h: lidH, r: [18, 18, 3, 3], fill: "#0c0c10", role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 20, blur: 48, color: "#000", opacity: 0.42 } : undefined,
        },
        // aluminium rim: bright at the top, fading down the sides
        {
          t: "rect", x: x + 18.75, y: y + 0.75, w: w - 37.5, h: lidH - 0.75, r: [17.25, 17.25, 3, 3], sw: 1.5,
          strokeGrad: { x1: x, y1: y, x2: x, y2: dy, stops: [[0, "#d9dce2"], [0.12, "#8f949e"], [1, "#5b5f69"]] },
        },
        { t: "rect", x: sx, y: sy, w: sw, h: sh, r: [7, 7, 3, 3], fill: c.hl.bg, role: "panel" },
        ...sheen(sx, sy, sw, sh, 7),
        // the notch with its camera
        { t: "rect", x: cx - 38, y: y + 15, w: 76, h: 14, r: [0, 0, 7, 7], fill: "#0c0c10" },
        { t: "circle", cx, cy: y + 21, r: 2.4, fill: "#1c2233" },
        { t: "circle", cx: cx - 0.6, cy: y + 20.4, r: 0.8, fill: "#5f74b8" },
        // keyboard deck in perspective
        {
          t: "poly", pts: [[back.l, dy], [back.r, dy], [front.r, dy + kbH], [front.l, dy + kbH]], fill: "#b9bdc6",
          fillGrad: { x1: x, y1: dy, x2: x, y2: dy + kbH, stops: [[0, "#83878f"], [0.4, "#b5b9c1"], [1, "#dfe2e7"]] },
        },
        // hinge shadow
        { t: "rect", x: x + 50, y: dy - 2, w: w - 100, h: 3, r: 1, fill: "#08080b" },
        { t: "poly", pts: well, fill: "#17181c" },
        ...keys,
        // trackpad
        { t: "poly", pts: [[cx - 58, dy + kbH * 0.8], [cx + 58, dy + kbH * 0.8], [cx + 60, dy + kbH], [cx - 60, dy + kbH]], fill: "#a3a8b2", fillOpacity: 0.55 },
        // front edge: rounded underside, bright top line, and the thumb scoop
        {
          t: "rect", x, y: dy + kbH, w, h: lip, r: [2, 2, 11, 11], fill: "#c4c8d0",
          fillGrad: { x1: x, y1: dy + kbH, x2: x, y2: dy + kbH + lip, stops: [[0, "#f1f3f6"], [0.25, "#cfd3da"], [0.75, "#a3a8b2"], [1, "#7b808b"]] },
          shadow: c.hasBg ? { dx: 0, dy: 10, blur: 20, color: "#000", opacity: 0.42 } : undefined,
        },
        { t: "rect", x: x + 2, y: dy + kbH, w: w - 4, h: 1, r: 0.5, fill: "#ffffff", fillOpacity: 0.85 },
        {
          t: "rect", x: cx - 50, y: dy + kbH, w: 100, h: 5, r: [0, 0, 5, 5], fill: "#8e939d",
          fillGrad: { x1: x, y1: dy + kbH, x2: x, y2: dy + kbH + 5, stops: [[0, "#7c818b"], [1, "#b4b9c2"]] },
        },
        // rubber feet
        { t: "rect", x: x + 40, y: dy + kbH + lip, w: 46, h: 3, r: [0, 0, 3, 3], fill: "#2a2c32" },
        { t: "rect", x: x + w - 86, y: dy + kbH + lip, w: 46, h: 3, r: [0, 0, 3, 3], fill: "#2a2c32" },
      ];
      return o;
    },
  },
  {
    // A gaming laptop: angular black lid with glowing RGB trim, an RGB keyboard, vents and an under-glow.
    id: "gaming",
    label: "Gaming laptop",
    blurb: "An angular gaming laptop with RGB lighting.",
    category: "device",
    glassScreen: true,
    inset: { t: 20, r: 34, b: 60, l: 34 },
    headerH: 20,
    radius: 6,
    titleAlign: "center",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const deckH = 38; // keyboard (seen from the front) + base
      const lidH = h - deckH;
      const L = x + 18, R = x + w - 18, cut = 18;
      const cx = x + w / 2;
      const rgb: [number, string][] = [[0, "#ff2d55"], [0.33, "#ff2df0"], [0.66, "#2de2ff"], [1, "#3ee68a"]];
      const grad = (x0: number, x1: number, y0: number) => ({ x1: x0, y1: y0, x2: x1, y2: y0, stops: rgb });
      /** A glowing line: a wide faint stroke under a thin bright one. */
      const neon = (d: string, x0: number, x1: number, y0: number, sw = 2): Op[] => [
        { t: "path", d, strokeGrad: grad(x0, x1, y0), sw: sw * 4, strokeOpacity: 0.18 },
        { t: "path", d, strokeGrad: grad(x0, x1, y0), sw: sw * 2.2, strokeOpacity: 0.3 },
        { t: "path", d, strokeGrad: grad(x0, x1, y0), sw },
      ];
      const glowRed = (d: string): Op[] => [
        { t: "path", d, stroke: "#ff2d55", sw: 6, strokeOpacity: 0.18 },
        { t: "path", d, stroke: "#ff2d55", sw: 2 },
      ];
      const dy = y + lidH; // where the lid meets the keyboard
      // keyboard: a thin perspective slab (back edge as wide as the lid, front edge wider)
      const kbBack = { l: x + 10, r: x + w - 10 }, kbFront = { l: x + 2, r: x + w - 2 };
      const kbH = 16;
      const lerpX = (side: "l" | "r", t: number) => kbBack[side] + (kbFront[side] - kbBack[side]) * t;
      const keyRows: Op[] = [0.28, 0.55, 0.82].map((t, i) => {
        const yy = dy + 3 + t * (kbH - 4);
        const l = lerpX("l", t) + 26, r = lerpX("r", t) - 26;
        return { t: "path", d: `M${l},${yy}H${r}`, strokeGrad: grad(l, r, yy), sw: 2.2 - i * 0.2, dash: [7 + i, 2.5] } as Op;
      });
      const vents = (x0: number, dir: number): Op[] =>
        Array.from({ length: 6 }, (_, i) => ({
          t: "line" as const,
          x1: x0 + dir * i * 6, y1: dy + kbH + 6, x2: x0 + dir * i * 6 + dir * 4, y2: dy + kbH + 15,
          stroke: "#000000", sw: 2, opacity: 0.6, round: true,
        }));
      const o: Op[] = [
        // RGB under-glow: a hidden shape tucked behind the base casts a coloured shadow onto the surface
        ...(c.hasBg
          ? ([
              { t: "rect", x: x + 60, y: y + h - 14, w: w / 2 - 60, h: 10, r: 5, fill: "#0b0b10", shadow: { dx: 0, dy: 14, blur: 36, color: "#ff2df0", opacity: 0.75 } },
              { t: "rect", x: cx, y: y + h - 14, w: w / 2 - 60, h: 10, r: 5, fill: "#0b0b10", shadow: { dx: 0, dy: 14, blur: 36, color: "#2de2ff", opacity: 0.65 } },
            ] as Op[])
          : []),

        // lid: chamfered top corners
        {
          t: "poly",
          pts: [[L + cut, y], [R - cut, y], [R, y + cut], [R, dy], [L, dy], [L, y + cut]],
          fill: "#0a0a0f", role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 20, blur: 48, color: "#000", opacity: 0.5 } : undefined,
        },
        // metal rim + a lighter inner edge around the screen
        {
          t: "poly",
          pts: [[L + cut, y + 0.75], [R - cut, y + 0.75], [R - 0.75, y + cut], [R - 0.75, dy], [L + 0.75, dy], [L + 0.75, y + cut]],
          strokeGrad: { x1: x, y1: y, x2: x, y2: dy, stops: [[0, "#5a5a6e"], [1, "#1c1c26"]] }, sw: 1.5,
        },
        { t: "rect", x: x + 33, y: y + 19, w: w - 66, h: h - 78, r: 4, stroke: "#2a2a38", sw: 2 },
        // screen
        { t: "rect", x: x + 34, y: y + 20, w: w - 68, h: h - 80, r: 3, fill: c.hl.bg, role: "panel" },

        // glowing red corner accents
        ...glowRed(`M${L + 5},${y + cut + 14}V${y + cut + 1}L${L + cut + 1},${y + 5}H${L + cut + 14}`),
        ...glowRed(`M${R - 5},${y + cut + 14}V${y + cut + 1}L${R - cut - 1},${y + 5}H${R - cut - 14}`),
        // camera with a red privacy light
        { t: "rect", x: cx - 16, y: y + 6, w: 32, h: 8, r: 4, fill: "#141420" },
        { t: "circle", cx: cx - 4, cy: y + 10, r: 2.4, fill: "#232a3d" },
        { t: "circle", cx: cx - 4, cy: y + 10, r: 1, fill: "#4a6bff", opacity: 0.6 },
        { t: "circle", cx: cx + 7, cy: y + 10, r: 1.3, fill: "#ff2d55" },

        // RGB light bar in the bottom bezel, split by a glowing chevron
        ...neon(`M${x + 52},${dy - 10}H${cx - 24}`, x + 52, x + w - 52, dy - 10),
        ...neon(`M${cx + 24},${dy - 10}H${x + w - 52}`, x + 52, x + w - 52, dy - 10),
        ...neon(`M${cx - 10},${dy - 6}L${cx},${dy - 14}L${cx + 10},${dy - 6}`, cx - 10, cx + 10, dy - 10, 2.2),

        // hinges
        { t: "rect", x: L + 22, y: dy - 3, w: 46, h: 7, r: 2, fill: "#1e1e28", stroke: "#3a3a4a", sw: 1 },
        { t: "rect", x: R - 68, y: dy - 3, w: 46, h: 7, r: 2, fill: "#1e1e28", stroke: "#3a3a4a", sw: 1 },

        // keyboard slab with RGB keys
        {
          t: "poly",
          pts: [[kbBack.l, dy], [kbBack.r, dy], [kbFront.r, dy + kbH], [kbFront.l, dy + kbH]],
          fill: "#15151d",
        },
        ...keyRows,
        // touchpad
        { t: "poly", pts: [[cx - 42, dy + kbH - 3.5], [cx + 42, dy + kbH - 3.5], [cx + 46, dy + kbH], [cx - 46, dy + kbH]], fill: "#22222e" },

        // base: angled ends, vents, front RGB edge
        {
          t: "poly",
          pts: [[x, dy + kbH], [x + w, dy + kbH], [x + w - 8, dy + kbH + 18], [x + 8, dy + kbH + 18]],
          fill: "#101017",
          shadow: c.hasBg ? { dx: 0, dy: 8, blur: 18, color: "#000", opacity: 0.45 } : undefined,
        },
        { t: "path", d: `M${x + 1},${dy + kbH + 0.5}H${x + w - 1}`, stroke: "#55556a", sw: 1 },
        ...vents(x + 24, 1),
        ...vents(x + w - 24, -1),
        { t: "rect", x: cx - 22, y: dy + kbH + 7, w: 44, h: 4, r: 2, fill: "#05050a" },
        ...neon(`M${x + 70},${dy + kbH + 17}H${x + w - 70}`, x + 70, x + w - 70, dy + kbH + 17, 1.8),
      ];
      return o;
    },
  },
  {
    // A modern iPhone: titanium edge, Dynamic Island and home indicator.
    id: "iphone",
    label: "iPhone",
    blurb: "A tall phone with a Dynamic Island. Best for short snippets and stories.",
    category: "device",
    glassScreen: true,
    alwaysBar: true,
    phone: { w: 380, ratio: 2.08 },
    inset: { t: 13, r: 13, b: 13, l: 13 },
    headerH: 58,
    radius: 44,
    titleAlign: "center",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const sx = x + 13, sy = y + 13, sw = w - 26, sh = h - 26;
      const fg = c.hl.dark ? "#ffffff" : "#111111";
      const cx = x + w / 2;
      const o: Op[] = [
        // side buttons (drawn first so the body overlaps them)
        { t: "rect", x: x - 3, y: y + 118, w: 6, h: 30, r: 2, fill: "#3a3c42" },
        { t: "rect", x: x - 3, y: y + 172, w: 6, h: 54, r: 2, fill: "#3a3c42" },
        { t: "rect", x: x - 3, y: y + 236, w: 6, h: 54, r: 2, fill: "#3a3c42" },
        { t: "rect", x: x + w - 3, y: y + 190, w: 6, h: 84, r: 2, fill: "#3a3c42" },
        // body + titanium edge
        {
          t: "rect", x, y, w, h, r: 56, fill: "#0d0d0f", role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 24, blur: 50, color: "#000", opacity: 0.45 } : undefined,
        },
        {
          t: "rect", x: x + 1, y: y + 1, w: w - 2, h: h - 2, r: 55,
          strokeGrad: { x1: x, y1: y, x2: x + w, y2: y + h, stops: [[0, "#c9ccd2"], [0.45, "#6e7178"], [1, "#b5b8bf"]] }, sw: 2.5,
        },
        { t: "rect", x: x + 4.5, y: y + 4.5, w: w - 9, h: h - 9, r: 52, stroke: "#000000", sw: 3 },
        // screen
        { t: "rect", x: sx, y: sy, w: sw, h: sh, r: 44, fill: c.hl.bg, role: "panel" },
        // Dynamic Island
        { t: "rect", x: cx - 54, y: sy + 13, w: 108, h: 31, r: 15.5, fill: "#000000" },
        { t: "circle", cx: cx + 34, cy: sy + 28.5, r: 5.5, fill: "#0b1020" },
        { t: "circle", cx: cx + 34, cy: sy + 28.5, r: 2.2, fill: "#1f2a4a" },
        // home indicator
        { t: "rect", x: cx - 64, y: sy + sh - 14, w: 128, h: 5, r: 2.5, fill: fg, fillOpacity: 0.85 },
      ];
      return o;
    },
  },
  {
    // An Android phone: slim bezels, punch-hole camera and gesture bar.
    id: "android",
    label: "Android",
    blurb: "A tall Android phone with a punch-hole camera. Best for short snippets and stories.",
    category: "device",
    glassScreen: true,
    alwaysBar: true,
    phone: { w: 376, ratio: 2.14 },
    inset: { t: 10, r: 10, b: 10, l: 10 },
    headerH: 46,
    radius: 30,
    titleAlign: "center",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const sx = x + 10, sy = y + 10, sw = w - 20, sh = h - 20;
      const fg = c.hl.dark ? "#ffffff" : "#111111";
      const cx = x + w / 2;
      const o: Op[] = [
        // power + volume on the right
        { t: "rect", x: x + w - 3, y: y + 150, w: 6, h: 44, r: 2, fill: "#2b2e36" },
        { t: "rect", x: x + w - 3, y: y + 220, w: 6, h: 90, r: 2, fill: "#2b2e36" },
        // body
        {
          t: "rect", x, y, w, h, r: 38, fill: "#16181d", role: "body",
          shadow: c.hasBg ? { dx: 0, dy: 24, blur: 50, color: "#000", opacity: 0.45 } : undefined,
        },
        {
          t: "rect", x: x + 1, y: y + 1, w: w - 2, h: h - 2, r: 37,
          strokeGrad: { x1: x, y1: y, x2: x, y2: y + h, stops: [[0, "#5a5f6b"], [0.5, "#2a2d35"], [1, "#4a4f5a"]] }, sw: 2,
        },
        // screen
        { t: "rect", x: sx, y: sy, w: sw, h: sh, r: 30, fill: c.hl.bg, role: "panel" },
        // punch-hole camera
        { t: "circle", cx, cy: sy + 23, r: 8, fill: "#000000" },
        { t: "circle", cx: cx + 1.5, cy: sy + 21.5, r: 2.2, fill: "#1c2540" },
        // gesture bar
        { t: "rect", x: cx - 54, y: sy + sh - 12, w: 108, h: 4, r: 2, fill: fg, fillOpacity: 0.75 },
      ];
      return o;
    },
  },
  {
    // A desk monitor: a hairline bezel, a slim chin with a status light, and a metal stand.
    id: "monitor",
    label: "Monitor",
    blurb: "A slim-bezel desk monitor on a metal stand.",
    category: "device",
    glassScreen: true,
    inset: { t: 9, r: 9, b: 84, l: 9 },
    headerH: 8,
    radius: 12,
    titleAlign: "center",
    leftW: 0,
    rightW: 0,
    barBusy: true,
    ops: ({ x, y, w, h }, c) => {
      const bezelH = h - 60;
      const cx = x + w / 2, by = y + bezelH, foot = y + h - 10;
      const sx = x + 9, sy = y + 9, sw = w - 18, sh = h - 93;
      const o: Op[] = [
        // stand: a flat metal column, shaded across its width, darkest under the screen
        {
          t: "rect", x: cx - 27, y: by - 2, w: 54, h: foot - by + 4, r: 0, fill: "#3a3d47",
          fillGrad: { x1: cx - 27, y1: 0, x2: cx + 27, y2: 0, stops: [[0, "#23252c"], [0.18, "#5d616d"], [0.5, "#444854"], [0.82, "#5d616d"], [1, "#23252c"]] },
        },
        {
          t: "rect", x: cx - 27, y: by - 2, w: 54, h: 20, r: 0, fill: "#000000",
          fillGrad: { x1: 0, y1: by - 2, x2: 0, y2: by + 18, stops: [[0, "rgba(0,0,0,0.7)"], [1, "rgba(0,0,0,0)"]] },
        },
        // base plate
        {
          t: "path",
          d: `M${cx - 78},${foot}H${cx + 78}L${cx + 96},${foot + 5}V${foot + 7}A3,3 0 0 1 ${cx + 93},${foot + 10}H${cx - 93}A3,3 0 0 1 ${cx - 96},${foot + 7}V${foot + 5}Z`,
          fill: "#3a3d47",
          fillGrad: { x1: 0, y1: foot, x2: 0, y2: foot + 10, stops: [[0, "#6d717e"], [0.5, "#4b4f5b"], [0.52, "#33363f"], [1, "#1c1e24"]] },
          shadow: c.hasBg ? { dx: 0, dy: 8, blur: 18, color: "#000", opacity: 0.45 } : undefined,
        },
        // case
        {
          t: "rect", x, y, w, h: bezelH, r: 12, fill: "#121319", role: "body",
          fillGrad: { x1: 0, y1: y, x2: 0, y2: by, stops: [[0, "#1b1d25"], [0.8, "#111218"], [1, "#1d1f28"]] },
          shadow: c.hasBg ? { dx: 0, dy: 22, blur: 52, color: "#000", opacity: 0.44 } : undefined,
        },
        {
          t: "rect", x: x + 0.5, y: y + 0.5, w: w - 1, h: bezelH - 1, r: 11.5, sw: 1,
          strokeGrad: { x1: 0, y1: y, x2: 0, y2: by, stops: [[0, "#7a7f8e"], [0.25, "#3c404c"], [1, "#50545f"]] },
        },
        { t: "rect", x: sx, y: sy, w: sw, h: sh, r: 5, fill: c.hl.bg, role: "panel" },
        ...sheen(sx, sy, sw, sh, 5),
        { t: "rect", x: sx - 0.5, y: sy - 0.5, w: sw + 1, h: sh + 1, r: 5.5, stroke: "#000000", sw: 1, strokeOpacity: 0.6 },
        // status light
        { t: "circle", cx, cy: by - 12, r: 6, fill: GREEN, opacity: 0.16 },
        { t: "circle", cx, cy: by - 12, r: 2.4, fill: GREEN },
      ];
      if (c.title)
        o.push({ t: "text", x: x + w - 20, y: by - 12, text: fit(c, c.title, 10.5, 500, w / 2 - 40, true), size: 10.5, weight: 500, mono: true, fill: "#ffffff", opacity: 0.4, align: "right" });
      return o;
    },
  },
];

/** The order frames appear in, in the gallery and the studio: grouped by style, starting with
 *  the everyday ones and ending with the playful ones. Within a group, the most useful first. */
const FRAME_ORDER: FrameId[] = [
  // clean
  "classic", "clean", "folder", "blueprint",
  // glow
  "glass", "aurora", "cyber",
  // device: real computers and real app windows
  "macbook", "gaming", "iphone", "android", "mac", "monitor", "browser", "window", "tab", "terminal",
  // bold
  "arcade", "brutal", "sticker", "banner", "comic",
  // retro: old-school and paper
  "retro", "bit8", "polaroid", "ticket", "notebook",
];

export const FRAMES: FrameDef[] = FRAME_ORDER.map((id) => ALL_FRAMES.find((f) => f.id === id)!).concat(
  ALL_FRAMES.filter((f) => !FRAME_ORDER.includes(f.id)),
);

export const DEFAULT_FRAME: FrameId = "classic";

/** Whether the frame's top bar is drawn. */
export function hasBar(s: { showWindow: boolean; frame: string }) {
  return s.showWindow || !!frameById(s.frame).alwaysBar;
}

export function frameById(id: string | undefined): FrameDef {
  return FRAMES.find((f) => f.id === id) ?? FRAMES[0];
}

// ---------- painting ----------

export const UI_FONT_STACK = `"Bricolage Grotesque Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
export const PIXEL_FONT_STACK = `"Silkscreen", "JetBrains Mono Variable", monospace`;

export const NO_INSET: Inset = { t: 0, r: 0, b: 0, l: 0 };

export const FRAME_CATEGORIES: { id: FrameCategory; label: string }[] = [
  { id: "clean", label: "Clean" },
  { id: "glow", label: "Glow" },
  { id: "device", label: "Device" },
  { id: "bold", label: "Bold" },
  { id: "retro", label: "Retro" },
];

function hexA(color: string, a: number) {
  if (!color.startsWith("#")) return color;
  let h = color.slice(1);
  if (h.length === 3) h = [...h].map((ch) => ch + ch).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function esc(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function rectPath(x: number, y: number, w: number, h: number, r: Radii) {
  const [tl, tr, br, bl] = typeof r === "number" ? [r, r, r, r] : r;
  return (
    `M${x + tl},${y}H${x + w - tr}` +
    (tr ? `A${tr},${tr} 0 0 1 ${x + w},${y + tr}` : "") +
    `V${y + h - br}` +
    (br ? `A${br},${br} 0 0 1 ${x + w - br},${y + h}` : "") +
    `H${x + bl}` +
    (bl ? `A${bl},${bl} 0 0 1 ${x},${y + h - bl}` : "") +
    `V${y + tl}` +
    (tl ? `A${tl},${tl} 0 0 1 ${x + tl},${y}` : "") +
    "Z"
  );
}

/** Any filled shape as an SVG path string (also used for canvas via Path2D). */
export function shapeD(op: ShapeOp): string {
  if (op.t === "rect") return rectPath(op.x, op.y, op.w, op.h, op.r);
  if (op.t === "poly") return "M" + op.pts.map((p) => p.join(",")).join("L") + "Z";
  return op.d;
}

// ---------- glass ----------

/** Turn on the glass look: see-through body and panels, a light edge, and hard shadows
 *  kept outside the window so they don't show through it. */
export function applyGlass(ops: Op[], amount: number, screenOnly = false): { ops: Op[]; body: string | null } {
  const isShape = (o: Op): o is ShapeOp => o.t === "rect" || o.t === "poly" || o.t === "path";
  const bodyOp = ops.find((o): o is ShapeOp => isShape(o) && o.role === "body");
  if (!bodyOp || amount <= 0) return { ops, body: null };
  const panelOp = screenOnly ? ops.find((o): o is ShapeOp => isShape(o) && o.role === "panel") : undefined;
  if (panelOp) {
    // Glass on the screen only: cut the screen out of the solid case so the background shows
    // through there, blur just that hole, and make only the screen see-through.
    const screen = shapeD(panelOp);
    const keep = 1 - amount;
    const out: Op[] = [];
    for (const o of ops) {
      if (o === bodyOp) out.push({ ...bodyOp, t: "path", d: `${shapeD(bodyOp)} ${screen}`, evenodd: true } as ShapeOp);
      else if (o === panelOp) {
        out.push({ ...o, fillOpacity: (o.fillOpacity ?? 1) * keep });
        out.push({ t: "path", d: screen, stroke: "#ffffff", sw: 1, strokeOpacity: 0.22 });
      } else out.push(o);
    }
    return { ops: out, body: screen };
  }
  const body = shapeD(bodyOp);
  const keep = 1 - amount;
  const out: Op[] = [];
  for (const o of ops) {
    if ((o.t === "rect" || o.t === "poly" || o.t === "path") && (o.role === "body" || o.role === "panel")) {
      out.push({ ...o, fillOpacity: (o.fillOpacity ?? 1) * keep });
      if (o === bodyOp) out.push({ t: "path", d: body, stroke: "#ffffff", sw: 1, strokeOpacity: 0.28 });
    } else out.push(o);
  }
  return { ops: out, body };
}

// ---------- canvas ----------

export type PaintOpts = { monoStack: string; frost?: number; body?: string | null };

function gradient(ctx: CanvasRenderingContext2D, g: Grad) {
  const lg = ctx.createLinearGradient(g.x1, g.y1, g.x2, g.y2);
  g.stops.forEach(([o, c]) => lg.addColorStop(o, c));
  return lg;
}

function strokeStyleFor(ctx: CanvasRenderingContext2D, op: ShapeOp) {
  if (op.strokeGrad) return gradient(ctx, op.strokeGrad);
  return hexA(op.stroke!, op.strokeOpacity ?? 1);
}

/** Canvas shadows ignore the drawing scale, so they'd look different at 1x, 2x and 4x. Multiply shadow
 *  sizes by this: they are tuned for the 2x preview. The SVG uses the same sizes, halved. */
export function shadowScale(ctx: CanvasRenderingContext2D) {
  return Math.abs(ctx.getTransform().a) / 2;
}

const blurSteps: HTMLCanvasElement[] = [];
/** A soft copy of the canvas over itself, for Safari, which has no canvas blur filter: shrink the
 *  picture, average the pixels a few times (cheap at that size), then stretch it back. */
function drawBlurred(ctx: CanvasRenderingContext2D, px: number) {
  const src = ctx.canvas;
  const n = Math.max(0, Math.floor(Math.log2(px / 3)));
  let from: HTMLCanvasElement = src;
  for (let i = 1; i <= Math.max(1, n); i++) {
    const c = (blurSteps[i] ??= document.createElement("canvas"));
    const k = n === 0 ? 1 : 2 ** i;
    c.width = Math.max(1, Math.ceil(src.width / k));
    c.height = Math.max(1, Math.ceil(src.height / k));
    c.getContext("2d")!.drawImage(from, 0, 0, c.width, c.height);
    from = c;
  }
  const g = from.getContext("2d", { willReadFrequently: true })!;
  const { width: w, height: h } = from;
  const img = g.getImageData(0, 0, w, h);
  // three averages in a row are very close to a true blur of this size
  const r = Math.max(1, Math.round((px * w) / src.width));
  for (let pass = 0; pass < 3; pass++) {
    boxBlur(img.data, w, h, 4, w * 4, r);
    boxBlur(img.data, h, w, w * 4, 4, r);
  }
  g.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(from, 0, 0, src.width, src.height);
}

/** Average each pixel with its neighbours along one direction. */
function boxBlur(d: Uint8ClampedArray, len: number, rows: number, step: number, rowStep: number, r: number) {
  const line = new Uint8ClampedArray(len);
  const size = 2 * r + 1;
  for (let y = 0; y < rows; y++)
    for (let ch = 0; ch < 4; ch++) {
      const o = y * rowStep + ch;
      const at = (i: number) => line[i < 0 ? 0 : i >= len ? len - 1 : i];
      for (let i = 0; i < len; i++) line[i] = d[o + i * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < len; i++) {
        d[o + i * step] = sum / size;
        sum += at(i + r + 1) - at(i - r);
      }
    }
}

export function paintOps(ctx: CanvasRenderingContext2D, ops: Op[], opts: PaintOpts) {
  const { monoStack, frost = 0, body = null } = opts;
  for (const op of ops) {
    ctx.save();
    if (op.t === "rect" || op.t === "poly" || op.t === "path") {
      const path = new Path2D(shapeD(op));
      // Glass: hard shadows only outside the window.
      if (body && op.role === "shadow") {
        const out = new Path2D();
        out.rect(-1e5, -1e5, 2e5, 2e5);
        out.addPath(new Path2D(body));
        ctx.clip(out, "evenodd");
      }
      // Glass: frosted blur of whatever is behind the window.
      if (frost > 0 && body && op.role === "body") {
        ctx.save();
        ctx.clip(new Path2D(body));
        const t = ctx.getTransform();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const px = Math.max(1, Math.round(frost * Math.abs(t.a)));
        if (typeof ctx.filter === "string") {
          ctx.filter = `blur(${px}px)`;
          ctx.drawImage(ctx.canvas, 0, 0);
        } else drawBlurred(ctx, px);
        ctx.restore();
      }
      if (op.fill) {
        if (op.shadow) {
          ctx.shadowColor = hexA(op.shadow.color, op.shadow.opacity * (body && op.role === "body" ? 0.7 : 1));
          const k = shadowScale(ctx);
          ctx.shadowBlur = op.shadow.blur * k;
          ctx.shadowOffsetX = op.shadow.dx * k;
          ctx.shadowOffsetY = op.shadow.dy * k;
        }
        ctx.fillStyle = op.fillGrad ? gradient(ctx, op.fillGrad) : hexA(op.fill, op.fillOpacity ?? 1);
        if (op.fillGrad) ctx.globalAlpha = op.fillOpacity ?? 1;
        ctx.fill(path, op.evenodd ? "evenodd" : "nonzero");
        ctx.globalAlpha = 1;
        ctx.shadowColor = "transparent";
      }
      if (op.stroke || op.strokeGrad) {
        ctx.strokeStyle = strokeStyleFor(ctx, op);
        if (op.strokeGrad && op.strokeOpacity !== undefined) ctx.globalAlpha = op.strokeOpacity;
        ctx.lineWidth = op.sw ?? 1;
        ctx.lineJoin = op.t === "path" ? "round" : "miter";
        ctx.lineCap = op.t === "path" ? "round" : "butt";
        if (op.dash) ctx.setLineDash(op.dash);
        ctx.stroke(path);
      }
    } else if (op.t === "circle") {
      ctx.globalAlpha = op.opacity ?? 1;
      ctx.beginPath();
      ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2);
      if (op.fill) {
        ctx.fillStyle = op.fill;
        ctx.fill();
      }
      if (op.stroke) {
        ctx.strokeStyle = op.stroke;
        ctx.lineWidth = op.sw ?? 1;
        ctx.stroke();
      }
    } else if (op.t === "line") {
      ctx.globalAlpha = op.opacity ?? 1;
      ctx.beginPath();
      ctx.moveTo(op.x1, op.y1);
      ctx.lineTo(op.x2, op.y2);
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = op.sw;
      ctx.lineCap = op.round ? "round" : "butt";
      if (op.dash) ctx.setLineDash(op.dash);
      ctx.stroke();
    } else {
      ctx.globalAlpha = op.opacity ?? 1;
      ctx.font = `${op.weight} ${op.size}px ${op.pixel ? PIXEL_FONT_STACK : op.mono ? monoStack : UI_FONT_STACK}`;
      ctx.fillStyle = op.fill;
      ctx.textAlign = op.align;
      ctx.textBaseline = "middle";
      ctx.fillText(op.text, op.x, op.y);
    }
    ctx.restore();
  }
}

// ---------- SVG ----------

export type SvgOpts = { monoStack: string; frost?: number; body?: string | null; bgRef?: string | null };

/** An SVG gradient. See-through colours become stop-opacity, which every SVG app understands. */
function gradSVG(id: string, g: Grad) {
  const stop = ([o, c]: [number, string]) => {
    const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(c);
    return m
      ? `<stop offset="${o}" stop-color="rgb(${m[1]},${m[2]},${m[3]})" stop-opacity="${m[4]}"/>`
      : `<stop offset="${o}" stop-color="${c}"/>`;
  };
  return (
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">` +
    g.stops.map(stop).join("") +
    `</linearGradient>`
  );
}

/** SVG for the frame ops. Filters, gradients, masks and clips are added to `defs`. */
export function opsToSVG(ops: Op[], defs: string[], opts: SvgOpts): string {
  const { monoStack, frost = 0, body = null, bgRef = null } = opts;
  const out: string[] = [];
  let n = 0;
  if (body) {
    defs.push(`<clipPath id="fbody"><path d="${body}"/></clipPath>`);
    defs.push(`<mask id="fout"><rect x="-99999" y="-99999" width="199998" height="199998" fill="#fff"/><path d="${body}" fill="#000"/></mask>`);
  }
  for (const op of ops) {
    if (op.t === "rect" || op.t === "poly" || op.t === "path") {
      if (frost > 0 && body && bgRef && op.role === "body") {
        defs.push(`<filter id="frost" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${frost}"/></filter>`);
        out.push(`<g clip-path="url(#fbody)"><use href="#${bgRef}" filter="url(#frost)"/></g>`);
      }
      let extra = "";
      if (op.shadow && op.fill) {
        const id = `fsh${n++}`;
        const s = op.shadow;
        const op2 = s.opacity * (body && op.role === "body" ? 0.7 : 1);
        defs.push(
          `<filter id="${id}" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="${s.dx / 2}" dy="${s.dy / 2}" stdDeviation="${s.blur / 4}" flood-color="${s.color}" flood-opacity="${op2}"/></filter>`,
        );
        extra += ` filter="url(#${id})"`;
      }
      if (body && op.role === "shadow") extra += ` mask="url(#fout)"`;
      let stroke = "";
      if (op.strokeGrad) {
        const id = `fgr${n++}`;
        defs.push(gradSVG(id, op.strokeGrad));
        stroke = ` stroke="url(#${id})" stroke-width="${op.sw ?? 1}"${op.strokeOpacity !== undefined ? ` stroke-opacity="${op.strokeOpacity}"` : ""}`;
      } else if (op.stroke) {
        stroke = ` stroke="${op.stroke}" stroke-width="${op.sw ?? 1}"${op.strokeOpacity !== undefined ? ` stroke-opacity="${op.strokeOpacity}"` : ""}`;
      }
      if (stroke && op.dash) stroke += ` stroke-dasharray="${op.dash.join(" ")}"`;
      let paint = op.fill;
      if (op.fill && op.fillGrad) {
        const id = `fgr${n++}`;
        defs.push(gradSVG(id, op.fillGrad));
        paint = `url(#${id})`;
      }
      const fill = op.fill
        ? `fill="${paint}"${op.fillOpacity !== undefined ? ` fill-opacity="${op.fillOpacity}"` : ""}${op.evenodd ? ` fill-rule="evenodd"` : ""}`
        : `fill="none"`;
      const cap = op.t === "path" && stroke ? ` stroke-linecap="round" stroke-linejoin="round"` : "";
      out.push(`<path d="${shapeD(op)}" ${fill}${stroke}${cap}${extra}/>`);
    } else if (op.t === "circle") {
      out.push(
        `<circle cx="${op.cx}" cy="${op.cy}" r="${op.r}" fill="${op.fill ?? "none"}"` +
          (op.stroke ? ` stroke="${op.stroke}" stroke-width="${op.sw ?? 1}"` : "") +
          (op.opacity !== undefined ? ` opacity="${op.opacity}"` : "") +
          `/>`,
      );
    } else if (op.t === "line") {
      out.push(
        `<line x1="${op.x1}" y1="${op.y1}" x2="${op.x2}" y2="${op.y2}" stroke="${op.stroke}" stroke-width="${op.sw}" stroke-linecap="${op.round ? "round" : "butt"}"` +
          (op.dash ? ` stroke-dasharray="${op.dash.join(" ")}"` : "") +
          (op.opacity !== undefined ? ` stroke-opacity="${op.opacity}"` : "") +
          `/>`,
      );
    } else {
      const anchor = op.align === "left" ? "start" : op.align === "right" ? "end" : "middle";
      out.push(
        `<text x="${op.x}" y="${op.y}" text-anchor="${anchor}" dominant-baseline="central" font-family='${esc(op.pixel ? PIXEL_FONT_STACK : op.mono ? monoStack : UI_FONT_STACK)}' font-size="${op.size}" font-weight="${op.weight}" fill="${op.fill}"` +
          (op.opacity !== undefined ? ` fill-opacity="${op.opacity}"` : "") +
          `>${esc(op.text)}</text>`,
      );
    }
  }
  return out.join("");
}
