"use client";

import { create } from "zustand";
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { DEFAULT_CODE } from "./options";
import { EMPTY_PROBLEM, type ProblemCard } from "./problem";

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
  | { kind: "image" }
  | { kind: "none" };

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
  /** Codeforces / LeetCode header card */
  problem: ProblemCard;
  /** Code versions for the animation. steps[0] mirrors `code`. */
  steps: string[];
  anim: AnimSettings;
  width: number | "auto";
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
  autoFit: true,
};

type Store = Settings & {
  /** Data URL of an uploaded background image. Not stored in links. */
  bgImage: string | null;
  set: (patch: Partial<Settings>) => void;
  setBgImage: (url: string | null) => void;
  applyStyle: (s: Partial<Style>) => void;
};

export const useStore = create<Store>((set) => ({
  ...DEFAULTS,
  bgImage: null,
  set: (patch) => set(patch),
  setBgImage: (bgImage) => set({ bgImage }),
  applyStyle: (s) => set(s),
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
  const bg = s.background.kind === "image" ? DEFAULTS.background : s.background;
  return compressToEncodedURIComponent(JSON.stringify({ ...pickSettings(s), background: bg }));
}

export function decodeSettings(hash: string): Partial<Settings> | null {
  const m = /(?:^|[#&])s=([^&]+)/.exec(hash);
  if (!m) return null;
  try {
    const json = decompressFromEncodedURIComponent(m[1]);
    if (!json) return null;
    const raw = JSON.parse(json) as Record<string, unknown>;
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
        platform: p.platform === "lc" || p.platform === "other" ? p.platform : "cf",
        code: str(p.code, 24),
        name: str(p.name, 120),
        rating: typeof p.rating === "number" ? Math.max(0, Math.min(4000, Math.round(p.rating))) : 0,
        difficulty: p.difficulty === "Easy" || p.difficulty === "Medium" || p.difficulty === "Hard" ? p.difficulty : "",
        tags: Array.isArray(p.tags) ? p.tags.filter((t) => typeof t === "string").slice(0, 8).map((t) => t.slice(0, 28)) : [],
      };
    }
    if ("watermarkPos" in out && !WATERMARK_POSITIONS.includes(out.watermarkPos as WatermarkPos)) delete out.watermarkPos;
    if (typeof out.watermarkOpacity === "number")
      out.watermarkOpacity = Math.min(1, Math.max(0.1, out.watermarkOpacity as number));
    return out as Partial<Settings>;
  } catch {
    return null;
  }
}

// ---------- presets (localStorage) ----------

export type Preset = { name: string; style: Style };
const PRESET_KEY = "algoframe.presets.v1";

export function loadPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(PRESET_KEY);
    const list = raw ? (JSON.parse(raw) as Preset[]) : [];
    return Array.isArray(list) ? list : [];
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
