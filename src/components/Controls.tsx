"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { PLATFORM_LABEL, PLATFORMS, atcoderCode, cardColor, lookupProblem, parseProblemUrl, ratingLabel, type ProblemCard } from "@/lib/problem";

const CODE_HINT: Record<ProblemCard["platform"], string> = { cf: "1843D", lc: "#", ac: "ABC300 A", cc: "FLOW001", other: "A1" };
import { THEME_COLORS } from "@/lib/themes";
import { WALLPAPERS, readyWallpaper, wallpaperDataUrl } from "@/lib/wallpapers";
import { FONTS, GRADIENTS, PADDINGS, POST_SIZES, THEMES, WIDTH_PRESETS, fontStack, gradientCss } from "@/lib/options";
import { FRAMES, FRAME_CATEGORIES, frameById, type FrameCategory, type FrameId } from "@/lib/frames";
import { highlight } from "@/lib/highlight";
import { SCENES, readyScene, sceneDataUrl } from "@/lib/scenes";
import { ensureFont, hasSFMono } from "@/lib/fonts";
import { clearMeasureCache, renderToCanvas } from "@/lib/render";
import { EMPTY_PROBLEM } from "@/lib/problem";
import {
  HIGHLIGHT_COLORS,
  WATERMARK_POSITIONS,
  encodeSettings,
  loadPresets,
  pickSettings,
  pickStyle,
  savePresets,
  useStore,
  type Background,
  type Highlight,
  type Preset,
  type Settings,
  type WatermarkPos,
} from "@/lib/store";
import { Label, Section, Segmented, Select, Toggle } from "./ui";

/**
 * `block` is only given on the /markdown page: the number of the code block being styled, or null for the
 * whole file. A whole file has no problem card or highlights, as those belong to one piece of code. The
 * links to the galleries are left out there, because following one would leave the file behind.
 */
export default function Controls({ notify, block }: { notify: (msg: string, ok?: boolean) => void; block?: number | null }) {
  const gallery = block === undefined;
  const oneCode = block !== null;
  const s = useStore();
  const bg = s.background;
  const chip = (on: boolean) =>
    `flex h-9 items-center justify-center gap-2 rounded-[10px] border-[1.5px] text-xs font-semibold transition ${
      on
        ? "border-[var(--ac)] bg-[rgba(62,230,138,0.1)] text-[var(--ac-text)]"
        : "border-[var(--line)] bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--text)]"
    }`;

  const num = (i: number) => String(i + (s.mode === "animate" ? 1 : 0)).padStart(2, "0");

  return (
    <Deck animate={s.mode === "animate"}>
      {s.mode === "animate" && (
        <Group id="motion" n="01" title="Motion">
          <AnimationSection />
        </Group>
      )}

      <Group id="style" n={num(1)} title="Style">
      <ThemeSection />


      <Section title="Font">
        <FontPicker />
        <div className="flex items-center gap-3">
          <Label>Size</Label>
          <input
            type="range"
            min={10}
            max={24}
            step={0.5}
            value={s.fontSize}
            onChange={(e) =>
              // On phone frames Auto-fit would keep shrinking the text back, so your size wins.
              s.set(frameById(s.frame).phone ? { fontSize: Number(e.target.value), autoFit: false } : { fontSize: Number(e.target.value) })
            }
            className="range flex-1"
            aria-label="Font size"
          />
          <span className="w-11 text-right font-mono text-xs tabular-nums text-[var(--muted)]">{s.fontSize}px</span>
        </div>
      </Section>

      <FrameSection gallery={gallery} />
      </Group>

      <Group id="canvas" n={num(2)} title="Canvas">
      <Section title="Background">
        <div className="grid grid-cols-8 gap-2">
          {GRADIENTS.map((g) => {
            const active = bg.kind === "gradient" && bg.id === g.id;
            return (
              <button
                key={g.id}
                type="button"
                title={g.label}
                aria-label={`${g.label} gradient`}
                aria-pressed={active}
                onClick={() => s.set({ background: { kind: "gradient", id: g.id } })}
                className={`relative h-8 rounded-[9px] transition ${
                  active ? "ring-2 ring-[var(--ac)] ring-offset-2 ring-offset-[var(--panel)]" : "hover:-translate-y-0.5"
                }`}
                style={{ background: gradientCss(g) }}
              >
                {active && (
                  <span className="absolute inset-0 m-auto grid h-4 w-4 place-items-center rounded-full bg-[var(--ink)] text-[9px] font-bold text-[var(--ac-text)]">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 pt-1">
          <Label>Wallpapers</Label>
          {gallery && (
            <a
              href={`/scenes#s=${encodeSettings(pickSettings(s) as Settings)}&show=wallpapers`}
              className="-my-1.5 py-1.5 text-[12px] font-semibold text-[var(--muted)] transition hover:text-[var(--ac-text)]"
            >
              All wallpapers →
            </a>
          )}
        </div>
        <PictureTiles kind="wallpaper" list={WALLPAPERS} url={wallpaperDataUrl} ready={readyWallpaper} />
        <div className="flex items-center gap-2 pt-1">
          <Label>Scenes</Label>
          {gallery && (
            <a
              href={`/scenes#s=${encodeSettings(pickSettings(s) as Settings)}&show=scenes`}
              className="-my-1.5 py-1.5 text-[12px] font-semibold text-[var(--muted)] transition hover:text-[var(--ac-text)]"
            >
              All scenes →
            </a>
          )}
        </div>
        <PictureTiles kind="scene" list={SCENES} url={sceneDataUrl} ready={readyScene} />
        <div className="grid grid-cols-2 gap-2">
          <label className={`${chip(bg.kind === "solid")} cursor-pointer`} title="Solid colour">
            <input
              type="color"
              value={bg.kind === "solid" ? bg.color : "#1c1826"}
              onChange={(e) => s.set({ background: { kind: "solid", color: e.target.value } })}
              onClick={() => bg.kind !== "solid" && s.set({ background: { kind: "solid", color: "#1c1826" } })}
              className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            Solid colour
          </label>
          <button type="button" onClick={() => s.set({ background: { kind: "none" } })} className={chip(bg.kind === "none")}>
            None
          </button>
        </div>
      </Section>

      <Section title="Post size">
        <div role="radiogroup" aria-label="Post size" className="grid grid-cols-5 gap-1.5">
          {POST_SIZES.map((p) => {
            const on = s.size === p.id;
            const k = p.w ? 20 / Math.max(p.w, p.h) : 0;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${p.label} ${p.ratio}`}
                title={p.hint}
                onClick={() => s.set({ size: p.id })}
                className={`flex min-w-0 flex-col items-center rounded-[11px] border-[1.5px] px-1 pb-2 pt-2.5 transition ${
                  on
                    ? "border-[var(--ac)] bg-[var(--panel-3)] text-[var(--text)]"
                    : "border-[var(--line)] bg-[var(--panel-2)] text-[var(--muted)] hover:border-[var(--line-2)] hover:text-[var(--text)]"
                }`}
              >
                <span className="grid h-[22px] place-items-center" aria-hidden="true">
                  <span
                    className={`rounded-[3px] border-[1.8px] border-current ${p.w ? "" : "border-dashed"} ${on ? "text-[var(--ac-text)]" : ""}`}
                    style={{ width: p.w ? p.w * k : 18, height: p.h ? p.h * k : 15 }}
                  />
                </span>
                <span className="mt-1.5 text-[12px] font-semibold leading-none">{p.label}</span>
                <span className="mt-1 font-mono text-[10.5px] leading-none text-[var(--faint)]">{p.ratio}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-[var(--muted)]">
          {s.size === "auto" ? "Pick a shape so feeds don't crop your image." : `Best for ${POST_SIZES.find((p) => p.id === s.size)!.hint}.`}
        </p>
      </Section>

      <Section title="Layout">
        <div className="space-y-1.5">
          <Label>Padding</Label>
          <Segmented
            ariaLabel="Padding"
            value={s.padding}
            onChange={(padding) => s.set({ padding })}
            options={PADDINGS.map((p) => ({ value: p, label: String(p) }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Width</Label>
          <Segmented
            ariaLabel="Width"
            value={s.width}
            onChange={(width) => s.set({ width })}
            options={WIDTH_PRESETS.map((w) => ({ value: w.value, label: w.label, title: w.hint }))}
          />
        </div>
        <Toggle label="Auto-fit text to width" checked={s.autoFit} onChange={(autoFit) => s.set({ autoFit })} />
        {!frameById(s.frame).alwaysBar && (
          <Toggle label="Window controls" checked={s.showWindow} onChange={(showWindow) => s.set({ showWindow })} />
        )}
        <Toggle label="Line numbers" checked={s.lineNumbers} onChange={(lineNumbers) => s.set({ lineNumbers })} />
      </Section>

      </Group>

      <Group id="extras" n={num(3)} title="Extras">
      {oneCode && <ProblemSection key={block} notify={notify} />}

      <Section title="Watermark">
        <input
          value={s.watermark}
          onChange={(e) => s.set({ watermark: e.target.value.slice(0, 60) })}
          placeholder="@yourhandle (empty = none)"
          aria-label="Watermark text"
          className="field"
        />
        <WatermarkOptions />
      </Section>

      {oneCode && !(s.mode === "animate" && s.anim.typing) && <HighlightsSection />}
      </Group>

      <Group id="presets" n={num(4)} title="Presets">
        <Presets notify={notify} />
      </Group>

      <p className="flex items-center gap-2 pb-2 pt-6 text-[12px] text-[var(--faint)]">
        <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--ac)]" />
        Runs in your browser. Your code is never uploaded.
      </p>
    </Deck>
  );
}

const FRAME_SAMPLE = `int best = 0;
for (int x : a)
    best = max(best, x);`;

/** Frame picker: real mini renders of the frames in one category, as tiles you click.
 *  The full gallery (/frames) is one link away and carries your settings there and back. */
function FrameSection({ gallery }: { gallery: boolean }) {
  const s = useStore();
  const frame = FRAMES.find((f) => f.id === s.frame) ?? FRAMES[0];
  const [cat, setCat] = useState<FrameCategory>(frame.category);
  // Follow the frame when it changes from somewhere else (gallery, share link, preset).
  useEffect(() => setCat(frame.category), [frame.category]);

  const galleryHref = `/frames#s=${encodeSettings(pickSettings(s) as Settings)}`;
  const list = FRAMES.filter((f) => f.category === cat);
  const glassFixed = frame.fixedGlass !== undefined;
  const glassOn = s.glass > 0;

  return (
    <Section
      title="Frame"
      right={
        gallery && (
          <a href={galleryHref} className="-my-1.5 py-1.5 text-[12px] font-semibold text-[var(--muted)] transition hover:text-[var(--ac-text)]">
            All {FRAMES.length} in gallery →
          </a>
        )
      }
    >
      <div role="tablist" aria-label="Frame styles" className="flex gap-1 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--panel-2)] p-1">
        {FRAME_CATEGORIES.map((c) => {
          const on = c.id === cat;
          const hasCurrent = c.id === frame.category;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCat(c.id)}
              className={`relative h-7 flex-1 rounded-[7px] text-[12px] font-semibold transition ${
                on ? "bg-[var(--panel-3)] text-[var(--text)]" : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {c.label}
              {hasCurrent && !on && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--ac)]" aria-label="current frame is here" />
              )}
            </button>
          );
        })}
      </div>

      <div key={cat} className="tab-in grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((f) => (
          <FrameTile key={f.id} id={f.id as FrameId} label={f.label} on={f.id === frame.id} />
        ))}
      </div>

      {frame.phone && (
        <p className="rounded-[10px] border border-[var(--line-2)] bg-[var(--panel-2)] px-3 py-2 text-[12px] leading-snug text-[var(--muted)]">
          📱 Phone frames make a tall 9:16 image for stories and reels. The font adjusts to fit the screen; move the
          Size slider to choose it yourself (long lines then wrap). Short snippets look best.
        </p>
      )}
      {glassFixed ? (
        <p className="text-[12px] text-[var(--muted)]">Glass frame: the frosted glass is built in.</p>
      ) : (
        <>
          <Toggle label="Glass effect" checked={glassOn} onChange={(on) => s.set({ glass: on ? 45 : 0 })} />
          {glassOn && (
            <div className="flex items-center gap-3">
              <Label>Blur</Label>
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={s.glass}
                onChange={(e) => s.set({ glass: Number(e.target.value) })}
                className="range flex-1"
                aria-label="Glass strength"
              />
              <span className="w-11 text-right font-mono text-xs tabular-nums text-[var(--muted)]">{s.glass}%</span>
            </div>
          )}
        </>
      )}
      {(glassOn || glassFixed) && s.background.kind === "none" && (
        <p className="text-[12px] text-[var(--muted)]">Glass needs a background behind the window.</p>
      )}
    </Section>
  );
}

/** Wallpapers or scenes as picture tiles. */
function PictureTiles<T extends string>({
  kind,
  list,
  url,
  ready,
}: {
  kind: "wallpaper" | "scene";
  list: { id: T; label: string }[];
  url: (id: T, w: number, h: number) => string;
  ready: (id: T) => Promise<void>;
}) {
  const s = useStore();
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    // draw the small previews after first paint so the panel opens instantly
    // and one after another, each once its shader is built, so the page never freezes while they're made
    let gone = false;
    const t = setTimeout(async () => {
      const done: Record<string, string> = {};
      let end = performance.now() + 12;
      for (const { id } of list) {
        await ready(id);
        if (gone) return;
        done[id] = url(id, 320, 180);
        if (performance.now() < end) continue;
        setUrls({ ...done });
        await new Promise((r) => setTimeout(r, 0));
        end = performance.now() + 12;
      }
      if (!gone) setUrls(done);
    }, 50);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [list, url, ready]);
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {list.map((sc) => {
        const on = s.background.kind === kind && s.background.id === sc.id;
        return (
          <button
            key={sc.id}
            type="button"
            aria-pressed={on}
            title={sc.label}
            onClick={() => s.set({ background: { kind, id: sc.id } as unknown as Background })}
            className={`group relative h-[58px] overflow-hidden rounded-[10px] bg-[var(--panel-3)] bg-cover bg-center text-left transition duration-200 hover:-translate-y-0.5 ${
              on ? "ring-2 ring-[var(--ac)] ring-offset-2 ring-offset-[var(--panel)]" : ""
            }`}
            style={urls[sc.id] ? { backgroundImage: `url(${urls[sc.id]})` } : undefined}
          >
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-1 pt-4 text-[10.5px] font-semibold text-white">
              {sc.label}
            </span>
            {on && (
              <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-[var(--ink)] text-[9px] font-bold text-[var(--ac-text)]">
                ✓
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const thumbCache = new Map<string, string>();

/** One frame as a small live render using your theme, font, background and glass. */
function FrameTile({ id, label, on }: { id: FrameId; label: string; on: boolean }) {
  const s = useStore();
  const bg = s.background;
  const key = [id, s.theme, s.font, s.glass, JSON.stringify(bg)].join("|");
  const [src, setSrc] = useState<string | null>(() => thumbCache.get(key) ?? null);

  useEffect(() => {
    const hit = thumbCache.get(key);
    if (hit) return setSrc(hit);
    let cancelled = false;
    // A short wait, so dragging a slider or the colour picker doesn't redraw every tile each step.
    const wait = setTimeout(async () => {
      if (await ensureFont(s.font)) clearMeasureCache();
      const hl = await highlight(FRAME_SAMPLE, "cpp", s.theme);
      if (cancelled) return;
      const st = useStore.getState();
      const { canvas } = renderToCanvas(
        {
          hl,
          fontStack: fontStack(s.font),
          s: {
            ...pickSettings(st),
            frame: id,
            code: FRAME_SAMPLE,
            filename: "main.cpp",
            background: bg,
            padding: 16,
            fontSize: 12,
            width: 300,
            size: "auto",
            autoFit: false,
            lineNumbers: false,
            showWindow: true,
            watermark: "",
            highlights: [],
            problem: EMPTY_PROBLEM,
          } as Settings,
        },
        1.5,
      );
      const url = canvas.toDataURL("image/png");
      if (thumbCache.size > 200) thumbCache.clear();
      thumbCache.set(key, url);
      if (!cancelled) setSrc(url);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(wait);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const tileBg =
    bg.kind === "gradient"
      ? gradientCss(GRADIENTS.find((g) => g.id === bg.id) ?? GRADIENTS[0])
      : bg.kind === "solid"
        ? bg.color
        : bg.kind === "scene"
          ? `center / cover url(${sceneDataUrl(bg.id, 320, 180)})`
          : bg.kind === "wallpaper"
            ? `center / cover url(${wallpaperDataUrl(bg.id, 320, 180)})`
            : "var(--ink)";

  return (
    <button
      type="button"
      onClick={() => s.set({ frame: id, showWindow: true })}
      aria-pressed={on}
      title={label}
      className={`group overflow-hidden rounded-[12px] border-[1.5px] text-left transition duration-200 hover:-translate-y-0.5 ${
        on ? "border-[var(--ac)] shadow-[0_0_0_3px_rgba(62,230,138,0.18)]" : "border-[var(--line)] hover:border-[var(--line-2)]"
      }`}
    >
      <span className="relative block h-[84px] overflow-hidden p-1" style={{ background: tileBg }}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.05]" />
        ) : (
          <span className="h-full w-full animate-pulse rounded-[6px] bg-black/20" />
        )}
        {on && (
          <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[var(--ac)] text-[9px] font-bold text-[var(--ink)]">
            ✓
          </span>
        )}
      </span>
      <span
        className={`block truncate bg-[var(--panel-2)] px-2.5 py-1.5 text-[12px] font-semibold ${
          on ? "text-[var(--ac-text)]" : "text-[var(--text)]"
        }`}
      >
        {label}
      </span>
    </button>
  );
}

/** Problem header for Codeforces, LeetCode, AtCoder and CodeChef: paste a link, everything stays editable. */
function ProblemSection({ notify }: { notify: (msg: string, ok?: boolean) => void }) {
  const s = useStore();
  const p = s.problem;
  const [link, setLink] = useState(p.url);
  const [status, setStatus] = useState<{ kind: "idle" | "loading" | "error"; msg?: string }>({ kind: "idle" });
  const [tags, setTags] = useState(p.tags.join(", "));
  const set = (patch: Partial<ProblemCard>) => s.set({ problem: { ...useStore.getState().problem, ...patch } });

  const parseTags = (v: string) => v.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8);
  // Keep the boxes in step when a lookup, preset or share link changes them,
  // but never while you're typing (so "dp, " keeps its comma).
  const tagsKey = p.tags.join(",");
  useEffect(() => {
    setTags((cur) => (parseTags(cur).join(",") === tagsKey ? cur : p.tags.join(", ")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tagsKey]);
  useEffect(() => setLink(p.url), [p.url]);

  const lookup = useRef(0); // only the latest lookup may change the card
  useEffect(() => () => void lookup.current++, []); // and none once this card is gone
  const look = async (url: string) => {
    if (!parseProblemUrl(url)) {
      setStatus({ kind: "error", msg: "That doesn't look like a Codeforces, LeetCode, AtCoder or CodeChef problem link." });
      return;
    }
    setStatus({ kind: "loading" });
    const id = ++lookup.current;
    try {
      const data = await lookupProblem(url);
      if (id !== lookup.current) return;
      set({ ...data, url, enabled: true });
      setStatus({ kind: "idle" });
      notify(`Found ${data.code ? data.code + " · " : ""}${data.name ?? "problem"}`);
    } catch (e) {
      if (id !== lookup.current) return;
      const parsed = parseProblemUrl(url);
      // A different problem: don't leave the previous one's name, rating and tags on the card.
      if (useStore.getState().problem.url !== url) set({ code: "", name: "", rating: 0, difficulty: "", tags: [] });
      // Fill what we can from the link itself so the card is still useful.
      if (parsed?.platform === "cf") set({ url, platform: "cf", code: `${parsed.contestId}${parsed.index}`, enabled: true });
      if (parsed?.platform === "lc") set({ url, platform: "lc", enabled: true });
      if (parsed?.platform === "ac") set({ url, platform: "ac", code: atcoderCode(parsed.task), enabled: true });
      if (parsed?.platform === "cc") set({ url, platform: "cc", code: parsed.code, enabled: true });
      setStatus({ kind: "error", msg: e instanceof Error ? e.message : "Lookup failed. Fill in the details below." });
    }
  };

  const color = cardColor(p);
  const filled = Boolean(link || tags || p.enabled || p.url || p.code || p.name || p.rating || p.difficulty);
  const clear = () => {
    lookup.current++; // a lookup still on its way must not fill it again
    s.set({ problem: EMPTY_PROBLEM });
    setLink("");
    setTags("");
    setStatus({ kind: "idle" });
  };

  return (
    <Section
      title="Problem card"
      right={
        <div className="flex items-center gap-4">
          {filled && (
            <button type="button" onClick={clear} aria-label="Clear the problem card" className="text-[12.5px] text-[var(--muted)] transition hover:text-[var(--text)]">
              Clear
            </button>
          )}
          <div className="w-[86px] text-[12.5px]">
            <Toggle label="Show" checked={p.enabled} onChange={(enabled) => set({ enabled })} />
          </div>
        </div>
      }
    >
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          look(link);
        }}
      >
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onPaste={(e) => {
            const v = e.clipboardData.getData("text").trim();
            if (parseProblemUrl(v)) {
              e.preventDefault();
              setLink(v);
              look(v);
            }
          }}
          placeholder="Codeforces, LeetCode, AtCoder or CodeChef link"
          aria-label="Problem link"
          className="field min-w-0 flex-1 text-ellipsis text-[13px]"
        />
        <button type="submit" className="btn h-[38px] px-3 text-xs" disabled={status.kind === "loading"}>
          {status.kind === "loading" ? "…" : "Look up"}
        </button>
      </form>
      {status.kind === "error" && <p className="text-[12px] leading-relaxed text-[var(--tle)]">{status.msg}</p>}
      {status.kind === "loading" && <p className="text-[12px] text-[var(--muted)]">Looking it up…</p>}

      {(p.enabled || p.name || p.code) && (
        <div className={`space-y-2.5 transition ${p.enabled ? "" : "opacity-50"}`}>
          <div className="grid grid-cols-[1fr_96px] gap-2">
            <Select
              ariaLabel="Platform"
              value={p.platform}
              onChange={(v) => set({ platform: v as ProblemCard["platform"] })}
              options={PLATFORMS.map((k) => ({ value: k, label: PLATFORM_LABEL[k] }))}
            />
            <input
              value={p.code}
              onChange={(e) => set({ code: e.target.value.slice(0, 24) })}
              placeholder={CODE_HINT[p.platform]}
              aria-label="Problem code"
              className="field font-mono text-[13px]"
              style={{ color }}
            />
          </div>
          <input
            value={p.name}
            onChange={(e) => set({ name: e.target.value.slice(0, 120) })}
            placeholder="Problem name"
            aria-label="Problem name"
            className="field text-[13px] font-semibold"
          />
          {p.platform === "lc" ? (
            <Segmented<ProblemCard["difficulty"]>
              ariaLabel="Difficulty"
              value={p.difficulty}
              onChange={(difficulty) => set({ difficulty })}
              options={[
                { value: "Easy", label: "Easy" },
                { value: "Medium", label: "Medium" },
                { value: "Hard", label: "Hard" },
              ]}
            />
          ) : (
            <div className="flex items-center gap-3">
              <Label>{p.platform === "ac" ? "Difficulty" : "Rating"}</Label>
              <input
                type="number"
                min={0}
                max={4000}
                step={100}
                value={p.rating || ""}
                onChange={(e) => set({ rating: Math.max(0, Math.min(4000, Number(e.target.value) || 0)) })}
                placeholder={p.platform === "ac" ? "1200" : p.platform === "cc" ? "1600" : "1700"}
                aria-label={p.platform === "ac" ? "Difficulty" : "Rating"}
                className="field h-9 w-24 font-mono text-[13px]"
                style={{ color }}
              />
              {p.platform !== "other" && ratingLabel(p) && (
                <span className="font-mono text-[12px] font-bold" style={{ color }}>
                  {ratingLabel(p)}
                </span>
              )}
            </div>
          )}
          <input
            value={tags}
            onChange={(e) => {
              setTags(e.target.value);
              set({ tags: parseTags(e.target.value) });
            }}
            placeholder="Tags, comma separated: dp, greedy"
            aria-label="Tags"
            className="field font-mono text-[12.5px]"
          />
        </div>
      )}
    </Section>
  );
}

/** Highlighted line ranges with optional notes beside the code. */
function HighlightsSection() {
  const s = useStore();
  const list = s.highlights;
  const update = (i: number, patch: Partial<Highlight>) =>
    s.set({ highlights: list.map((h, k) => (k === i ? { ...h, ...patch } : h)) });
  const add = () => {
    if (list.length >= 6) return;
    const color = HIGHLIGHT_COLORS[list.length % HIGHLIGHT_COLORS.length];
    s.set({ highlights: [...list, { lines: "", note: "", color }] });
  };
  return (
    <Section title="Highlights">
      {list.length === 0 && (
        <p className="text-[12px] leading-relaxed text-[var(--muted)]">
          Point at the lines that matter: give a line range like <span className="font-mono text-[var(--text)]">3-5</span>, and
          optionally a note shown beside the code.
        </p>
      )}
      <ul className="space-y-2.5">
        {list.map((h, i) => (
          <li key={i} className="rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--panel-2)] p-2.5">
            <div className="flex items-center gap-2">
              <div className="flex gap-1" role="radiogroup" aria-label="Highlight colour">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={h.color === c}
                    aria-label={`Colour ${c}`}
                    onClick={() => update(i, { color: c })}
                    className={`h-4 w-4 rounded-[5px] transition ${h.color === c ? "ring-2 ring-[var(--text)] ring-offset-1 ring-offset-[var(--panel-2)]" : "opacity-60 hover:opacity-100"}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => s.set({ highlights: list.filter((_, k) => k !== i) })}
                aria-label="Remove highlight"
                className="ml-auto grid h-6 w-6 place-items-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--panel-3)] hover:text-[var(--wa)]"
              >
                ×
              </button>
            </div>
            <input
              value={h.lines}
              onChange={(e) => update(i, { lines: e.target.value.slice(0, 40) })}
              placeholder="Lines, e.g. 3-5, 8"
              aria-label="Lines to highlight"
              className="field mt-2 h-9 font-mono text-[13px]"
            />
            <textarea
              value={h.note}
              onChange={(e) => update(i, { note: e.target.value.slice(0, 160) })}
              placeholder="Note (optional), e.g. O(n log n): sort dominates"
              aria-label="Note"
              rows={2}
              className="field mt-2 h-auto resize-none py-2 text-[13px] leading-snug"
            />
          </li>
        ))}
      </ul>
      {list.length < 6 && (
        <button
          type="button"
          onClick={add}
          className="h-9 w-full rounded-[10px] border-[1.5px] border-dashed border-[var(--line-2)] text-[12.5px] font-semibold text-[var(--muted)] transition hover:border-[var(--ac)] hover:text-[var(--ac-text)]"
        >
          + Add highlight
        </button>
      )}
      {list.length > 0 && <Toggle label="Dim the other lines" checked={s.dimOthers} onChange={(dimOthers) => s.set({ dimOthers })} />}
    </Section>
  );
}

/** Animation: the code types itself out, or stays still while the scene behind it moves. */
function AnimationSection() {
  const s = useStore();
  const a = s.anim;
  const set = (patch: Partial<typeof a>) => s.set({ anim: { ...a, ...patch } });
  return (
    <Section>
      {a.typing ? (
        <>
          <div className="space-y-1.5">
            <Label>Typing speed</Label>
            <Segmented
              ariaLabel="Typing speed"
              value={a.speed}
              onChange={(speed) => set({ speed })}
              options={[
                { value: 30, label: "Slow" },
                { value: 60, label: "Normal" },
                { value: 120, label: "Fast" },
              ]}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Pause at the end</Label>
            <Segmented
              ariaLabel="Pause at the end"
              value={a.hold}
              onChange={(hold) => set({ hold })}
              options={[
                { value: 1, label: "1s" },
                { value: 1.6, label: "1.6s" },
                { value: 2.5, label: "2.5s" },
                { value: 4, label: "4s" },
              ]}
            />
          </div>
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label>Video length</Label>
            <Segmented
              ariaLabel="Video length"
              value={a.hold}
              onChange={(hold) => set({ hold })}
              options={[
                { value: 3, label: "3s" },
                { value: 5, label: "5s" },
                { value: 8, label: "8s" },
                { value: 10, label: "10s" },
              ]}
            />
          </div>
        </>
      )}
    </Section>
  );
}

const POS_LABEL: Record<WatermarkPos, string> = {
  tl: "Top left",
  tc: "Top centre",
  tr: "Top right",
  bl: "Bottom left",
  bc: "Bottom centre",
  br: "Bottom right",
};

/** Position picker (a tiny frame with six spots) and opacity slider. Dimmed until there's watermark text. */
function WatermarkOptions() {
  const s = useStore();
  const off = !s.watermark.trim();
  const pct = Math.round(s.watermarkOpacity * 100);
  return (
    <div className={`space-y-3 transition ${off ? "pointer-events-none opacity-40" : ""}`} aria-disabled={off}>
      <div className="flex items-center gap-4">
        <Label>Position</Label>
        <div
          role="radiogroup"
          aria-label="Watermark position"
          className="relative ml-auto grid h-[62px] w-[104px] grid-cols-3 grid-rows-2 rounded-[10px] border-[1.5px] border-[var(--line-2)] bg-[var(--panel-2)] p-1"
        >
          {/* the "window" in the middle of the mini frame */}
          <span className="pointer-events-none absolute inset-x-[18px] inset-y-[14px] rounded-[4px] border border-[var(--line)] bg-[var(--panel-3)]" />
          {WATERMARK_POSITIONS.map((p) => {
            const on = s.watermarkPos === p;
            const justify = p[1] === "l" ? "justify-start" : p[1] === "c" ? "justify-center" : "justify-end";
            const align = p[0] === "t" ? "items-start" : "items-end";
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={POS_LABEL[p]}
                title={POS_LABEL[p]}
                onClick={() => s.set({ watermarkPos: p })}
                className={`relative z-10 flex ${justify} ${align} rounded-[6px] p-0.5 hover:bg-[var(--panel-3)]`}
              >
                <span
                  className={`h-[7px] rounded-full transition-all ${
                    on ? "w-[18px] bg-[var(--ac)] shadow-[0_1px_0_0_var(--ac-shadow)]" : "w-[10px] bg-[var(--faint)]"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Label>Opacity</Label>
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={pct}
          onChange={(e) => s.set({ watermarkOpacity: Number(e.target.value) / 100 })}
          className="range flex-1"
          aria-label="Watermark opacity"
        />
        <span className="w-11 text-right font-mono text-xs tabular-nums text-[var(--muted)]">{pct}%</span>
      </div>
    </div>
  );
}

function Presets({ notify }: { notify: (msg: string) => void }) {
  const s = useStore();
  const [list, setList] = useState<Preset[]>([]);
  const [name, setName] = useState("");

  useEffect(() => setList(loadPresets()), []);

  const save = () => {
    const n = name.trim() || `Preset ${list.length + 1}`;
    const next = [...list.filter((p) => p.name !== n), { name: n, style: pickStyle(s) }];
    if (!savePresets(next)) return notify("Couldn't save: browser storage is unavailable");
    setList(next);
    setName("");
    notify(`Saved “${n}”`);
  };

  const remove = (n: string) => {
    const next = list.filter((p) => p.name !== n);
    savePresets(next);
    setList(next);
  };

  return (
    <Section>
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 30))}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="Name this style"
          aria-label="Preset name"
          className="field min-w-0 flex-1"
        />
        <button type="button" onClick={save} className="btn h-[38px] px-3 text-xs">
          Save
        </button>
      </div>
      {list.length === 0 ? (
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          Save your theme, font, background and watermark, then reuse them in one click.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {list.map((p) => (
            <li key={p.name} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  s.applyStyle(p.style);
                  notify(`Applied “${p.name}”`);
                }}
                className="flex-1 truncate rounded-[10px] border-[1.5px] border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-left text-sm hover:border-[var(--ac)]"
              >
                {p.name}
              </button>
              <button
                type="button"
                aria-label={`Delete ${p.name}`}
                onClick={() => remove(p.name)}
                className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--muted)] hover:bg-[var(--panel-3)] hover:text-[var(--wa)]"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/* ---------------------------------------------------------------- the control deck */

const GROUPS: { id: string; label: string; icon: ReactNode }[] = [
  { id: "motion", label: "Motion", icon: <IconMotion /> },
  { id: "style", label: "Style", icon: <IconStyle /> },
  { id: "canvas", label: "Canvas", icon: <IconCanvas /> },
  { id: "extras", label: "Extras", icon: <IconExtras /> },
  { id: "presets", label: "Presets", icon: <IconPresets /> },
];

/**
 * All settings in one panel with a rotating gradient edge. A rail on the left stays in view,
 * lights up the group you're looking at, and jumps to any group.
 */
function Deck({ animate, children }: { animate: boolean; children: ReactNode }) {
  const groups = GROUPS.filter((g) => animate || g.id !== "motion");
  const [active, setActive] = useState(groups[0].id);

  useEffect(() => {
    let raf = 0;
    const pick = () => {
      raf = 0;
      const els = groups.map((g) => document.getElementById(`group-${g.id}`)).filter(Boolean) as HTMLElement[];
      if (!els.length) return;
      const doc = document.documentElement;
      // At the very bottom the last (short) group can never reach the line, so pick it outright.
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
        setActive(els[els.length - 1].id.replace("group-", ""));
        return;
      }
      const line = window.innerHeight * 0.35;
      let cur = els[0];
      for (const el of els) if (el.getBoundingClientRect().top <= line) cur = el;
      setActive(cur.id.replace("group-", ""));
    };
    const onScroll = () => (raf ||= requestAnimationFrame(pick));
    pick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate]);

  const idx = Math.max(0, groups.findIndex((g) => g.id === active));

  return (
    <div className="deck relative rounded-[26px]">
      <div className="relative flex rounded-[26px] bg-[linear-gradient(180deg,var(--deck-a-bg),var(--deck-b-bg))]">
        {/* rail */}
        <nav aria-label="Settings groups" className="sticky top-[84px] hidden w-[76px] shrink-0 self-start py-5 sm:block">
          <div className="relative flex flex-col items-center gap-1.5">
            <span
              className="absolute left-2.5 right-2.5 h-[60px] rounded-[16px] border border-[rgba(62,230,138,0.35)] bg-[rgba(62,230,138,0.1)] shadow-[0_0_24px_-6px_var(--ac)] transition-transform duration-500 ease-[cubic-bezier(0.2,0.9,0.2,1)]"
              style={{ transform: `translateY(${idx * 66}px)`, top: 0 }}
            />
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => document.getElementById(`group-${g.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                aria-current={active === g.id}
                className={`relative z-10 flex h-[60px] w-[56px] flex-col items-center justify-center gap-1 rounded-[16px] transition ${
                  active === g.id ? "text-[var(--ac-text)]" : "text-[var(--faint)] hover:text-[var(--text)]"
                }`}
              >
                {g.icon}
                <span className="pix text-[8.5px] uppercase tracking-[0.06em]">{g.label}</span>
              </button>
            ))}
          </div>
        </nav>
        <div className="min-w-0 flex-1 border-[var(--line)] px-5 pb-4 sm:border-l sm:px-7">{children}</div>
      </div>
    </div>
  );
}

/** One group of settings: a big glowing number, a title, and its rows. */
function Group({ id, n, title, children }: { id: string; n: string; title: string; children: ReactNode }) {
  return (
    <section id={`group-${id}`} className="scroll-mt-[90px] pt-7">
      <div className="mb-2 flex items-end gap-4">
        <span className="group-num display text-[46px] leading-[0.8]">{n}</span>
        <h2 className="display pb-0.5 text-[26px] leading-none">{title}</h2>
      </div>
      <div className="group-rows">{children}</div>
    </section>
  );
}

const ico = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
function IconStyle() {
  return (
    <svg {...ico}>
      <path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.1-4-7.8-9-7.8Z" />
      <circle cx="7.5" cy="11" r="1" fill="currentColor" />
      <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
      <circle cx="15" cy="7.5" r="1" fill="currentColor" />
    </svg>
  );
}
function IconCanvas() {
  return (
    <svg {...ico}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <rect x="7" y="8" width="10" height="8" rx="1.5" />
    </svg>
  );
}
function IconExtras() {
  return (
    <svg {...ico}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
    </svg>
  );
}
function IconPresets() {
  return (
    <svg {...ico}>
      <path d="M6 3h12v18l-6-4-6 4Z" />
    </svg>
  );
}
function IconMotion() {
  return (
    <svg {...ico}>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 8.5 5 3.5-5 3.5Z" fill="currentColor" />
    </svg>
  );
}

/* ---------------------------------------------------------------- theme & font pickers */

/** Themes as colour tiles, each painted with that theme's real colours. */
function ThemeSection() {
  const s = useStore();
  const [all, setAll] = useState(false);

  const first = THEMES.slice(0, 9);
  const shown = all ? THEMES : first.some((t) => t.id === s.theme) ? first : [THEMES.find((t) => t.id === s.theme)!, ...first.slice(0, 8)];

  return (
    <Section
      title="Theme"
    >
      <div className="grid grid-cols-3 gap-2">
        {shown.map((t) => {
          const p = THEME_COLORS[t.id];
          const on = s.theme === t.id;
          const c = p.colors;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => s.set({ theme: t.id })}
              aria-pressed={on}
              title={t.label}
              className={`group relative h-[66px] overflow-hidden rounded-[11px] border-[1.5px] p-2 text-left transition duration-200 hover:-translate-y-0.5 ${
                on ? "border-[var(--ac)] shadow-[0_0_0_3px_rgba(62,230,138,0.18)]" : "border-[var(--line)] hover:border-[var(--line-2)]"
              }`}
              style={{ background: p.bg }}
            >
              <span className="flex gap-1">
                <i className="h-1.5 w-5 rounded-full" style={{ background: c.keyword }} />
                <i className="h-1.5 w-8 rounded-full" style={{ background: c.function }} />
              </span>
              <span className="mt-1 flex gap-1 pl-2">
                <i className="h-1.5 w-4 rounded-full" style={{ background: c.type }} />
                <i className="h-1.5 w-6 rounded-full" style={{ background: c.string }} />
                <i className="h-1.5 w-2.5 rounded-full" style={{ background: c.number }} />
              </span>
              <span className="absolute bottom-1.5 left-2 right-2 truncate text-[10.5px] font-semibold" style={{ color: p.fg }}>
                {t.label}
              </span>
              {on && (
                <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[var(--ac)] text-[9px] font-bold text-[var(--ink)]">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setAll((v) => !v)}
        className="w-full rounded-[10px] border border-dashed border-[var(--line-2)] py-2 text-[12.5px] font-semibold text-[var(--muted)] transition hover:border-[var(--ac)] hover:text-[var(--ac-text)]"
      >
        {all ? "Show fewer" : `Show all ${THEMES.length} themes`}
      </button>
    </Section>
  );
}

/** Fonts, each shown in itself. */
function FontPicker() {
  const s = useStore();
  const [ready, setReady] = useState(false);
  const [apple, setApple] = useState(false);
  useEffect(() => {
    setApple(hasSFMono());
    let cancelled = false;
    (async () => {
      let changed = false;
      for (const f of FONTS) changed = (await ensureFont(f.id)) || changed;
      if (changed) clearMeasureCache();
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <div className="grid grid-cols-2 gap-2">
      {FONTS.map((f) => {
        const on = s.font === f.id;
        return (
          <button
            key={f.id}
            type="button"
            onClick={() => s.set({ font: f.id })}
            aria-pressed={on}
            className={`rounded-[11px] border-[1.5px] px-3 py-2.5 text-left transition duration-200 hover:-translate-y-0.5 ${
              on
                ? "border-[var(--ac)] bg-[rgba(62,230,138,0.08)]"
                : "border-[var(--line)] bg-[var(--panel-2)] hover:border-[var(--line-2)]"
            } ${ready ? "" : "opacity-70"}`}
            style={{ fontFamily: fontStack(f.id), fontSizeAdjust: "ex-height 0.53" }}
          >
            <span className={`block truncate text-[12.5px] sm:text-[13.5px] ${on ? "text-[var(--ac-text)]" : "text-[var(--text)]"}`}>{f.id === "system" && apple ? "SF Mono" : f.label}</span>
            <span className="mt-0.5 block text-[11.5px] text-[var(--muted)]">{"{ } => 0O 1lI"}</span>
          </button>
        );
      })}
    </div>
  );
}
