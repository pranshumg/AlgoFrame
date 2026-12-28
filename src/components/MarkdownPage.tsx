"use client";

// The /markdown page: drop in a .md file, style it like in the studio, and get the file back with a picture in
// place of every code block. All of it runs in the browser.

import { forwardRef, memo, useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent } from "react";
import { zipSync } from "fflate";
import { decompressFromEncodedURIComponent } from "lz-string";
import { withDensity } from "@/lib/density";
import { highlightInputs } from "@/lib/annotate";
import { ensureFont } from "@/lib/fonts";
import { VSCODE, fetchMarkdown, parseRepoLink, repoPath, type RepoLink } from "@/lib/github";
import { highlight } from "@/lib/highlight";
import { SUMMARY, altText, findBlocks, splitLines, writeMarkdown, type CodeBlock } from "@/lib/markdown";
import { fontStack, langFromFilename } from "@/lib/options";
import { EMPTY_PROBLEM } from "@/lib/problem";
import { clearMeasureCache, renderToCanvas } from "@/lib/render";
import { DEFAULTS, pickStyle, sanitize, useStore, type Settings, type Style } from "@/lib/store";
import Controls from "./Controls";
import { Footer, Nav } from "./landing/Landing";
import MarkdownHero from "./landing/MarkdownHero";

const FOLDER = "code-images";
const SCALE = 2;
const MAX_FILE = 1_000_000;

const EXAMPLE = `# Two pointers

Find two numbers in a **sorted** array that add up to a target.

\`\`\`cpp
vector<int> twoSum(vector<int>& a, int target) {
    int l = 0, r = a.size() - 1;
    while (l < r) {
        int sum = a[l] + a[r];
        if (sum == target) return {l, r};
        sum < target ? l++ : r--;
    }
    return {};
}
\`\`\`

The same idea in Python:

\`\`\`python
def two_sum(a, target):
    l, r = 0, len(a) - 1
    while l < r:
        s = a[l] + a[r]
        if s == target:
            return l, r
        if s < target: l += 1
        else: r -= 1
\`\`\`
`;

/** How one block looks: the style, and what only makes sense for a single piece of code. */
type Design = Style & Pick<Settings, "highlights" | "problem">;

const START: Design = { ...pickStyle({ ...DEFAULTS, padding: 32 }), highlights: [], problem: EMPTY_PROBLEM };
const PARTS = Object.keys(START) as (keyof Design)[];

/** Only the known parts of a design, from anything that has them. */
const pick = (from: Partial<Design>): Partial<Design> =>
  Object.fromEntries(PARTS.filter((k) => from[k] !== undefined).map((k) => [k, from[k]]));

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What a block turns into: a picture with its code in a dropdown, or just the picture. */
type Output = "code" | "image";
const OUTPUTS: { value: Output; label: string }[] = [
  { value: "code", label: "Image + code" },
  { value: "image", label: "Image only" },
];

/** `own` holds only what was changed for this block, so the rest keeps following the whole file. So does `out`. */
type Mark = { skip: boolean; own: Partial<Design>; out?: Output };
const NO_MARK: Mark = { skip: false, own: {} };

/** The file and how it looks. `at` is the block being styled, or null for all of them. */
type Doc = { text: string; blocks: CodeBlock[]; marks: Mark[]; base: Design; at: number | null };

const designOf = (d: Doc, i: number | null): Design => (i === null ? d.base : { ...d.base, ...d.marks[i].own });

const keyOf = (b: CodeBlock) => JSON.stringify([b.lang, b.title, b.code]);

/** Follows every block to its place in the edited text: by its code, or by its position if that code was edited. */
function follow(old: CodeBlock[], now: CodeBlock[]): (number | null)[] {
  const keys = old.map(keyOf);
  const free = new Set(keys.keys());
  const take = (i: number) => (free.delete(i) ? i : null);
  const found = now.map((b, i) => {
    const k = keyOf(b);
    return keys[i] === k ? take(i) : null;
  });
  now.forEach((b, i) => {
    if (found[i] !== null) return;
    const k = keyOf(b);
    for (const j of free) if (keys[j] === k) return void (found[i] = take(j));
  });
  if (old.length === now.length) found.forEach((f, i) => f === null && (found[i] = take(i)));
  return found;
}

/** What was open here last time, kept in this browser. */
type Saved = { text: string; name: string; file: boolean; mode: Output; style: Partial<Design>; marks: Mark[]; repo?: string };
const SAVE_KEY = "algoframe.markdown.v1";
/** A file that came from GitHub or VS Code has its own place, so opening one never replaces your own text. */
const REPO_KEY = "algoframe.markdown.repo.v1";

function load(key = SAVE_KEY): Partial<Saved> {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {}; // nothing saved, or storage is blocked
  }
}

/** The file VS Code sent along after the "#", or null. */
function sentFile(): { name: string; text: string } | null {
  try {
    // VS Code in the browser escapes the "=" and a few letters of the link
    const packed = /^#m=(.+)$/.exec(decodeURIComponent(location.hash))?.[1];
    if (!packed) return null;
    const v = JSON.parse(decompressFromEncodedURIComponent(packed) ?? "null");
    if (typeof v?.text !== "string" || !v.text || v.text.length > MAX_FILE) return null;
    // the name ends up in the zip, so no folders in it
    const name = typeof v.name === "string" ? v.name.split(/[\\/]/).pop().slice(0, 80) : "";
    return { text: v.text, name: /[^.\s]/.test(name) ? name : "README.md" };
  } catch {
    return null; // a link that was cut off
  }
}

/** One block drawn in a design. */
async function draw(b: CodeBlock, design: Design, scale: number, round = false) {
  const s: Settings = { ...DEFAULTS, ...design, code: b.code, filename: b.title, lang: b.lang };
  const hl = await highlight(b.code, b.lang, s.theme);
  if (await ensureFont(s.font)) clearMeasureCache();
  return renderToCanvas(
    {
      hl,
      s,
      fontStack: fontStack(s.font),
      round,
      problem: s.problem.enabled ? s.problem : undefined,
      ...highlightInputs(s.highlights, s.dimOthers, hl.lines.length),
    },
    scale,
  );
}

const toBlob = (c: HTMLCanvasElement, type = "image/png") =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), type, 0.95));

const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

/**
 * A picture for a plain image link, which can't say how wide it is. A JPEG can carry its own size.
 * One without a background has to be a PNG, so it's drawn smaller instead.
 */
async function drawAlone(b: CodeBlock, design: Design): Promise<{ data: Uint8Array; ext: string }> {
  if (design.background.kind === "none") return { data: await bytes(await toBlob((await draw(b, design, 1.5)).canvas)), ext: "png" };
  const { canvas, layout, scale } = await draw(b, design, SCALE);
  const jpeg = await bytes(await toBlob(canvas, "image/jpeg"));
  return { data: withDensity(jpeg, scale, Math.round(layout.W), Math.round(layout.H)), ext: "jpg" };
}

/** `code` and `look` are what it shows. The old picture stays up until the new one is ready. */
type Shot = { code: string; look: string; url: string; blob: Blob | null; width: number; height: number; solid: boolean; corner: number };

/** The buttons at the top right of the stage, and the icons in them. */
const STAGE_BTN =
  "flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-white/[0.12] bg-[rgba(15,13,22,0.84)] px-3.5 text-[13px] font-semibold shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)] transition-colors";
const ICON = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const EditorLine = memo(function EditorLine({ n, text }: { n: number; text: string }) {
  return (
    <div className="relative">
      <span className="absolute right-full mr-4 select-none whitespace-nowrap tabular-nums text-[rgba(243,239,249,0.38)]">{n}</span>
      {/* an empty line still needs its height */}
      <span className="invisible">{text || "\u200b"}</span>
    </div>
  );
});

/**
 * A text box with line numbers. Long lines wrap, so the numbers can't just be counted down the side: the
 * same text is laid out behind the box, unseen, and every number stands next to the start of its line.
 */
const Editor = forwardRef<
  HTMLTextAreaElement,
  { value: string; readOnly: boolean; onChange: (v: string) => void; onFocus: (e: FocusEvent<HTMLTextAreaElement>) => void }
>(function Editor({ value, readOnly, onChange, onFocus }, ref) {
  const lines = useMemo(() => splitLines(value), [value]);
  const numbers = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // The box's scrollbar takes some of its width, and the text behind has to wrap at the same place.
  useEffect(() => {
    const t = box.current?.querySelector("textarea");
    if (!t) return;
    const fit = () => {
      const n = numbers.current;
      if (!n) return; // the box resizes once more while the page is being left
      n.style.width = `${t.clientWidth}px`;
      n.style.transform = `translateY(${-t.scrollTop}px)`;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(t);
    return () => watch.disconnect();
  }, [value]);
  const type = "whitespace-pre-wrap font-mono text-[13.5px] leading-[1.7] [overflow-wrap:anywhere] [tab-size:4]";
  const pad = { paddingLeft: `calc(${Math.max(2, String(lines.length).length)}ch + 36px)` };
  return (
    <div ref={box} className="relative mt-3 min-h-0 w-full flex-1 overflow-hidden">
      <div ref={numbers} aria-hidden="true" className={`${type} pointer-events-none absolute left-0 top-0 py-3 pr-5 sm:pr-8`} style={pad}>
        {lines.map((l, i) => (
          <EditorLine key={i} n={i + 1} text={l} />
        ))}
      </div>
      <textarea
        ref={ref}
        aria-label="Markdown"
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onScroll={(e) => {
          if (numbers.current) numbers.current.style.transform = `translateY(${-e.currentTarget.scrollTop}px)`;
        }}
        spellCheck={false}
        placeholder="Paste your Markdown, or drop a .md file here"
        className={`${type} stage-scroll absolute inset-0 h-full w-full resize-none overflow-y-auto bg-transparent py-3 pr-5 outline-none placeholder:text-[var(--muted)] sm:pr-8`}
        style={pad}
      />
    </div>
  );
});

type TabsProps<T> = { label: string; value: T | null; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; small?: boolean };

/** Two choices in a glass pill, like the other buttons on the stage. */
function Tabs<T extends string>({ label, value, onChange, options, small }: TabsProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={`glass-pill flex shrink-0 items-center gap-0.5 font-semibold ${small ? "h-8 !px-[3px] text-[12px]" : "h-10 !px-1 text-[13px]"}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-full transition-colors ${small ? "h-[26px] px-2.5" : "h-8 px-3.5"} ${
            o.value === value ? "bg-[#f3eff9] text-[#0b0a0f]" : "text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          {o.label}
          {!!o.count && <span className="font-mono text-[11.5px] opacity-60">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export default function MarkdownPage() {
  const [doc, setDoc] = useState<Doc>(() => {
    const blocks = findBlocks(EXAMPLE);
    return { text: EXAMPLE, blocks, marks: blocks.map(() => NO_MARK), base: START, at: null };
  });
  const { text, blocks, marks, at } = doc;
  const [name, setName] = useState("README.md");
  const [isFile, setIsFile] = useState(false); // opened from a file: shown as it is, not edited here
  const [repo, setRepo] = useState<string | null>(null); // the link it came from when it's from GitHub, or VSCODE
  const [github, setGithub] = useState({ link: "", busy: false, error: "" });
  const [tab, setTab] = useState<"text" | "images">("images");
  const [mode, setMode] = useState<Output>("code");
  const [shots, setShots] = useState<(Shot | undefined)[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ msg: string; ok: boolean } | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  // `live` is always the newest version, also for things that happen between two renders.
  const live = useRef(doc);
  const change = (patch: Partial<Doc>) => {
    live.current = { ...live.current, ...patch };
    setDoc(live.current);
  };

  // The settings panel is the studio's own, and so is the store behind it. It always holds the design of
  // what is being styled: this page fills it in, and listens for what the panel changes.
  const filling = useRef(false);
  const fillPanel = () => {
    const d = live.current;
    const b = d.at === null ? null : d.blocks[d.at];
    filling.current = true;
    useStore.setState({ ...DEFAULTS, ...designOf(d, d.at), ...(b && { code: b.code, filename: b.title, lang: b.lang }) });
    filling.current = false;
  };
  const panelChanged = (now: Design) => {
    const d = live.current;
    const was = designOf(d, d.at);
    const changed = PARTS.filter((k) => !same(now[k], was[k]));
    if (!changed.length) return;
    const part = Object.fromEntries(changed.map((k) => [k, now[k]])) as Partial<Design>;
    if (d.at === null) change({ base: { ...d.base, ...part } });
    else {
      const own = { ...d.marks[d.at].own, ...part };
      for (const k of changed) if (same(own[k], d.base[k])) delete own[k]; // back to what the others have
      change({ marks: d.marks.map((m, i) => (i === d.at ? { ...m, own } : m)) });
    }
    setTab("images");
  };

  const styleBlock = (i: number | null) => {
    change({ at: i });
    fillPanel();
  };
  const reset = (i: number) => {
    memory.current.delete(keyOf(blocks[i]));
    change({ marks: marks.map((m, j) => (j === i ? { ...m, own: {} } : m)) });
    fillPanel();
  };

  // Marks of blocks that went away for a moment, like when a fence is half typed.
  const memory = useRef(new Map<string, Mark>());
  const edit = (next: string, fresh = false) => {
    const d = live.current;
    if (fresh) memory.current.clear();
    else d.blocks.forEach((b, i) => d.marks[i] !== NO_MARK && memory.current.set(keyOf(b), d.marks[i]));
    const now = findBlocks(next);
    const from = fresh ? now.map(() => null) : follow(d.blocks, now);
    const sel = d.at === null ? -1 : from.indexOf(d.at);
    change({
      text: next,
      blocks: now,
      marks: now.map((b, i) => (from[i] !== null ? d.marks[from[i]!] : (memory.current.get(keyOf(b)) ?? NO_MARK))),
      at: sel < 0 ? null : sel,
    });
    fillPanel();
  };

  const restore = (was: Partial<Saved>) => {
    change({ base: { ...START, ...pick(sanitize(was.style)), highlights: [], problem: EMPTY_PROBLEM } });
    if (typeof was.text === "string") {
      edit(was.text, true);
      if (typeof was.name === "string" && was.name) setName(was.name);
      setIsFile(was.file === true);
      setRepo(typeof was.repo === "string" ? was.repo : null);
      if (Array.isArray(was.marks))
        change({
          marks: live.current.blocks.map((_, i) => {
            const m = was.marks![i];
            if (!m || typeof m !== "object") return NO_MARK;
            const out = OUTPUTS.find((o) => o.value === m.out)?.value;
            return { skip: m.skip === true, own: pick(sanitize(m.own)), ...(out && { out }) };
          }),
        });
      setTab(live.current.blocks.length ? "images" : "text");
    }
    setMode(was.mode === "image" ? "image" : "code");
    fillPanel();
  };

  const [ready, setReady] = useState(false);
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get("repo");
    const link = parseRepoLink(asked ?? "");
    const last = load(REPO_KEY);
    const sent = sentFile();
    const from = sent || new URLSearchParams(location.search).get("from") === VSCODE ? VSCODE : link?.slug;
    const was = from && last.repo === from && (!sent || last.name === sent.name) ? last : load();
    restore(was);
    if (sent) {
      // the same file again, maybe changed: its designs stay
      edit(sent.text, last.repo !== VSCODE || last.name !== sent.name);
      setName(sent.name);
      setIsFile(true);
      setRepo(VSCODE);
      setTab("images");
      const { base: style, marks } = live.current;
      try {
        localStorage.setItem(REPO_KEY, JSON.stringify({ ...sent, file: true, mode: was.mode ?? "code", style, marks, repo: VSCODE } satisfies Saved));
      } catch {
        // storage is full or blocked: it still opens, a refresh just won't bring it back
      }
      window.history.replaceState(window.history.state, "", repoPath(VSCODE));
      requestAnimationFrame(goToTool);
    } else if (/^#m(=|%3D)/i.test(location.hash)) {
      setNote({ msg: "That file didn't arrive whole. Open it here instead.", ok: false });
    }
    if (link) {
      setGithub({ link: `github.com/${link.slug}`, busy: false, error: "" });
      openRepo(link);
    } else if (asked) {
      setGithub({ link: asked, busy: false, error: "That isn't a link to a GitHub repo." });
    }
    fillPanel();
    const stop = useStore.subscribe((s) => {
      if (!filling.current) panelChanged(pick(s) as Design);
    });
    setReady(true);
    return () => {
      stop();
      request.current++;
      useStore.setState(DEFAULTS); // the studio loads its own work when it opens
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const outputs = marks.map((m) => m.out ?? mode);
  const setOutput = (i: number, out: Output) => {
    change({ marks: marks.map(({ out: _, ...m }, j) => (j === i ? (out === mode ? m : { ...m, out }) : marks[j])) });
    setNote(null);
  };

  // What each block should look like, as text to compare. A JPEG can't have see-through corners, so "Image only"
  // keeps them sharp, and shows it. Live and Animate don't matter in a still picture.
  const looks = useMemo(
    () => blocks.map((_, i) => JSON.stringify({ ...designOf(doc, i), liveBg: 0, anim: 0, mode: marks[i].out ?? mode })),
    [doc, blocks, marks, mode],
  );

  const repoRef = useRef(repo);
  repoRef.current = repo;

  // Auto-save, a moment after the last change and again when the page closes.
  const save = useRef(() => {});
  useEffect(() => {
    if (!ready) return;
    save.current = () => {
      const now: Saved = { text, name, file: isFile, mode, style: doc.base, marks, ...(repo && { repo }) };
      try {
        localStorage.setItem(repo ? REPO_KEY : SAVE_KEY, JSON.stringify(now));
      } catch {
        // storage is full or blocked: the page works the same, it just won't remember
      }
    };
    const t = setTimeout(() => save.current(), 400);
    return () => clearTimeout(t);
  }, [ready, text, name, isFile, repo, mode, doc.base, marks]);
  useEffect(() => {
    const now = () => save.current();
    window.addEventListener("pagehide", now);
    return () => {
      now();
      window.removeEventListener("pagehide", now);
    };
  }, []);

  // Draw the blocks one after another. Ones that didn't change are kept.
  const shotsRef = useRef(shots);
  useEffect(() => {
    if (!ready) return;
    let off = false;
    const t = setTimeout(async () => {
      const old = shotsRef.current;
      const codes = blocks.map(keyOf);
      const show = (next: (Shot | undefined)[]) => {
        const kept = new Set(next.map((s) => s?.url));
        for (const s of new Set(shotsRef.current)) if (s?.url && !kept.has(s.url)) URL.revokeObjectURL(s.url);
        shotsRef.current = next;
        setShots(next);
      };
      // the right picture if there is one, else the last one of this code
      const next = codes.map((code, i) => {
        const own = old[i]?.code === code ? old[i] : undefined;
        if (own?.look === looks[i]) return own;
        return old.find((s) => s?.code === code && s.look === looks[i]) ?? own ?? old.find((s) => s?.code === code);
      });
      show([...next]);
      for (let i = 0; i < blocks.length; i++) {
        if (next[i]?.look === looks[i]) continue;
        let shot = next.find((s) => s?.code === codes[i] && s.look === looks[i]);
        if (!shot) {
          shot = { code: codes[i], look: looks[i], url: "", blob: null, width: 0, height: 0, solid: false, corner: 0 };
          try {
            const design = designOf(live.current, i);
            const { canvas, layout, corner } = await draw(blocks[i], design, SCALE, outputs[i] === "code");
            const blob = await toBlob(canvas);
            if (off) return;
            shot = { ...shot, blob, url: URL.createObjectURL(blob), width: Math.round(layout.W), height: Math.round(layout.H), solid: design.background.kind !== "none", corner };
          } catch (e) {
            console.error(e);
          }
          if (off) return;
        }
        next[i] = shot;
        show([...next]);
      }
    }, 200);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [blocks, looks, ready]);

  const chosen = blocks.map((_, i) => i).filter((i) => !marks[i].skip);
  const drawing = !ready || chosen.some((i) => shots[i]?.look !== looks[i]);
  // the switch for all blocks shows nothing picked when they differ
  const inUse = [...new Set((chosen.length ? chosen : blocks.map((_, i) => i)).map((i) => outputs[i]))];
  const shared = inUse.length > 1 ? null : (inUse[0] ?? mode);
  const hint =
    at !== null && marks[at].skip
      ? "This block isn't ticked, so it stays as code."
      : at === null && shared === null
        ? "Your blocks have different choices. Pick one here to use it for all of them."
        : (at === null ? shared : outputs[at]) === "code"
          ? `Adds a “Show code” dropdown under ${at === null ? "each" : "this"} image. For GitHub and other sites that allow HTML.`
          : `${at === null ? "Plain image links" : "A plain image link"}, for any site that shows Markdown images.`;
  const count = chosen.filter((i) => shots[i]?.blob).length;

  const notify = (msg: string, ok = true) => setNote({ msg, ok });

  const request = useRef(0); // only the newest link counts
  /** Leaves GitHub's copy, for the address bar too. */
  const leaveRepo = () => {
    request.current++;
    setGithub({ link: "", busy: false, error: "" });
    if (location.search) window.history.replaceState(window.history.state, "", repoPath(null));
    setRepo(null);
  };
  /** Back to what was here before the link. */
  const closeRepo = () => {
    leaveRepo();
    setNote(null);
    setName("README.md");
    setIsFile(false);
    restore({ text: EXAMPLE, ...load() });
  };
  const openRepo = async (link: RepoLink | null) => {
    const id = ++request.current;
    const fail = (error: string) => setGithub((g) => ({ ...g, busy: false, error }));
    if (!link) return fail("That isn't a link to a GitHub repo.");
    const file = link.file?.split("/").pop();
    if (file && !/\.(md|markdown|mdx|txt)$/i.test(file))
      return fail(langFromFilename(file) ? "That's a code file. Paste its code in the Studio instead." : "That isn't a Markdown file.");
    setGithub((g) => ({ ...g, busy: true, error: "" }));
    try {
      const got = await fetchMarkdown(link);
      if (id !== request.current) return;
      if (got.text.length > MAX_FILE) return fail("That file is over 1 MB.");
      const again = repoRef.current === link.slug; // the same one, maybe updated: its designs stay
      if (!again) save.current(); // your own text goes to its own place first
      edit(got.text, !again);
      setName(got.name);
      setIsFile(true);
      setRepo(link.slug);
      setTab("images");
      setNote(null);
      setGithub((g) => ({ ...g, busy: false, error: "" }));
      window.history.replaceState(window.history.state, "", repoPath(link.slug));
      goToTool();
    } catch (e) {
      if (id === request.current) fail(e instanceof Error ? e.message : "Couldn't open that.");
    }
  };

  const open = async (file: File | undefined) => {
    if (!file) return;
    // the message shows under the pictures, so go there for a file that can't open too
    setTab("images");
    goToTool();
    if (!/\.(md|markdown|mdx|txt)$/i.test(file.name))
      return notify(langFromFilename(file.name) ? "That's a code file. Paste its code in the Studio instead." : "That isn't a Markdown file.", false);
    if (file.size > MAX_FILE) return notify("That file is over 1 MB.", false);
    const next = await file.text();
    leaveRepo();
    edit(next, true);
    setName(file.name);
    setIsFile(true);
    setNote(null);
  };

  const download = async () => {
    setBusy(true);
    try {
      const files: Record<string, Uint8Array> = {};
      const digits = Math.max(2, String(blocks.length).length);
      const pictures = [];
      let n = 0;
      for (const [i, b] of blocks.entries()) {
        const shot = shots[i];
        if (marks[i].skip || !shot?.blob) {
          pictures.push(null);
          continue;
        }
        const { data, ext } = outputs[i] === "code" ? { data: await bytes(shot.blob), ext: "png" } : await drawAlone(b, designOf(doc, i));
        const path = `${FOLDER}/${String(++n).padStart(digits, "0")}-${b.lang}.${ext}`;
        files[path] = data;
        pictures.push({ path, width: shot.width, code: outputs[i] === "code" });
      }
      files[name] = new TextEncoder().encode(writeMarkdown(text, blocks, pictures));
      const zip = zipSync(files, { level: 0 }); // the pictures are already compressed
      const url = URL.createObjectURL(new Blob([zip as Uint8Array<ArrayBuffer>], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${repo && repo !== VSCODE ? repo.split("/")[1] : name.replace(/\.[^.]+$/, "")}-framed.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify(`Saved ${a.download}`);
    } catch (e) {
      console.error(e);
      notify("Couldn't make the zip.", false);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (i: number) => change({ marks: marks.map((m, j) => (j === i ? { ...m, skip: !m.skip } : m)) });

  // The light on the wall behind the pictures: the one being styled, or else the first, shrunk to a few pixels.
  const glow = useRef<HTMLCanvasElement>(null);
  const [edge, setEdge] = useState<string[]>([]);
  const lit = shots[at ?? 0];
  useEffect(() => {
    if (!lit?.url) return;
    let off = false;
    const img = new Image();
    img.onload = () => {
      const ctx = glow.current?.getContext("2d", { willReadFrequently: true });
      if (off || !ctx) return;
      ctx.clearRect(0, 0, 32, 32);
      ctx.drawImage(img, 0, 0, 32, 32);
      // the edge of the panel takes its colours from the corners of the picture
      const at = [[1, 1], [30, 1], [30, 30]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data);
      setEdge(at.map(([r, g, b, a]) => (a > 200 && Math.max(r, g, b) > 70 ? `rgb(${r} ${g} ${b})` : "")));
    };
    img.src = lit.url;
    return () => {
      off = true;
    };
  }, [lit?.url]);

  const tool = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const goToTool = () => tool.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const fromGithub = repo && repo !== VSCODE;
  const label = fromGithub ? repo.split("/").slice(0, 2).join("/") : name;
  const isExample = !isFile && (text === EXAMPLE || !text);

  return (
    <div
      className="relative min-h-screen overflow-x-clip"
      onClickCapture={(e) => {
        // a link to this page, clicked while a repo is open: the address loses the repo, so the page does too
        const here = (e.target as Element).closest?.('a[href="/markdown"]');
        if (here && repo && !e.ctrlKey && !e.metaKey && !e.shiftKey) closeRepo();
      }}
    >
      <Nav active="markdown" />
      <main>
        <MarkdownHero
          own={ready && !isExample ? label : null}
          github={github}
          onLink={(link) => setGithub((g) => ({ ...g, link, error: "" }))}
          onRepo={(link) => {
            if (link.trim()) openRepo(parseRepoLink(link));
            else setGithub((g) => ({ ...g, error: "Paste a GitHub repo link first." }));
          }}
          onOpen={() => picker.current?.click()}
          onStart={() => {
            goToTool();
            if (!isExample) return;
            setTab("text");
            setTimeout(() => area.current?.focus({ preventScroll: true }), 50);
          }}
        />

        <div
          ref={tool}
          className="mx-auto grid w-full max-w-[1720px] scroll-mt-[68px] grid-cols-1 gap-5 px-3 pb-16 pt-4 sm:px-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(440px,1fr)] lg:items-start"
        >
          {/* the file and its pictures: stay in view while you scroll through the settings */}
          <section
            aria-label="Your Markdown"
            style={{ "--g1": edge[0] || undefined, "--g2": edge[1] || undefined, "--g3": edge[2] || undefined } as CSSProperties}
            className={`force-dark stage stage-live stage-ring relative flex h-[82dvh] min-h-[480px] flex-col overflow-hidden rounded-[24px] text-[var(--text)] lg:sticky lg:top-[84px] lg:h-[calc(100dvh-104px)] ${
              dragging ? "outline outline-2 outline-[var(--ac)]" : ""
            }`}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes("Files")) return;
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDragging(false)}
            onDrop={(e) => {
              setDragging(false);
              if (!e.dataTransfer.files.length) return;
              e.preventDefault();
              open(e.dataTransfer.files[0]);
            }}
          >
            <div className="stage-glow-box" aria-hidden="true">
              <canvas ref={glow} width={32} height={32} className="stage-glow" style={{ width: 76, height: 58, opacity: tab === "text" ? 0.25 : 0.6 }} />
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-2.5 px-3 pt-3 sm:px-4 sm:pt-4">
              <div className="flex min-w-0 flex-1">
                <div className="glass-pill flex h-10 min-w-0 items-center !px-4 font-mono text-[12.5px] font-semibold">
                  <span className="truncate !p-0" title={fromGithub ? repo : name}>
                    {label}
                  </span>
                </div>
              </div>
              <div className="order-last flex w-full justify-center sm:order-none sm:w-auto">
                <Tabs
                  label="View"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { value: "text", label: "Markdown" },
                    { value: "images", label: "Images", count: blocks.length },
                  ]}
                />
              </div>
              <div className="flex flex-1 justify-end gap-2">
                {(text || isFile) && (
                  <button
                    type="button"
                    aria-label={isFile ? "Remove file" : "Clear"}
                    title={isFile ? "Remove file" : "Clear the text"}
                    className={`${STAGE_BTN} text-[rgba(243,239,249,0.72)] hover:border-[rgba(255,92,122,0.45)] hover:bg-[rgba(255,92,122,0.12)] hover:text-[#ff8fa3]`}
                    onClick={() => {
                      const own = repo ? load() : {};
                      if (own.text && own.text !== EXAMPLE) return closeRepo();
                      leaveRepo();
                      setNote(null);
                      edit("", true);
                      setName("README.md");
                      setIsFile(false);
                      setTab("text");
                    }}
                  >
                    <svg {...ICON}>
                      <path d="M2.8 4.4h10.4M6.2 4.2V2.8h3.6v1.4M4.2 4.6l.6 8.6h6.4l.6-8.6M6.8 7.2v3.6M9.2 7.2v3.6" />
                    </svg>
                    <span className="hidden xl:inline">{isFile ? "Remove file" : "Clear"}</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`${STAGE_BTN} hover:border-[rgba(62,230,138,0.5)] hover:bg-[rgba(62,230,138,0.12)]`}
                  onClick={() => picker.current?.click()}
                >
                  <svg {...ICON} className="text-[var(--ac)]">
                    <path d="M1.9 12.4V3.6h4.2l1.5 1.8h6.5v7z" />
                  </svg>
                  Open file
                </button>
              </div>
              <input
                ref={picker}
                type="file"
                accept=".md,.markdown,.mdx,.txt"
                className="hidden"
                aria-label="Open a Markdown file"
                onChange={(e) => {
                  open(e.target.files?.[0]);
                  e.target.value = ""; // so the same file can be opened again
                }}
              />
            </div>

            {!ready ? (
              <div className="flex-1" />
            ) : tab === "text" ? (
              <>
                {isFile && (
                  <p className="relative z-10 px-5 pt-3 text-center text-[13.5px] leading-snug text-[rgba(243,239,249,0.72)]">
                    Files can&apos;t be edited here. Remove it to paste your own text.
                  </p>
                )}
                <Editor
                  ref={area}
                  value={text}
                  readOnly={isFile}
                  onChange={(t) => edit(t)}
                  // the example gives way to whatever is pasted
                  onFocus={(e) => !isFile && text === EXAMPLE && e.currentTarget.select()}
                />
              </>
            ) : (
              <>
                {/* what the settings change */}
                {blocks.length > 0 && (
                  <div className="relative z-10 flex min-h-[52px] items-center justify-center gap-3 px-4 pt-3 text-center text-[13.5px]">
                    <p className="min-w-0 leading-snug text-[rgba(243,239,249,0.72)]" aria-live="polite">
                      {at === null ? (
                        "Styling all blocks. Click an image to style just one."
                      ) : (
                        <>
                          Styling only <b className="text-[var(--text)]">{`${blocks[at].title || "Code"}, line ${blocks[at].from + 1}`}</b>
                        </>
                      )}
                    </p>
                    {at !== null && (
                      <button type="button" className="h-8 shrink-0 rounded-full bg-white/10 px-3.5 text-[13px] font-semibold transition hover:bg-white/15" onClick={() => styleBlock(null)}>
                        Style all blocks
                      </button>
                    )}
                  </div>
                )}
                <div className="stage-scroll relative min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-8 lg:px-10" tabIndex={0} role="region" aria-label="Images">
                  {!blocks.length && (
                    <p className="grid h-full place-items-center text-center text-[14.5px] text-[var(--muted)]">
                      {text.includes(`<summary>${SUMMARY}</summary>`)
                        ? "Every code block here already has its image."
                        : "No code blocks here. They start and end with a line of three backticks (```)."}
                    </p>
                  )}
                  <ul className="space-y-10">
                    {blocks.map((b, i) => {
                      const on = !marks[i].skip;
                      const s = shots[i];
                      const picked = at === i;
                      return (
                        <li key={i} className="mx-auto w-fit min-w-[min(100%,420px)] max-w-full">
                          <div className="mb-3 flex min-h-8 flex-wrap items-center gap-x-3 gap-y-2">
                            <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                              <input type="checkbox" checked={on} onChange={() => toggle(i)} className="h-4 w-4 shrink-0 accent-[var(--ac)]" />
                              <span className="truncate text-[14px] font-semibold">{b.title || "Code"}</span>
                              <span className="hidden shrink-0 font-mono text-[12px] text-[rgba(243,239,249,0.6)] sm:inline">line {b.from + 1}</span>
                            </label>
                            {Object.keys(marks[i].own).length > 0 && (
                              <button
                                type="button"
                                onClick={() => reset(i)}
                                title="Make this block look like the others again"
                                className="shrink-0 rounded-[8px] bg-white/10 px-2.5 py-1 text-[12px] font-semibold leading-none text-[rgba(243,239,249,0.8)] transition hover:bg-white/15 hover:text-[var(--text)]"
                              >
                                Reset design
                              </button>
                            )}
                            {on && picked && (
                              <div className="ml-auto">
                                <Tabs small label={`What you get for ${b.title || "Code"}, line ${b.from + 1}`} value={outputs[i]} onChange={(o) => setOutput(i, o)} options={OUTPUTS} />
                              </div>
                            )}
                          </div>
                          {s?.url ? (
                            <button
                              type="button"
                              aria-pressed={picked}
                              aria-label={`Style only this block: ${altText(b)}`}
                              onClick={() => styleBlock(picked ? null : i)}
                              className={`mx-auto block max-w-full rounded-[12px] outline outline-2 outline-offset-[6px] transition-[outline-color,opacity] ${
                                picked ? "outline-[var(--ac)]" : "outline-transparent hover:outline-white/25"
                              } ${on ? "" : "opacity-35"}`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={s.url}
                                width={s.width}
                                height={s.height}
                                alt=""
                                className={`block h-auto max-w-full ${s.solid ? "preview-card" : ""}`}
                                style={{ borderRadius: `${(s.corner / s.width) * 100}% / ${(s.corner / s.height) * 100}%` }}
                              />
                            </button>
                          ) : (
                            <p className="py-12 text-center text-[14px] text-[var(--muted)]">
                              {s ? "This one couldn't be drawn, so its code stays as it is." : "Drawing…"}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </>
            )}

            <div className="relative z-10 px-3 pb-3 sm:px-4 sm:pb-4">
              <div className="rounded-[20px] border border-white/[0.07] bg-[rgba(15,13,22,0.9)] p-3 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)]">
                <div className="flex flex-col items-center gap-3 sm:flex-row">
                  {/* it changes every block, so it goes away while you style just one */}
                  {at === null && (
                    <Tabs
                      label="What you get for all blocks"
                      value={shared}
                      onChange={(m) => {
                        setMode(m);
                        change({ marks: marks.map(({ out: _, ...m }) => m) });
                        setNote(null);
                      }}
                      options={OUTPUTS}
                    />
                  )}
                  <button
                    type="button"
                    className="btn btn-ac h-11 w-full shrink-0 justify-center text-[15px] sm:w-auto sm:flex-1"
                    disabled={!count || drawing || busy}
                    onClick={download}
                  >
                    {drawing && chosen.length ? "Drawing…" : busy ? "Saving…" : "Download zip"}
                  </button>
                </div>
                <p role="status" className={`mt-2.5 px-1 text-[12.5px] leading-snug ${note && !note.ok ? "text-[var(--wa)]" : "text-[var(--muted)]"}`}>
                  {note?.msg ?? hint}
                </p>
              </div>
            </div>
          </section>

          {/* everything the studio can change about a picture */}
          <div className="min-w-0">{ready && <Controls block={at} notify={notify} />}</div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
