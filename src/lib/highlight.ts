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

export async function highlight(code: string, lang: string, theme: string): Promise<Highlighted> {
  const hl = await getHighlighter();
  if (!hl.getLoadedThemes().includes(theme)) await hl.loadTheme(theme as BundledTheme);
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
