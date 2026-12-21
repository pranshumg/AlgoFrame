"use client";

// "Feature reel": the features section. Chapters scroll past on one side while a pinned stage
// on the other transforms one real snippet, drawn live by the studio's own renderer.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { highlight } from "@/lib/highlight";
import type { Highlighted } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import {
  clearMeasureCache,
  drawBackground,
  drawForeground,
  drawFrame,
  layout,
  usesGlass,
  type Layout,
  type RenderInput,
 clearAll } from "@/lib/render";
import { FONTS, THEMES, fontStack } from "@/lib/options";
import { DEFAULTS, ANIM_DEFAULTS, type Settings } from "@/lib/store";
import { EMPTY_PROBLEM, type ProblemCard } from "@/lib/problem";
import { highlightInputs } from "@/lib/annotate";
import { FRAMES, type FrameId } from "@/lib/frames";
import { SCENES, type SceneId } from "@/lib/scenes";
import { prepare, drawAnimFrame, type Prepared } from "@/lib/animate";
import { buildDeck, renderSlide, type Deck } from "@/lib/compose";
import { motionPaused } from "@/lib/motion";

export const SITE = "algoframe.pranshumg.dev";

/* ------------------------------------------------------------------ content */

const CODE = `// smallest i with a[i] >= x
int lo = 0, hi = n;
while (lo < hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] >= x) hi = mid;
    else lo = mid + 1;
}
return lo;`;

const CODE_NAIVE = `// smallest i with a[i] >= x
for (int i = 0; i < n; i++)
    if (a[i] >= x) return i;
return n;`;

const CODE_LONG = `// Segment tree: point update, range sum
struct SegTree {
    int n;
    vector<long long> t;
    SegTree(int n) : n(n), t(2 * n) {}

    void update(int i, long long v) {
        for (t[i += n] = v; i > 1; i >>= 1)
            t[i >> 1] = t[i] + t[i ^ 1];
    }

    // sum on [l, r)
    long long query(int l, int r) {
        long long res = 0;
        for (l += n, r += n; l < r; l >>= 1, r >>= 1) {
            if (l & 1) res += t[l++];
            if (r & 1) res += t[--r];
        }
        return res;
    }
};

int main() {
    SegTree st(8);
    for (int i = 0; i < 8; i++) st.update(i, i + 1);
    cout << st.query(2, 6) << "\\n"; // 18
}`;

const FRAME_CYCLE: FrameId[] = ["macbook", "terminal", "comic", "polaroid", "gaming", "arcade", "notebook", "glass"];
const SCENE_CYCLE: SceneId[] = ["blackhole", "aurora", "outrun", "abyss", "neonrain", "holo"];
const STYLE_CYCLE: [string, string][] = [
  ["tokyo-night", "jetbrains"],
  ["dracula", "fira"],
  ["github-light", "plex"],
  ["catppuccin-mocha", "space"],
  ["synthwave-84", "source"],
  ["mono-dark", "inconsolata"],
  ["rose-pine-dawn", "ubuntu"],
];
const PROBLEMS: ProblemCard[] = [
  {
    ...EMPTY_PROBLEM,
    enabled: true,
    platform: "lc",
    url: "https://leetcode.com/problems/search-insert-position/",
    code: "35",
    name: "Search Insert Position",
    difficulty: "Easy",
    tags: ["Array", "Binary Search"],
  },
  {
    ...EMPTY_PROBLEM,
    enabled: true,
    platform: "cf",
    url: "https://codeforces.com/problemset/problem/1201/C",
    code: "1201C",
    name: "Maximum Median",
    rating: 1400,
    tags: ["binary search", "greedy", "math", "sorting"],
  },
];
const SCALES = [1, 2, 4];

type Chapter = {
  key: string;
  color: string;
  kicker: string;
  title: string;
  body: string;
  chips: string[];
};

const CHAPTERS: Chapter[] = [
  {
    key: "frames",
    color: "#8f6dff",
    kicker: "Frames",
    title: `${FRAMES.length} frames. One click.`,
    body: "MacBook, iPhone, terminal, comic, polaroid and more. Swap the frame and the whole image changes character, while your code stays exactly where it is.",
    chips: ["Devices", "Retro", "Bold", "9:16 phones"],
  },
  {
    key: "scenes",
    color: "#ff5ca8",
    kicker: "Live scenes",
    title: "Backgrounds that breathe.",
    body: `${SCENES.length} animated scenes drawn in code, from a black hole to northern lights. They move in the preview and loop seamlessly in GIF and MP4.`,
    chips: ["Animated", "Seamless loops", "Light & dark"],
  },
  {
    key: "style",
    color: "#59c9ff",
    kicker: "Themes & fonts",
    title: `${THEMES.length} themes. ${FONTS.length} fonts.`,
    body: "Tokyo Night, Dracula, Catppuccin, GitHub Light and a true black & white, highlighted by Shiki, the same engine VS Code uses.",
    chips: ["Shiki", "Ligatures", "Black & white"],
  },
  {
    key: "glass",
    color: "#5ce1e6",
    kicker: "Frosted glass",
    title: "Glass over anything.",
    body: "Blur the scene through the window, from a light frost to deep glass. Device frames frost just the screen.",
    chips: ["Blur", "Any frame", "Any scene"],
  },
  {
    key: "highlight",
    color: "#3ee68a",
    kicker: "Highlights & notes",
    title: "Point at what matters.",
    body: "Light up the lines that do the work, dim the rest, and pin a note right beside them.",
    chips: ["Highlight", "Dim the rest", "Side notes"],
  },
  {
    key: "problem",
    color: "#ffb020",
    kicker: "Problem cards",
    title: "Paste the problem link.",
    body: "Codeforces, LeetCode, AtCoder or CodeChef. The card fills in the name, rating and tags for you.",
    chips: ["Codeforces", "LeetCode", "AtCoder", "CodeChef"],
  },
  {
    key: "animate",
    color: "#ff7a45",
    kicker: "Animated code",
    title: "Code that types itself.",
    body: "Your solution types out line by line, then morphs into the next version, from brute force to the real thing. Export as MP4 or GIF.",
    chips: ["Typing", "Morph", "MP4", "GIF"],
  },
  {
    key: "carousel",
    color: "#c084fc",
    kicker: "Carousels",
    title: "Long solution? Make slides.",
    body: "Split it into numbered 1080 px slides that stay readable on a phone, then download a PDF for LinkedIn or PNGs for X.",
    chips: ["PDF", "4:5", "1:1"],
  },
  {
    key: "export",
    color: "#facc15",
    kicker: "Export",
    title: "Pixel-perfect, every time.",
    body: "PNG at 1×, 2× or 4×, SVG, or straight to your clipboard. What you see in the preview is exactly what you get.",
    chips: ["PNG", "SVG", "Clipboard"],
  },
  {
    key: "share",
    color: "#34d399",
    kicker: "Share links",
    title: "Links that remember.",
    body: "Your code and every setting live in the link. No account, no server: open it and the exact image comes back, ready to remix.",
    chips: ["No sign-up", "No backend", "Remixable"],
  },
];

/* ------------------------------------------------------------------ stage engine */

type Visual =
  | { kind: "still"; inp: RenderInput } // drawn once
  | { kind: "live"; inp: RenderInput } // moving scene behind a fixed window
  | { kind: "anim"; P: Prepared }
  | { kind: "slide"; deck: Deck; base: RenderInput; i: number };

type Built = { L: Layout; fg?: HTMLCanvasElement; still?: HTMLCanvasElement; glass: boolean };

function settings(over: Partial<Settings>): Settings {
  return {
    ...DEFAULTS,
    code: CODE,
    filename: "lower_bound.cpp",
    lang: "cpp",
    theme: "tokyo-night",
    font: "jetbrains",
    frame: "classic",
    background: { kind: "gradient", id: "aurora" },
    liveBg: true,
    padding: 44,
    width: 560,
    autoFit: true,
    fontSize: 15,
    watermark: "",
    highlights: [],
    dimOthers: false,
    problem: EMPTY_PROBLEM,
    lineNumbers: true,
    showWindow: true,
    glass: 0,
    ...over,
  };
}

/** How many sub-steps a chapter cycles through, and how long each lasts (ms). */
const CYCLE: Record<string, [number, number]> = {
  frames: [FRAME_CYCLE.length, 1500],
  scenes: [SCENE_CYCLE.length, 3200],
  style: [STYLE_CYCLE.length, 1400],
  problem: [PROBLEMS.length, 2600],
  carousel: [3, 1700],
  export: [SCALES.length, 1300],
};

export default function FeatureReel() {
  const [active, setActive] = useState(0);
  const [sub, setSub] = useState(0);
  const [ready, setReady] = useState(false);
  const [slides, setSlides] = useState(3);
  const [sizes, setSizes] = useState<[number, number]>([0, 0]);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const snap = useRef<HTMLCanvasElement>(null);
  const chapterEls = useRef<(HTMLElement | null)[]>([]);
  const activeRef = useRef(0);
  const subRef = useRef(0);
  activeRef.current = active;
  subRef.current = sub;

  // Which chapter is in the middle of the screen?
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1023px)").matches;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = chapterEls.current.indexOf(e.target as HTMLElement);
          if (i >= 0) setActive(i);
        }
      },
      { rootMargin: mobile ? "-62% 0px -30% 0px" : "-48% 0px -48% 0px" },
    );
    chapterEls.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // Progress through the section, for the rail.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (window.innerHeight * 0.5 - r.top) / r.height));
        el.style.setProperty("--reel-p", p.toFixed(4));
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);

  // A new chapter starts at its first sub-step.
  useEffect(() => setSub(0), [active]);

  // Cycle sub-steps while a chapter is showing.
  useEffect(() => {
    const c = CYCLE[CHAPTERS[active].key];
    if (!c || !ready) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setSub((v) => (v + 1) % (CHAPTERS[active].key === "carousel" ? slides : c[0])), c[1]);
    return () => clearInterval(t);
  }, [active, ready, slides]);

  // The engine: prepares everything once, then draws the active chapter.
  useEffect(() => {
    const canvas = live.current;
    const el = stage.current;
    if (!canvas || !el) return;
    let cancelled = false;
    let raf = 0;
    let seen = false;
    let started = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const k = Math.min(2, window.devicePixelRatio || 1);
    const ctx = canvas.getContext("2d")!;

    const hls = new Map<string, Highlighted>();
    let anim: Prepared | null = null;
    let deck: Deck | null = null;
    let deckBase: RenderInput | null = null;
    const cache = new Map<string, Built>();
    let shownKey = "";
    let shownAt = 0;

    const hlFor = (code: string, theme: string) => hls.get(`${theme}|${code}`)!;

    const visual = (ch: string, s: number): Visual | null => {
      const fs = (font: string) => fontStack(font);
      const plain = (over: Partial<Settings>, extra: Partial<RenderInput> = {}): RenderInput => {
        const st = settings(over);
        return { hl: hlFor(st.code, st.theme), s: st, fontStack: fs(st.font), ...extra };
      };
      switch (ch) {
        case "frames": {
          const frame = FRAME_CYCLE[s % FRAME_CYCLE.length];
          return { kind: "still", inp: plain({ frame, background: { kind: "gradient", id: "grape" }, padding: frame === "macbook" || frame === "gaming" ? 26 : 44 }) };
        }
        case "scenes":
          return { kind: "live", inp: plain({ background: { kind: "scene", id: SCENE_CYCLE[s % SCENE_CYCLE.length] } }) };
        case "style": {
          const [theme, font] = STYLE_CYCLE[s % STYLE_CYCLE.length];
          return { kind: "still", inp: plain({ theme, font, background: { kind: "gradient", id: "ocean" } }) };
        }
        case "glass":
          return { kind: "live", inp: plain({ frame: "mac", glass: 72, background: { kind: "scene", id: "wormhole" } }) };
        case "highlight": {
          const st = settings({
            background: { kind: "gradient", id: "forest" },
            highlights: [{ lines: "4-6", note: "O(log n): halve the range each step", color: "#3ee68a" }],
            dimOthers: true,
          });
          const hl = hlFor(st.code, st.theme);
          return { kind: "still", inp: { hl, s: st, fontStack: fs(st.font), ...highlightInputs(st.highlights, true, hl.lines.length) } };
        }
        case "problem": {
          const p = PROBLEMS[s % PROBLEMS.length];
          return { kind: "still", inp: plain({ background: { kind: "gradient", id: "mango" }, problem: p }, { problem: p }) };
        }
        case "animate":
          return anim ? { kind: "anim", P: anim } : null;
        case "carousel":
          return deck && deckBase ? { kind: "slide", deck, base: deckBase, i: s % deck.slides.length } : null;
        case "export":
          return { kind: "still", inp: plain({ background: { kind: "gradient", id: "peach" }, frame: "clean" }) };
        case "share":
          return { kind: "still", inp: plain({ background: { kind: "gradient", id: "lime" }, frame: "browser" }) };
      }
      return null;
    };

    const fit = (w: number, h: number) => {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const build = (key: string, v: Visual): Built => {
      let b = cache.get(key);
      if (b) return b;
      if (v.kind === "still" || v.kind === "live") {
        const L = layout(v.inp);
        const glass = usesGlass(v.inp);
        const c = document.createElement("canvas");
        c.width = Math.round(L.W * k);
        c.height = Math.round(L.H * k);
        const x = c.getContext("2d")!;
        if (v.kind === "still") {
          drawFrame(x, v.inp, L, k);
          b = { L, still: c, glass };
        } else {
          x.setTransform(k, 0, 0, k, 0, 0);
          if (!glass) drawForeground(x, v.inp, L);
          b = { L, fg: c, glass };
        }
      } else if (v.kind === "slide") {
        const c = renderSlide(v.deck, v.i, v.base, k);
        b = { L: { W: v.deck.W, H: v.deck.H } as Layout, still: c, glass: false };
      } else {
        b = { L: { W: v.P.W, H: v.P.H } as Layout, glass: false };
      }
      cache.set(key, b);
      return b;
    };

    const draw = (now: number) => {
      const ch = CHAPTERS[activeRef.current].key;
      const s = subRef.current;
      const key = `${ch}:${ch === "animate" || ch === "glass" || ch === "highlight" || ch === "share" ? 0 : s}`;
      const v = visual(ch, s);
      if (!v) return;
      const b = build(key, v);
      const w = Math.round(b.L.W * k), h = Math.round(b.L.H * k);
      if (key !== shownKey) {
        // Crossfade: keep a copy of the old picture underneath, then reveal the new one.
        const sn = snap.current;
        if (sn && shownKey) {
          sn.width = canvas.width;
          sn.height = canvas.height;
          sn.getContext("2d")!.drawImage(canvas, 0, 0);
          sn.classList.remove("reel-out");
          void sn.offsetWidth;
          sn.classList.add("reel-out");
        }
        canvas.classList.remove("reel-in");
        void canvas.offsetWidth;
        canvas.classList.add("reel-in");
        shownKey = key;
        shownAt = now;
        if (ch === "export") setSizes([Math.round(b.L.W), Math.round(b.L.H)]);
      }
      fit(w, h);
      const t = reduce ? undefined : (now - shownAt) / 1000;
      if (v.kind === "still" || v.kind === "slide") {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(b.still!, 0, 0);
      } else if (v.kind === "live") {
        const frame = { ...v.inp, time: t ?? 0, loop: 12 };
        if (b.glass) {
          drawFrame(ctx, frame, b.L, k);
        } else {
          ctx.setTransform(k, 0, 0, k, 0, 0);
          clearAll(ctx);
          drawBackground(ctx, frame, b.L.W, b.L.H);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(b.fg!, 0, 0);
        }
      } else if (v.kind === "anim") {
        const P = v.P;
        drawAnimFrame(ctx, P, reduce ? P.duration : ((now - shownAt) / 1000) % (P.duration + 0.8), k);
      }
    };

    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (motionPaused()) return;
      if (!seen || document.hidden) return;
      const ch = CHAPTERS[activeRef.current].key;
      const moving = ch === "scenes" || ch === "glass" || ch === "animate";
      // Still chapters only redraw when the picture changes; moving ones at 30 fps.
      if (!moving && `${ch}:${ch === "highlight" || ch === "share" ? 0 : subRef.current}` === shownKey) return;
      if (moving && now - last < 33) return;
      last = now;
      draw(now);
    };

    const start = async () => {
      if (started) return;
      started = true;
      // fonts and highlighting for everything the reel shows, all at once (highlighting runs in a worker)
      const fontsNeeded = Array.from(new Set(["jetbrains", ...STYLE_CYCLE.map((x) => x[1])]));
      const fontsReady = Promise.all(fontsNeeded.map((f) => ensureFont(f)));
      const jobs: [string, string][] = [
        [CODE, "tokyo-night"],
        ...STYLE_CYCLE.map(([th]) => [CODE, th] as [string, string]),
        [CODE_NAIVE, "tokyo-night"],
        [CODE_LONG, "tokyo-night"],
      ];
      const results = await Promise.all(jobs.map(([code, theme]) => highlight(code, "cpp", theme)));
      if ((await fontsReady).some(Boolean)) clearMeasureCache();
      if (cancelled) return;
      jobs.forEach(([code, theme], i) => hls.set(`${theme}|${code}`, results[i]));

      const animBase = settings({ background: { kind: "gradient", id: "sunset" }, filename: "lower_bound.cpp" });
      anim = prepare([hlFor(CODE_NAIVE, "tokyo-night"), hlFor(CODE, "tokyo-night")], [CODE_NAIVE, CODE], animBase, fontStack("jetbrains"), {
        ...ANIM_DEFAULTS,
        speed: 55,
        hold: 1.4,
        morph: 1,
      });
      const longS = settings({ code: CODE_LONG, filename: "segtree.cpp", background: { kind: "gradient", id: "candy" }, width: "auto" });
      deckBase = { hl: hlFor(CODE_LONG, "tokyo-night"), s: longS, fontStack: fontStack("jetbrains") };
      deck = buildDeck(deckBase, "portrait");
      setSlides(deck.slides.length);
      setReady(true);
      draw(performance.now());
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (seen) start();
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  const ch = CHAPTERS[active];
  const style = { "--c": ch.color } as CSSProperties;

  return (
    <section id="features" ref={section} className="reel relative scroll-mt-16 py-16 sm:py-20" style={style}>
      <span id="problems" className="sr-only" />
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="reel-eyebrow mx-auto inline-flex items-center gap-2">
            <span className="reel-dot" /> Features · {CHAPTERS.length} of them
          </p>
          <h2 className="display mt-5 text-[40px] leading-[1.02] sm:text-[64px]">
            Everything it does,
            <br />
            <span className="reel-title-grad">in one scroll.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[15.5px] leading-relaxed text-[var(--muted)]">
            One snippet, ten features. Every frame on the stage is drawn live by the same renderer the studio uses.
          </p>
        </div>

        <div className="relative mt-14 grid grid-cols-1 gap-8 lg:mt-20 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
          {/* chapters */}
          <div className="relative order-2 lg:order-1">
            <div className="reel-rail" aria-hidden="true">
              <span className="reel-rail-fill" />
            </div>
            {CHAPTERS.map((c, i) => (
              <article
                key={c.key}
                ref={(el) => {
                  chapterEls.current[i] = el;
                }}
                className={`reel-ch ${i === active ? "on" : ""}`}
                style={{ "--c": c.color } as CSSProperties}
              >
                <div className="reel-ch-inner">
                  <div className="flex items-center gap-3">
                    <span className="reel-num">{String(i + 1).padStart(2, "0")}</span>
                    <span className="reel-kicker">{c.kicker}</span>
                  </div>
                  <h3 className="display mt-4 text-[30px] leading-[1.05] sm:text-[40px]">{c.title}</h3>
                  <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-[var(--muted)]">{c.body}</p>
                  <div className="mt-6 flex flex-wrap gap-2">
                    {c.chips.map((t) => (
                      <span key={t} className="reel-chip">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* stage: pinned while the chapters scroll (on phones it sits at the top of the screen) */}
          <div className="reel-stage-col order-1 lg:order-2">
            <div className="reel-sticky">
              <div ref={stage} className="reel-stage force-dark" style={style}>
                <div className="reel-stage-glow" aria-hidden="true" />
                <div className="reel-stage-grid" aria-hidden="true" />
                <div className="reel-canvas-box">
                  <canvas ref={snap} className="reel-canvas reel-snap" aria-hidden="true" />
                  <canvas ref={live} className="reel-canvas" role="img" aria-label={`${ch.kicker}: ${ch.title}`} />
                  {!ready && <div className="reel-loading" />}
                </div>
                <StageOverlay chapter={ch.key} sub={sub} slides={slides} sizes={sizes} />
                <div className="reel-stage-foot">
                  <span className="reel-foot-num">{String(active + 1).padStart(2, "0")}</span>
                  <span className="reel-foot-bar">
                    {CHAPTERS.map((c, i) => (
                      <i key={c.key} className={i === active ? "on" : i < active ? "done" : ""} />
                    ))}
                  </span>
                  <span className="reel-foot-label">{ch.kicker}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-center lg:mt-2">
          <Link href="/studio" className="btn btn-lg btn-edge">
            Try them all in the studio →
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ overlays */

function StageOverlay({ chapter, sub, slides, sizes }: { chapter: string; sub: number; slides: number; sizes: [number, number] }) {
  let content: React.ReactNode = null;
  switch (chapter) {
    case "frames": {
      const f = FRAMES.find((x) => x.id === FRAME_CYCLE[sub % FRAME_CYCLE.length]);
      content = (
        <Pill key={sub}>
          <b>{f?.label}</b> <span className="op">frame {(FRAMES.findIndex((x) => x.id === f?.id) + 1).toString().padStart(2, "0")} / {FRAMES.length}</span>
        </Pill>
      );
      break;
    }
    case "scenes": {
      const s = SCENES.find((x) => x.id === SCENE_CYCLE[sub % SCENE_CYCLE.length]);
      content = (
        <Pill key={sub}>
          <span className="live-dot" /> LIVE · <b>{s?.label}</b>
        </Pill>
      );
      break;
    }
    case "style": {
      const [th, fo] = STYLE_CYCLE[sub % STYLE_CYCLE.length];
      content = (
        <Pill key={sub}>
          <b>{THEMES.find((x) => x.id === th)?.label}</b> <span className="op">·</span> {FONTS.find((x) => x.id === fo)?.label}
        </Pill>
      );
      break;
    }
    case "glass":
      content = (
        <Pill>
          Glass <span className="reel-meter"><i style={{ width: "72%" }} /></span> <b>72%</b>
        </Pill>
      );
      break;
    case "problem": {
      const p = PROBLEMS[sub % PROBLEMS.length];
      content = (
        <Pill key={sub} mono>
          <span className="op">paste</span> {p.url.replace(/^https:\/\//, "")}
        </Pill>
      );
      break;
    }
    case "animate":
      content = (
        <Pill>
          <span className="rec-dot" /> REC <span className="op">·</span> MP4 <span className="op">·</span> GIF
        </Pill>
      );
      break;
    case "carousel":
      content = (
        <Pill key={sub}>
          Slide <b>{(sub % slides) + 1}</b> / {slides} <span className="op">· PDF for LinkedIn</span>
        </Pill>
      );
      break;
    case "export": {
      const sc = SCALES[sub % SCALES.length];
      content = (
        <div className="reel-overlay-row">
          {SCALES.map((x) => (
            <span key={x} className={`reel-scale ${x === sc ? "on" : ""}`}>
              {x}×
            </span>
          ))}
          <Pill key={sub} mono>
            {sizes[0] ? `${sizes[0] * sc} × ${sizes[1] * sc} px` : "PNG"}
          </Pill>
        </div>
      );
      break;
    }
    case "share":
      content = (
        <div className="reel-overlay-row">
          <Pill mono>
            <Lock /> {SITE}/studio<span className="hash">#s=N4IgLgpg…</span>
          </Pill>
          <span className="reel-toast">Link copied</span>
        </div>
      );
      break;
  }
  return (
    <div className="reel-overlay" key={chapter}>
      {content}
    </div>
  );
}

function Pill({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return <span className={`reel-pill ${mono ? "mono" : ""}`}>{children}</span>;
}

function Lock() {
  return (
    <svg className="lock" width="11" height="12" viewBox="0 0 11 12" aria-hidden="true">
      <rect x="1" y="5" width="9" height="6.5" rx="1.6" fill="currentColor" />
      <path d="M3 5V3.6a2.5 2.5 0 0 1 5 0V5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
