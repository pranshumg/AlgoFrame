"use client";

// The scene gallery (/scenes): every live background, playing. A big stage shows the picked
// scene behind real code (yours, when you come from the studio), and the grid below plays each
// scene when you hover it. "Use this scene" opens the studio with it, keeping your settings.

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { paintScene, prepareScene, SCENES, type SceneId } from "@/lib/scenes";
import { fontStack } from "@/lib/options";
import { highlight, type Highlighted } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { clearMeasureCache, drawBackground, drawForeground, layout, usesGlass, drawFrame, type RenderInput, clearAll } from "@/lib/render";
import { DEFAULTS, decodeSettings, encodeSettings, motionOf, motionPatch, type Settings } from "@/lib/store";
import { EMPTY_PROBLEM } from "@/lib/problem";
import { firstLines } from "@/lib/annotate";
import { Arrow, Footer, Nav, WRAP } from "./landing/Landing";
import { motionPaused } from "@/lib/motion";

type Cat = "all" | "space" | "tech" | "nature" | "light" | "anime" | "epic";
const CATS: { id: Cat; label: string; color: string }[] = [
  { id: "all", label: "All", color: "#f3eff9" },
  { id: "space", label: "Space", color: "#8f6dff" },
  { id: "tech", label: "City & tech", color: "#59c9ff" },
  { id: "nature", label: "Nature", color: "#3ee68a" },
  { id: "light", label: "Light", color: "#ffe08a" },
  { id: "anime", label: "Anime", color: "#ff7ab8" },
  { id: "epic", label: "Epic", color: "#ff9a3c" },
];
const CAT_OF: Record<SceneId, Exclude<Cat, "all">> = {
  space: "space",
  warp: "space",
  galaxy: "space",
  wormhole: "space",
  city: "tech",
  circuit: "tech",
  pixel: "tech",
  sakura: "light",
  planes: "light",
  snowfall: "light",
  bubbles: "light",
  sea: "nature",
  dunes: "nature",
  peaks: "nature",
  forest: "nature",
  storm: "epic",
  embers: "nature",
  comic: "epic",
  rooftop: "anime",
  neonrain: "anime",
  cometsky: "anime",
  dusktrain: "anime",
  lanterns: "anime",
  aura: "anime",
  blackhole: "space",
  aurora: "nature",
  abyss: "nature",
  outrun: "tech",
  coderain: "tech",
  holo: "epic",
  graph: "tech",
  chrome: "epic",
  volcano: "nature",
  planetrise: "space",
  arcade: "tech",
  prism: "epic",
};
const BLURB: Record<SceneId, string> = {
  space: "Nebula clouds, twinkling stars and a ringed planet. A shooting star crosses now and then.",
  warp: "Stars stream past from the centre, like the jump to lightspeed.",
  galaxy: "A two-armed spiral galaxy, slowly turning.",
  wormhole: "Glowing rings rush toward you while sparks spiral out of a bright core.",
  city: "A night skyline under the moon, warning lights blinking and traffic streaking past.",
  circuit: "A circuit board with glowing traces, chips and pulses of light racing along them.",
  pixel: "Pixel-art night: blinking stars, drifting clouds and rolling hills.",
  sakura: "Soft sky, drifting clouds and cherry-blossom petals falling past.",
  planes: "A bright summer sky, fluffy clouds and paper planes gliding by with dotted trails.",
  snowfall: "A winter evening: snowy mountains, a cabin with warm windows, frosted pines and snow falling softly.",
  bubbles: "Pastel mint, lilac and peach, with shimmering soap bubbles floating up.",
  sea: "A bright day at sea: a sailboat rocking, gulls gliding and sunlight glinting on the waves.",
  dunes: "Warm dunes, drifting clouds and sand blowing in the wind.",
  peaks: "Moonlit mountain ranges fading into the mist, with stars twinkling overhead.",
  forest: "A misty pine forest under the moon, with fireflies glowing and fading as they wander.",
  storm: "Rolling clouds, slanted rain and lightning cracking across the sky.",
  embers: "A campfire under the stars, flames flickering and sparks drifting up.",
  comic: "Bold rays turning behind halftone dots, straight out of a comic.",
  rooftop: "A school rooftop at sunset, with blossom petals blowing past the railing.",
  neonrain: "A rainy street at night, neon signs flickering and glowing on the wet road.",
  cometsky: "A huge glowing sky, towering clouds and a comet trailing over a small town.",
  dusktrain: "A train glides over an arched bridge as the sun sets on the water.",
  lanterns: "Paper lanterns float up from a lake into the stars.",
  aura: "A power-up: a blazing aura, speed lines, sparks and rocks lifting off the ground.",
  blackhole: "A black hole bending light: a blazing disk, a lensed ring arching over the top and a razor-thin photon ring.",
  aurora: "Northern lights ripple in green and violet curtains over snowy peaks, mirrored in a still lake.",
  abyss: "Light shafts sway down into the deep while glowing jellyfish pulse their way up.",
  outrun: "A striped retro sun, neon-edged mountains, palm trees and a glowing grid racing toward you.",
  coderain: "Columns of glowing code pour down the screen in two layers of depth.",
  holo: "Iridescent colours drift behind glossy silk ribbons, finished with fine film grain.",
  graph: "A breadth-first search lights up a network hop by hop, labelling every node with its distance.",
  chrome: "Liquid chrome blobs merge and split, reflecting a bright sky and a warm floor.",
  volcano: "Lava runs down glowing channels while the crater throws sparks and a lit plume of smoke.",
  planetrise: "A ringed gas giant with drifting cloud bands and two little moons, rising over a cratered horizon.",
  arcade: "Pixel aliens march in formation while your ship fires back, with a score ticking up and CRT scanlines.",
  prism: "A turning crystal splits white light into rainbow beams that sweep across the dark.",
};

const SAMPLE = {
  code: `// Binary search on the answer
long long lo = 1, hi = 1e18;
while (lo < hi) {
    long long mid = lo + (hi - lo) / 2;
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
}
cout << lo << "\\n";`,
  lang: "cpp",
  filename: "solution.cpp",
};

const label = (id: SceneId) => SCENES.find((s) => s.id === id)?.label ?? id;

export default function SceneGallery() {
  const [base, setBase] = useState<Partial<Settings> | null>(null);
  const [sel, setSel] = useState<SceneId>(SCENES[0].id);
  const [hl, setHl] = useState<Highlighted | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(0.6); // height ÷ width of the stage picture

  // Coming from the studio: its settings ride along in the link.
  useEffect(() => {
    const fromLink = decodeSettings(window.location.hash);
    if (fromLink) {
      setBase(fromLink);
      if (fromLink.background?.kind === "scene") setSel(fromLink.background.id);
    }
  }, []);

  const font = base?.font ?? DEFAULTS.font;
  const theme = base?.theme ?? DEFAULTS.theme;
  const src = base?.code?.trim()
    ? { code: firstLines(base.code, 18), lang: base.lang ?? DEFAULTS.lang, filename: base.filename ?? "" }
    : SAMPLE;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (await ensureFont(font)) clearMeasureCache();
      const h = await highlight(src.code, src.lang, theme);
      if (!cancelled) setHl(h);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [font, theme, src.code, src.lang]);

  // The scene is read from a ref, so switching scenes doesn't rebuild the code window.
  const stageScene = useRef<SceneId>(sel);
  stageScene.current = sel;
  const stageSize = useRef<{ w: number; h: number; k: number } | null>(null);

  const input = useMemo<RenderInput | null>(() => {
    if (!hl) return null;
    const s: Settings = {
      ...DEFAULTS,
      ...(base ?? {}),
      code: src.code,
      lang: src.lang,
      filename: src.filename,
      theme,
      font,
      background: { kind: "scene", id: "warp" }, // replaced at draw time by the current scene
      liveBg: true,
      padding: 72,
      size: "auto",
      width: 680,
      autoFit: true,
      watermark: "",
      highlights: [],
      problem: EMPTY_PROBLEM,
      mode: "image",
    };
    return { hl, s, fontStack: fontStack(font) };
  }, [hl, base, src.code, src.lang, src.filename, theme, font]);

  // The stage: the window is drawn once, the scene underneath every frame.
  useEffect(() => {
    if (!input || !canvas.current) return;
    const c = canvas.current;
    const L = layout(input);
    setRatio(L.H / L.W);
    const dpr = Math.min(2, window.devicePixelRatio || 1) * 1.25;
    c.width = Math.round(L.W * dpr);
    c.height = Math.round(L.H * dpr);
    const ctx = c.getContext("2d")!;
    const glass = usesGlass(input);
    const fg = document.createElement("canvas");
    fg.width = c.width;
    fg.height = c.height;
    const f = fg.getContext("2d")!;
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawForeground(f, input, L);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stageSize.current = { w: L.W, h: L.H, k: dpr };
    const draw = (time?: number) => {
      const frame = { ...input, s: { ...input.s, background: { kind: "scene" as const, id: stageScene.current } }, time, loop: 12 };
      if (glass) return drawFrame(ctx, frame, L, dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      clearAll(ctx);
      drawBackground(ctx, frame, L.W, L.H);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(fg, 0, 0);
    };
    let raf = 0;
    let seen = false;
    let drawnScene: SceneId | null = null;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(c);
    const t0 = performance.now();
    // Only draws while on screen. With reduced motion it draws the still once per scene.
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (motionPaused()) return;
      if (!seen || document.hidden) return;
      if (!reduce) draw((now - t0) / 1000);
      else if (drawnScene !== stageScene.current) {
        drawnScene = stageScene.current;
        draw();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [input]);

  // A scene picked here opens in the studio with Live on, moving just like it does on this page.
  const hrefFor = (id: SceneId) => {
    const s = { ...DEFAULTS, ...(base ?? {}), background: { kind: "scene", id } } as Settings;
    return `/studio#s=${encodeSettings({ ...s, ...motionPatch(s, true, motionOf(s).typing) })}`;
  };


  return (
    <div className="relative overflow-x-clip">
      <Nav active="scenes" />

      <main>
      <Theatre sel={sel} onSelect={setSel} hrefFor={hrefFor} />

      {/* your code over the scene */}
      <section id="try" className="relative scroll-mt-20 overflow-hidden py-20">
        <div className="glow-violet pointer-events-none absolute left-1/2 top-1/2 h-[700px] w-[1200px] -translate-x-1/2 -translate-y-1/2 opacity-60" />
        <div className={`${WRAP} relative`}>
          <div className="mx-auto max-w-[44rem] text-center">
            <p className="eyebrow">
              <span className="text-[var(--ac)]">■</span> The real renderer · not a mockup
            </p>
            <h2 className="display mt-5 text-[36px] sm:text-[52px]">
              Behind <span className="shine-text">{base?.code?.trim() ? "your" : "real"} code.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-[34rem] text-[15px] leading-relaxed text-[var(--muted)]">
              Exactly what the studio draws: the window is still, the scene keeps moving.
              {base?.code?.trim() ? " This is your code from the studio." : ""}
            </p>
          </div>

          <div className="scene-stage force-dark relative mx-auto mt-12" style={{ maxWidth: Math.min(920, 780 / ratio) }}>
            <div className="deck rounded-[24px]">
              <div className="overflow-hidden rounded-[23px] bg-[var(--ink)]">
                <canvas ref={canvas} className="block h-auto w-full" role="img" aria-label={`${label(sel)} scene behind your code`} />
              </div>
            </div>
            <span className="pix absolute left-4 top-4 flex items-center gap-1.5 rounded-[7px] bg-black/55 px-2.5 py-1.5 text-[10px] text-white backdrop-blur">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--ac)]" /> live · {label(sel)}
            </span>
          </div>
        </div>
      </section>
      </main>

      <Footer />
    </div>
  );
}

/**
 * The full-screen theatre: the picked scene fills the screen, live. Switching wipes the new
 * scene in with a growing circle from where you clicked. It plays through the scenes on its own
 * (paused while you hover the dock) and follows the arrow keys.
 */
function Theatre({ sel, onSelect, hrefFor }: { sel: SceneId; onSelect: (id: SceneId) => void; hrefFor: (id: SceneId) => string }) {
  const box = useRef<HTMLElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const shown = useRef<SceneId>(sel); // what the back canvas plays
  const incoming = useRef<SceneId | null>(null);
  const [wipe, setWipe] = useState<{ n: number; x: number; y: number } | null>(null);
  const [auto, setAuto] = useState(true);
  const hold = useRef(false);
  const lastAuto = useRef(0); // when the current scene started its turn
  const bar = useRef<HTMLSpanElement>(null);
  const origin = useRef({ x: 50, y: 50 });
  const AUTO_MS = 7000;
  const theatreSize = useRef<{ w: number; h: number; k: number } | null>(null);

  // Build a scene's layers ahead of time at the theatre's size, so switching to it is instant.
  const prepare = (id: SceneId) => {
    const z = theatreSize.current;
    if (z && z.w > 0) prepareScene(id, z.w, z.h, z.k);
  };

  // After each switch (once the wipe is done), get the next and previous scenes ready.
  // On arrival this waits a little longer, so the first scene starts smoothly.
  const arrived = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => {
      const i = SCENES.findIndex((x) => x.id === sel);
      prepare(SCENES[(i + 1) % SCENES.length].id);
      prepare(SCENES[(i - 1 + SCENES.length) % SCENES.length].id);
    }, arrived.current ? 1200 : 3000);
    arrived.current = true;
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);

  // One render loop for both canvases, paused off screen.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let seen = true;
    let frames = 0;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    if (box.current) io.observe(box.current);
    const t0 = performance.now();
    lastAuto.current = performance.now();
    let size = { w: 0, h: 0, k: 1 };
    const fit = (c: HTMLCanvasElement) => {
      const r = c.getBoundingClientRect();
      const k = Math.min(1.5, window.devicePixelRatio || 1);
      if (c.width !== Math.round(r.width * k) || c.height !== Math.round(r.height * k)) {
        c.width = Math.round(r.width * k);
        c.height = Math.round(r.height * k);
      }
      size = { w: r.width, h: r.height, k };
      theatreSize.current = size;
    };
    const paint = (c: HTMLCanvasElement | null, id: SceneId, t?: number) => {
      if (!c) return;
      fit(c);
      const ctx = c.getContext("2d")!;
      ctx.setTransform(size.k, 0, 0, size.k, 0, 0);
      paintScene(ctx, id, size.w, size.h, t === undefined ? {} : { time: t, loop: 12 });
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (motionPaused()) return;
      if (!seen || document.hidden) {
        lastAuto.current = now - (bar.current ? (parseFloat(bar.current.style.width) || 0) * AUTO_MS / 100 : 0);
        return;
      }
      const t = reduce ? undefined : (now - t0) / 1000;
      paint(back.current, shown.current, t);
      // The first frame takes longest, so the scene fades in once it is running smoothly.
      if (++frames === 3 && back.current) back.current.style.opacity = "1";
      if (incoming.current) paint(front.current, incoming.current, t);
      // autoplay
      if (auto && !hold.current && !reduce) {
        const p = (now - lastAuto.current) / AUTO_MS;
        if (bar.current) bar.current.style.width = `${Math.min(100, p * 100)}%`;
        if (p >= 1) {
          lastAuto.current = now;
          const i = SCENES.findIndex((x) => x.id === (incoming.current ?? shown.current));
          origin.current = { x: 50, y: 50 };
          onSelect(SCENES[(i + 1) % SCENES.length].id);
        }
      } else if (hold.current) {
        lastAuto.current = now - (bar.current ? (parseFloat(bar.current.style.width) || 0) * AUTO_MS / 100 : 0);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  // A new pick: wipe it in over the old one, then make it the back layer.
  useEffect(() => {
    if (sel === shown.current && !incoming.current) return;
    incoming.current = sel;
    if (bar.current) bar.current.style.width = "0%";
    lastAuto.current = performance.now(); // every new scene gets its full turn, also one you picked
    setWipe((w) => ({ n: (w?.n ?? 0) + 1, ...origin.current }));
    const t = setTimeout(() => {
      shown.current = sel;
      incoming.current = null;
      setWipe(null);
    }, 950);
    return () => clearTimeout(t);
  }, [sel]);

  // Arrow keys.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; // browser shortcuts, like Alt+← for Back
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const i = SCENES.findIndex((x) => x.id === sel);
      origin.current = { x: e.key === "ArrowRight" ? 100 : 0, y: 50 };
      onSelect(SCENES[(i + (e.key === "ArrowRight" ? 1 : SCENES.length - 1)) % SCENES.length].id);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [sel, onSelect]);

  const go = (id: SceneId, e?: React.MouseEvent) => {
    if (e && box.current) {
      const r = box.current.getBoundingClientRect();
      origin.current = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
    }
    if (id !== sel) onSelect(id);
  };
  const step = (d: number, e: React.MouseEvent) => {
    const i = SCENES.findIndex((x) => x.id === sel);
    go(SCENES[(i + d + SCENES.length) % SCENES.length].id, e);
  };

  // keep the playing scene's thumbnail in view: centre it in the strip whenever it changes
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !on) return;
    el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [sel]);

  const cat = CATS.find((c) => c.id === CAT_OF[sel])!;
  const idx = SCENES.findIndex((x) => x.id === sel);
  const name = label(sel);

  return (
    <section ref={box} className="theatre force-dark relative isolate flex min-h-[calc(100svh-60px)] flex-col overflow-hidden sm:min-h-[calc(100svh-68px)]">
      <canvas ref={back} className="absolute inset-0 -z-20 h-full w-full opacity-0 transition-opacity duration-500" aria-hidden="true" />
      <canvas
        key={wipe?.n ?? "idle"}
        ref={front}
        className={`absolute inset-0 -z-10 h-full w-full ${wipe ? "theatre-wipe" : "opacity-0"}`}
        style={wipe ? ({ ["--wx" as string]: `${wipe.x}%`, ["--wy" as string]: `${wipe.y}%` } as React.CSSProperties) : undefined}
        aria-hidden="true"
      />
      {wipe && <span key={`ring-${wipe.n}`} className="theatre-ring -z-10" style={{ left: `${wipe.x}%`, top: `${wipe.y}%` }} aria-hidden="true" />}
      <div className="theatre-shade pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />

      <div className={`${WRAP} relative flex flex-1 flex-col justify-center py-14`}>
        <p className="eyebrow flex items-center gap-2 text-white/80">
          <span className="pulse-dot h-2 w-2 rounded-full bg-[var(--ac)]" />
          {SCENES.length} live scenes · now playing
        </p>
        <h1 key={sel} className="theatre-title display mt-5 text-[clamp(54px,10vw,148px)] leading-[0.88] text-white" aria-label={name}>
          {name.split("").map((ch, i) => (
            <span key={i} className="theatre-ch" style={{ animationDelay: `${i * 28}ms` }} aria-hidden="true">
              {ch === " " ? "\u00a0" : ch}
            </span>
          ))}
        </h1>
        <div key={`m-${sel}`} className="tab-in mt-6 flex max-w-[38rem] flex-col gap-5">
          <p className="flex items-center gap-3 text-[16.5px] leading-relaxed text-white/80">
            <span className="tag shrink-0 rounded-md px-2 py-1 text-[var(--ink)]" style={{ background: cat.color }}>
              {cat.label}
            </span>
            {BLURB[sel]}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={hrefFor(sel)} className="btn btn-ac btn-lg btn-shine">
              Use this scene <Arrow />
            </Link>
            <a href="#try" className="btn btn-lg !border-white/20 !bg-black/60">
              See it behind code
            </a>
          </div>
        </div>
        <span className="theatre-count pointer-events-none absolute bottom-24 right-5 hidden font-mono text-[clamp(60px,9vw,130px)] font-bold leading-none text-white/10 sm:right-8 md:block">
          {String(idx + 1).padStart(2, "0")}
        </span>
      </div>

      {/* dock */}
      <div
        className="relative z-10 border-t border-white/10 bg-black/70"
        onPointerEnter={() => (hold.current = true)}
        onPointerLeave={() => (hold.current = false)}
      >
        <div className={`${WRAP} flex items-center gap-3 py-3`}>
          <button type="button" onClick={(e) => step(-1, e)} className="theatre-arrow" aria-label="Previous scene">
            ‹
          </button>
          <div ref={strip} className="no-scrollbar relative flex flex-1 gap-2 overflow-x-auto px-1 py-1">
            {SCENES.map((sc, i) => {
              const on = sc.id === sel;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={(e) => go(sc.id, e)}
                  onPointerEnter={() => prepare(sc.id)}
                  onFocus={() => prepare(sc.id)}
                  title={sc.label}
                  aria-pressed={on}
                  className={`theatre-thumb relative h-[46px] w-[74px] shrink-0 overflow-hidden rounded-[9px] border-[1.5px] transition ${
                    on ? "border-[var(--ac)]" : "border-white/10 opacity-60 hover:opacity-100"
                  }`}
                >
                  <DockThumb i={i} />
                  {on && <span ref={bar} className="absolute bottom-0 left-0 h-[3px] w-0 bg-[var(--ac)]" />}
                </button>
              );
            })}
          </div>
          <button type="button" onClick={(e) => step(1, e)} className="theatre-arrow" aria-label="Next scene">
            ›
          </button>
          <button
            type="button"
            onClick={() => setAuto((a) => !a)}
            className="pix hidden h-10 shrink-0 items-center gap-2 rounded-[10px] border border-white/15 px-3 text-[10px] text-white/80 transition hover:text-white sm:flex"
            aria-pressed={auto}
          >
            {auto ? "❚❚ autoplay" : "▶ autoplay"}
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * The small pictures in the strip come from one ready-made image (6 per row, in the order of
 * SCENES), because drawing all of them on arrival made the first scene stutter.
 * Changed, added or reordered a scene? Make public/scene-thumbs.webp again (148 × 92 each).
 */
function DockThumb({ i }: { i: number }) {
  const rows = Math.ceil(SCENES.length / 6);
  return (
    <span
      className="block h-full w-full bg-white/5"
      style={{
        backgroundImage: "url(/scene-thumbs.webp)",
        backgroundSize: `600% ${rows * 100}%`,
        backgroundPosition: `${((i % 6) / 5) * 100}% ${(Math.floor(i / 6) / (rows - 1)) * 100}%`,
      }}
    />
  );
}
