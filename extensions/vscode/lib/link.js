// Builds the AlgoFrame link. The code sits after the "#", which browsers never send to a server.
const LZString = require("./lz-string.min.js");

const SITE = "https://algoframe.pranshumg.dev";
const STUDIO = `${SITE}/studio`;
/** The studio keeps at most this many characters. */
const MAX_CODE = 20000;
/** A whole Markdown file can be longer, but it still has to fit in a link. */
const MAX_MARKDOWN = 300000;

/** VS Code language id -> [AlgoFrame language, file extension] */
const LANGUAGES = {
  cpp: ["cpp", "cpp"],
  "cuda-cpp": ["cpp", "cpp"],
  c: ["c", "c"],
  python: ["python", "py"],
  java: ["java", "java"],
  javascript: ["javascript", "js"],
  typescript: ["typescript", "ts"],
  javascriptreact: ["jsx", "jsx"],
  typescriptreact: ["tsx", "tsx"],
  rust: ["rust", "rs"],
  go: ["go", "go"],
  kotlin: ["kotlin", "kt"],
  csharp: ["csharp", "cs"],
  scala: ["scala", "scala"],
  haskell: ["haskell", "hs"],
  swift: ["swift", "swift"],
  ruby: ["ruby", "rb"],
  php: ["php", "php"],
  sql: ["sql", "sql"],
  html: ["html", "html"],
  css: ["css", "css"],
  json: ["json", "json"],
  jsonc: ["json", "json"],
  yaml: ["yaml", "yml"],
  markdown: ["markdown", "md"],
  shellscript: ["bash", "sh"],
};

/** Tabs to spaces, shared indentation removed, blank lines trimmed from both ends. */
function tidy(text, tabSize) {
  const lines = text.split(/\r\n|\r|\n/).map((line) => {
    const indent = /^[ \t]*/.exec(line)[0];
    let width = 0;
    for (const ch of indent) width += ch === "\t" ? tabSize - (width % tabSize) : 1;
    return (" ".repeat(width) + line.slice(indent.length)).trimEnd();
  });
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  const shared = Math.min(...lines.filter(Boolean).map((l) => l.length - l.trimStart().length));
  return lines.map((l) => l.slice(shared)).join("\n");
}

/** The file's own name, or solution.<ext> for a file that isn't saved yet. */
function fileNameFor(document) {
  if (!document.isUntitled) return document.fileName.split(/[\\/]/).pop().slice(0, 80);
  const known = LANGUAGES[document.languageId];
  return known ? `solution.${known[1]}` : "solution";
}

function studioLink({ code, languageId, filename }) {
  const known = LANGUAGES[languageId];
  const settings = { code, filename, ...(known ? { lang: known[0], autoLang: false } : {}) };
  return `${STUDIO}#s=${LZString.compressToEncodedURIComponent(JSON.stringify(settings))}`;
}

const isMarkdown = (document) => ["markdown", "mdx"].includes(document.languageId) || /\.(md|markdown|mdx)$/i.test(document.fileName);

/** The code blocks of a Markdown file, as the lines of their two fences. */
function findFences(lines) {
  const blocks = [];
  let open = null;
  lines.forEach((line, i) => {
    const m = /^(?:[ \t>]|[-*+][ \t]|\d{1,9}[.)][ \t])*(`{3,}|~{3,})(.*)$/.exec(line);
    if (!m) return;
    const [, fence, after] = m;
    if (!open) {
      if (fence[0] === "~" || !after.includes("`")) open = { from: i, fence };
    } else if (fence[0] === open.fence[0] && fence.length >= open.fence.length && !after.trim()) {
      blocks.push({ from: open.from, to: i });
      open = null;
    }
  });
  if (open) blocks.push({ from: open.from, to: lines.length - 1 }); // the last fence is missing
  return blocks;
}

/**
 * What to send to the Markdown page for these selections: whole lines, without blocks that are only half
 * selected. Null if there's no full code block in them, so it's just code or text for the studio.
 */
function markdownPart(text, selections) {
  const lines = text.split(/\r\n|\r|\n/);
  const blocks = findFences(lines);
  let full = 0;
  const parts = [];
  for (const { start, end } of selections) {
    let first = start.line;
    let last = end.character === 0 && end.line > first ? end.line - 1 : end.line;
    // a fence with only some of its characters selected doesn't count
    if (blocks.some((b) => b.from === first) && lines[first].slice(0, start.character).trim()) first++;
    if (last === end.line && blocks.some((b) => b.to === last) && lines[last].slice(end.character).trim()) last--;
    let inside = false;
    for (const b of blocks) {
      if (first <= b.from && last >= b.to) full++;
      else if (first > b.from && last < b.to) inside = true;
      else if (first > b.from && first <= b.to) first = b.to + 1;
      else if (last >= b.from && last < b.to) last = b.from - 1;
    }
    if (!inside && first <= last) parts.push(lines.slice(first, last + 1));
  }
  if (!full) return null;
  const all = parts.flat();
  const part = all.join("\n");
  // from inside a list: without the indentation it had there
  return all.every((l) => !l.trim() || /^[ \t]/.test(l)) ? tidy(part, 4) : part;
}

/** Opens Markdown on the Markdown page, with every code block framed. */
function markdownLink(document, text = document.getText()) {
  const name = document.isUntitled ? "README.md" : fileNameFor(document);
  return `${SITE}/markdown#m=${LZString.compressToEncodedURIComponent(JSON.stringify({ name, text }))}`;
}

module.exports = { MAX_CODE, MAX_MARKDOWN, STUDIO, tidy, fileNameFor, studioLink, isMarkdown, markdownPart, markdownLink };
