"use client";

import { isScene, RETIRED_SCENES, type SceneId } from "./scenes";
import { create } from "zustand";
import { DEFAULT_FRAME, FRAMES, type FrameId } from "./frames";
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { isWallpaper, type WallpaperId } from "./wallpapers";
import { DEFAULT_CODE, FONTS, LANGUAGES, POST_SIZES, THEMES, type PostSize } from "./options";
import { EMPTY_PROBLEM, PLATFORMS, type ProblemCard } from "./problem";

export type WatermarkPos = "tl" | "tc" | "tr" | "bl" | "bc" | "br";
export const WATERMARK_POSITIONS: WatermarkPos[] = ["tl", "tc", "tr", "bl", "bc", "br"];

export type AnimSettings = {
  /** Open by typing out the first step */
  typing: boolean;
  /** Typing speed, characters per second */
  speed: number;
  /** Seconds to hold on each step */
  hold: number;
  /** Seconds for each morph between steps */
  morph: number;
};

export const ANIM_DEFAULTS: AnimSettings = { typing: true, speed: 60, hold: 1.6, morph: 0.9 };

/** A highlighted range of lines, with an optional note shown beside the code. */
export type Highlight = { lines: string; note: string; color: string };
export const HIGHLIGHT_COLORS = ["#3ee68a", "#ff9a3c", "#8f6dff", "#59c9ff", "#ff5c7a"];

export type Background =
  | { kind: "gradient"; id: string }
  | { kind: "solid"; color: string }
  | { kind: "wallpaper"; id: WallpaperId }
  | { kind: "scene"; id: SceneId }
  | { kind: "none" };

/** Any saved background that isn't valid any more (old uploaded images, unknown ids) becomes the default. */
export function cleanBackground(b: unknown): Background {
  const x = b as Record<string, unknown> | null;
  if (x && x.kind === "gradient" && typeof x.id === "string") return { kind: "gradient", id: x.id };
  if (x && x.kind === "solid" && typeof x.color === "string" && /^#[0-9a-f]{3,8}$/i.test(x.color)) return { kind: "solid", color: x.color };
  if (x && x.kind === "wallpaper" && isWallpaper(x.id)) return { kind: "wallpaper", id: x.id };
  if (x && x.kind === "scene" && isScene(x.id)) return { kind: "scene", id: x.id };
  if (x && x.kind === "scene" && typeof x.id === "string" && RETIRED_SCENES[x.id]) return { kind: "scene", id: RETIRED_SCENES[x.id] };
  if (x && x.kind === "none") return { kind: "none" };
  return { kind: "gradient", id: "aurora" };
}

/** Everything that defines how an image looks. Saved in share links. */
export type Settings = {
  code: string;
  filename: string;
  lang: string;
  autoLang: boolean;
  theme: string;
  font: string;
  fontSize: number;
  padding: number;
  background: Background;
  showWindow: boolean;
  /** Window frame design (see frames.ts) */
  frame: FrameId;
  /** Glass effect on the window: 0 = off, up to 90 = how see-through */
  glass: number;
  /** Scene backgrounds move (preview, GIF, video). */
  liveBg: boolean;
  lineNumbers: boolean;
  watermark: string;
  /** t/b = top/bottom, l/c/r = left/centre/right */
  watermarkPos: WatermarkPos;
  /** 0.1 – 1 */
  watermarkOpacity: number;
  /** Still image, or an animation made of steps */
  mode: "image" | "animate";
  /** Highlighted line ranges with optional notes (image mode) */
  highlights: Highlight[];
  /** Fade every line that isn't highlighted */
  dimOthers: boolean;
  /** Problem header card (Codeforces, LeetCode, AtCoder, CodeChef) */
  problem: ProblemCard;
  /** Code versions for the animation. steps[0] mirrors `code`. */
  steps: string[];
  anim: AnimSettings;
  width: number | "auto";
  /** Canvas shape for posting (see POST_SIZES) */
  size: PostSize;
  autoFit: boolean;
};

/** The look-only subset saved in presets (no code or filename). */
export type Style = Omit<Settings, "code" | "filename" | "lang" | "autoLang" | "mode" | "steps" | "problem" | "highlights">;

export const DEFAULTS: Settings = {
  code: DEFAULT_CODE,
  filename: "solution.cpp",
  lang: "cpp",
  autoLang: true,
  theme: "tokyo-night",
  font: "jetbrains",
  fontSize: 15,
  padding: 48,
  background: { kind: "gradient", id: "aurora" },
  showWindow: true,
  frame: DEFAULT_FRAME,
  glass: 0,
  liveBg: true,
  lineNumbers: true,
  watermark: "",
  watermarkPos: "br",
  watermarkOpacity: 0.8,
  mode: "image",
  highlights: [],
  dimOthers: true,
  problem: EMPTY_PROBLEM,
  steps: [],
  anim: ANIM_DEFAULTS,
  width: "auto",
  size: "auto",
  autoFit: true,
};

type Store = Settings & {
  set: (patch: Partial<Settings>) => void;
  applyStyle: (s: Partial<Style>) => void;
};

export const useStore = create<Store>((set) => ({
  ...DEFAULTS,
  set: (patch) => set(patch),
  // A preset changes the look. What moves stays as the Live and Animate buttons say.
  applyStyle: (s) => {
    const { liveBg: _l, anim: _a, ...look } = sanitize(s);
    set(look);
  },
}));

export function pickSettings(s: Settings): Settings {
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(DEFAULTS)) out[k] = (s as Record<string, unknown>)[k];
  return out as Settings;
}

export function pickStyle(s: Settings): Style {
  const { code: _c, filename: _f, lang: _l, autoLang: _a, mode: _m, steps: _s, problem: _p, highlights: _h, ...style } =
    pickSettings(s);
  return style;
}

// ---------- share links ----------

export function encodeSettings(s: Settings): string {
  return compressToEncodedURIComponent(JSON.stringify(pickSettings(s)));
}

export function decodeSettings(hash: string): Partial<Settings> | null {
  const m = /(?:^|[#&])s=([^&]+)/.exec(hash);
  if (!m) return null;
  try {
    const json = decompressFromEncodedURIComponent(m[1]);
    if (!json) return null;
    return sanitize(JSON.parse(json));
  } catch {
    return null;
  }
}

/** Backgrounds that can move in Live. */
export const canMove = (b: Background) => b.kind === "scene" || b.kind === "wallpaper";

/** The Live and Animate buttons, worked out from the settings. Both off is a still image. */
export function motionOf(s: Settings): { live: boolean; typing: boolean } {
  const on = s.mode === "animate";
  return { live: on && s.liveBg && canMove(s.background), typing: on && s.anim.typing };
}

/** The settings that turn Live and Animate on or off. */
export function motionPatch(s: Settings, live: boolean, typing: boolean): Partial<Settings> {
  const was = motionOf(s).typing;
  // With still code the hold is the whole video, so it needs a longer one than after typing.
  const hold = typing ? (was ? s.anim.hold : ANIM_DEFAULTS.hold) : [3, 5, 8, 10].includes(s.anim.hold) ? s.anim.hold : 5;
  return { mode: live || typing ? "animate" : "image", liveBg: live, anim: { ...s.anim, typing, hold } };
}

/** Keeps only valid settings from a share link or a saved preset; anything unknown is dropped. */
export function sanitize(input: unknown): Partial<Settings> {
  if (!input || typeof input !== "object") return {};
  {
    const raw = input as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(DEFAULTS)) {
      if (k in raw && typeof raw[k] === typeof (DEFAULTS as Record<string, unknown>)[k]) out[k] = raw[k];
      else if (k === "width" && (raw[k] === "auto" || typeof raw[k] === "number")) out[k] = raw[k];
    }
    if ("steps" in out && !(Array.isArray(out.steps) && (out.steps as unknown[]).every((x) => typeof x === "string")))
      delete out.steps;
    if (Array.isArray(out.steps)) out.steps = (out.steps as string[]).slice(0, 12);
    // Old links may still say mode "diff" (that feature was removed): open them as a still image.
    if ("mode" in out && !["image", "animate"].includes(out.mode as string)) delete out.mode;
    delete (out as Record<string, unknown>).diffStyle;
    if ("highlights" in out) {
      const list = Array.isArray(out.highlights) ? (out.highlights as Partial<Highlight>[]) : [];
      out.highlights = list
        .filter((h) => h && typeof h.lines === "string")
        .slice(0, 6)
        .map((h) => ({
          lines: String(h.lines).slice(0, 40),
          note: typeof h.note === "string" ? h.note.slice(0, 160) : "",
          color: typeof h.color === "string" && /^#[0-9a-f]{6}$/i.test(h.color) ? h.color : HIGHLIGHT_COLORS[0],
        }));
    }
    if ("anim" in out) {
      const a = out.anim as Partial<AnimSettings>;
      const ok = a && typeof a === "object";
      out.anim = {
        typing: ok && typeof a.typing === "boolean" ? a.typing : ANIM_DEFAULTS.typing,
        speed: ok && typeof a.speed === "number" ? Math.min(400, Math.max(5, a.speed)) : ANIM_DEFAULTS.speed,
        hold: ok && typeof a.hold === "number" ? Math.min(10, Math.max(0.2, a.hold)) : ANIM_DEFAULTS.hold,
        morph: ok && typeof a.morph === "number" ? Math.min(5, Math.max(0.2, a.morph)) : ANIM_DEFAULTS.morph,
      };
    }
    if ("problem" in out) {
      const p = (out.problem ?? {}) as Partial<ProblemCard>;
      const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
      out.problem = {
        enabled: p.enabled === true,
        url: str(p.url, 300),
        platform: p.platform && PLATFORMS.includes(p.platform) ? p.platform : "cf",
        code: str(p.code, 24),
        name: str(p.name, 120),
        rating: typeof p.rating === "number" ? Math.max(0, Math.min(4000, Math.round(p.rating))) : 0,
        difficulty: p.difficulty === "Easy" || p.difficulty === "Medium" || p.difficulty === "Hard" ? p.difficulty : "",
        tags: Array.isArray(p.tags) ? p.tags.filter((t) => typeof t === "string").slice(0, 8).map((t) => t.slice(0, 28)) : [],
      };
    }
    // Unknown names (an old or edited link) fall back to the defaults instead of breaking the page.
    if ("theme" in out && !THEMES.some((t) => t.id === out.theme)) delete out.theme;
    if ("font" in out && !FONTS.some((f) => f.id === out.font)) delete out.font;
    if ("lang" in out && !LANGUAGES.some((l) => l.id === out.lang)) delete out.lang;
    const clamp = (v: unknown, lo: number, hi: number, d: number) =>
      typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
    if ("fontSize" in out) out.fontSize = clamp(out.fontSize, 10, 24, DEFAULTS.fontSize);
    if ("padding" in out) out.padding = clamp(out.padding, 0, 128, DEFAULTS.padding);
    if (typeof out.width === "number") out.width = clamp(out.width, 320, 2000, 860);
    if (typeof out.code === "string") out.code = out.code.slice(0, 20000);
    if (typeof out.filename === "string") out.filename = out.filename.slice(0, 80);
    if (typeof out.watermark === "string") out.watermark = out.watermark.slice(0, 60);
    if (Array.isArray(out.steps)) out.steps = (out.steps as string[]).map((x) => x.slice(0, 20000));
    if ("background" in out) out.background = cleanBackground(out.background);
    if ("size" in out && !POST_SIZES.some((p) => p.id === out.size)) delete out.size;
    if ("frame" in out && !FRAMES.some((f) => f.id === out.frame)) delete out.frame;
    if ("glass" in out) out.glass = Math.round(clamp(out.glass, 0, 90, 0));
    if ("watermarkPos" in out && !WATERMARK_POSITIONS.includes(out.watermarkPos as WatermarkPos)) delete out.watermarkPos;
    if (typeof out.watermarkOpacity === "number")
      out.watermarkOpacity = Math.min(1, Math.max(0.1, out.watermarkOpacity as number));
    return out as Partial<Settings>;
  }
}

// ---------- auto-save (localStorage) ----------

const SESSION_KEY = "algoframe.session.v1";

/** What was open in the studio last time, or null. */
export function loadSession(): Partial<Settings> | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveSession(json: string) {
  try {
    localStorage.setItem(SESSION_KEY, json);
  } catch {
    // storage is full or blocked: the studio works the same, it just won't remember
  }
}

// ---------- presets (localStorage) ----------

export type Preset = { name: string; style: Style };
const PRESET_KEY = "algoframe.presets.v1";

export function loadPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(PRESET_KEY);
    const list = raw ? (JSON.parse(raw) as Preset[]) : [];
    // Skip damaged entries instead of breaking the panel.
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === "string" && p.style && typeof p.style === "object") : [];
  } catch {
    return [];
  }
}

export function savePresets(list: Preset[]): boolean {
  try {
    localStorage.setItem(PRESET_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
