// Finds the code blocks in a Markdown file, and writes the file back with a picture in place of each one.

import { guessLang } from "./guess";
import { LANGUAGES, langFromFilename } from "./options";

export type CodeBlock = {
  /** Lines of the file this block covers: first, and one past the last. */
  from: number;
  to: number;
  /** What stands before the fence ("> ", spaces in a list, "- "), and before every line after it. */
  first: string;
  rest: string;
  code: string;
  /** Id from LANGUAGES, or "text". */
  lang: string;
  /** Shown in the title bar: the file name if the block gives one, else the language. */
  title: string;
};

/** GitHub draws these itself, so they stay as they are. */
const DRAWN = ["mermaid", "math", "geojson", "topojson", "stl"];

const ALIASES: Record<string, string> = {
  "c++": "cpp", h: "cpp", python3: "python", py3: "python", node: "javascript", golang: "go", "c#": "csharp",
  shell: "bash", console: "bash", shellsession: "bash", "shell-session": "bash", fish: "bash", jsonc: "json", json5: "json",
  xml: "html", svg: "html", vue: "html", svelte: "html", scss: "css", less: "css", mysql: "sql", postgresql: "sql",
  plsql: "sql", mdx: "markdown",
};

export const SUMMARY = "Show code";
const MAX_CODE = 20000;

function langOf(word: string): string {
  const w = word.toLowerCase();
  return ALIASES[w] ?? LANGUAGES.find((l) => l.id === w || l.exts.includes(w))?.id ?? "text";
}

/** Reads what follows the fence: ```js title="app.js", ```js:src/app.js, ```{.python} */
function readInfo(info: string, code: string): { word: string; lang: string; title: string } {
  const named = /(?:title|filename|file)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s}]+))/i.exec(info);
  let word = /^\{?\.?([^\s{},]*)/.exec(info.trim())?.[1] ?? "";
  let file = named ? (named[1] ?? named[2] ?? named[3] ?? "") : "";
  const colon = word.indexOf(":");
  if (colon > 0) {
    file ||= word.slice(colon + 1);
    word = word.slice(0, colon);
  }
  if (word.includes("=")) word = "";
  const lang = word ? langOf(word) : (langFromFilename(file) ?? guessLang(code));
  return { word: word.toLowerCase(), lang, title: file.slice(0, 80) || (LANGUAGES.find((l) => l.id === lang)?.label ?? word) };
}

/** Tabs become spaces, up to the next stop, like an editor shows them. */
function untab(line: string): string {
  let out = "";
  for (const ch of line) out += ch === "\t" ? " ".repeat(4 - (out.length % 4)) : ch;
  return out;
}

const width = (s: string) => s.length - s.trimStart().length;

/** The line without the quote marks, tabs or indentation of whatever the block sits in. Null once that has ended. */
function inside(line: string, quotes: number, column: number): string | null {
  let s = line;
  for (let i = 0; i < quotes; i++) {
    const m = /^ {0,3}> ?/.exec(s);
    if (!m) return null;
    s = s.slice(m[0].length);
  }
  s = untab(s);
  return s.trim() && width(s) < column ? null : s.slice(Math.min(column, width(s)));
}

export function splitLines(md: string): string[] {
  return md.split(/\r\n|\r|\n/);
}

export function findBlocks(md: string): CodeBlock[] {
  const lines = splitLines(md);
  const out: CodeBlock[] = [];
  let items: number[] = []; // the list items we are in, as the column their text starts at
  let depth = 0; // and the quotes
  let comment = false;
  let last = ""; // the last line with text on it
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (comment) {
      if (line.includes("-->")) comment = false;
      continue;
    }
    const m = /^((?: {0,3}> ?)*)([ \t]*)((?:(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$))*)(.*)$/.exec(line)!;
    const [, quote, space, marker, rest] = m;
    const quotes = quote.split(">").length - 1;
    const start = untab(space).length;
    if (quotes !== depth && (rest || marker)) items = [];
    if (rest || marker) {
      depth = quotes;
      // text further left than an item is no longer part of it
      items = items.filter((c) => c <= start);
    }
    const parent = items[items.length - 1] ?? 0;
    const isCode = start - parent > 3; // indented code: nothing in it counts
    if (marker && !isCode) {
      let col = start;
      for (const part of marker.match(/\S+\s*/g)!) items.push((col += untab(part).length));
    }
    const f = /^(`{3,}|~{3,})(.*)$/.exec(rest);
    if (!f || isCode || (f[1][0] === "`" && f[2].includes("`"))) {
      const open = line.lastIndexOf("<!--");
      if (open >= 0 && !line.includes("-->", open)) comment = true;
      if (rest) last = rest.trim();
      continue;
    }
    const [, fence, info] = f;
    const column = items[items.length - 1] ?? 0;
    const extra = marker ? 0 : start - column; // a fence may stand a little further in than its text
    const body: string[] = [];
    let end = lines.length;
    for (let j = i + 1; j < lines.length; j++) {
      const s = inside(lines[j], quotes, column);
      if (s === null) {
        end = j;
        break;
      }
      const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(s);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) {
        end = j + 1;
        break;
      }
      body.push(s.slice(Math.min(extra, width(s))));
    }
    const code = body.join("\n").replace(/^(?:[ ]*\n)+|\s+$/g, "");
    const { word, lang, title } = readInfo(info, code);
    // Blocks under one of our own pictures are left alone, so a file can go through twice.
    const ours = last === `<summary>${SUMMARY}</summary>`;
    if (code && code.length <= MAX_CODE && !DRAWN.includes(word) && !ours)
      out.push({ from: i, to: end, first: quote + space + marker, rest: quote + space + marker.replace(/\S/g, " "), code, lang, title });
    last = "";
    i = end - 1;
  }
  return out;
}

/** `code` adds the code in a dropdown under the picture. */
export type Picture = { path: string; width: number; code: boolean };
/** What a screen reader says, and what shows if the picture can't load. */
export function altText(b: CodeBlock): string {
  const start = b.code.split("\n").find((l) => l.trim())!.trim();
  const what = b.title ? `${b.title} code` : "Code";
  return `${what}: ${start.length > 80 ? `${start.slice(0, 77)}...` : start}`;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeMd = (s: string) => s.replace(/[\\`*_{}[\]<>()#!|~$]/g, "\\$&");

/**
 * The same file with pictures in place of the blocks. `pictures[i]` is for `blocks[i]`; null keeps the code.
 * The dropdown with the code is HTML, which not every site allows, so without it the picture is a plain Markdown image.
 */
export function writeMarkdown(md: string, blocks: CodeBlock[], pictures: (Picture | null)[]): string {
  const lines = splitLines(md);
  const out: string[] = [];
  let at = 0;
  blocks.forEach((b, i) => {
    const p = pictures[i];
    if (!p) return;
    out.push(...lines.slice(at, b.from));
    at = b.to;
    const add = (s: string) => out.push(s ? b.rest + s : b.rest.trimEnd());
    // A picture right under a line of text would join that paragraph.
    if (!/\S\s+$/.test(b.first.replace(/>/g, "")) && lines[b.from - 1]?.replace(/^(?: {0,3}> ?)*/, "").trim()) add("");
    out.push(b.first + (p.code ? `<img src="${p.path}" alt="${escapeHtml(altText(b))}" width="${p.width}" />` : `![${escapeMd(altText(b))}](${p.path})`));
    if (p.code) {
      const block = lines.slice(b.from, b.to);
      const fence = /(`{3,}|~{3,})/.exec(block[0].slice(b.first.length))![1];
      add("");
      add("<details>");
      add(`<summary>${SUMMARY}</summary>`);
      add("");
      out.push(b.rest + block[0].slice(b.first.length), ...block.slice(1));
      // the last block of a file may be missing its closing fence
      if (block.length < 2 || !block[block.length - 1].trimEnd().endsWith(fence)) add(fence);
      add("");
      add("</details>");
    }
    if (lines[at]?.replace(/^(?: {0,3}> ?)*/, "").trim()) add("");
  });
  out.push(...lines.slice(at));
  return out.join(md.includes("\r\n") ? "\r\n" : "\n");
}
