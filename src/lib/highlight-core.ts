import type { HighlighterCore } from "shiki/core";

export type Token = { content: string; color?: string; fontStyle?: number };
export type Highlighted = { lines: Token[][]; bg: string; fg: string; dark: boolean };

// Only the languages and themes AlgoFrame offers. Importing "shiki" itself pulls in all
// ~700 grammars, which makes the dev server compile them all and start very slowly.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loader = () => Promise<{ default: any }>;
const LANG_LOADERS: Record<string, Loader> = {
  cpp: () => import("shiki/dist/langs/cpp.mjs"),
  c: () => import("shiki/dist/langs/c.mjs"),
  python: () => import("shiki/dist/langs/python.mjs"),
  java: () => import("shiki/dist/langs/java.mjs"),
  javascript: () => import("shiki/dist/langs/javascript.mjs"),
  typescript: () => import("shiki/dist/langs/typescript.mjs"),
  jsx: () => import("shiki/dist/langs/jsx.mjs"),
  tsx: () => import("shiki/dist/langs/tsx.mjs"),
  rust: () => import("shiki/dist/langs/rust.mjs"),
  go: () => import("shiki/dist/langs/go.mjs"),
  kotlin: () => import("shiki/dist/langs/kotlin.mjs"),
  csharp: () => import("shiki/dist/langs/csharp.mjs"),
  scala: () => import("shiki/dist/langs/scala.mjs"),
  haskell: () => import("shiki/dist/langs/haskell.mjs"),
  swift: () => import("shiki/dist/langs/swift.mjs"),
  ruby: () => import("shiki/dist/langs/ruby.mjs"),
  php: () => import("shiki/dist/langs/php.mjs"),
  sql: () => import("shiki/dist/langs/sql.mjs"),
  html: () => import("shiki/dist/langs/html.mjs"),
  css: () => import("shiki/dist/langs/css.mjs"),
  json: () => import("shiki/dist/langs/json.mjs"),
  yaml: () => import("shiki/dist/langs/yaml.mjs"),
  markdown: () => import("shiki/dist/langs/markdown.mjs"),
  bash: () => import("shiki/dist/langs/bash.mjs"),
};
const THEME_LOADERS: Record<string, Loader> = {
  "tokyo-night": () => import("shiki/dist/themes/tokyo-night.mjs"),
  dracula: () => import("shiki/dist/themes/dracula.mjs"),
  "one-dark-pro": () => import("shiki/dist/themes/one-dark-pro.mjs"),
  "github-dark": () => import("shiki/dist/themes/github-dark.mjs"),
  "github-light": () => import("shiki/dist/themes/github-light.mjs"),
  "synthwave-84": () => import("shiki/dist/themes/synthwave-84.mjs"),
  "night-owl": () => import("shiki/dist/themes/night-owl.mjs"),
  nord: () => import("shiki/dist/themes/nord.mjs"),
  "catppuccin-mocha": () => import("shiki/dist/themes/catppuccin-mocha.mjs"),
  "catppuccin-latte": () => import("shiki/dist/themes/catppuccin-latte.mjs"),
  monokai: () => import("shiki/dist/themes/monokai.mjs"),
  "material-theme-ocean": () => import("shiki/dist/themes/material-theme-ocean.mjs"),
  "rose-pine": () => import("shiki/dist/themes/rose-pine.mjs"),
  "rose-pine-dawn": () => import("shiki/dist/themes/rose-pine-dawn.mjs"),
  "vitesse-dark": () => import("shiki/dist/themes/vitesse-dark.mjs"),
  "vitesse-light": () => import("shiki/dist/themes/vitesse-light.mjs"),
  "ayu-dark": () => import("shiki/dist/themes/ayu-dark.mjs"),
  "everforest-dark": () => import("shiki/dist/themes/everforest-dark.mjs"),
  "gruvbox-dark-medium": () => import("shiki/dist/themes/gruvbox-dark-medium.mjs"),
  "kanagawa-wave": () => import("shiki/dist/themes/kanagawa-wave.mjs"),
  poimandres: () => import("shiki/dist/themes/poimandres.mjs"),
  "solarized-dark": () => import("shiki/dist/themes/solarized-dark.mjs"),
  "solarized-light": () => import("shiki/dist/themes/solarized-light.mjs"),
  "min-dark": () => import("shiki/dist/themes/min-dark.mjs"),
};

let hlPromise: Promise<HighlighterCore> | null = null;

/** One shared highlighter. Themes and languages load on first use. */
function getHighlighter() {
  if (!hlPromise) {
    hlPromise = (async () => {
      const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
        import("shiki/core"),
        import("shiki/engine/javascript"),
      ]);
      return createHighlighterCore({ themes: [], langs: [], engine: createJavaScriptRegexEngine() });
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

/** Highlight on whatever thread calls it (the background worker, or the page as a fallback). */
export async function highlightNow(code: string, lang: string, theme: string): Promise<Highlighted> {
  const hl = await getHighlighter();
  if (!hl.getLoadedThemes().includes(theme)) {
    const custom = CUSTOM[theme];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (custom) await hl.loadTheme(custom as any);
    else if (THEME_LOADERS[theme]) await hl.loadTheme((await THEME_LOADERS[theme]()).default);
  }
  if (!hl.getLoadedThemes().includes(theme)) theme = hl.getLoadedThemes()[0] ?? "tokyo-night";
  if (!hl.getLoadedThemes().length) await hl.loadTheme((await THEME_LOADERS["tokyo-night"]()).default);
  let useLang = lang;
  try {
    if (!hl.getLoadedLanguages().includes(lang)) {
      if (!LANG_LOADERS[lang]) throw new Error("unknown language");
      await hl.loadLanguage((await LANG_LOADERS[lang]()).default);
    }
  } catch {
    useLang = "text";
  }
  const src = code.replace(/\t/g, "    ").replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const r = hl.codeToTokens(src, {
    lang: useLang,
    theme,
    // By default a line that takes over 0.5s is left half-coloured. The first line after opening the
    // page can take that long on a slow computer, while the grammar warms up. This runs in a
    // background worker, so it's fine to let it finish (0 = no limit).
    tokenizeTimeLimit: 0,
  });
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
