"use client";

import { useEffect, useRef, useState } from "react";
import { PLATFORM_LABEL, cardColor, lookupProblem, parseProblemUrl, type ProblemCard } from "@/lib/problem";
import { FONTS, GRADIENTS, PADDINGS, THEMES, WIDTH_PRESETS } from "@/lib/options";
import {
  HIGHLIGHT_COLORS,
  WATERMARK_POSITIONS,
  loadPresets,
  pickStyle,
  savePresets,
  useStore,
  type Highlight,
  type Preset,
  type WatermarkPos,
} from "@/lib/store";
import { Label, Section, Segmented, Select, Toggle } from "./ui";

export default function Controls({ notify }: { notify: (msg: string) => void }) {
  const s = useStore();
  const fileRef = useRef<HTMLInputElement>(null);

  const onImage = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return notify("Pick an image file");
    if (f.size > 8 * 1024 * 1024) return notify("Image is over 8 MB");
    const r = new FileReader();
    r.onload = () => {
      s.setBgImage(String(r.result));
      s.set({ background: { kind: "image" } });
    };
    r.readAsDataURL(f);
  };

  const bg = s.background;
  const chip = (on: boolean) =>
    `flex h-9 items-center justify-center gap-2 rounded-[10px] border-[1.5px] text-xs font-semibold transition ${
      on
        ? "border-[var(--ac)] bg-[rgba(62,230,138,0.1)] text-[var(--ac)]"
        : "border-[var(--line)] bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--text)]"
    }`;

  return (
    <aside className="scroll-thin flex h-full flex-col overflow-y-auto border-[var(--line)] bg-[var(--panel)] lg:border-l">
      {s.mode === "animate" && <AnimationSection />}
      <ProblemSection notify={notify} />

      <Section letter="A" title="Theme">
        <Select
          ariaLabel="Syntax theme"
          value={s.theme}
          onChange={(theme) => s.set({ theme })}
          options={THEMES.map((t) => ({ value: t.id, label: t.label }))}
        />
      </Section>

      <Section letter="B" title="Font">
        <Select
          ariaLabel="Code font"
          value={s.font}
          onChange={(font) => s.set({ font })}
          options={FONTS.map((f) => ({ value: f.id, label: f.label }))}
        />
        <div className="flex items-center gap-3">
          <Label>Size</Label>
          <input
            type="range"
            min={10}
            max={24}
            step={0.5}
            value={s.fontSize}
            onChange={(e) => s.set({ fontSize: Number(e.target.value) })}
            className="range flex-1"
            aria-label="Font size"
          />
          <span className="w-11 text-right font-mono text-xs tabular-nums text-[var(--muted)]">{s.fontSize}px</span>
        </div>
      </Section>

      <Section letter="C" title="Background">
        <div className="grid grid-cols-5 gap-2">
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
                className={`h-9 rounded-[9px] border-[1.5px] transition ${
                  active
                    ? "border-[var(--text)] shadow-[0_3px_0_0_var(--ac)]"
                    : "border-transparent hover:-translate-y-0.5"
                }`}
                style={{ background: `linear-gradient(135deg, ${g.stops.join(", ")})` }}
              />
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className={`${chip(bg.kind === "solid")} cursor-pointer`} title="Solid colour">
            <input
              type="color"
              value={bg.kind === "solid" ? bg.color : "#1c1826"}
              onChange={(e) => s.set({ background: { kind: "solid", color: e.target.value } })}
              onClick={() => bg.kind !== "solid" && s.set({ background: { kind: "solid", color: "#1c1826" } })}
              className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            Solid
          </label>
          <button
            type="button"
            onClick={() =>
              s.bgImage && bg.kind !== "image" ? s.set({ background: { kind: "image" } }) : fileRef.current?.click()
            }
            className={chip(bg.kind === "image")}
          >
            Image
          </button>
          <button type="button" onClick={() => s.set({ background: { kind: "none" } })} className={chip(bg.kind === "none")}>
            None
          </button>
        </div>
        {bg.kind === "image" && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="text-xs font-medium text-[var(--sky)] hover:underline"
          >
            Change image
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            onImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </Section>

      <Section letter="D" title="Layout">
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
        <Toggle label="Window controls" checked={s.showWindow} onChange={(showWindow) => s.set({ showWindow })} />
        <Toggle label="Line numbers" checked={s.lineNumbers} onChange={(lineNumbers) => s.set({ lineNumbers })} />
      </Section>

      <Section letter="E" title="Watermark">
        <input
          value={s.watermark}
          onChange={(e) => s.set({ watermark: e.target.value.slice(0, 60) })}
          placeholder="@yourhandle (empty = none)"
          aria-label="Watermark text"
          className="field"
        />
        <WatermarkOptions />
      </Section>

      {s.mode === "image" && <HighlightsSection />}

      <Presets notify={notify} />

      <p className="mt-auto px-5 py-4 text-[11px] leading-relaxed text-[var(--faint)]">
        Everything runs in your browser. Your code is never uploaded.
      </p>
    </aside>
  );
}

/** Codeforces / LeetCode problem header: paste a link, everything stays editable. */
function ProblemSection({ notify }: { notify: (msg: string, ok?: boolean) => void }) {
  const s = useStore();
  const p = s.problem;
  const [link, setLink] = useState(p.url);
  const [status, setStatus] = useState<{ kind: "idle" | "loading" | "error"; msg?: string }>({ kind: "idle" });
  const [tags, setTags] = useState(p.tags.join(", "));
  const set = (patch: Partial<ProblemCard>) => s.set({ problem: { ...useStore.getState().problem, ...patch } });

  // Keep the tags text box in step when a lookup or share link changes them.
  useEffect(() => setTags(p.tags.join(", ")), [p.tags]);

  const look = async (url: string) => {
    if (!parseProblemUrl(url)) {
      setStatus({ kind: "error", msg: "That doesn't look like a Codeforces or LeetCode problem link." });
      return;
    }
    setStatus({ kind: "loading" });
    try {
      const data = await lookupProblem(url);
      set({ ...data, url, enabled: true });
      setStatus({ kind: "idle" });
      notify(`Found ${data.code ? data.code + " · " : ""}${data.name ?? "problem"}`);
    } catch (e) {
      const parsed = parseProblemUrl(url);
      // Fill what we can from the link itself so the card is still useful.
      if (parsed?.platform === "cf") set({ url, platform: "cf", code: `${parsed.contestId}${parsed.index}`, enabled: true });
      if (parsed?.platform === "lc") set({ url, platform: "lc", enabled: true });
      setStatus({ kind: "error", msg: e instanceof Error ? e.message : "Lookup failed. Fill in the details below." });
    }
  };

  const color = cardColor(p);

  return (
    <Section
      letter="P"
      title="Problem card"
      right={
        <div className="w-[86px] text-[12.5px]">
          <Toggle label="Show" checked={p.enabled} onChange={(enabled) => set({ enabled })} />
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
          placeholder="Codeforces or LeetCode link"
          aria-label="Problem link"
          className="field min-w-0 flex-1 text-[13px]"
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
              options={(["cf", "lc", "other"] as const).map((k) => ({ value: k, label: PLATFORM_LABEL[k] }))}
            />
            <input
              value={p.code}
              onChange={(e) => set({ code: e.target.value.slice(0, 24) })}
              placeholder={p.platform === "lc" ? "#" : "1843D"}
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
            <Segmented
              ariaLabel="Difficulty"
              value={p.difficulty || "Medium"}
              onChange={(difficulty) => set({ difficulty })}
              options={[
                { value: "Easy", label: "Easy" },
                { value: "Medium", label: "Medium" },
                { value: "Hard", label: "Hard" },
              ]}
            />
          ) : (
            <div className="flex items-center gap-3">
              <Label>Rating</Label>
              <input
                type="number"
                min={0}
                max={4000}
                step={100}
                value={p.rating || ""}
                onChange={(e) => set({ rating: Math.max(0, Math.min(4000, Number(e.target.value) || 0)) })}
                placeholder="1700"
                aria-label="Rating"
                className="field h-9 w-24 font-mono text-[13px]"
                style={{ color }}
              />
            </div>
          )}
          <input
            value={tags}
            onChange={(e) => {
              setTags(e.target.value);
              set({ tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8) });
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
    <Section letter="G" title="Highlights">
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
          className="h-9 w-full rounded-[10px] border-[1.5px] border-dashed border-[var(--line-2)] text-[12.5px] font-semibold text-[var(--muted)] transition hover:border-[var(--ac)] hover:text-[var(--ac)]"
        >
          + Add highlight
        </button>
      )}
      {list.length > 0 && <Toggle label="Dim the other lines" checked={s.dimOthers} onChange={(dimOthers) => s.set({ dimOthers })} />}
    </Section>
  );
}

/** Animation timing: typing, speed, hold and morph durations. */
function AnimationSection() {
  const s = useStore();
  const a = s.anim;
  const set = (patch: Partial<typeof a>) => s.set({ anim: { ...a, ...patch } });
  return (
    <Section letter="▶" title="Animation">
      <Toggle label="Type out step 1" checked={a.typing} onChange={(typing) => set({ typing })} />
      <div className={`space-y-1.5 transition ${a.typing ? "" : "pointer-events-none opacity-40"}`}>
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
        <Label>Hold each step</Label>
        <Segmented
          ariaLabel="Hold each step"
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
      <div className="space-y-1.5">
        <Label>Morph between steps</Label>
        <Segmented
          ariaLabel="Morph duration"
          value={a.morph}
          onChange={(morph) => set({ morph })}
          options={[
            { value: 0.6, label: "Quick" },
            { value: 0.9, label: "Smooth" },
            { value: 1.4, label: "Slow" },
          ]}
        />
      </div>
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
    <Section letter="F" title="Presets">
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
                  s.applyStyle(
                    p.style.background.kind === "image" && !s.bgImage ? { ...p.style, background: { kind: "none" } } : p.style,
                  );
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
