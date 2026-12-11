"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Controls from "./Controls";
import { Logo } from "./Logo";
import { Segmented, Select } from "./ui";
import { highlight, type Highlighted } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { LANGUAGES, fontStack, langFromFilename } from "@/lib/options";
import { clearMeasureCache, renderToCanvas, renderToSVG, type Layout, type RenderInput } from "@/lib/render";
import { drawAnimFrame, prepare, segmentAt, stepAt, type Prepared } from "@/lib/animate";
import { Cancelled, exportGif, exportMp4, exportWebm, supportsMp4 } from "@/lib/exporters";
import { decodeSettings, encodeSettings, pickSettings, useStore } from "@/lib/store";
import { highlightInputs } from "@/lib/annotate";
import CarouselDialog from "./Carousel";

type Scale = 1 | 2 | 4;
type Mode = "image" | "animate";
const MODES: { value: Mode; label: string }[] = [
  { value: "image", label: "Image" },
  { value: "animate", label: "▶ Animate" },
];

/** Same line split as the highlighter, so line counts always agree. */
const splitLines = (code: string) => code.replace(/\t/g, "    ").replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
const MAX_STEPS = 12;
const FPS = 30;

export default function Studio() {
  const store = useStore();
  const settings = useMemo(() => pickSettings(store), [store]);
  const animating = store.mode === "animate";
  const multi = animating; // the mode that edits several versions of the code
  const [hl, setHl] = useState<Highlighted | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [layoutInfo, setLayoutInfo] = useState<Layout | null>(null);
  const [scale, setScale] = useState<Scale>(2);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Animation state
  const [active, setActive] = useState(0); // step being edited
  const [hls, setHls] = useState<Highlighted[] | null>(null);
  const [prep, setPrep] = useState<Prepared | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const timeRef = useRef(0);
  const [exporting, setExporting] = useState<{ label: string; done: number; total: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [carousel, setCarousel] = useState(false);

  const notify = useCallback((msg: string, ok = true) => {
    setToast({ msg, ok });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // 1. Load settings from a share link once.
  useEffect(() => {
    const fromLink = decodeSettings(window.location.hash);
    if (fromLink) useStore.getState().set(fromLink);
    setHydrated(true);
  }, []);

  // 2. Keep the URL in sync so the address bar is always a share link.
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      const url = `${window.location.pathname}${window.location.search}#s=${encodeSettings(settings)}`;
      window.history.replaceState(null, "", url);
    }, 400);
    return () => clearTimeout(t);
  }, [settings, hydrated]);

  // 3. Auto-detect the language from the filename.
  useEffect(() => {
    if (!settings.autoLang) return;
    const l = langFromFilename(settings.filename);
    if (l && l !== settings.lang) useStore.getState().set({ lang: l });
  }, [settings.filename, settings.autoLang, settings.lang]);

  // Animation needs at least one step.
  useEffect(() => {
    if (animating && store.steps.length === 0) store.set({ steps: [store.code] });
    const max = Math.max(1, store.steps.length);
    if (active >= max) setActive(max - 1);
  }, [animating, store, active]);

  // 4. Highlight (debounced while typing).
  const firstHl = useRef(true);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(
      async () => {
        try {
          const r = await highlight(settings.code, settings.lang, settings.theme);
          if (!cancelled) setHl(r);
        } catch (e) {
          console.error(e);
        }
      },
      firstHl.current ? 0 : 90,
    );
    firstHl.current = false;
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [settings.code, settings.lang, settings.theme]);

  // 4b. Highlight every step for the animation.
  const stepsKey = multi ? JSON.stringify(store.steps) : "";
  useEffect(() => {
    if (!multi || store.steps.length === 0) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await Promise.all(store.steps.map((c) => highlight(c, settings.lang, settings.theme)));
        if (!cancelled) setHls(r);
      } catch (e) {
        console.error(e);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multi, stepsKey, settings.lang, settings.theme]);

  // 5. Background image element.
  useEffect(() => {
    if (!store.bgImage) return setImg(null);
    const el = new Image();
    el.onload = () => setImg(el);
    el.src = store.bgImage;
  }, [store.bgImage]);

  const input = useMemo<RenderInput | null>(
    () =>
      hl
        ? {
            hl,
            s: settings,
            fontStack: fontStack(settings.font),
            bgImage: img,
            bgImageUrl: store.bgImage,
            problem: settings.problem.enabled ? settings.problem : undefined,
            ...highlightInputs(settings.highlights, settings.dimOthers, hl.lines.length),
          }
        : null,
    [hl, settings, img, store.bgImage],
  );

  // 6. Draw the still preview.
  useEffect(() => {
    if (animating || !canvasRef.current || !input) return;
    let cancelled = false;
    (async () => {
      if (await ensureFont(settings.font)) clearMeasureCache();
      if (cancelled || !canvasRef.current) return;
      const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
      const { layout } = renderToCanvas(input, dpr, canvasRef.current);
      setLayoutInfo(layout);
    })();
    return () => {
      cancelled = true;
    };
  }, [input, settings.font, animating]);

  // 6b. Prepare the animation whenever its steps or look change.
  useEffect(() => {
    if (!animating || !hls || hls.length !== store.steps.length) return;
    let cancelled = false;
    (async () => {
      if (await ensureFont(settings.font)) clearMeasureCache();
      if (cancelled) return;
      setPrep(
        prepare(hls, store.steps, settings, fontStack(settings.font), settings.anim, img, settings.problem.enabled ? settings.problem : undefined),
      );
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animating, hls, settings, img]);

  const drawAt = useCallback(
    (t: number) => {
      const c = canvasRef.current;
      if (!c || !prep) return;
      const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
      const w = Math.round(prep.W * dpr);
      const h = Math.round(prep.H * dpr);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      drawAnimFrame(c.getContext("2d")!, prep, t, dpr);
    },
    [prep],
  );

  // Start of the hold on a given step (where the editor's step is fully shown).
  const holdStart = useCallback(
    (step: number) => {
      if (!prep) return 0;
      const seg = prep.segments.find((s) => s.kind === "hold" && s.step === step);
      return seg ? seg.start + 0.001 : 0;
    },
    [prep],
  );

  // 7. Playback loop.
  useEffect(() => {
    if (!animating || !prep) return;
    if (!playing) {
      const t = Math.min(timeRef.current, prep.duration);
      drawAt(t);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      let t = timeRef.current + (now - last) / 1000;
      last = now;
      if (t > prep.duration + 0.4) t = 0; // short pause at the end, then loop
      timeRef.current = t;
      drawAt(Math.min(t, prep.duration));
      setTime(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animating, prep, playing, drawAt]);

  // While editing (paused), show the step being edited. Pausing alone doesn't move the playhead.
  const playingRef = useRef(playing);
  playingRef.current = playing;
  useEffect(() => {
    if (!animating || !prep || playingRef.current) return;
    const t = holdStart(active);
    timeRef.current = t;
    setTime(t);
    drawAt(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animating, prep, active]);

  const seek = (t: number) => {
    setPlaying(false);
    timeRef.current = t;
    setTime(t);
    drawAt(t);
  };

  // 8. Fit the preview inside the stage.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStage({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const frame = animating ? (prep ? { W: prep.W, H: prep.H } : null) : layoutInfo;
  const fit = frame && stage.w > 0 ? Math.min(1, stage.w / frame.W, stage.h / frame.H) : 1;
  const displayW = frame ? Math.floor(frame.W * fit) : undefined;
  const displayH = frame ? Math.floor(frame.H * fit) : undefined;

  // ---------- steps ----------

  const editorValue = multi ? (store.steps[active] ?? store.code) : store.code;
  const setEditor = (code: string) => {
    if (!multi) {
      store.set(store.steps.length ? { code, steps: [code, ...store.steps.slice(1)] } : { code });
      return;
    }
    const steps = [...store.steps];
    steps[active] = code;
    store.set(active === 0 ? { steps, code } : { steps });
  };
  const addStep = () => {
    if (store.steps.length >= MAX_STEPS) return notify(`Up to ${MAX_STEPS} steps`, false);
    const steps = [...store.steps];
    steps.splice(active + 1, 0, steps[active] ?? store.code);
    store.set({ steps });
    setActive(active + 1);
    setPlaying(false);
  };
  const removeStep = (i: number) => {
    if (store.steps.length <= 1) return;
    const steps = store.steps.filter((_, k) => k !== i);
    store.set(i === 0 ? { steps, code: steps[0] } : { steps });
    setActive(Math.max(0, Math.min(active, steps.length - 1) - (i < active ? 1 : 0)));
  };

  // ---------- export ----------

  const baseName = (settings.filename.trim().replace(/\.[^.]+$/, "") || "algoframe").replace(/[^\w.-]+/g, "-");

  const pngBlob = useCallback(async (): Promise<Blob> => {
    await ensureFont(settings.font);
    if (!input) throw new Error("not ready");
    const canvas = renderToCanvas(input, scale).canvas;
    return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("toBlob failed"))), "image/png"));
  }, [input, scale, settings.font]);

  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const savePng = async () => {
    setBusy(true);
    try {
      const name = `${baseName}${scale > 1 ? `@${scale}x` : ""}.png`;
      download(await pngBlob(), name);
      notify(`Saved ${name}`);
    } catch {
      notify("Export failed", false);
    } finally {
      setBusy(false);
    }
  };

  const saveSvg = () => {
    if (!input) return;
    const name = `${baseName}.svg`;
    download(new Blob([renderToSVG(input)], { type: "image/svg+xml" }), name);
    notify(`Saved ${name}`);
  };

  const copyImage = async () => {
    try {
      if (!("ClipboardItem" in window)) throw new Error("unsupported");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob() })]);
      notify("Image copied to clipboard");
    } catch {
      notify("Your browser blocked copying images. Use Export instead.", false);
    }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#s=${encodeSettings(settings)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify(store.background.kind === "image" ? "Link copied (images aren't included in links)" : "Share link copied");
    } catch {
      notify("Couldn't copy the link", false);
    }
  };

  const runExport = async (kind: "mp4" | "gif") => {
    if (!prep || exporting) return;
    setPlaying(false);
    const ac = new AbortController();
    abortRef.current = ac;
    const mp4 = kind === "mp4" && supportsMp4();
    const label = kind === "gif" ? "GIF" : mp4 ? "MP4" : "WebM";
    setExporting({ label, done: 0, total: 1 });
    const onProgress = (done: number, total: number) => setExporting({ label, done, total });
    try {
      await ensureFont(settings.font);
      let ext: "gif" | "mp4" | "webm" = kind === "gif" ? "gif" : mp4 ? "mp4" : "webm";
      let blob: Blob;
      if (kind === "gif") blob = await exportGif(prep, scale, onProgress, ac.signal);
      else if (mp4) {
        try {
          blob = await exportMp4(prep, scale, FPS, onProgress, ac.signal);
        } catch (e) {
          if (e instanceof Cancelled) throw e;
          // No usable H.264 encoder (some Linux/Firefox setups): record WebM instead.
          ext = "webm";
          setExporting({ label: "WebM", done: 0, total: 1 });
          blob = await exportWebm(prep, scale, FPS, (d, t) => setExporting({ label: "WebM", done: d, total: t }), ac.signal);
        }
      } else blob = await exportWebm(prep, scale, FPS, onProgress, ac.signal);
      download(blob, `${baseName}.${ext}`);
      notify(`Saved ${baseName}.${ext} · ${(blob.size / 1024 / 1024).toFixed(1)} MB`);
    } catch (e) {
      if (e instanceof Cancelled) notify("Export cancelled", false);
      else notify(e instanceof Error ? e.message : "Export failed", false);
    } finally {
      setExporting(null);
      abortRef.current = null;
      drawAt(timeRef.current);
    }
  };

  // Keyboard: Ctrl/Cmd+S exports, Ctrl/Cmd+Shift+C copies the image, Space plays/pauses.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const typing = (e.target as HTMLElement)?.closest("input, textarea, select");
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (animating) runExport("mp4");
        else savePng();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "c" && !animating) {
        e.preventDefault();
        copyImage();
      } else if (e.key === " " && animating && !typing) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const exportW = frame ? Math.round(frame.W * scale) : 0;
  const exportH = frame ? Math.round(frame.H * scale) : 0;
  const lineCount = editorValue.split("\n").length;
  const ready = animating ? !!prep : !!hl;
  const stillReady = !!input;
  const playStep = prep ? stepAt(prep, time) : 0;

  return (
    <div className="flex h-[100dvh] flex-col bg-[var(--ink)] text-[var(--text)]">
      {/* ---------- top bar ---------- */}
      <header className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--panel)] px-4">
        <div className="flex items-center gap-4">
          <Logo sub="studio" />
          <div className="hidden w-[200px] md:block">
            <Segmented<Mode>
              ariaLabel="Mode"
              value={store.mode}
              onChange={(mode) => {
                setPlaying(false);
                setActive(0);
                store.set({ mode });
              }}
              options={MODES}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden w-[124px] sm:block">
            <Segmented<Scale>
              ariaLabel="Export scale"
              value={scale}
              onChange={setScale}
              options={[
                { value: 1, label: "1x" },
                { value: 2, label: "2x" },
                { value: 4, label: "4x" },
              ]}
            />
          </div>
          <button type="button" className="btn btn-icon" onClick={copyLink} title="Copy share link" aria-label="Copy share link">
            <LinkIcon />
          </button>
          {animating ? (
            <>
              <button type="button" className="btn" onClick={() => runExport("gif")} disabled={!prep || !!exporting} title="Export a looping GIF">
                GIF
              </button>
              <button
                type="button"
                className="btn btn-ac"
                onClick={() => runExport("mp4")}
                disabled={!prep || !!exporting}
                title="Export video (Ctrl/Cmd + S)"
              >
                <DownloadIcon /> {supportsMp4() || typeof window === "undefined" ? "Export MP4" : "Export WebM"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn hidden lg:inline-flex"
                onClick={() => setCarousel(true)}
                disabled={!input}
                title="Split into slides for a LinkedIn or X carousel"
              >
                <SlidesIcon /> Carousel
              </button>
              <button
                type="button"
                className="btn hidden sm:inline-flex"
                onClick={saveSvg}
                disabled={!input}
                title="Download SVG"
              >
                SVG
              </button>
              <button type="button" className="btn" onClick={copyImage} disabled={!stillReady} title="Copy image (Ctrl/Cmd + Shift + C)">
                <CopyIcon /> <span className="hidden md:inline">Copy</span>
              </button>
              <button type="button" className="btn btn-ac" onClick={savePng} disabled={!stillReady || busy} title="Export PNG (Ctrl/Cmd + S)">
                <DownloadIcon /> Export
              </button>
            </>
          )}
        </div>
      </header>

      {/* ---------- workspace ---------- */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)_312px] lg:overflow-hidden">
        {/* stage (first on mobile) */}
        <section className="graph-paper relative order-1 flex h-[52vh] min-h-[320px] shrink-0 flex-col lg:order-2 lg:h-auto">
          {/* mode switch on small screens */}
          <div className="absolute left-1/2 top-3 z-10 w-[270px] -translate-x-1/2 md:hidden">
            <Segmented<Mode>
              ariaLabel="Mode"
              value={store.mode}
              onChange={(mode) => {
                setPlaying(false);
                setActive(0);
                store.set({ mode });
              }}
              options={MODES}
            />
          </div>
          <div className={`flex-1 p-8 lg:p-14 ${animating ? "pb-24 lg:pb-28" : ""}`}>
            <div ref={stageRef} className="flex h-full w-full items-center justify-center">
              <div className={`viewfinder ${ready ? "" : "hidden"}`}>
                <canvas ref={canvasRef} aria-label="Code image preview" className="block" style={{ width: displayW, height: displayH }} />
              </div>
              {!ready && <p className="tag text-[var(--muted)]">Compiling highlighter…</p>}
            </div>
          </div>

          {/* dock */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            {animating ? (
              <Player
                prep={prep}
                time={time}
                playing={playing}
                step={playStep}
                onToggle={() => setPlaying((p) => !p)}
                onSeek={seek}
                exportSize={`${exportW}×${exportH}`}
              />
            ) : (
              <div className="pointer-events-auto flex items-center gap-3 rounded-[12px] border-[1.5px] border-[var(--line-2)] bg-[rgba(21,18,29,0.92)] px-3 py-1.5 font-mono text-[11.5px] text-[var(--muted)] shadow-[0_3px_0_0_#000] backdrop-blur">
                {layoutInfo ? (
                  <>
                    <span className="rounded-[5px] bg-[var(--ac)] px-1.5 py-0.5 font-bold text-[var(--ink)]">AC</span>
                    <span className="text-[var(--text)]">
                      {exportW}×{exportH}
                    </span>
                    <span>
                      {layoutInfo.fontSize}px
                      {layoutInfo.fontSize !== settings.fontSize && <span className="text-[var(--tle)]"> fit</span>}
                    </span>
                    {layoutInfo.wrapped && <span className="text-[var(--tle)]">wrapped</span>}
                    {fit < 1 && <span className="hidden sm:inline">view {Math.round(fit * 100)}%</span>}
                  </>
                ) : (
                  <span>compiling…</span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* code editor */}
        <section className="order-2 flex min-h-[420px] flex-col border-t border-[var(--line)] bg-[var(--panel)] lg:order-1 lg:min-h-0 lg:border-r lg:border-t-0">
          <div className="flex items-center gap-2 border-b border-[var(--line)] p-3">
            <div className="relative min-w-0 flex-1">
              <FileIcon />
              <input
                value={store.filename}
                onChange={(e) => store.set({ filename: e.target.value.slice(0, 80) })}
                placeholder="solution.cpp"
                aria-label="Filename"
                className="field pl-8 font-mono text-[13px]"
              />
            </div>
            <div className="w-[136px] shrink-0">
              <Select
                ariaLabel="Language"
                value={store.autoLang ? "auto" : store.lang}
                onChange={(v) =>
                  v === "auto"
                    ? store.set({ autoLang: true, lang: langFromFilename(store.filename) ?? store.lang })
                    : store.set({ autoLang: false, lang: v })
                }
                options={[
                  { value: "auto", label: `Auto · ${LANGUAGES.find((l) => l.id === store.lang)?.label ?? store.lang}` },
                  ...LANGUAGES.map((l) => ({ value: l.id, label: l.label })),
                ]}
              />
            </div>
          </div>

          {animating && (
            <StepTabs
              count={Math.max(1, store.steps.length)}
              active={active}
              playing={playing ? playStep : -1}
              onSelect={(i) => {
                setPlaying(false);
                setActive(i);
              }}
              onAdd={addStep}
              onRemove={removeStep}
            />
          )}

          <CodeEditor value={editorValue} onChange={setEditor} />
          <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-2 font-mono text-[11px] text-[var(--faint)]">
            <span className="truncate">
              {animating && `step ${active + 1} · `}
              {lineCount} lines · {editorValue.length} chars
            </span>
            <span className="hidden whitespace-nowrap sm:inline">{animating ? "Space plays" : "Tab inserts 4 spaces"}</span>
          </div>
        </section>

        {/* inspector */}
        <div className="order-3 border-t border-[var(--line)] lg:min-h-0 lg:border-t-0">
          <Controls notify={notify} />
        </div>
      </div>

      {carousel && input && (
        <CarouselDialog input={input} baseName={baseName} onClose={() => setCarousel(false)} notify={notify} />
      )}

      {/* export progress */}
      {exporting && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[rgba(11,10,15,0.72)] backdrop-blur-sm" role="dialog" aria-label="Exporting">
          <div className="card w-[min(420px,calc(100vw-32px))] p-6">
            <p className="eyebrow">Rendering {exporting.label}</p>
            <p className="display mt-3 text-[34px] tabular-nums">
              {Math.round((exporting.done / Math.max(1, exporting.total)) * 100)}%
            </p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--panel-3)]">
              <div
                className="h-full rounded-full bg-[var(--ac)] transition-[width] duration-150"
                style={{ width: `${(exporting.done / Math.max(1, exporting.total)) * 100}%` }}
              />
            </div>
            <p className="mt-3 text-[13px] text-[var(--muted)]">
              {exporting.label === "WebM"
                ? "Recording in real time. Keep this tab open."
                : "Encoding in your browser. Nothing is uploaded."}
            </p>
            <div className="mt-5 flex justify-end">
              <button type="button" className="btn" onClick={() => abortRef.current?.abort()}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* toast */}
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-[11px] border-[1.5px] bg-[var(--panel-2)] px-4 py-2.5 text-sm font-medium shadow-[0_3px_0_0_#000] transition-all duration-300 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        } ${toast && !toast.ok ? "border-[var(--wa)]" : "border-[var(--ac)]"}`}
      >
        {toast && (
          <span
            className={`rounded-[5px] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ink)] ${
              toast.ok ? "bg-[var(--ac)]" : "bg-[var(--wa)]"
            }`}
          >
            {toast.ok ? "AC" : "WA"}
          </span>
        )}
        {toast?.msg}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- player */

function Player({
  prep,
  time,
  playing,
  step,
  onToggle,
  onSeek,
  exportSize,
}: {
  prep: Prepared | null;
  time: number;
  playing: boolean;
  step: number;
  onToggle: () => void;
  onSeek: (t: number) => void;
  exportSize: string;
}) {
  const dur = prep?.duration ?? 0;
  const t = Math.min(time, dur);
  const seg = prep ? segmentAt(prep, t) : null;
  const label = !seg ? "" : seg.kind === "type" ? "typing" : seg.kind === "morph" ? `step ${seg.from + 1} → ${seg.to + 1}` : `step ${seg.step + 1}`;
  return (
    <div className="pointer-events-auto flex w-full max-w-[640px] items-center gap-3 rounded-[14px] border-[1.5px] border-[var(--line-2)] bg-[rgba(21,18,29,0.94)] px-2.5 py-2 font-mono text-[11.5px] text-[var(--muted)] shadow-[0_3px_0_0_#000] backdrop-blur">
      <button
        type="button"
        onClick={onToggle}
        disabled={!prep}
        aria-label={playing ? "Pause" : "Play"}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--ac)] text-[var(--ink)] shadow-[0_2px_0_0_var(--ac-shadow)] transition active:translate-y-px disabled:opacity-40"
      >
        {playing ? (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
            <rect x="2.5" y="2" width="3.2" height="10" rx="1" />
            <rect x="8.3" y="2" width="3.2" height="10" rx="1" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
            <path d="M3.5 2.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L4.4 1.7a.6.6 0 0 0-.9.5z" />
          </svg>
        )}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="relative h-5">
          {/* step markers */}
          {prep?.segments
            .filter((s) => s.kind === "hold")
            .map((s) => (
              <span
                key={s.start}
                className="pointer-events-none absolute top-1/2 h-2 w-[2px] -translate-y-1/2 rounded bg-[var(--line-2)]"
                style={{ left: `${(s.start / Math.max(0.001, dur)) * 100}%` }}
              />
            ))}
          <input
            type="range"
            min={0}
            max={Math.max(0.01, dur)}
            step={0.01}
            value={t}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Timeline"
            className="range absolute inset-0 h-full w-full bg-transparent"
            style={{ background: "transparent" }}
          />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -z-0 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-[var(--panel-3)]">
            <div className="h-full bg-[var(--ac)]" style={{ width: `${(t / Math.max(0.001, dur)) * 100}%` }} />
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className={playing ? "text-[var(--ac)]" : ""}>{label}</span>
          <span>
            <span className="text-[var(--text)] tabular-nums">{t.toFixed(1)}</span> / {dur.toFixed(1)}s ·{" "}
            <span className="hidden sm:inline">{exportSize} · </span>
            {prep?.steps.length ?? 0} step{(prep?.steps.length ?? 0) === 1 ? "" : "s"}
            <span className="sr-only">, on step {step + 1}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- step tabs */

function StepTabs({
  count,
  active,
  playing,
  onSelect,
  onAdd,
  onRemove,
}: {
  count: number;
  active: number;
  playing: number;
  onSelect: (i: number) => void;
  onAdd: () => void;
  onRemove: (i: number) => void;
}) {
  return (
    <div className="border-b border-[var(--line)] px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="tag mr-1 text-[var(--faint)]">Steps</span>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="group relative">
            <button
              type="button"
              onClick={() => onSelect(i)}
              aria-pressed={i === active}
              className={`h-8 min-w-8 rounded-[8px] border-[1.5px] px-2.5 font-mono text-[12px] font-bold transition ${
                i === active
                  ? "border-[var(--ac)] bg-[rgba(62,230,138,0.12)] text-[var(--ac)]"
                  : "border-[var(--line)] bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--text)]"
              } ${i === playing ? "ring-2 ring-[var(--tle)] ring-offset-1 ring-offset-[var(--panel)]" : ""}`}
            >
              {i + 1}
            </button>
            {count > 1 && i === active && (
              <button
                type="button"
                onClick={() => onRemove(i)}
                aria-label={`Delete step ${i + 1}`}
                title="Delete this step"
                className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[var(--wa)] text-[10px] font-bold leading-none text-[var(--ink)]"
              >
                ×
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={onAdd}
          className="h-8 rounded-[8px] border-[1.5px] border-dashed border-[var(--line-2)] px-2.5 text-[12px] font-semibold text-[var(--muted)] transition hover:border-[var(--ac)] hover:text-[var(--ac)]"
          title="Copy this step into a new one after it"
        >
          + Step
        </button>
      </div>
      {count === 1 && (
        <p className="mt-2 text-[12px] leading-relaxed text-[var(--muted)]">
          Click <span className="font-semibold text-[var(--text)]">+ Step</span>, change the code, and AlgoFrame animates
          from one version to the next.
        </p>
      )}
    </div>
  );
}

function SlidesIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="1.5" y="3.5" width="9" height="9" rx="1.8" />
      <path d="M12.5 4.5v7M14.5 5.5v5" strokeLinecap="round" />
    </svg>
  );
}

/* ---------------------------------------------------------------- editor */

/** Textarea with a synced line-number gutter. */
function CodeEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const lines = value.split("\n").length;

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b } = e.currentTarget;
    onChange(value.slice(0, a) + "    " + value.slice(b));
    requestAnimationFrame(() => {
      if (ref.current) ref.current.selectionStart = ref.current.selectionEnd = a + 4;
    });
  };

  return (
    <div className="relative flex min-h-0 flex-1 bg-[var(--ink-2)]">
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-12 shrink-0 select-none overflow-hidden border-r border-[var(--line)] py-4 pr-3 text-right font-mono text-[12.5px] leading-[21px] text-[var(--faint)]"
      >
        {Array.from({ length: lines }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 20000))}
        onKeyDown={onKeyDown}
        onScroll={(e) => {
          if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        aria-label="Code"
        placeholder="Paste your solution here…"
        className="scroll-thin min-h-0 flex-1 resize-none bg-transparent px-4 py-4 font-mono text-[12.5px] leading-[21px] text-[var(--text)] caret-[var(--ac)] outline-none placeholder:text-[var(--faint)]"
      />
    </div>
  );
}

function FileIcon() {
  return (
    <svg
      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ac)]"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M4 1.5h5l3.5 3.5v9.5h-8.5z" />
      <path d="M9 1.5V5h3.5" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="5" y="5" width="9" height="9" rx="2" />
      <path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <path d="M6.5 9.5l3-3M7 4.5l1-1a3 3 0 0 1 4.2 4.2l-1 1M9 11.5l-1 1a3 3 0 0 1-4.2-4.2l1-1" />
    </svg>
  );
}
