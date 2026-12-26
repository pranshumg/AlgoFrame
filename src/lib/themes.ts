/**
 * The colours of every theme, one per role, so the same kind of word always looks the same.
 * They follow each theme's own palette. Anything too faint to read in an image is lifted a little.
 */

export type Role =
  | "keyword" | "primitive" | "type" | "function" | "string" | "number" | "operator"
  | "punct" | "property" | "param" | "comment" | "variable";

export type Theme = {
  bg: string;
  fg: string;
  dark: boolean;
  colors: Record<Role, string>;
  /** How keywords are set: slanted (with parameters), heavy, or plain. */
  keywords: "italic" | "bold" | "plain";
};

const ORDER: Role[] = ["keyword", "primitive", "type", "function", "string", "number", "operator", "punct", "property", "param", "comment"];

function channels(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Moves a colour towards white (or black on a light theme) until it stands out enough. */
function readable(color: string, bg: string, min: number): string {
  const to = luminance(bg) < 0.4 ? 255 : 0;
  const from = channels(color);
  let out = color;
  for (let t = 0.04; contrast(out, bg) < min && t <= 1; t += 0.04)
    out = "#" + from.map((v) => Math.round(v + (to - v) * t).toString(16).padStart(2, "0")).join("");
  return out;
}

/** `list`: the colours in the order above, without the #. */
function theme(bg: string, fg: string, keywords: Theme["keywords"], list: string): Theme {
  const colors = { variable: fg } as Record<Role, string>;
  list.split(" ").forEach((c, i) => {
    const role = ORDER[i];
    colors[role] = readable("#" + c, bg, role === "comment" ? 3.2 : role === "punct" ? 3.6 : 4.2);
  });
  return { bg, fg, dark: luminance(bg) < 0.4, colors, keywords };
}

export const THEME_COLORS: Record<string, Theme> = {
  //                                                              keyword primit. type   functn string number operat punct  proprt param  comment
  "tokyo-night":          theme("#1a1b26", "#c0caf5", "italic", "bb9af7 2ac3de 2ac3de 7aa2f7 9ece6a ff9e64 89ddff 9aa5ce 73daca e0af68 565f89"),
  dracula:                theme("#282a36", "#f8f8f2", "italic", "ff79c6 8be9fd 8be9fd 50fa7b f1fa8c bd93f9 ff79c6 d5d6e0 f8f8f2 ffb86c 6272a4"),
  "one-dark-pro":         theme("#282c34", "#abb2bf", "italic", "c678dd c678dd e5c07b 61afef 98c379 d19a66 56b6c2 abb2bf e06c75 e06c75 7f848e"),
  "github-dark":          theme("#24292e", "#e1e4e8", "plain",  "f97583 f97583 ffab70 b392f0 9ecbff 79b8ff f97583 c5cad1 79b8ff e1e4e8 6a737d"),
  "github-light":         theme("#ffffff", "#24292e", "plain",  "d73a49 d73a49 c24e00 6f42c1 032f62 005cc5 d73a49 57606a 005cc5 24292e 6a737d"),
  "mono-dark":            theme("#000000", "#e4e4e4", "bold",   "ffffff ffffff f2f2f2 ffffff a6a6a6 cfcfcf 9c9c9c 8c8c8c cfcfcf e4e4e4 707070"),
  "synthwave-84":         theme("#262335", "#f4eeff", "plain",  "fede5d 72f1b8 fe5d6a 36f9f6 ff8b39 f97e72 fede5d b6b1d0 ff7edb ff7edb 848bbd"),
  "night-owl":            theme("#011627", "#d6deeb", "italic", "c792ea c5e478 ffcb8b 82aaff ecc48d f78c6c 7fdbca a7b8cc baebe2 c5e478 637777"),
  nord:                   theme("#2e3440", "#d8dee9", "bold",   "81a1c1 81a1c1 8fbcbb 88c0d0 a3be8c b48ead 81a1c1 a9b4c6 d8dee9 d08770 616e88"),
  "catppuccin-mocha":     theme("#1e1e2e", "#cdd6f4", "italic", "cba6f7 cba6f7 f9e2af 89b4fa a6e3a1 fab387 94e2d5 9399b2 b4befe eba0ac 7f849c"),
  "catppuccin-latte":     theme("#eff1f5", "#4c4f69", "italic", "8839ef 8839ef df8e1d 1e66f5 40a02b fe640b 179299 7c7f93 7287fd e64553 8c8fa1"),
  monokai:                theme("#272822", "#f8f8f2", "plain",  "f92672 66d9ef 66d9ef a6e22e e6db74 ae81ff f92672 cfcfc2 f8f8f2 fd971f 88846f"),
  "material-theme-ocean": theme("#0f111a", "#babed8", "italic", "c792ea c792ea ffcb6b 82aaff c3e88d f78c6c 89ddff 89ddff babed8 f07178 464b5d"),
  "rose-pine":            theme("#191724", "#e0def4", "plain",  "3e8fb0 9ccfd8 9ccfd8 ebbcba f6c177 eb6f92 908caa 908caa 9ccfd8 c4a7e7 6e6a86"),
  "rose-pine-dawn":       theme("#faf4ed", "#575279", "plain",  "286983 56949f 56949f d7827e ea9d34 b4637a 797593 797593 56949f 907aa9 9893a5"),
  "vitesse-dark":         theme("#121212", "#dbd7ca", "plain",  "4d9375 cb7676 5da994 80a665 c98a7d 4c9a91 cb7676 858585 b8a965 bd976a 758575"),
  "vitesse-light":        theme("#ffffff", "#393a34", "plain",  "1e754f ab5959 2e8f82 59873a b56959 2f798a ab5959 8a8a8a 998418 b07d48 a0ada0"),
  "ayu-dark":             theme("#10141c", "#bfbdb6", "italic", "ff8f40 ff8f40 59c2ff ffb454 aad94c d2a6ff f29668 9a9c9f 39bae6 f07178 6c7380"),
  "everforest-dark":      theme("#2d353b", "#d3c6aa", "italic", "e67e80 e69875 dbbc7f a7c080 83c092 d699b6 e69875 9da9a0 7fbbb3 d3c6aa 859289"),
  "gruvbox-dark-medium":  theme("#282828", "#ebdbb2", "bold",   "fb4934 fabd2f fabd2f 8ec07c b8bb26 d3869b fe8019 a89984 83a598 83a598 928374"),
  "kanagawa-wave":        theme("#1f1f28", "#dcd7ba", "italic", "957fb8 7aa89f 7aa89f 7e9cd8 98bb6c d27e99 c0a36e 9cabca e6c384 b8b4d0 727169"),
  poimandres:             theme("#1b1e28", "#e4f0fb", "plain",  "91b4d5 91b4d5 fcc5e9 add7ff 5de4c7 fffac2 91b4d5 a6accd a6d8c9 f087bd 767c9d"),
  "solarized-dark":       theme("#002b36", "#93a1a1", "bold",   "859900 b58900 b58900 268bd2 2aa198 d33682 859900 839496 6c71c4 cb4b16 586e75"),
  "solarized-light":      theme("#fdf6e3", "#586e75", "bold",   "859900 b58900 b58900 268bd2 2aa198 d33682 859900 657b83 6c71c4 cb4b16 93a1a1"),
  "min-dark":             theme("#1f1f1f", "#d0d0d0", "plain",  "f97583 f97583 79b8ff b392f0 ffab70 f8f8f8 f97583 9a9a9a 79b8ff d0d0d0 6b737c"),
  "mono-light":           theme("#ffffff", "#262626", "bold",   "000000 000000 0d0d0d 000000 5c5c5c 3a3a3a 6b6b6b 7a7a7a 3a3a3a 262626 8f8f8f"),
};
