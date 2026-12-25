"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Controls from "./Controls";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { Select } from "./ui";
import { highlight, type Highlighted } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { GRADIENTS, LANGUAGES, fontStack, langFromFilename } from "@/lib/options";
import { clearMeasureCache, renderToCanvas, safeScale, usesGlass, renderToSVG, type Layout, type RenderInput } from "@/lib/render";
import { drawAnimFrame, prepare, segmentAt, stepAt, type Prepared } from "@/lib/animate";
import { Cancelled, exportGif, exportMp4, exportWebm, even, supportsMp4, videoScale } from "@/lib/exporters";
import { DEFAULT_INDENT, detectIndent, reindent } from "@/lib/indent";
import { DEFAULTS, decodeSettings, encodeSettings, loadSession, motionOf, motionPatch, pickSettings, saveSession, useStore, type Background } from "@/lib/store";
import { highlightInputs } from "@/lib/annotate";
import CarouselDialog from "./Carousel";
import { motionPaused } from "@/lib/motion";

type Scale = 1 | 2 | 4;

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2];
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 2;
const FPS = 30;

export default function Studio() {
  const store = useStore();
  const settings = useMemo(() => pickSettings(store), [store]);
  const animating = store.mode === "animate";
  const multi = animating; // the mode that edits several versions of the code
  const [hl, setHl] = useState<Highlighted | null>(null);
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

  // "Accepted" celebration after a successful export or copy.
  const [win, setWin] = useState<{ n: number; label: string }>({ n: 0, label: "" });
  const celebrate = useCallback((label: string) => setWin((w) => ({ n: w.n + 1, label })), []);

  const notify = useCallback((msg: string, ok = true) => {
    setToast({ msg, ok });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Auto-save: remembers the work in this browser, but only once something changes, so just opening
  // someone's link doesn't replace your own work. `opened` is how things were on opening or last saved.
  const opened = useRef<string | null>(null);
  const autoSave = useCallback(() => {
    const now = JSON.stringify(pickSettings(useStore.getState()));
    if (opened.current !== null && now !== opened.current) saveSession(now);
    opened.current = now;
  }, []);

  // 1. Load settings once: from a share link, or else the work from last time.
  useEffect(() => {
    const fromLink = decodeSettings(window.location.hash);
    const last = loadSession();
    if (fromLink) {
      // The galleries' links carry the sample code when you have none there: keep your own code.
      const own = last && fromLink.code === DEFAULTS.code ? last : null;
      useStore.getState().set(
        own
          ? { ...fromLink, code: own.code, filename: own.filename, lang: own.lang, autoLang: own.autoLang, steps: [], problem: own.problem, highlights: own.highlights }
          : fromLink,
      );
    } else if (last) useStore.getState().set({ ...DEFAULTS, ...last });
    setHydrated(true);
    // Another share link pasted into this tab's address bar only changes the hash: load it too.
    // (Our own URL updates use replaceState, which doesn't fire this event.)
    const onHash = () => {
      const next = decodeSettings(window.location.hash);
      if (!next) return;
      autoSave();
      opened.current = null;
      useStore.getState().set({ ...DEFAULTS, ...next });
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("pagehide", autoSave);
    return () => {
      autoSave();
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("pagehide", autoSave);
    };
  }, [autoSave]);

  // 2. Keep the URL in sync so the address bar is always a share link.
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      const url = `${window.location.pathname}${window.location.search}#s=${encodeSettings(settings)}`;
      window.history.replaceState(null, "", url);
      autoSave();
    }, 400);
    return () => clearTimeout(t);
  }, [settings, hydrated, autoSave]);

  // 3. Auto-detect the language from the filename.
  useEffect(() => {
    if (!settings.autoLang) return;
    const l = langFromFilename(settings.filename);
    if (l && l !== settings.lang) useStore.getState().set({ lang: l });
  }, [settings.filename, settings.autoLang, settings.lang]);

  // The animation shows exactly the code in the editor (one version, no steps).
  useEffect(() => {
    if (!animating) return;
    if (store.steps.length !== 1 || store.steps[0] !== store.code) store.set({ steps: [store.code] });
    if (active !== 0) setActive(0);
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

  const input = useMemo<RenderInput | null>(
    () =>
      hl
        ? {
            hl,
            s: settings,
            fontStack: fontStack(settings.font),
            problem: settings.problem.enabled ? settings.problem : undefined,
            ...highlightInputs(settings.highlights, settings.dimOthers, hl.lines.length),
          }
        : null,
    [hl, settings],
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
        prepare(hls, store.steps, settings, fontStack(settings.font), settings.anim, settings.problem.enabled ? settings.problem : undefined,
          highlightInputs(settings.highlights, settings.dimOthers, hls[0].lines.length)),
      );
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animating, hls, settings]);

  const drawAt = useCallback(
    (t: number) => {
      const c = canvasRef.current;
      if (!c || !prep) return;
      const dpr = safeScale(prep.W, prep.H, Math.max(2, Math.min(3, window.devicePixelRatio || 1)));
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
    // Scenes drift slowly, so behind still code they need fewer frames (fewer still with glass).
    const gap = !prep.still ? 0 : usesGlass(prep.steps[0].inp) ? 48 : 31;
    const loop = (now: number) => {
      if (motionPaused() || now - last < gap) {
        raf = requestAnimationFrame(loop);
        return;
      }
      let t = timeRef.current + (now - last) / 1000;
      last = now;
      // Typed code pauses briefly at the end; a still one loops at once, so the scene never freezes.
      if (t > prep.duration + (settings.anim.typing ? 0.4 : 0)) t = 0;
      timeRef.current = t;
      drawAt(Math.min(t, prep.duration));
      setTime(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animating, prep, playing, drawAt, settings.anim.typing]);

  // Turning Live or Animate on plays from the start, so you see at once what it does.
  const { live, typing: typed } = motionOf(settings);
  useEffect(() => {
    timeRef.current = 0;
    setTime(0);
    setPlaying((live || typed) && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [live, typed]);

  // A background that can't move turns Live off by itself. With Animate off too, it's a still image.
  useEffect(() => {
    if (animating && !live && !typed) store.set({ mode: "image" });
  }, [animating, live, typed, store]);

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
  // Zoom: null means "fit to the stage"; a number is a fixed scale (1 = actual size).
  const [zoom, setZoom] = useState<number | null>(null);
  const scaleNow = zoom ?? fit;
  const displayW = frame ? Math.floor(frame.W * scaleNow) : undefined;
  const displayH = frame ? Math.floor(frame.H * scaleNow) : undefined;
  const zoomRef = useRef(scaleNow);
  zoomRef.current = scaleNow;
  const stepZoom = (dir: 1 | -1) => {
    const cur = zoomRef.current;
    const next = dir > 0 ? ZOOM_STEPS.find((z) => z > cur + 0.005) : [...ZOOM_STEPS].reverse().find((z) => z < cur - 0.005);
    if (next) setZoom(next);
  };

  // Ctrl + scroll (and trackpad pinch) zooms around the pointer.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const old = zoomRef.current;
      const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, old * Math.exp(-e.deltaY * 0.0025)));
      if (Math.abs(next - old) < 0.001) return;
      const r = el.getBoundingClientRect();
      const ox = e.clientX - r.left;
      const oy = e.clientY - r.top;
      const px = el.scrollLeft + ox;
      const py = el.scrollTop + oy;
      setZoom(next);
      requestAnimationFrame(() => {
        el.scrollLeft = px * (next / old) - ox;
        el.scrollTop = py * (next / old) - oy;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ---------- steps ----------

  const editorValue = store.code;
  // Indentation: read from the code, or the last one picked while nothing is indented yet.
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState(DEFAULT_INDENT);
  const indent = useMemo(() => detectIndent(editorValue) ?? tab, [editorValue, tab]);
  const changeIndent = (to: number) => {
    setTab(to);
    const t = editorRef.current;
    const next = reindent(editorValue, to);
    if (!t || next === editorValue) return;
    // Goes through the editor like typing, so Ctrl+Z brings the old indentation back.
    const line = t.value.slice(0, t.selectionStart).split("\n").length - 1;
    const { scrollTop } = t;
    const focused = document.activeElement === t;
    t.focus({ preventScroll: true });
    replaceRange(t, 0, t.value.length, next);
    const at = next.split("\n").slice(0, line).join("\n").length + (line ? 1 : 0);
    t.setSelectionRange(at, at);
    t.scrollTop = scrollTop;
    if (!focused) t.blur();
  };
  const setEditor = (code: string) => {
    store.set(multi ? { code, steps: [code] } : { code });
  };

  // ---------- export ----------

  // Letters and digits of any language are kept; anything else becomes a dash.
  const baseName =
    settings.filename
      .trim()
      .replace(/\.[^.]+$/, "")
      .replace(/[^\p{L}\p{M}\p{N}_.-]+/gu, "-")
      .replace(/^[-.]+|[-.]+$/g, "") || "algoframe";

  const usedScale = useRef<number>(scale);
  const pngBlob = useCallback(async (): Promise<Blob> => {
    await ensureFont(settings.font);
    if (!input) throw new Error("not ready");
    const r = renderToCanvas(input, scale);
    usedScale.current = r.scale;
    return new Promise((res, rej) => r.canvas.toBlob((b) => (b ? res(b) : rej(new Error("toBlob failed"))), "image/png"));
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
      const blob = await pngBlob();
      const shrunk = usedScale.current < scale - 0.01;
      const name = `${baseName}${scale > 1 && !shrunk ? `@${scale}x` : ""}.png`;
      download(blob, name);
      notify(shrunk ? `Saved ${name} · too big for ${scale}x, so made smaller` : `Saved ${name}`);
      celebrate("PNG exported");
    } catch {
      notify("Export failed", false);
    } finally {
      setBusy(false);
    }
  };

  // Phones and tablets can hand the file straight to X, WhatsApp, LinkedIn and so on.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    try {
      const probe = new File([new Uint8Array(1)], "a.png", { type: "image/png" });
      setCanShare(matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [probe] }));
    } catch {
      setCanShare(false);
    }
  }, []);
  /** A finished file waiting for a tap: browsers only open the share sheet right after one. */
  const [toShare, setToShare] = useState<File | null>(null);

  const shareFile = async (file: File) => {
    try {
      await navigator.share({ files: [file] });
      setToShare(null);
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      if (name === "AbortError") return; // they closed the share sheet
      if (name === "NotAllowedError" && !toShare) return setToShare(file); // the tap ran out: ask for a new one
      setToShare(null);
      download(file, file.name);
      notify("Couldn't open sharing, so it was saved instead", false);
    }
  };

  const shareImage = async () => {
    setBusy(true);
    try {
      const blob = await pngBlob();
      await shareFile(new File([blob], `${baseName}.png`, { type: "image/png" }));
    } catch {
      notify("Couldn't make the image", false);
    } finally {
      setBusy(false);
    }
  };

  const saveSvg = () => {
    if (!input) return;
    const name = `${baseName}.svg`;
    download(new Blob([renderToSVG(input)], { type: "image/svg+xml" }), name);
    notify(`Saved ${name}`);
    celebrate("SVG exported");
  };

  const copyImage = async () => {
    try {
      if (!("ClipboardItem" in window)) throw new Error("unsupported");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob() })]);
      notify("Image copied to clipboard");
      celebrate("Copied to clipboard");
    } catch {
      notify("Your browser blocked copying images. Use Export PNG in the menu next to Copy.", false);
    }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#s=${encodeSettings(settings)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify("Share link copied");
    } catch {
      notify("Couldn't copy the link", false);
    }
  };

  const runExport = async (kind: "mp4" | "gif", share = false) => {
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
      if (share) {
        const file = new File([blob], `${baseName}.${ext}`, { type: blob.type });
        if (navigator.canShare?.({ files: [file] })) return setToShare(file);
      }
      download(blob, `${baseName}.${ext}`);
      notify(`Saved ${baseName}.${ext} · ${(blob.size / 1024 / 1024).toFixed(1)} MB`);
      celebrate(`${ext.toUpperCase()} exported`);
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
      const el = e.target instanceof Element ? e.target : null;
      const typing = el?.closest("input, textarea, select");
      // Someone moving around with the keyboard presses Space to use the focused button.
      const onButton = el?.closest("button, a")?.matches(":focus-visible");
      const blocked = carousel || !!exporting || !!toShare;
      if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (e.repeat || blocked) return; // holding the keys saves one file, not many
        if (animating) runExport("mp4");
        else if (stillReady && !busy) savePng();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "c" && !animating) {
        e.preventDefault();
        if (!e.repeat && !blocked && stillReady) copyImage();
      } else if (e.key === " " && animating && !typing && !onButton && !blocked) {
        e.preventDefault();
        if (!e.repeat) setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Stage: the grid lights up around the cursor, and the preview tilts toward it with a glare.
  const stageBox = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full]);
  const onStageMove = (e: React.PointerEvent) => {
    const el = stageBox.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--sx", `${e.clientX - r.left}px`);
    el.style.setProperty("--sy", `${e.clientY - r.top}px`);
    const c = canvasRef.current?.getBoundingClientRect();
    if (c && c.width) {
      const px = Math.max(-1, Math.min(1, (e.clientX - (c.left + c.width / 2)) / (r.width / 2)));
      const py = Math.max(-1, Math.min(1, (e.clientY - (c.top + c.height / 2)) / (r.height / 2)));
      el.style.setProperty("--ry", `${(px * 5).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${(-py * 4).toFixed(2)}deg`);
      el.style.setProperty("--gx", `${(((e.clientX - c.left) / c.width) * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${(((e.clientY - c.top) / c.height) * 100).toFixed(1)}%`);
    }
  };
  const onStageLeave = () => {
    const el = stageBox.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--sx", "-999px");
    el.style.setProperty("--sy", "-999px");
  };

  // Live needs a scene. Without one it brings Synthwave, and turning it off gives your background back.
  const beforeLive = useRef<{ from: Background; to: Background } | null>(null);
  const toggleLive = () => {
    const patch = motionPatch(settings, !live, typed);
    if (!live && settings.background.kind !== "scene") {
      const to: Background = { kind: "scene", id: "outrun" };
      beforeLive.current = { from: settings.background, to };
      patch.background = to;
      notify("Added the Synthwave scene. Pick any other under Canvas.");
    } else if (live) {
      if (beforeLive.current?.to === settings.background) patch.background = beforeLive.current.from;
      beforeLive.current = null;
    }
    store.set(patch);
  };
  const toggleAnimate = () => store.set(motionPatch(settings, live, !typed));
  // A new look (not just new code) replays the stage's little "render" flash.
  const lookKey = `${settings.frame}|${settings.theme}|${JSON.stringify(settings.background)}|${settings.glass}|${settings.font}|${settings.padding}`;
  const glowColors = (() => {
    const b = settings.background;
    if (b.kind === "gradient") return (GRADIENTS.find((g) => g.id === b.id) ?? GRADIENTS[0]).stops;
    if (b.kind === "solid") return [b.color, b.color];
    return ["#3ee68a", "#8f6dff"];
  })();

  const exportK = !frame ? scale : animating ? videoScale(frame.W, frame.H, scale) : safeScale(frame.W, frame.H, scale);
  const px = animating ? even : Math.round;
  const exportW = frame ? px(frame.W * exportK) : 0;
  const exportH = frame ? px(frame.H * exportK) : 0;
  const lineCount = editorValue.split("\n").length;
  const ready = animating ? !!prep : !!hl;
  const stillReady = !!input;
  const playStep = prep ? stepAt(prep, time) : 0;

  return (
    <div className="studio-bg min-h-screen bg-[var(--ink)] text-[var(--text)]">
      {/* ---------- top bar ---------- */}
      <header className="sticky top-0 z-30 flex h-[64px] shrink-0 items-center justify-between gap-3 md:grid md:grid-cols-[1fr_auto_1fr] border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--panel)_96%,transparent)] px-3 sm:px-5">
        <span className="aurora-line pointer-events-none absolute inset-x-0 bottom-[-1px] h-[2px]" aria-hidden="true" />
        <div className="flex min-w-0 items-center gap-3">
          <Logo sub="studio" />
        </div>

        <div className="hidden md:block">
          <MotionButtons live={live} typing={typed} onLive={toggleLive} onTyping={toggleAnimate} />
        </div>

        <div className="flex items-center justify-end gap-2">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <a
            href={`/frames#s=${encodeSettings(settings)}`}
            className="btn hidden h-10 lg:inline-flex"
            title="Browse every frame design"
          >
            <FramesIcon /> Frames
          </a>
          {canShare ? (
            <button
              type="button"
              className="btn btn-icon h-10 w-10"
              onClick={() => (animating ? runExport("mp4", true) : shareImage())}
              disabled={animating ? !prep || !!exporting : !stillReady || busy}
              title={animating ? "Share video" : "Share image"}
              aria-label={animating ? "Share video" : "Share image"}
            >
              <ShareIcon />
            </button>
          ) : (
            <button type="button" className="btn btn-icon h-10 w-10" onClick={copyLink} title="Copy share link" aria-label="Copy share link">
              <LinkIcon />
            </button>
          )}
          <ExportMenu
            animating={animating}
            scale={scale}
            actual={Math.round(exportK * 10) / 10}
            setScale={setScale}
            disabled={animating ? !prep || !!exporting : !stillReady || busy}
            primaryLabel={animating ? (supportsMp4() || typeof window === "undefined" ? "Export MP4" : "Export WebM") : "Copy image"}
            shortLabel={animating ? "Export" : "Copy"}
            shortcut={animating ? "Ctrl/Cmd + S" : "Ctrl/Cmd + Shift + C"}
            onPrimary={() => (animating ? runExport("mp4") : copyImage())}
            items={[
              ...(animating
                ? [{ label: "GIF (looping)", hint: "up to 1.5x size", onClick: () => runExport("gif") }]
                : [
                    { label: "Export PNG", hint: "Ctrl/Cmd + S", onClick: savePng },
                    { label: "Export SVG", hint: "sharp at any size", onClick: saveSvg },
                    { label: "Carousel", hint: "slides for LinkedIn / X", onClick: () => setCarousel(true) },
                  ]),
              // the Share button takes this one's place in the top bar
              ...(canShare ? [{ label: "Copy link", hint: "opens this exact setup", onClick: copyLink }] : []),
            ]}
          />
        </div>
      </header>

      {/* ---------- workspace ---------- */}
      <main className="mx-auto grid w-full max-w-[1720px] gap-5 px-3 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(440px,1fr)] lg:items-start">
        {/* stage: stays in view while you scroll through the code and settings */}
        <section
          ref={stageBox}
          onPointerMove={onStageMove}
          onPointerLeave={onStageLeave}
          style={{ "--g1": glowColors[0], "--g2": glowColors[Math.floor(glowColors.length / 2)], "--g3": glowColors[glowColors.length - 1] } as React.CSSProperties}
          className={`force-dark stage stage-live stage-ring flex flex-col overflow-hidden rounded-[24px] ${
            full
              ? "fixed inset-3 z-50 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] sm:inset-6"
              : "relative h-[58vh] min-h-[340px] lg:sticky lg:top-[84px] lg:h-[calc(100dvh-104px)]"
          }`}
        >
          {/* grid spotlight that follows the cursor */}
          <div className="stage-spot pointer-events-none absolute inset-0" aria-hidden="true" />
          {/* live ambient glow, tinted with your background colours */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <span className="stage-blob stage-blob-a" style={{ color: glowColors[0] }} />
            <span className="stage-blob stage-blob-b" style={{ color: glowColors[glowColors.length - 1] }} />
            <span className="stage-blob stage-blob-c" style={{ color: glowColors[Math.floor(glowColors.length / 2)] }} />
          </div>
          {/* preview toolbar */}
          <div className="relative z-10 flex items-center justify-between gap-3 px-3 pt-3 sm:px-4 sm:pt-4">
            <div className="glass-pill flex min-w-0 items-center gap-2.5 font-mono text-[11.5px] text-[var(--muted)]">
              <span className="flex items-center gap-1.5 rounded-full bg-[rgba(62,230,138,0.14)] px-2 py-0.5 font-bold text-[var(--ac)]">
                <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--ac)]" /> {animating ? (playing ? "playing" : "paused") : "still"}
              </span>
              {frame ? (
                <>
                  <span className="text-[var(--text)] max-[419px]:hidden">
                    {exportW}×{exportH}
                  </span>
                  {!animating && layoutInfo && (
                    <span className="hidden sm:inline">
                      {layoutInfo.fontSize}px
                      {layoutInfo.fontSize !== settings.fontSize && <span className="text-[var(--tle)]"> · fitted</span>}
                      {layoutInfo.wrapped && <span className="text-[var(--tle)]"> · wrapped</span>}
                    </span>
                  )}
                </>
              ) : (
                <span className="max-[419px]:hidden">compiling…</span>
              )}
            </div>
            <div className="md:hidden">
              <MotionButtons live={live} typing={typed} onLive={toggleLive} onTyping={toggleAnimate} compact />
            </div>
            <div className="glass-pill hidden items-center gap-1.5 md:flex">
              {frame && (
                <div className="zoom-ctl mr-1 flex items-center" role="group" aria-label="Preview zoom">
                  <button type="button" className="zoom-btn" onClick={() => stepZoom(-1)} disabled={scaleNow <= ZOOM_STEPS[0] + 0.005} title="Zoom out (Ctrl + scroll)" aria-label="Zoom out">
                    −
                  </button>
                  <button
                    type="button"
                    className="zoom-pct font-mono"
                    onClick={() => setZoom(zoom === null ? 1 : null)}
                    title={zoom === null ? "Fitted to the stage · click for actual size" : "Click to fit to the stage"}
                    aria-label={zoom === null ? "Show at actual size" : "Fit to stage"}
                  >
                    {Math.round(scaleNow * 100)}%{zoom === null && <span className="zoom-fit">fit</span>}
                  </button>
                  <button type="button" className="zoom-btn" onClick={() => stepZoom(1)} disabled={scaleNow >= ZOOM_MAX - 0.005} title="Zoom in (Ctrl + scroll)" aria-label="Zoom in">
                    +
                  </button>
                </div>
              )}
              {/* the top bar, with its Copy button, is covered in full screen */}
              {!animating && full && (
                <button type="button" className="stage-tool" onClick={copyImage} disabled={!stillReady} title="Copy image" aria-label="Copy image">
                  <CopyIcon />
                </button>
              )}
              <button
                type="button"
                className="stage-tool"
                onClick={() => setFull((f) => !f)}
                title={full ? "Exit fullscreen (Esc)" : "Fullscreen preview"}
                aria-label={full ? "Exit fullscreen" : "Fullscreen preview"}
              >
                {full ? <ShrinkIcon /> : <ExpandIcon />}
              </button>
            </div>
          </div>
          <div className={`relative min-h-0 flex-1 p-8 lg:p-12 ${animating ? "pb-24 lg:pb-28" : "pb-14 lg:pb-16"}`}>
            <div ref={stageRef} className={`stage-scroll h-full min-h-0 w-full ${scaleNow > fit + 0.005 ? "overflow-auto" : "overflow-visible"}`}>
              <div className="flex min-h-full min-w-full w-max items-center justify-center">
              <div className={`preview-tilt ${ready ? "" : "hidden"} ${zoom !== null && zoom > fit + 0.005 ? "no-tilt" : ""}`}>
                <div key={lookKey} className="viewfinder stage-pop relative">
                  <canvas ref={canvasRef} aria-label="Code image preview" className="preview-canvas block" style={{ width: displayW, height: displayH }} />
                  <span className="preview-glare pointer-events-none absolute inset-0" aria-hidden="true" />
                  <span className="stage-scan pointer-events-none absolute inset-0" aria-hidden="true" />
                </div>
              </div>
              {!ready && (
                <div className="flex flex-col items-center gap-3">
                  <span className="loader-bars" aria-hidden="true">
                    <i /><i /><i />
                  </span>
                  <p className="tag text-[var(--muted)]">Compiling highlighter…</p>
                </div>
              )}
              </div>
            </div>
          </div>

          {win.n > 0 && <Accepted key={win.n} label={win.label} />}

          {/* animation player */}
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            {animating && (
              <Player
                prep={prep}
                time={time}
                playing={playing}
                step={playStep}
                onToggle={() => setPlaying((p) => !p)}
                onSeek={seek}
                exportSize={`${exportW}×${exportH}`}
              />
            )}
          </div>
        </section>
        {full && (
          <button
            type="button"
            aria-label="Exit fullscreen"
            className="fixed inset-0 z-40 cursor-zoom-out bg-[rgba(5,4,8,0.8)] backdrop-blur-sm"
            onClick={() => setFull(false)}
          />
        )}

        <div className="flex min-w-0 flex-col gap-5">
        {/* code editor */}
        <section
          className="editor-card pcard flex h-[560px] flex-col overflow-hidden rounded-[22px] border-[1.5px] border-[var(--line)] transition-colors duration-500"
          style={{ background: hl?.bg ?? "#110f17" }}
        >
          {/* title bar: window dots, the file as a tab, language */}
          <div className="flex h-12 items-end gap-3 border-b border-[var(--line)] bg-[var(--panel)] pl-4 pr-2.5">
            <span className="mb-[18px] flex shrink-0 gap-1.5" aria-hidden="true">
              <i className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            </span>
            <label
              className="editor-tab relative -mb-px flex h-[38px] min-w-0 max-w-[260px] flex-1 cursor-text items-center gap-2 rounded-t-[11px] border-[1.5px] border-b-0 border-[var(--line)] px-3"
              style={{ background: hl?.bg ?? "#110f17" }}
            >
              <span className="editor-tab-line absolute inset-x-3 top-0 h-[2px] rounded-full bg-[var(--ac)]" />
              <FileIcon />
              <input
                value={store.filename}
                onChange={(e) => store.set({ filename: e.target.value.slice(0, 80) })}
                placeholder="solution.cpp"
                aria-label="Filename"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent pl-5 font-mono text-[12.5px] outline-none"
                style={{ color: hl?.fg ?? "var(--text)" }}
              />
            </label>
            <div className="mb-[9px] ml-auto w-[112px] shrink-0 sm:w-[140px]">
              <Select
                className="!h-[30px] !rounded-[9px] !py-0 !text-[12px]"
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

          <CodeEditor
            value={editorValue}
            onChange={setEditor}
            inputRef={editorRef}
            indent={indent}
            hl={animating ? (hls?.[0] ?? hl) : hl}
            onCursor={(line, col) => setCursor({ line, col })}
            onTooLong={() => notify("Only the first 20,000 characters were kept", false)}
          />

          {/* status bar */}
          <div className="flex h-8 items-center gap-4 overflow-hidden whitespace-nowrap border-t border-[var(--line)] bg-[var(--panel)] px-4 font-mono text-[11px] text-[var(--faint)]">
            <span className="flex items-center gap-1.5 text-[var(--muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--ac)]" />
              {LANGUAGES.find((l) => l.id === store.lang)?.label ?? store.lang}
            </span>
            <span className="tabular-nums">
              Ln {Math.min(cursor.line, lineCount)}, Col {cursor.col}
            </span>
            <span className="hidden tabular-nums sm:inline">
              {lineCount} lines · {editorValue.length} chars
            </span>
            <span className="ml-auto flex items-center gap-1" role="group" aria-label="Indentation">
              {animating && <span className="mr-3 hidden md:inline">Space plays</span>}
              <span className="mr-1">Indent</span>
              {[...new Set([2, 4, indent])].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === indent}
                  title={`Indent with ${n} spaces`}
                  onClick={() => changeIndent(n)}
                  className={`h-[22px] min-w-[22px] rounded-md px-1.5 tabular-nums ${
                    n === indent ? "bg-[var(--panel-3)] text-[var(--text)]" : "hover:text-[var(--text)]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </span>
          </div>
        </section>

        {/* settings */}
        <Controls notify={notify} />
        </div>
      </main>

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

      {/* the file is ready: one tap opens the phone's share sheet */}
      {toShare && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[rgba(11,10,15,0.72)] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Ready to share">
          <div className="card w-[min(420px,calc(100vw-32px))] p-6">
            <p className="eyebrow">Ready to share</p>
            <p className="display mt-3 text-[26px]">Your {toShare.type.startsWith("video") ? "video" : "image"} is done</p>
            <p className="mt-2 truncate font-mono text-[12.5px] text-[var(--muted)]">
              {toShare.name} · {(toShare.size / 1024 / 1024).toFixed(1)} MB
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" autoFocus className="btn btn-ac col-span-2 h-11 justify-center" onClick={() => shareFile(toShare)}>
                <ShareIcon /> Share
              </button>
              <button
                type="button"
                className="btn justify-center"
                onClick={() => {
                  download(toShare, toShare.name);
                  notify(`Saved ${toShare.name}`);
                  setToShare(null);
                }}
              >
                Save
              </button>
              <button type="button" className="btn justify-center" onClick={() => setToShare(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* toast */}
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-[11px] border-[1.5px] bg-[var(--panel-2)] px-4 py-2.5 text-sm font-medium shadow-[0_3px_0_0_var(--edge)] transition-all duration-300 ${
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
  const label = !seg ? "" : seg.kind === "type" ? "typing…" : prep?.still ? "live scene" : "done";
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
            <span className="text-[var(--text)] tabular-nums">{t.toFixed(1)}</span> / {dur.toFixed(1)}s
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- editor */

/** Replace part of the text the way typing does, so Ctrl+Z can undo it. */
const replaceRange = (t: HTMLTextAreaElement, from: number, to: number, text: string) => {
  t.setSelectionRange(from, to);
  if (from === to && !text) return;
  if (!document.execCommand(text ? "insertText" : "delete", false, text)) {
    t.setRangeText(text, from, to, "end");
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }
};

/** Textarea with a synced line-number gutter. */
/**
 * Code editor with live syntax colours from your theme: a transparent textarea on top of the
 * highlighted code. Lines that changed since the last highlight show as plain text for a moment.
 */
function CodeEditor({
  value,
  onChange,
  inputRef: ref,
  indent: size,
  hl,
  onCursor,
  onTooLong,
}: {
  value: string;
  onChange: (v: string) => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  /** Spaces in one level of indentation */
  indent: number;
  hl: Highlighted | null;
  onCursor?: (line: number, col: number) => void;
  onTooLong?: () => void;
}) {
  const gutterRef = useRef<HTMLDivElement>(null);
  const paintRef = useRef<HTMLPreElement>(null);
  const [cursorLine, setCursorLine] = useState(0);
  const src = value.split("\n");
  const lines = src.length;
  const fg = hl?.fg ?? "#c0caf5";
  const bg = hl?.bg ?? "#110f17";

  // Tab indents (every selected line, if there's a selection); Shift+Tab takes the indent away.
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Tab" || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    const t = e.currentTarget;
    const { selectionStart: a, selectionEnd: b, value: v } = t;
    const one = " ".repeat(size);
    if (!e.shiftKey && a === b) return replaceRange(t, a, b, one);
    const from = v.lastIndexOf("\n", a - 1) + 1;
    // A selection ending at the very start of a line doesn't include that line.
    const last = b > a && v[b - 1] === "\n" ? b - 1 : b;
    const nl = v.indexOf("\n", last);
    const to = nl < 0 ? v.length : nl;
    const old = v.slice(from, to).split("\n");
    const next = old.map((l) => (e.shiftKey ? l.slice(Math.min(size, l.length - l.trimStart().length)) : l ? one + l : l));
    if (next.join("\n") === old.join("\n")) return;
    replaceRange(t, from, to, next.join("\n"));
    const first = next[0].length - old[0].length;
    const all = next.join("\n").length - (to - from);
    t.setSelectionRange(Math.max(from, a + first), Math.max(from, b + all));
  };

  // Pasted tabs become spaces, as wide as the indentation of the code they join.
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\t")) return;
    e.preventDefault();
    const t = e.currentTarget;
    const { selectionStart: a, selectionEnd: b, value: v } = t;
    const wide = detectIndent(v.slice(0, a) + v.slice(b)) ?? DEFAULT_INDENT;
    replaceRange(t, a, b, text.replace(/\r\n?/g, "\n").replace(/\t/g, " ".repeat(wide)));
  };
  const trackCursor = () => {
    const t = ref.current;
    if (!t) return;
    const before = t.value.slice(0, t.selectionStart).split("\n");
    setCursorLine(before.length - 1);
    onCursor?.(before.length, before[before.length - 1].length + 1);
  };

  return (
    <div className="relative flex min-h-0 flex-1 transition-colors duration-500" style={{ background: bg }}>
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-12 shrink-0 select-none overflow-hidden border-r py-4 pr-3 text-right font-mono text-[12px] leading-[21px] tabular-nums"
        style={{ borderColor: `color-mix(in srgb, ${fg} 10%, transparent)` }}
      >
        {Array.from({ length: lines }, (_, i) => (
          <div
            key={i}
            className="transition-colors"
            style={i === cursorLine ? { color: "var(--ac)" } : { color: fg, opacity: 0.32 }}
          >
            {i + 1}
          </div>
        ))}
      </div>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        {/* current-line highlight + coloured code, moved with the textarea's scroll */}
        <pre
          ref={paintRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 m-0 min-w-full px-4 py-4 editor-text font-mono text-[12.5px] leading-[21px]"
          style={{ color: fg }}
        >
          <span
            className="absolute inset-x-0 h-[21px] transition-transform duration-100"
            style={{ transform: `translateY(${16 + cursorLine * 21}px)`, top: 0, background: `color-mix(in srgb, ${fg} 6%, transparent)` }}
          />
          {src.map((line, i) => {
            const toks = hl?.lines[i];
            const same = toks && toks.map((t) => t.content).join("") === line;
            return (
              <div key={i} className="relative h-[21px] whitespace-pre">
                {same && toks!.length
                  ? toks!.map((t, k) => (
                      <span
                        key={k}
                        style={{
                          color: t.color,
                          fontStyle: t.fontStyle && t.fontStyle & 1 ? "italic" : undefined,
                          fontWeight: t.fontStyle && t.fontStyle & 2 ? 700 : undefined,
                        }}
                      >
                        {t.content}
                      </span>
                    ))
                  : line || " "}
              </div>
            );
          })}
        </pre>
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => {
            const t = e.currentTarget;
            let v = t.value;
            // Tabs that arrive another way (dropped text, for example) become spaces too.
            if (v.includes("\t")) {
              const caret = t.selectionStart + (v.slice(0, t.selectionStart).split("\t").length - 1) * (size - 1);
              v = v.replace(/\t/g, " ".repeat(size));
              requestAnimationFrame(() => {
                if (ref.current) ref.current.selectionStart = ref.current.selectionEnd = caret;
              });
            }
            if (v.length > 20000) onTooLong?.();
            onChange(v.slice(0, 20000));
            trackCursor();
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onKeyUp={trackCursor}
          onClick={trackCursor}
          onSelect={trackCursor}
          onScroll={(e) => {
            const t = e.currentTarget;
            if (gutterRef.current) gutterRef.current.scrollTop = t.scrollTop;
            if (paintRef.current) paintRef.current.style.transform = `translate(${-t.scrollLeft}px, ${-t.scrollTop}px)`;
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          aria-label="Code"
          placeholder="Paste your solution here…"
          className="editor-input editor-text scroll-thin relative h-full w-full resize-none bg-transparent px-4 py-4 font-mono text-[12.5px] leading-[21px] text-transparent caret-[var(--ac)] outline-none"
          style={{ ["--ph" as string]: `color-mix(in srgb, ${fg} 40%, transparent)` }}
        />
      </div>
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

function ShareIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
      <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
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

/* ---------------------------------------------------------------- top bar pieces */

/** Two on/off buttons: Live moves the scene, Animate types the code. Both off is a still image. */
function MotionButtons({
  live,
  typing,
  onLive,
  onTyping,
  compact,
}: {
  live: boolean;
  typing: boolean;
  onLive: () => void;
  onTyping: () => void;
  compact?: boolean;
}) {
  const items = [
    { label: "Live", on: live, onClick: onLive, icon: <LiveIcon />, tip: "Move the background scene" },
    { label: "Animate", on: typing, onClick: onTyping, icon: <PlayIcon />, tip: "Type the code out" },
  ];
  return (
    <div role="group" aria-label="Motion" className={`flex ${compact ? "gap-1.5" : "gap-2"}`}>
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          aria-pressed={it.on}
          title={`${it.tip} (${it.on ? "on" : "off"})`}
          onClick={it.onClick}
          className={`flex items-center justify-center gap-1.5 rounded-full border-[1.5px] font-semibold transition-colors ${
            compact ? "h-9 px-3 text-[12.5px]" : "h-10 min-w-[108px] px-4 text-[13px]"
          } ${
            it.on
              ? "border-[var(--text)] bg-[var(--text)] text-[var(--ink)]"
              : "border-[var(--line-2)] bg-[var(--ink-2)] text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          {it.icon}
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** One Export button, with a menu for the scale and the other formats. */
function ExportMenu({
  animating,
  scale,
  actual,
  setScale,
  disabled,
  primaryLabel,
  shortLabel,
  shortcut,
  onPrimary,
  items,
}: {
  animating: boolean;
  scale: Scale;
  /** The size the file will really have: big videos are capped below the chosen size. */
  actual: number;
  setScale: (s: Scale) => void;
  disabled: boolean;
  primaryLabel: string;
  /** For phones */
  shortLabel: string;
  shortcut: string;
  onPrimary: () => void;
  items: { label: string; hint: string; onClick: () => void }[];
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={box} className="relative flex">
      <button
        type="button"
        className="btn btn-ac btn-shine h-10 rounded-r-none pr-3"
        onClick={onPrimary}
        disabled={disabled}
        title={`${primaryLabel} (${shortcut})`}
        aria-label={primaryLabel}
      >
        {animating ? <DownloadIcon /> : <CopyIcon />} <span className="hidden sm:inline">{primaryLabel}</span>
        <span className="sm:hidden">{shortLabel}</span>
        <span className="hidden rounded-[5px] bg-[rgba(11,10,15,0.15)] px-1.5 sm:inline py-0.5 font-mono text-[11px]">{actual}x</span>
      </button>
      <button
        type="button"
        className="btn btn-ac h-10 rounded-l-none border-l-[rgba(11,10,15,0.25)] px-2"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="More export options"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div role="menu" className="menu-in card absolute right-0 top-[calc(100%+10px)] z-40 w-[268px] p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]">
          <p className="pix px-2 pb-2 pt-1 text-[10.5px] uppercase tracking-[0.08em] text-[var(--faint)]">Size</p>
          <div className="mb-2 grid grid-cols-3 gap-1 px-1">
            {([1, 2, 4] as Scale[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setScale(v)}
                className={`h-9 rounded-[9px] font-mono text-[13px] font-bold transition ${
                  scale === v ? "bg-[var(--text)] text-[var(--ink)]" : "bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {v}x
              </button>
            ))}
          </div>
          <p className="pix border-t border-[var(--line)] px-2 pb-1.5 pt-3 text-[10.5px] uppercase tracking-[0.08em] text-[var(--faint)]">
            {animating ? "Other format" : "More"}
          </p>
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              disabled={disabled}
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
              className="flex w-full items-center justify-between rounded-[9px] px-2.5 py-2 text-left text-[13.5px] font-semibold text-[var(--text)] transition hover:bg-[var(--panel-2)] disabled:opacity-40"
            >
              {it.label}
              <span className="text-[11.5px] font-normal text-[var(--faint)]">{it.hint}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LiveIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
      <path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.4 4.4a10.8 10.8 0 0 0 0 15.2M19.6 4.4a10.8 10.8 0 0 1 0 15.2" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
}
function FramesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="3" width="8" height="8" rx="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" />
    </svg>
  );
}

/* ---------------------------------------------------------------- celebration */

// Pixel confetti: fixed directions so every burst looks the same (no random flicker on re-render).
const CONFETTI = Array.from({ length: 44 }, (_, i) => {
  const a = (i / 44) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.35;
  const d = 150 + ((i * 37) % 110);
  const colors = ["#3ee68a", "#8f6dff", "#ff9a3c", "#59c9ff", "#ffd84a", "#ff5c7a"];
  return {
    dx: Math.cos(a) * d,
    dy: Math.sin(a) * d * 0.75 - 30,
    r: ((i * 53) % 360) - 180,
    size: 6 + (i % 3) * 3,
    color: colors[i % colors.length],
    delay: (i % 6) * 18,
  };
});

/** "ACCEPTED" verdict stamp with a burst of pixel confetti. Shown once, then fades away. */
function Accepted({ label }: { label: string }) {
  return (
    <div className="accepted pointer-events-none absolute inset-0 z-20 grid place-items-center" aria-hidden="true">
      <div className="relative">
        {CONFETTI.map((c, i) => (
          <i
            key={i}
            className="confetti absolute left-1/2 top-1/2"
            style={
              {
                width: c.size,
                height: c.size,
                background: c.color,
                ["--dx" as string]: `${c.dx}px`,
                ["--dy" as string]: `${c.dy}px`,
                ["--r" as string]: `${c.r}deg`,
                animationDelay: `${c.delay}ms`,
              } as React.CSSProperties
            }
          />
        ))}
        <div className="accepted-stamp flex flex-col items-center gap-2 rounded-[20px] border-2 border-[var(--ac)] bg-[color-mix(in_srgb,var(--ink)_82%,transparent)] px-8 py-5 shadow-[0_0_60px_-10px_var(--ac)] backdrop-blur-md">
          <span className="display text-[44px] leading-none text-[var(--ac)] [text-shadow:0_0_24px_rgba(62,230,138,0.6)]">Accepted</span>
          <span className="pix text-[11px] uppercase tracking-[0.1em] text-[var(--muted)]">✓ {label}</span>
        </div>
      </div>
    </div>
  );
}

function ExpandIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}
function ShrinkIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </svg>
  );
}
