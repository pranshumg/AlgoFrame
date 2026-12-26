// Curated lists for the controls. Language ids are Shiki's; the themes' colours are in themes.ts.

export const THEMES: { id: string; label: string }[] = [
  { id: "tokyo-night", label: "Tokyo Night" },
  { id: "dracula", label: "Dracula" },
  { id: "one-dark-pro", label: "One Dark Pro" },
  { id: "github-dark", label: "GitHub Dark" },
  { id: "github-light", label: "GitHub Light" },
  { id: "mono-dark", label: "Black & White" },
  { id: "synthwave-84", label: "Synthwave '84" },
  { id: "night-owl", label: "Night Owl" },
  { id: "nord", label: "Nord" },
  { id: "catppuccin-mocha", label: "Catppuccin Mocha" },
  { id: "catppuccin-latte", label: "Catppuccin Latte" },
  { id: "monokai", label: "Monokai" },
  { id: "material-theme-ocean", label: "Material Ocean" },
  { id: "rose-pine", label: "Rosé Pine" },
  { id: "rose-pine-dawn", label: "Rosé Pine Dawn" },
  { id: "vitesse-dark", label: "Vitesse Dark" },
  { id: "vitesse-light", label: "Vitesse Light" },
  { id: "ayu-dark", label: "Ayu Dark" },
  { id: "everforest-dark", label: "Everforest" },
  { id: "gruvbox-dark-medium", label: "Gruvbox" },
  { id: "kanagawa-wave", label: "Kanagawa" },
  { id: "poimandres", label: "Poimandres" },
  { id: "solarized-dark", label: "Solarized Dark" },
  { id: "solarized-light", label: "Solarized Light" },
  { id: "min-dark", label: "Min Dark" },
  { id: "mono-light", label: "White & Black" },
];

export const LANGUAGES: { id: string; label: string; exts: string[] }[] = [
  { id: "cpp", label: "C++", exts: ["cpp", "cc", "cxx", "hpp", "hh"] },
  { id: "c", label: "C", exts: ["c", "h"] },
  { id: "python", label: "Python", exts: ["py"] },
  { id: "java", label: "Java", exts: ["java"] },
  { id: "javascript", label: "JavaScript", exts: ["js", "mjs", "cjs"] },
  { id: "typescript", label: "TypeScript", exts: ["ts"] },
  { id: "jsx", label: "JSX", exts: ["jsx"] },
  { id: "tsx", label: "TSX", exts: ["tsx"] },
  { id: "rust", label: "Rust", exts: ["rs"] },
  { id: "go", label: "Go", exts: ["go"] },
  { id: "kotlin", label: "Kotlin", exts: ["kt", "kts"] },
  { id: "csharp", label: "C#", exts: ["cs"] },
  { id: "scala", label: "Scala", exts: ["scala"] },
  { id: "haskell", label: "Haskell", exts: ["hs"] },
  { id: "swift", label: "Swift", exts: ["swift"] },
  { id: "ruby", label: "Ruby", exts: ["rb"] },
  { id: "php", label: "PHP", exts: ["php"] },
  { id: "sql", label: "SQL", exts: ["sql"] },
  { id: "html", label: "HTML", exts: ["html", "htm"] },
  { id: "css", label: "CSS", exts: ["css"] },
  { id: "json", label: "JSON", exts: ["json"] },
  { id: "yaml", label: "YAML", exts: ["yml", "yaml"] },
  { id: "markdown", label: "Markdown", exts: ["md"] },
  { id: "bash", label: "Bash", exts: ["sh", "bash", "zsh"] },
];

export function langFromFilename(name: string): string | null {
  const m = /\.([a-z0-9]+)$/i.exec(name.trim());
  if (!m) return null;
  const ext = m[1].toLowerCase();
  return LANGUAGES.find((l) => l.exts.includes(ext))?.id ?? null;
}

/** `upright`: the font has no real italics. A browser would fake them by slanting the letters, so it stays upright.
 *  `weight`: how heavy normal text is. Most code fonts look thin in a picture at 400, so they sit a little above it. */
export type FontOption = { id: string; label: string; family: string; upright?: boolean; weight?: number };

export const FONTS: FontOption[] = [
  { id: "jetbrains", label: "JetBrains Mono", family: "JetBrains Mono Variable", weight: 460 },
  { id: "fira", label: "Fira Code", family: "Fira Code Variable", weight: 450, upright: true },
  { id: "cascadia", label: "Cascadia Code", family: "Cascadia Code Variable" },
  { id: "geist", label: "Geist Mono", family: "Geist Mono Variable", weight: 460 },
  { id: "victor", label: "Victor Mono", family: "Victor Mono Variable", weight: 450 },
  { id: "source", label: "Source Code Pro", family: "Source Code Pro Variable", weight: 470 },
  { id: "plex", label: "IBM Plex Mono", family: "IBM Plex Mono", weight: 500 },
  { id: "space", label: "Space Mono", family: "Space Mono" },
  { id: "ubuntu", label: "Ubuntu Mono", family: "Ubuntu Mono" },
  { id: "inconsolata", label: "Inconsolata", family: "Inconsolata Variable", weight: 480, upright: true },
  { id: "system", label: "System Mono", family: "ui-monospace" },
];

export function fontStack(id: string): string {
  const f = FONTS.find((x) => x.id === id) ?? FONTS[0];
  const base = `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;
  // On a Mac or iPhone the system's own code font is SF Mono. Its licence doesn't let a site send it to others.
  return f.family === "ui-monospace" ? `"SF Mono", SFMono-Regular, ${base}` : `"${f.family}", ${base}`;
}

/** Does the first font of this stack have real italics? */
export const hasItalics = (stack: string) => !FONTS.some((f) => f.upright && stack.startsWith(`"${f.family}"`));

/** How heavy the first font of this stack is drawn. */
export const fontWeight = (stack: string) => FONTS.find((f) => stack.startsWith(`"${f.family}"`))?.weight ?? 400;

export function fontFamilyName(id: string): string | null {
  const f = FONTS.find((x) => x.id === id);
  return f && f.family !== "ui-monospace" ? f.family : null;
}

/** A cloud of colour in a gradient: centre, size (all fractions of the picture) and colour. */
export type Cloud = [x: number, y: number, r: number, color: string];

/** `light`: text drawn straight on it should be dark. `clouds` are laid over the plain blend of `stops`. */
export type Gradient = { id: string; label: string; stops: string[]; light?: boolean; clouds?: Cloud[] };

/** How a cloud fades from its middle (0) to its edge (1): eased, so the edge never shows. */
export const CLOUD_FADE: [at: number, alpha: string][] = [
  [0, "ff"], [0.15, "f0"], [0.3, "c8"], [0.5, "80"], [0.7, "38"], [0.85, "10"], [1, "00"],
];

/** The gradient as a CSS background, for swatches. */
export function gradientCss(g: Gradient): string {
  const clouds = [...(g.clouds ?? [])].reverse().map(
    ([x, y, r, c]) =>
      `radial-gradient(${r * 100}% ${r * 100}% at ${x * 100}% ${y * 100}%, ${CLOUD_FADE.map(([t, a]) => `${c}${a} ${t * 100}%`).join(", ")})`,
  );
  return [...clouds, `linear-gradient(135deg, ${g.stops.join(", ")})`].join(", ");
}

export const GRADIENTS: Gradient[] = [
  {
    id: "candy", label: "Candy", stops: ["#ff8cc6", "#8f5bf7"],
    clouds: [[0.02, 0.05, 0.6, "#ffb1d8"], [0.95, 0, 0.65, "#ff5fa8"], [1, 1, 0.75, "#5b35ee"], [0.05, 1, 0.6, "#b14cf5"], [0.5, 0.42, 0.42, "#e07af0"]],
  },
  {
    id: "ocean", label: "Ocean", stops: ["#2fd9f0", "#2f6cf0"],
    clouds: [[0, 0, 0.65, "#7ff3ee"], [0.95, 0.05, 0.6, "#2a9dff"], [1, 1, 0.75, "#2340d8"], [0.05, 1, 0.65, "#1487e8"], [0.45, 0.4, 0.4, "#56c8ff"]],
  },
  {
    id: "sunset", label: "Sunset", stops: ["#ff8a3c", "#e63a8c"],
    clouds: [[0.02, 0.02, 0.6, "#ffc05a"], [0.95, 0.05, 0.6, "#ff5a5f"], [1, 1, 0.75, "#b0229a"], [0.05, 1, 0.65, "#f0406a"], [0.42, 0.4, 0.4, "#ff8058"]],
  },
  {
    id: "aurora", label: "Aurora", stops: ["#2fd6f2", "#e8489c"],
    clouds: [[0, 0, 0.6, "#4deaf0"], [0.98, 0.02, 0.7, "#8a5cff"], [1, 1, 0.7, "#ff4f94"], [0, 1, 0.7, "#5f5bff"], [0.5, 0.5, 0.42, "#b45cfa"]],
  },
  {
    id: "forest", label: "Forest", stops: ["#3ddb9c", "#075a46"],
    clouds: [[0.02, 0.02, 0.6, "#8df0b4"], [0.95, 0, 0.6, "#1f9c7c"], [1, 1, 0.8, "#04382f"], [0.05, 1, 0.65, "#0c7a5a"], [0.4, 0.38, 0.4, "#35c08c"]],
  },
  {
    id: "peach", label: "Peach", stops: ["#ffc78a", "#fb7c8c"],
    clouds: [[0.02, 0.05, 0.6, "#ffe0a6"], [0.95, 0.02, 0.6, "#ffa07a"], [1, 1, 0.7, "#f25c86"], [0.05, 1, 0.6, "#ff9a8a"], [0.45, 0.45, 0.42, "#ffbd9c"]],
  },
  {
    id: "lime", label: "Lime", stops: ["#c8f56a", "#16b8a0"],
    clouds: [[0.02, 0.02, 0.6, "#ecfa8e"], [0.95, 0.05, 0.6, "#6fdf8a"], [1, 1, 0.75, "#0c94a0"], [0.05, 1, 0.65, "#52d077"], [0.45, 0.4, 0.4, "#a4ee80"]],
  },
  {
    id: "royal", label: "Royal", stops: ["#6a6ffb", "#1c1850"],
    clouds: [[0.02, 0.02, 0.6, "#93a4ff"], [0.95, 0, 0.6, "#4a3be0"], [1, 1, 0.8, "#120d3a"], [0.05, 1, 0.65, "#33289c"], [0.42, 0.36, 0.4, "#6d62f8"]],
  },
  {
    id: "midnight", label: "Midnight", stops: ["#2f4260", "#0b1224"],
    clouds: [[0.05, 0.02, 0.6, "#47628c"], [0.95, 0.05, 0.55, "#233a63"], [1, 1, 0.8, "#060a17"], [0.05, 1, 0.6, "#182742"], [0.45, 0.35, 0.38, "#35507a"]],
  },
  {
    id: "ember", label: "Ember", stops: ["#ffc93c", "#d92b22"],
    clouds: [[0.02, 0.02, 0.6, "#ffe66e"], [0.95, 0.02, 0.6, "#ff8a2a"], [1, 1, 0.75, "#a5122c"], [0.05, 1, 0.65, "#f0561f"], [0.42, 0.38, 0.4, "#ffa531"]],
  },
  {
    id: "mint", label: "Mint", stops: ["#a9f7d6", "#0d7494"],
    clouds: [[0.02, 0.02, 0.65, "#d6ffe6"], [0.95, 0.05, 0.6, "#3cd8c8"], [1, 1, 0.75, "#0a5478"], [0.05, 1, 0.65, "#24c0b0"], [0.45, 0.4, 0.4, "#74ecd4"]],
  },
  {
    id: "grape", label: "Grape", stops: ["#c78bff", "#3a0a68"],
    clouds: [[0.02, 0.02, 0.6, "#e6b0ff"], [0.95, 0.02, 0.6, "#8a2df0"], [1, 1, 0.8, "#22043f"], [0.05, 1, 0.65, "#6a18c4"], [0.42, 0.36, 0.4, "#a95cf8"]],
  },
  {
    id: "flamingo", label: "Flamingo", stops: ["#ffc9d2", "#c22366"],
    clouds: [[0.02, 0.02, 0.65, "#ffe4e0"], [0.95, 0.02, 0.6, "#ff8a9a"], [1, 1, 0.75, "#8f1258"], [0.05, 1, 0.65, "#f65c84"], [0.42, 0.4, 0.4, "#ff9fb0"]],
  },
  {
    id: "ice", label: "Ice", stops: ["#e2f3ff", "#6470f3"],
    clouds: [[0.02, 0.02, 0.65, "#f6fdff"], [0.95, 0.02, 0.6, "#a4d8ff"], [1, 1, 0.75, "#5350e6"], [0.05, 1, 0.65, "#9db4fb"], [0.42, 0.4, 0.4, "#c4e2ff"]],
  },
  {
    id: "mango", label: "Mango", stops: ["#ffe257", "#f7486a"],
    clouds: [[0.02, 0.02, 0.6, "#fff08c"], [0.95, 0.02, 0.6, "#ffae3d"], [1, 1, 0.75, "#e02d74"], [0.05, 1, 0.65, "#ff7a3f"], [0.42, 0.4, 0.4, "#ffc44c"]],
  },
  {
    id: "noir", label: "Noir", stops: ["#38383f", "#060608"],
    clouds: [[0.05, 0.02, 0.6, "#55555f"], [0.95, 0.02, 0.5, "#2b2b33"], [1, 1, 0.8, "#000000"], [0.05, 1, 0.6, "#18181c"], [0.45, 0.3, 0.36, "#3e3e47"]],
  },
  // soft ones
  {
    id: "blush", label: "Blush", light: true, stops: ["#ffd3e2", "#dcc6fb"],
    clouds: [[0.05, 0.1, 0.75, "#ffb3cf"], [0.95, 0.05, 0.65, "#ffd9b8"], [0.9, 0.95, 0.8, "#c3b2ff"], [0.3, 0.75, 0.62, "#fff1f6"]],
  },
  {
    id: "apricot", label: "Apricot", light: true, stops: ["#ffe9cc", "#ffc3ad"],
    clouds: [[0.95, 0.05, 0.75, "#fff3bd"], [0.05, 0.95, 0.75, "#ff9f9a"], [0.95, 0.95, 0.7, "#ffb7c9"], [0.35, 0.3, 0.62, "#fff6ea"]],
  },
  {
    id: "butter", label: "Butter", light: true, stops: ["#fff4c4", "#ffd9b5"],
    clouds: [[0.05, 0.05, 0.7, "#ffe680"], [0.95, 0.2, 0.7, "#ffd0a6"], [0.8, 1, 0.7, "#ffc2c2"], [0.4, 0.6, 0.62, "#fffdf0"]],
  },
  {
    id: "matcha", label: "Matcha", light: true, stops: ["#e9f7c4", "#b2e3bd"],
    clouds: [[0.95, 0.05, 0.7, "#fbf6a6"], [0.05, 0.9, 0.8, "#8edbb4"], [0.95, 0.95, 0.7, "#9fe0d6"], [0.35, 0.3, 0.62, "#f7fff0"]],
  },
  {
    id: "seafoam", label: "Seafoam", light: true, stops: ["#cff5e4", "#abd8f5"],
    clouds: [[0.05, 0.05, 0.75, "#9cf0d0"], [0.95, 0.1, 0.65, "#c9f3ff"], [0.9, 1, 0.8, "#9cb9fb"], [0.35, 0.7, 0.62, "#f0fffb"]],
  },
  {
    id: "sky", label: "Sky", light: true, stops: ["#d6ecff", "#aec4fb"],
    clouds: [[0.95, 0.05, 0.75, "#b5f0ff"], [0.05, 0.95, 0.75, "#a3b0ff"], [0.95, 0.95, 0.65, "#d6c0ff"], [0.4, 0.35, 0.62, "#f5fbff"]],
  },
  {
    id: "lavender", label: "Lavender", light: true, stops: ["#e6daff", "#b9ceff"],
    clouds: [[0.05, 0.05, 0.7, "#ffc6ee"], [0.95, 0.1, 0.7, "#c9b3ff"], [0.85, 1, 0.75, "#a5d2ff"], [0.35, 0.65, 0.62, "#f9f4ff"]],
  },
  {
    id: "pearl", label: "Pearl", light: true, stops: ["#f7f2ec", "#d9dae6"],
    clouds: [[0.05, 0.05, 0.7, "#ffe8da"], [0.95, 0.15, 0.7, "#e3dcf5"], [0.85, 1, 0.75, "#c6d3e6"], [0.35, 0.6, 0.62, "#ffffff"]],
  },
];

export const WIDTH_PRESETS: { value: number | "auto"; label: string; hint?: string }[] = [
  { value: "auto", label: "Auto" },
  { value: 540, label: "Social", hint: "1080 px at 2x" },
  { value: 680, label: "680" },
  { value: 860, label: "860" },
  { value: 1040, label: "1040" },
];

/** Canvas shapes for posting. "auto" hugs the code; the others add background until the shape fits. */
export type PostSize = "auto" | "wide" | "square" | "portrait" | "story";
export const POST_SIZES: { id: PostSize; label: string; ratio: string; hint: string; w: number; h: number }[] = [
  { id: "auto", label: "Auto", ratio: "Fit", hint: "Hugs your code", w: 0, h: 0 },
  { id: "wide", label: "Wide", ratio: "16:9", hint: "X, and slides", w: 16, h: 9 },
  { id: "square", label: "Square", ratio: "1:1", hint: "LinkedIn, X and Instagram", w: 1, h: 1 },
  { id: "portrait", label: "Portrait", ratio: "4:5", hint: "LinkedIn and Instagram feeds", w: 4, h: 5 },
  { id: "story", label: "Story", ratio: "9:16", hint: "Stories, Reels and Status", w: 9, h: 16 },
];

export const PADDINGS = [16, 32, 48, 64, 96];

export const DEFAULT_CODE = `// Binary search on the answer: smallest x with ok(x) true
#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    long long n, k;
    cin >> n >> k;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;

    auto ok = [&](long long mid) {
        long long parts = 0;
        for (long long x : a) parts += x / mid;
        return parts >= k;
    };

    long long lo = 1, hi = *max_element(a.begin(), a.end());
    while (lo < hi) {
        long long mid = (lo + hi + 1) / 2;
        if (ok(mid)) lo = mid;
        else hi = mid - 1;
    }
    cout << lo << "\\n";
}`;
