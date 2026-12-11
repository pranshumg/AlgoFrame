# AlgoFrame

Turn code into images, built for people who share algorithms. Free, and everything runs in your browser: your code is never uploaded.

- `/` is the landing page, with a live demo that uses the real renderer to type out solutions.
- `/studio` is the editor where you make and export images.

**Phase 1 (v0.1) includes:**

- Syntax highlighting with Shiki for 24 languages (picked automatically from the filename)
- 24 themes and 8 code fonts
- Gradient, solid colour, image or transparent backgrounds
- Padding and width presets, window controls, line numbers
- Auto-fit: shrinks the text to fit the width you pick, and wraps very long lines at word boundaries
- Watermark with your handle
- Export as PNG (1x, 2x, 4x) or SVG, or copy the image to the clipboard
- Share links: the URL holds the code and settings, so anyone who opens it sees the same image
- Presets: save a style and reuse it in one click (stored in your browser)
- Keyboard shortcuts: Ctrl/Cmd + S exports a PNG, Ctrl/Cmd + Shift + C copies the image

## Run it on your computer

You need Node.js 18.18 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Deploy to Vercel

1. Create a new GitHub repository named `algoframe` and push this folder to it:
   ```bash
   git init
   git add .
   git commit -m "AlgoFrame v0.1"
   git branch -M main
   git remote add origin https://github.com/<your-username>/algoframe.git
   git push -u origin main
   ```
2. Go to vercel.com, sign in with GitHub, click **Add New → Project** and import the `algoframe` repo.
3. Leave every setting as it is (Vercel detects Next.js) and click **Deploy**.

Every push to `main` redeploys the site, and every other branch gets its own preview link.

## How the code is organised

| Path | What it does |
| --- | --- |
| `src/lib/render.ts` | The renderer. `layout()` works out sizes and line wrapping once; `drawFrame()` draws to a Canvas and `renderToSVG()` writes an SVG from the same layout. Animation and carousel export (Phase 2) will reuse it. |
| `src/lib/highlight.ts` | Loads Shiki once and turns code into coloured tokens. Themes and languages load only when first used. |
| `src/lib/store.ts` | App state (Zustand), share-link encoding (lz-string) and presets (localStorage). |
| `src/lib/options.ts` | Lists of themes, languages, fonts, gradients and width presets. |
| `src/lib/fonts.ts` | Waits for web fonts before drawing, so the Canvas never uses a fallback font. |
| `src/components/landing/Landing.tsx` | The landing page: hero, feature "problem set", how it works, call to action. |
| `src/components/landing/HeroDemo.tsx` | The hero's live demo: types out real solutions with the real renderer. |
| `src/components/landing/Reveal.tsx` | Fades sections in as you scroll. |
| `src/components/Studio.tsx` | The studio: code editor, preview stage, export buttons. |
| `src/components/Controls.tsx` | The settings panel (sections A–F). |
| `src/components/Logo.tsx` | The AlgoFrame logo. |
| `src/components/ui.tsx` | Small UI pieces: select, segmented control, toggle, button. |
| `src/app/globals.css` | Design tokens and the graph-paper, button, card, marquee and viewfinder styles. |
| `src/app/layout.tsx` | Loads the fonts. They're self-hosted from npm (Fontsource), so nothing is requested from Google. |

## Notes

- Background images aren't stored in share links (they would make the URL too long).
- SVG exports name the font but don't embed it. If the person opening the SVG doesn't have the font installed, it falls back to another monospace font. PNG exports always look exactly like the preview.
