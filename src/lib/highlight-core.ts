import type { HighlighterCore } from "shiki/core";
import { classify, type Piece, type Word } from "./syntax";
import { THEME_COLORS, type Theme } from "./themes";

export type Token = { content: string; color?: string; fontStyle?: number };
export type Highlighted = { lines: Token[][]; bg: string; fg: string; dark: boolean };

// Only the languages AlgoFrame offers. Importing "shiki" itself pulls in all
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
let hlPromise: Promise<HighlighterCore> | null = null;

/** One shared highlighter. Languages load on first use. */
function getHighlighter() {
  if (!hlPromise) {
    hlPromise = (async () => {
      const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
        import("shiki/core"),
        import("shiki/engine/javascript"),
      ]);
      return createHighlighterCore({ themes: [{ name: "algoframe", type: "dark", settings: [] }], langs: [], engine: createJavaScriptRegexEngine() });
    })();
  }
  return hlPromise;
}

/** Highlight on whatever thread calls it (the background worker, or the page as a fallback). */
export async function highlightNow(code: string, lang: string, theme: string): Promise<Highlighted> {
  const hl = await getHighlighter();
  const look = THEME_COLORS[theme] ?? THEME_COLORS["tokyo-night"];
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
    theme: "algoframe",
    includeExplanation: "scopeName",
    // By default a line that takes over 0.5s is left half-coloured. The first line after opening the
    // page can take that long on a slow computer, while the grammar warms up. This runs in a
    // background worker, so it's fine to let it finish (0 = no limit).
    tokenizeTimeLimit: 0,
  });
  const lines = r.tokens.map((line) =>
    line.flatMap((t): Piece[] => t.explanation?.map((e) => ({ text: e.content, scopes: e.scopes.map((x) => x.scopeName) })) ?? [{ text: t.content, scopes: [] }]),
  );
  return {
    lines: classify(lines, useLang).map((line) => paint(line, look)),
    bg: look.bg,
    fg: look.fg,
    dark: look.dark,
  };
}

const ITALIC = 1, BOLD = 2;

/** Gives every word its colour and style, joining neighbours that look the same. */
function paint(line: Word[], look: Theme): Token[] {
  const out: Token[] = [];
  for (const w of line) {
    let style = w.style ?? 0;
    if (w.role === "comment") style |= ITALIC;
    if (w.role === "keyword" && look.keywords !== "plain") style |= look.keywords === "italic" ? ITALIC : BOLD;
    if (w.role === "param" && look.keywords === "italic") style |= ITALIC;
    if (w.def) style |= BOLD; // the name stands out where it's defined
    const color = look.colors[w.role];
    const last = out[out.length - 1];
    if (last && (!w.text.trim() || (last.color === color && last.fontStyle === style))) last.content += w.text;
    else out.push({ content: w.text, color, fontStyle: style });
  }
  return out;
}
