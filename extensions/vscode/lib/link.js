// Builds the AlgoFrame link. The code sits after the "#", which browsers never send to a server.
const LZString = require("./lz-string.min.js");

const STUDIO = "https://algoframe.pranshumg.dev/studio";
/** The studio keeps at most this many characters. */
const MAX_CODE = 20000;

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

module.exports = { MAX_CODE, STUDIO, tidy, fileNameFor, studioLink };
