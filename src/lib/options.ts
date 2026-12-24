// Curated lists for the controls. All theme and language ids are Shiki bundled ids.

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

export type FontOption = { id: string; label: string; family: string };

export const FONTS: FontOption[] = [
  { id: "jetbrains", label: "JetBrains Mono", family: "JetBrains Mono Variable" },
  { id: "fira", label: "Fira Code", family: "Fira Code Variable" },
  { id: "source", label: "Source Code Pro", family: "Source Code Pro Variable" },
  { id: "plex", label: "IBM Plex Mono", family: "IBM Plex Mono" },
  { id: "space", label: "Space Mono", family: "Space Mono" },
  { id: "ubuntu", label: "Ubuntu Mono", family: "Ubuntu Mono" },
  { id: "inconsolata", label: "Inconsolata", family: "Inconsolata Variable" },
  { id: "system", label: "System Mono", family: "ui-monospace" },
];

export function fontStack(id: string): string {
  const f = FONTS.find((x) => x.id === id) ?? FONTS[0];
  const base = `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`;
  return f.family === "ui-monospace" ? base : `"${f.family}", ${base}`;
}

export function fontFamilyName(id: string): string | null {
  const f = FONTS.find((x) => x.id === id);
  return f && f.family !== "ui-monospace" ? f.family : null;
}

export type Gradient = { id: string; label: string; stops: string[] };

export const GRADIENTS: Gradient[] = [
  { id: "candy", label: "Candy", stops: ["#f472b6", "#8b5cf6"] },
  { id: "ocean", label: "Ocean", stops: ["#22d3ee", "#3b82f6"] },
  { id: "sunset", label: "Sunset", stops: ["#f97316", "#ec4899"] },
  { id: "aurora", label: "Aurora", stops: ["#22d3ee", "#a855f7", "#ec4899"] },
  { id: "forest", label: "Forest", stops: ["#34d399", "#065f46"] },
  { id: "peach", label: "Peach", stops: ["#fdba74", "#fb7185"] },
  { id: "lime", label: "Lime", stops: ["#bef264", "#14b8a6"] },
  { id: "royal", label: "Royal", stops: ["#6366f1", "#1e1b4b"] },
  { id: "midnight", label: "Midnight", stops: ["#334155", "#0f172a"] },
  { id: "ember", label: "Ember", stops: ["#facc15", "#dc2626"] },
  { id: "mint", label: "Mint", stops: ["#a7f3d0", "#2dd4bf", "#0e7490"] },
  { id: "grape", label: "Grape", stops: ["#c084fc", "#7e22ce", "#3b0764"] },
  { id: "flamingo", label: "Flamingo", stops: ["#fecdd3", "#fb7185", "#be185d"] },
  { id: "ice", label: "Ice", stops: ["#e0f2fe", "#93c5fd", "#6366f1"] },
  { id: "mango", label: "Mango", stops: ["#fde047", "#fb923c", "#f43f5e"] },
  { id: "noir", label: "Noir", stops: ["#3f3f46", "#18181b", "#000000"] },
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
