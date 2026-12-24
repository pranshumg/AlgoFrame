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
  drawFrame,
  layout,
  type Layout,
  type RenderInput,
} from "@/lib/render";
import { FONTS, THEMES, fontStack } from "@/lib/options";
import { DEFAULTS, ANIM_DEFAULTS, type Settings } from "@/lib/store";
import { EMPTY_PROBLEM, type ProblemCard } from "@/lib/problem";
import { highlightInputs } from "@/lib/annotate";
import { prepare, drawAnimFrame, type Prepared } from "@/lib/animate";
import { buildDeck, renderSlide, type Deck } from "@/lib/compose";
import { motionPaused } from "@/lib/motion";

/* ------------------------------------------------------------------ content */

const CODE = `// smallest i with a[i] >= x
int lo = 0, hi = n;
while (lo < hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] >= x) hi = mid;
    else lo = mid + 1;
}
return lo;`;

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
    body: "Turn on Animate and your solution types itself out, character by character. Add Live and the scene moves behind it too.",
    chips: ["Typing", "Your speed", "MP4", "GIF"],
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
    key: "carousel",
    color: "#c084fc",
    kicker: "Carousels",
    title: "Long solution? Make slides.",
    body: "Split it into numbered 1080 px slides that stay readable on a phone, then download a PDF for LinkedIn or PNGs for X.",
    chips: ["PDF", "4:5", "1:1"],
  },
  {
    key: "style",
    color: "#59c9ff",
    kicker: "Themes & fonts",
    title: `${THEMES.length} themes. ${FONTS.length} fonts.`,
    body: "Tokyo Night, Dracula, Catppuccin, GitHub Light and a true black & white, highlighted by Shiki, the same engine VS Code uses.",
    chips: ["Shiki", "Ligatures", "Black & white"],
  },
];

/* ------------------------------------------------------------------ stage engine */

type Visual =
  | { kind: "still"; inp: RenderInput } // drawn once
  | { kind: "anim"; P: Prepared }
  | { kind: "slide"; deck: Deck; base: RenderInput; i: number };

type Built = { L: Layout; still?: HTMLCanvasElement };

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
  style: [STYLE_CYCLE.length, 1400],
  problem: [PROBLEMS.length, 2600],
  carousel: [3, 1700],
};

export default function FeatureReel() {
  const [active, setActive] = useState(0);
  const [sub, setSub] = useState(0);
  const [ready, setReady] = useState(false);
  const [slides, setSlides] = useState(3);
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
        case "style": {
          const [theme, font] = STYLE_CYCLE[s % STYLE_CYCLE.length];
          return { kind: "still", inp: plain({ theme, font, background: { kind: "gradient", id: "ocean" } }) };
        }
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
      if (v.kind === "still") {
        const L = layout(v.inp);
        const c = document.createElement("canvas");
        c.width = Math.round(L.W * k);
        c.height = Math.round(L.H * k);
        drawFrame(c.getContext("2d")!, v.inp, L, k);
        b = { L, still: c };
      } else if (v.kind === "slide") {
        b = { L: { W: v.deck.W, H: v.deck.H } as Layout, still: renderSlide(v.deck, v.i, v.base, k) };
      } else {
        b = { L: { W: v.P.W, H: v.P.H } as Layout };
      }
      cache.set(key, b);
      return b;
    };

    const draw = (now: number) => {
      const ch = CHAPTERS[activeRef.current].key;
      const s = subRef.current;
      const key = `${ch}:${ch === "animate" || ch === "highlight" ? 0 : s}`;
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
      }
      fit(w, h);
      if (v.kind === "still" || v.kind === "slide") {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(b.still!, 0, 0);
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
      const moving = ch === "animate";
      // Still chapters only redraw when the picture changes; moving ones at 30 fps.
      if (!moving && `${ch}:${ch === "highlight" ? 0 : subRef.current}` === shownKey) return;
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
        [CODE_LONG, "tokyo-night"],
      ];
      const results = await Promise.all(jobs.map(([code, theme]) => highlight(code, "cpp", theme)));
      if ((await fontsReady).some(Boolean)) clearMeasureCache();
      if (cancelled) return;
      jobs.forEach(([code, theme], i) => hls.set(`${theme}|${code}`, results[i]));

      const animBase = settings({ background: { kind: "gradient", id: "sunset" }, filename: "lower_bound.cpp" });
      anim = prepare([hlFor(CODE, "tokyo-night")], [CODE], animBase, fontStack("jetbrains"), {
        ...ANIM_DEFAULTS,
        speed: 55,
        hold: 2,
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
            <span className="reel-dot" /> Features
          </p>
          <h2 className="display mt-5 text-[40px] leading-[1.02] sm:text-[64px]">
            More than
            <br />
            <span className="reel-title-grad">a screenshot.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[15.5px] leading-relaxed text-[var(--muted)]">
            One snippet, five features. Every frame on the stage is drawn live by the same renderer the studio uses.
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
                <StageOverlay chapter={ch.key} sub={sub} slides={slides} />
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

        <div className="relative z-10 mt-10 flex justify-center lg:mt-14">
          <Link href="/studio" className="btn btn-lg btn-edge">
            Try them all in the studio →
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ overlays */

function StageOverlay({ chapter, sub, slides }: { chapter: string; sub: number; slides: number }) {
  let content: React.ReactNode = null;
  switch (chapter) {
    case "style": {
      const [th, fo] = STYLE_CYCLE[sub % STYLE_CYCLE.length];
      content = (
        <Pill key={sub}>
          <b>{THEMES.find((x) => x.id === th)?.label}</b> <span className="op">·</span> {FONTS.find((x) => x.id === fo)?.label}
        </Pill>
      );
      break;
    }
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
