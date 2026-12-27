// Works out the language of a code block that doesn't name one.

type Clue = [lang: string, points: number, sign: RegExp];

const CLUES: Clue[] = [
  ["cpp", 4, /^\s*#include\s*<(?:bits\/stdc\+\+\.h|iostream|vector|string|algorithm|map|set|queue)>/m],
  ["cpp", 3, /\b(?:std::|cout\s*<<|cin\s*>>|vector\s*<|unordered_(?:map|set)\s*<|using namespace\b|nullptr\b|long long\b)/],
  ["cpp", 2, /\b(?:int|auto|void|bool|string)\s*&\s*\w+|\btemplate\s*</],
  ["c", 4, /^\s*#include\s*<(?:stdio|stdlib|string|stdint|math)\.h>/m],
  ["c", 2, /\b(?:printf|scanf|malloc|sizeof)\s*\(/],
  ["cpp", 1, /^\s*(?:int|void|bool|double|char|long)\s+\w+\s*\([^)]*\)\s*\{/m],
  ["java", 4, /\bpublic\s+(?:static\s+)?(?:final\s+)?(?:class|void|int|interface|boolean|String)\b|\bSystem\.out\.|^import java/m],
  ["csharp", 4, /^\s*using System\b|\bConsole\.(?:Write|Read)|\bnamespace\s+[\w.]+\s*[;{]\s*(?:public|class)/m],
  ["python", 3, /^\s*(?:async\s+)?def\s+\w+\s*\(.*\)\s*(?:->.*)?:\s*(?:#.*)?$/m],
  ["python", 3, /^\s*(?:from\s+[\w.]+\s+import\s|import\s+[\w.]+(?:\s+as\s+\w+)?\s*$)/m],
  ["python", 2, /^\s*(?:if|elif|for|while|with|class|else|try|except)\b[^;{}]*:\s*(?:#.*)?$/m],
  ["python", 2, /\bself\.\w|\bprint\(.*\)\s*$|\brange\(|\bNone\b/m],
  ["typescript", 4, /^\s*(?:export\s+)?(?:interface\s+\w+[^;]*\{|type\s+\w+(?:<[^>]*>)?\s*=)/m],
  ["typescript", 3, /\b(?:const|let|function)\b[^\n;]*?\w\??\s*:\s*(?:string|number|boolean|unknown|any|void)\b/],
  ["javascript", 3, /\b(?:const|let|var)\s+(?:\w+|\{[^}]*\}|\[[^\]]*\])\s*=/],
  ["javascript", 3, /\brequire\(\s*['"]|^\s*import\s+[^\n;]*?\bfrom\s+['"]|^\s*import\s+['"]|\bmodule\.exports\b|^\s*export\s+(?:default|const|function)\b/m],
  ["javascript", 2, /=>\s*[{(\w]|\bconsole\.log\(|\bfunction\s*\w*\s*\(|===/],
  ["rust", 4, /\bfn\s+\w+(?:<[^>]*>)?\s*\([^)]*\)\s*(?:->\s*[^{]+)?\{|\blet\s+mut\b|\bprintln!\(/],
  ["go", 4, /^\s*package\s+\w+\s*$|\bfunc\s+(?:\(\w+\s+\*?\w+\)\s*)?\w+\s*\(|\bfmt\.\w+\(/m],
  ["kotlin", 4, /\bfun\s+\w+\s*\(/],
  ["php", 5, /<\?php/],
  ["sql", 4, /^\s*(?:select\b[\s\S]+?\bfrom|insert\s+into|create\s+(?:table|index|view)|update\s+\w+\s+set|delete\s+from|alter\s+table)\b/i],
  ["html", 4, /^\s*(?:<!doctype html|<(?:html|head|body|div|p|a|ul|script|style|img|span|h[1-6]|table|form|button|input|link|meta)\b[^>]*>)/i],
  ["css", 4, /^\s*(?:@(?:media|import|tailwind)\b|(?:[.#:]?[\w-]+[\w\s.#:>,-]*)\{\s*(?:\/\*.*\*\/\s*)?[\w-]+\s*:\s*[^;{}]+;)/m],
  ["bash", 5, /^#!.*\b(?:ba|z)?sh\b/],
  ["bash", 4, /^\s*(?:[$>]\s+)?(?:sudo\s+)?(?:npm|npx|yarn|pnpm|bun|pip3?|brew|apt(?:-get)?|git|cd|curl|wget|docker|mkdir|chmod|export(?=\s+\w+=)|cargo|go (?:get|install|run|build)|python3?|node|make|cmake|g\+\+|gcc|ls|cp|mv|rm|echo|source|\.\/[\w.-]+)(?:\s+[^=\s(]|\s*$)/],
];

/** An id from LANGUAGES, or "text" when it isn't clear. */
export function guessLang(code: string): string {
  const src = code.slice(0, 4000);
  const start = src.trimStart()[0];
  if ((start === "{" || start === "[") && code.length < 20000) {
    try {
      JSON.parse(code);
      return "json";
    } catch {
      // not JSON
    }
  }
  const score = new Map<string, number>();
  for (const [lang, points, sign] of CLUES) if (sign.test(src)) score.set(lang, (score.get(lang) ?? 0) + points);
  // These grow out of each other: what marks the first is also found in the second.
  if (score.has("typescript")) score.set("typescript", score.get("typescript")! + (score.get("javascript") ?? 0));
  if (score.has("c") && score.has("cpp") && score.get("cpp")! < 3) score.set("c", score.get("c")! + score.get("cpp")!);
  const [best, next] = [...score].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= 2 && best[1] > (next?.[1] ?? 0) ? best[0] : "text";
}
