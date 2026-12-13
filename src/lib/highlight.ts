"use client";

import type { HighlighterGeneric, BundledLanguage, BundledTheme } from "shiki";

export type Token = { content: string; color?: string; fontStyle?: number };
export type Highlighted = { lines: Token[][]; bg: string; fg: string; dark: boolean };

let hlPromise: Promise<HighlighterGeneric<BundledLanguage, BundledTheme>> | null = null;

/** One shared highlighter. Themes and languages load on first use. */
function getHighlighter() {
  if (!hlPromise) {
    hlPromise = (async () => {
      const { createHighlighter, createJavaScriptRegexEngine } = await import("shiki");
      return createHighlighter({
        themes: [],
        langs: [],
        engine: createJavaScriptRegexEngine(),
      });
    })();
  }
  return hlPromise;
}

/**
 * Our own black-and-white themes. With no colour to tell things apart, they use
 * shades of grey plus bold keywords and italic comments.
 */
function mono(name: string, dark: boolean) {
  const [bg, fg, comment, keyword, str, num, type, punct] = dark
    ? ["#000000", "#f5f5f5", "#6e6e6e", "#ffffff", "#b5b5b5", "#dcdcdc", "#e8e8e8", "#8c8c8c"]
    : ["#ffffff", "#111111", "#8f8f8f", "#000000", "#4d4d4d", "#262626", "#1a1a1a", "#7a7a7a"];
  return {
    name,
    type: dark ? "dark" : "light",
    colors: { "editor.background": bg, "editor.foreground": fg },
    tokenColors: [
      { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: comment, fontStyle: "italic" } },
      { scope: ["keyword", "storage", "keyword.control", "storage.modifier", "keyword.other.using", "meta.preprocessor", "keyword.control.directive"], settings: { foreground: keyword, fontStyle: "bold" } },
      { scope: ["string", "string.quoted", "punctuation.definition.string", "constant.character"], settings: { foreground: str } },
      { scope: ["constant.numeric", "constant.language"], settings: { foreground: num } },
      { scope: ["entity.name.type", "support.type", "storage.type", "entity.name.class", "entity.name.namespace"], settings: { foreground: type, fontStyle: "bold" } },
      { scope: ["entity.name.function", "support.function", "meta.function-call"], settings: { foreground: fg } },
      { scope: ["keyword.operator", "punctuation"], settings: { foreground: punct } },
      { scope: ["variable", "variable.other"], settings: { foreground: fg } },
    ],
  };
}
const CUSTOM: Record<string, ReturnType<typeof mono>> = {
  "mono-dark": mono("mono-dark", true),
  "mono-light": mono("mono-light", false),
};

export async function highlight(code: string, lang: string, theme: string): Promise<Highlighted> {
  const hl = await getHighlighter();
  if (!hl.getLoadedThemes().includes(theme)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await hl.loadTheme((CUSTOM[theme] as any) ?? (theme as BundledTheme));
  }
  let useLang = lang;
  try {
    if (!hl.getLoadedLanguages().includes(lang)) await hl.loadLanguage(lang as BundledLanguage);
  } catch {
    useLang = "text";
  }
  const src = code.replace(/\t/g, "    ").replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const r = hl.codeToTokens(src, { lang: useLang as BundledLanguage, theme: theme as BundledTheme });
  const bg = r.bg ?? "#1e1e1e";
  const fg = r.fg ?? "#d4d4d4";
  return {
    lines: r.tokens.map((line) => line.map((t) => ({ content: t.content, color: t.color, fontStyle: t.fontStyle }))),
    bg,
    fg,
    dark: luminance(bg) < 0.5,
  };
}

function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (/^[0-9a-f]{3,4}$/i.test(h)) h = [...h.slice(0, 3)].map((c) => c + c).join(""); // #fff → ffffff
  const m = /^([0-9a-f]{6})/i.exec(h);
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
