"use client";

// The frame gallery (/frames): every frame design rendered live with the real renderer.
// Pick a code sample, theme and background to preview them, then open one in the studio.
// Coming from the studio, the link carries your settings (#s=...), so you can preview your
// own code and go back without losing anything.

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FRAMES, FRAME_CATEGORIES, type FrameCategory, type FrameId } from "@/lib/frames";
import { fontStack, THEMES } from "@/lib/options";
import { highlight } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { clearMeasureCache, renderToCanvas, type RenderInput } from "@/lib/render";
import { drawAnimFrame, prepare, type Prepared } from "@/lib/animate";
import { DEFAULTS, decodeSettings, encodeSettings, type Background, type Settings } from "@/lib/store";
import { EMPTY_PROBLEM } from "@/lib/problem";
import { firstLines } from "@/lib/annotate";
import { Arrow, Footer, Nav, WRAP } from "./landing/Landing";
import { motionPaused } from "@/lib/motion";

const SAMPLES = {
  cpp: {
    label: "C++",
    lang: "cpp",
    filename: "lower_bound.cpp",
    code: `int lo = 0, hi = n;          // answer in [lo, hi]
while (lo < hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] >= x) hi = mid;
    else lo = mid + 1;
}
return lo;`,
  },
} as const;

type SampleId = keyof typeof SAMPLES | "yours";

export default function FrameGallery() {
  const [base, setBase] = useState<Partial<Settings> | null>(null);
  const [ready, setReady] = useState(false);
  const [sample, setSample] = useState<SampleId>("cpp");
  const [filter, setFilter] = useState<FrameCategory | "all">("all");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  // What the live (typing) previews need: one input per frame, plus a key that changes with it.
  const [live, setLive] = useState<{ key: string; inputs: Record<string, RenderInput> } | null>(null);

  // Settings passed in from the studio (if any).
  useEffect(() => {
    const fromLink = decodeSettings(window.location.hash);
    if (fromLink) {
      setBase(fromLink);
      if (fromLink.code?.trim()) setSample("yours");
    }
    setReady(true);
  }, []);

  // Theme, background and glass come from the studio (set them there); defaults otherwise.
  const font = base?.font ?? DEFAULTS.font;
  const theme = base?.theme ?? DEFAULTS.theme;
  // From the studio: its background for every frame. Opened directly: one gradient per style,
  // so the gallery has some colour rhythm.
  const studioBg: Background | null = base?.background ?? null;
  const bgFor = (c: FrameCategory): Background => studioBg ?? { kind: "gradient", id: CAT[c].bg };
  const background = studioBg ?? DEFAULTS.background;
  const glass = base?.glass ?? 0;
  const bgKey = JSON.stringify(background);
  const src = useMemo(() => {
    if (sample === "yours" && base?.code) {
      // Cards are small: the first lines are enough to see the frame around your code.
      return { code: firstLines(base.code, 14), lang: base.lang ?? DEFAULTS.lang, filename: base.filename ?? "" };
    }
    const k = sample === "yours" ? "cpp" : sample;
    return SAMPLES[k];
  }, [sample, base]);

  // Draw every frame with the real renderer.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    (async () => {
      if (await ensureFont(font)) clearMeasureCache();
      const hl = await highlight(src.code, src.lang, theme);
      if (cancelled) return;
      const inputs: Record<string, RenderInput> = {};
      for (const f of FRAMES) {
        const s: Settings = {
          ...DEFAULTS,
          ...(base ?? {}),
          code: src.code,
          lang: src.lang,
          filename: src.filename,
          theme,
          background: bgFor(f.category),
          frame: f.id,
          glass,
          font,
          fontSize: 14,
          padding: 34,
          width: "auto",
          size: "auto",
          autoFit: false,
          showWindow: true,
          lineNumbers: true,
          watermark: "",
          highlights: [],
          problem: EMPTY_PROBLEM,
          mode: "image",
        };
        inputs[f.id] = { hl, s, fontStack: fontStack(font) };
      }
      setLive({ key: `${theme}|${font}|${glass}|${JSON.stringify(background)}|${src.code.length}|${src.code.slice(0, 40)}`, inputs });

      // Draw the frames one at a time with a short break between, so the page never freezes.
      // Each picture appears as soon as it's ready; the old picture stays until then.
      for (const f of FRAMES) {
        if (cancelled) return;
        const canvas = renderToCanvas(inputs[f.id], 2).canvas;
        const url = await new Promise<string>((resolve) =>
          canvas.toBlob ? canvas.toBlob((b) => resolve(b ? URL.createObjectURL(b) : canvas.toDataURL("image/png")), "image/png") : resolve(canvas.toDataURL("image/png")),
        );
        if (cancelled) return URL.revokeObjectURL(url);
        setThumbs((t) => {
          if (t[f.id]?.startsWith("blob:")) URL.revokeObjectURL(t[f.id]);
          return { ...t, [f.id]: url };
        });
        await new Promise((r) => setTimeout(r, 16));
      }
    })();
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, src, theme, bgKey, font, base, glass]);

  const hrefFor = (id: FrameId) =>
    `/studio#s=${encodeSettings({
      ...DEFAULTS,
      ...(base ?? {}),
      frame: id,
      showWindow: true, // as in the preview
      background: bgFor(FRAMES.find((f) => f.id === id)!.category),
    } as Settings)}`;

  const current = base?.frame;
  const count = (c: FrameCategory) => FRAMES.filter((f) => f.category === c).length;
  const groups = FRAME_CATEGORIES.filter((c) => filter === "all" || filter === c.id).map((c) => ({
    ...c,
    frames: FRAMES.filter((f) => f.category === c.id),
  }));
  const numberOf = (id: FrameId) => FRAMES.findIndex((f) => f.id === id) + 1;

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Nav active="frames" />

      {/* ------------------------------------------------ header */}
      <section className="relative isolate overflow-hidden">
        <div className="glow-violet pointer-events-none absolute right-[4%] top-[-25%] -z-10 h-[520px] w-[520px] opacity-60" />
        <div className="glow-ac pointer-events-none absolute bottom-[-55%] left-[-12%] -z-10 h-[460px] w-[760px] opacity-50" />
        <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}>
          <div>
            <p className="eyebrow">Frame gallery</p>
            <h1 className="display mt-5 text-[46px] leading-[0.95] sm:text-[72px]">
              Pick a frame.
              <br />
              <span className="text-[var(--muted)]">Make it yours.</span>
            </h1>
            <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-[var(--muted)]">
              {FRAMES.length} hand-made frames, from quiet to loud. Every preview is drawn live by the same renderer the
              studio uses, so what you see is exactly what you export.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#gallery" className="btn btn-ac btn-lg">
                Browse {FRAMES.length} frames <span aria-hidden="true">↓</span>
              </a>
              <Link
                href={base ? `/studio#s=${encodeSettings({ ...DEFAULTS, ...base } as Settings)}` : "/studio"}
                className="btn btn-lg"
              >
                {base ? "Back to the studio" : "Open the studio"}
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-[var(--muted)]">
              {["Works with every theme", "Glass on any frame", "PNG · SVG · MP4 · GIF"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[rgba(62,230,138,0.15)] text-[10px] text-[var(--ac-text)]">✓</span>
                  {t}
                </li>
              ))}
            </ul>

            {sample === "yours" && (
              <p className="pix mt-6 inline-flex items-center gap-2 rounded-[8px] border border-[var(--line-2)] bg-[var(--panel)] px-3 py-2 text-[11.5px] uppercase tracking-[0.06em] text-[var(--ac-text)]">
                <span className="pulse-dot h-2 w-2 rounded-full bg-[var(--ac)]" /> previewing your code from the studio
              </p>
            )}
          </div>

          <Showcase thumbs={thumbs} hrefFor={hrefFor} />
        </div>
      </section>

      {/* ------------------------------------------------ category bar */}
      <div className="z-30 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--ink)_96%,transparent)] lg:sticky lg:top-[68px]">
        <div className={`${WRAP} scroll-thin flex items-center gap-2 overflow-x-auto py-3`}>
          <CategoryChip on={filter === "all"} onClick={() => setFilter("all")} color="var(--text)" label="All" n={FRAMES.length} />
          {FRAME_CATEGORIES.map((c) => (
            <CategoryChip
              key={c.id}
              on={filter === c.id}
              onClick={() => setFilter(c.id)}
              color={CAT[c.id].color}
              label={c.label}
              n={count(c.id)}
            />
          ))}
          <span className="ml-auto hover-only hidden shrink-0 text-[13px] text-[var(--faint)] md:block">Hover a frame to watch it type</span>
        </div>
      </div>

      {/* ------------------------------------------------ frames, grouped by style */}
      <main id="gallery" className={`${WRAP} scroll-mt-40 pb-10`}>
        {groups.map((g, gi) => (
          <section key={g.id} className="pt-16">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--line)] pb-4">
              <div className="flex items-center gap-3">
                <span className="pix text-[12px] text-[var(--faint)]">{String(gi + 1).padStart(2, "0")}</span>
                <span className="h-3 w-3 rounded-[3px]" style={{ background: CAT[g.id].color, boxShadow: `0 0 14px ${CAT[g.id].color}` }} />
                <h2 className="display text-[30px] leading-none">{g.label}</h2>
                <span className="pix rounded-[5px] border border-[var(--line)] px-1.5 py-[3px] text-[10.5px] text-[var(--muted)]">
                  {g.frames.length} frames
                </span>
              </div>
              <p className="text-[15px] text-[var(--muted)]">{CAT[g.id].line}</p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {g.frames.map((f, i) => {
                const color = CAT[f.category].color;
                const inUse = current === f.id;
                // On wide screens a couple of cards are double width so every row of 3 is full,
                // without changing the order: the first card (row 1 = wide + 1), and if needed
                // the 4th (row 2 = 1 + wide).
                const extra = (3 - (g.frames.length % 3)) % 3;
                const featured = (extra >= 1 && i === 0) || (extra === 2 && i === 3);
                return (
                  <article
                    key={f.id}
                    className={`frame-card card group relative flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 ${
                      featured ? "xl:col-span-2" : ""
                    }`}
                    style={{ ["--cat" as string]: color }}
                  >
                    <div className="frame-card-art relative grid min-h-[230px] flex-1 place-items-center overflow-hidden border-b border-[var(--line)] px-5 pb-5 pt-11">
                      {thumbs[f.id] ? (
                        <div className={`w-full ${featured ? "xl:max-w-[430px]" : ""}`}>
                          <LivePreview
                            thumb={thumbs[f.id]}
                            label={f.label}
                            index={i}
                            liveKey={live ? `${f.id}|${live.key}` : ""}
                            input={live?.inputs[f.id]}
                          />
                        </div>
                      ) : (
                        <span className="h-[70%] w-[85%] animate-pulse rounded-[12px] bg-[var(--panel-2)]" />
                      )}
                      <span className="pix absolute left-3.5 top-3.5 rounded-[6px] bg-[color-mix(in_srgb,var(--ink)_80%,transparent)] px-2 py-1 text-[10.5px] tracking-[0.06em] text-[var(--muted)]">
                        {String(numberOf(f.id)).padStart(2, "0")}
                      </span>
                      {inUse && (
                        <span className="pix absolute right-3.5 top-3.5 rounded-[6px] bg-[var(--ac)] px-2 py-1 text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink)]">
                          in use
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 p-4 pl-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="display truncate text-[20px] leading-none">{f.label}</h3>


                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-snug text-[var(--muted)]">{f.blurb}</p>
                      </div>
                      <Link
                        href={hrefFor(f.id)}
                        className="btn use-btn h-10 shrink-0 px-3.5 text-[14px] font-[650]"
                        aria-label={`Use the ${f.label} frame`}
                      >
                        Use <Arrow />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {/* closing call to action */}
        <div className="card relative mt-16 overflow-hidden px-6 py-10 text-center sm:px-10">
          <div className="glow-ac pointer-events-none absolute left-1/2 top-0 -z-0 h-[260px] w-[620px] -translate-x-1/2 -translate-y-1/2 opacity-60" />
          <div className="relative">
            <p className="eyebrow justify-center">Then in the studio</p>
            <h2 className="display mt-4 text-[32px] leading-none sm:text-[44px]">Theme it. Glass it. Animate it.</h2>
            <p className="mx-auto mt-4 max-w-[52ch] text-[15.5px] text-[var(--muted)]">
              Every frame works with all {THEMES.length} themes, every background, the glass effect, highlights, carousels and MP4 / GIF
              export. You can switch frames there any time too.
            </p>
            <Link
              href={base ? `/studio#s=${encodeSettings({ ...DEFAULTS, ...base } as Settings)}` : "/studio"}
              className="btn btn-ac mt-7 inline-flex text-[15px] font-[650]"
            >
              {base ? "Back to the studio" : "Open the studio"} <Arrow />
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

/** Colour and one-line description for each style group. */
const CAT: Record<FrameCategory, { color: string; bg: string; line: string }> = {
  clean: { color: "#59c9ff", bg: "ocean", line: "Quiet frames that let the code do the talking." },
  glow: { color: "#8f6dff", bg: "royal", line: "Light, blur and colour around the window." },
  device: { color: "#3ee68a", bg: "lime", line: "Your code on real screens and in real apps." },
  bold: { color: "#ff9a3c", bg: "sunset", line: "Thick lines and hard shadows that pop in a feed." },
  retro: { color: "#ffd84a", bg: "peach", line: "Old-school computers, paper and print." },
};

function CategoryChip({ on, onClick, color, label, n }: { on: boolean; onClick: () => void; color: string; label: string; n: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-[10px] border-[1.5px] px-3.5 text-[14px] font-[600] transition ${
        on ? "bg-[var(--panel-2)] text-[var(--text)]" : "border-[var(--line)] bg-transparent text-[var(--muted)] hover:bg-[var(--panel)] hover:text-[var(--text)]"
      }`}
      style={on ? { borderColor: color } : undefined}
    >
      <span className="h-2 w-2 rounded-[2px]" style={{ background: color }} />
      {label}
      <span className="pix text-[10.5px] opacity-60">{n}</span>
    </button>
  );
}

/** Header showcase: cycles through every frame, big and live-looking. Pauses on hover. */
function Showcase({ thumbs, hrefFor }: { thumbs: Record<string, string>; hrefFor: (id: FrameId) => string }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const f = FRAMES[i];
  const ready = !!thumbs[f.id];
  const has = useRef(thumbs);
  has.current = thumbs;
  // Step to the next (or previous) frame whose picture is ready.
  const stepTo = (v: number, d: number) => {
    for (let n = 1; n <= FRAMES.length; n++) {
      const j = (v + d * n + FRAMES.length * n) % FRAMES.length;
      if (has.current[FRAMES[j].id]) return j;
    }
    return v;
  };

  useEffect(() => {
    if (!ready || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((v) => stepTo(v, 1)), 2600);
    return () => clearInterval(t);
    // `i` restarts the wait after every change, so a frame you picked gets its full turn too.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, paused, i]);

  const color = CAT[f.category].color;
  const go = (d: number) => setI((v) => stepTo(v, d));

  return (
    <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {/* stacked cards behind, for depth */}
      <div className="absolute inset-x-8 -bottom-3 top-6 rounded-[22px] border border-[var(--line)] bg-[var(--panel)] opacity-60" />
      <div className="absolute inset-x-4 -bottom-1.5 top-3 rounded-[22px] border border-[var(--line)] bg-[var(--panel)] opacity-80" />

      <div className="card relative overflow-hidden rounded-[22px]">
        <div className="graph-paper relative grid aspect-[16/11] place-items-center overflow-hidden bg-[var(--ink)] p-6">
          {ready ? (
            FRAMES.map((fr, k) =>
              !thumbs[fr.id] ? null : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={fr.id}
                src={thumbs[fr.id]}
                alt={k === i ? `${fr.label} frame` : ""}
                aria-hidden={k !== i}
                className="absolute max-h-[86%] max-w-[90%] rounded-[16px] object-contain shadow-[0_24px_60px_-18px_rgba(0,0,0,0.7)] ring-1 ring-white/10 transition-all duration-700 ease-out"
                style={{ opacity: k === i ? 1 : 0, transform: `scale(${k === i ? 1 : 0.96}) translateY(${k === i ? 0 : 8}px)` }}
              />
            ))
          ) : (
            <span className="h-[70%] w-[85%] animate-pulse rounded-[14px] bg-[var(--panel-2)]" />
          )}
        </div>
        <div className="flex items-center gap-3 border-t border-[var(--line)] px-5 py-3.5">
          <span className="pix text-[11px] text-[var(--faint)]">
            {String(i + 1).padStart(2, "0")} / {FRAMES.length}
          </span>
          <span className="display text-[19px] leading-none">{f.label}</span>
          <span className="cat-pill pix rounded-[5px] px-1.5 py-[3px] text-[9.5px] uppercase tracking-[0.06em]" style={{ ["--c" as string]: color }}>
            {FRAME_CATEGORIES.find((c) => c.id === f.category)?.label}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" className="btn h-9 w-9 justify-center !px-0" onClick={() => go(-1)} aria-label="Previous frame">
              ‹
            </button>
            <button type="button" className="btn h-9 w-9 justify-center !px-0" onClick={() => go(1)} aria-label="Next frame">
              ›
            </button>
            <Link href={hrefFor(f.id)} className="btn btn-ac h-9 px-3 text-[13.5px] font-[650]">
              Use <Arrow />
            </Link>
          </div>
        </div>
        {/* progress bar for the auto-advance */}
        {!paused && ready && <span key={i} className="showcase-progress absolute bottom-0 left-0 h-[2px]" style={{ background: color }} />}
      </div>
    </div>
  );
}

/**
 * One gallery preview, brought to life:
 *  - it floats gently all the time,
 *  - it tilts toward the mouse with a soft glare,
 *  - it types itself out once when it scrolls into view, and again (on a loop) while hovered.
 * The typing uses the studio's own animation engine, so it is exactly what an MP4 export shows.
 */
function LivePreview({
  thumb,
  label,
  index,
  liveKey,
  input,
}: {
  thumb: string;
  label: string;
  index: number;
  liveKey: string;
  input?: RenderInput;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const prep = useRef<{ key: string; P: Prepared } | null>(null);
  const raf = useRef(0);
  const [playing, setPlaying] = useState(false);
  const seen = useRef(false);

  const stop = () => {
    cancelAnimationFrame(raf.current);
    setPlaying(false);
  };

  const play = (loop: boolean) => {
    if (!input || !canvas.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (prep.current?.key !== liveKey) {
      const chars = input.s.code.replace(/\s/g, "").length;
      const P = prepare([input.hl], [input.s.code], input.s, input.fontStack, {
        typing: true,
        speed: Math.max(45, chars / 1.6), // about 1.6 s of typing, whatever the length
        hold: 1.4,
        morph: 0.6,
      });
      prep.current = { key: liveKey, P };
    }
    const P = prep.current.P;
    const c = canvas.current;
    c.width = Math.round(P.W * 2);
    c.height = Math.round(P.H * 2);
    const ctx = c.getContext("2d")!;
    cancelAnimationFrame(raf.current);
    setPlaying(true);
    let start = performance.now();
    const tick = (now: number) => {
      if (motionPaused()) {
        raf.current = requestAnimationFrame(tick);
        return;
      }
      let t = (now - start) / 1000;
      if (t >= P.duration) {
        if (!loop) return stop();
        start = now;
        t = 0;
      }
      drawAnimFrame(ctx, P, t, 2);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  // Type once the first time the card scrolls into view.
  useEffect(() => {
    const el = stage.current;
    if (!el || !input) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !seen.current) {
          seen.current = true;
          play(false);
          io.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey]);

  // New settings: the old animation is stale.
  useEffect(() => {
    stop();
    prep.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onMove = (e: React.PointerEvent) => {
    const el = stage.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-py * 7).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(px * 9).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${((px + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${((py + 0.5) * 100).toFixed(1)}%`);
  };
  const onLeave = () => {
    const el = stage.current;
    if (el) {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    }
    stop();
  };

  return (
    <div
      ref={stage}
      className="frame-stage w-full"
      onPointerEnter={(e) => e.pointerType !== "touch" && play(true)}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <div className="frame-float" style={{ animationDelay: `${-(index % 6) * 1.1}s` }}>
        <div className="frame-tilt relative overflow-hidden rounded-[14px] shadow-[0_20px_44px_-16px_rgba(0,0,0,0.75)] ring-1 ring-white/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumb}
            alt={`${label} frame preview`}
            className={`block h-auto w-full ${playing ? "invisible" : ""}`}
          />
          <canvas
            ref={canvas}
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full ${playing ? "" : "hidden"}`}
          />
          <span className="frame-glare pointer-events-none absolute inset-0" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
