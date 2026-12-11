import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "../Logo";
import HeroBackdrop from "./HeroBackdrop";
import HeroDemo from "./HeroDemo";
import HeroWordmark from "./HeroWordmark";
import Reveal from "./Reveal";

const WRAP = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";

export default function Landing() {
  return (
    <div className="relative overflow-x-clip">
      <Nav />
      <Hero />
      <Marquee />
      <LiveDemo />
      <ProblemSet />
      <HowItWorks />
      <FinalCta />
      <Footer />
    </div>
  );
}

/* ---------------------------------------------------------------- nav */

function Nav() {
  // Same type as piixpal's navbar: Bricolage Grotesque for the logo, links and button,
  // and the Silkscreen pixel font for the tiny badge.
  const link =
    "whitespace-nowrap rounded-[10px] px-3 py-2.5 text-[15.5px] xl:px-4 font-[550] text-[#cdc6da] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)]";
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[rgba(11,10,15,0.84)] backdrop-blur-md">
      <div className={`${WRAP} flex h-[72px] items-center sm:h-[84px] justify-between gap-4`}>
        <Logo size="clamp(21px, 1.2vw + 14px, 27px)" mark={40} markClass="h-[34px] w-[34px] sm:h-10 sm:w-10" />
        <nav className="hidden items-center gap-1 lg:flex xl:gap-2">
          <a href="#problems" className={link}>
            Features
          </a>
          <a href="#demo" className={`${link} inline-flex items-center gap-1.5`}>
            Demo
            <b className="pix rounded-[4px] bg-[var(--ac)] px-1.5 py-1 text-[9px] uppercase leading-none tracking-[0.04em] text-[var(--ink)]">
              live
            </b>
          </a>
          <a href="#how" className={link}>
            How it works
          </a>
          <a href="#roadmap" className={link}>
            Roadmap
          </a>
        </nav>
        <Link href="/studio" className="btn btn-ac h-[40px] px-4 text-[14.5px] sm:h-[44px] sm:px-5 sm:text-[15.5px] font-[650] tracking-[-0.01em]">
          Open studio <Arrow />
        </Link>
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- hero */

function Hero() {
  return (
    <section className="graph-paper relative isolate flex min-h-[calc(100svh-72px)] sm:min-h-[calc(100svh-84px)] flex-col overflow-hidden border-b border-[var(--line)]">
      <HeroBackdrop />
      {/* soft glows behind the wordmark */}
      <div className="glow-ac pointer-events-none absolute left-1/2 top-[30%] -z-10 h-[520px] w-[1000px] -translate-x-1/2 -translate-y-1/2 opacity-70" />
      <div className="glow-violet pointer-events-none absolute left-[15%] top-[10%] -z-10 h-[420px] w-[420px] opacity-60" />

      <div className={`${WRAP} relative z-10 flex flex-1 flex-col items-center justify-center py-14 text-center sm:pb-24`}>
        <h1 className="sr-only">AlgoFrame</h1>
        <div className="w-full max-w-[1120px]">
          <HeroWordmark />
        </div>

        <Reveal delay={500}>
          <p className="display mt-6 text-[26px] sm:mt-7 sm:text-[38px]">
            Make your code look <span className="verdict-word">Accepted.</span>
          </p>
        </Reveal>

        <Reveal delay={620}>
          <p className="mx-auto mt-6 max-w-[40rem] text-[17px] leading-relaxed text-[var(--muted)]">
            Turn your solutions into crisp, shareable images for LinkedIn, X and your blog. 24 themes, export up to
            4x, and links that reopen the exact image. Free, and your code never leaves your browser.
          </p>
        </Reveal>

        <Reveal delay={740}>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link href="/studio" className="btn btn-ac btn-lg">
              Frame your code <Arrow />
            </Link>
            <a href="#demo" className="btn btn-lg">
              Watch it render
            </a>
          </div>
        </Reveal>
      </div>

      {/* scroll cue */}
      <a
        href="#demo"
        aria-label="Scroll to the live demo"
        className="group absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--faint)] transition hover:text-[var(--text)] sm:flex"
      >
        scroll
        <span className="grid h-8 w-5 justify-center rounded-full border-[1.5px] border-current pt-1.5">
          <span className="scroll-dot h-1.5 w-1 rounded-full bg-[var(--ac)]" />
        </span>
      </a>

    </section>
  );
}

/* ---------------------------------------------------------------- section header */

/** Every section opens the same way: eyebrow, title and one line, centred. */
function SectionHeader({ eyebrow, title, sub }: { eyebrow: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mx-auto max-w-[46rem] text-center">
      <Reveal>
        <p className="eyebrow">
          <span className="text-[var(--ac)]">■</span> {eyebrow}
        </p>
      </Reveal>
      <Reveal delay={60}>
        <h2 className="display mt-5 text-[36px] sm:text-[52px]">{title}</h2>
      </Reveal>
      {sub && (
        <Reveal delay={120}>
          <p className="mx-auto mt-5 max-w-[34rem] text-[15px] leading-relaxed text-[var(--muted)]">{sub}</p>
        </Reveal>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- live demo */

function LiveDemo() {
  return (
    <section id="demo" className="graph-paper scroll-mt-16 border-b border-[var(--line)] py-24">
      <div className={WRAP}>
        <SectionHeader
          eyebrow="Live render · not a video"
          title={
            <>
              Watch it <span className="text-[var(--ac)]">render.</span>
            </>
          }
          sub="This is the same renderer the studio uses, typing out real solutions in different themes. Click a file to switch."
        />
        <Reveal delay={180} className="mx-auto mt-14 max-w-[860px]">
          <HeroDemo />
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- marquee */

// The strip under the hero, styled like a strip of film: sprocket holes run along the top and
// bottom edges, and each line sits inside viewfinder corners (a "frame").
// Every line has its own badge: a small notched pixel tile with an icon that matches it.

type Badge = { icon: readonly string[]; color: string };

// 7x7 pixel icons ("#" = filled).
const ICONS = {
  frame: ["#######", "#.....#", "#.#...#", "#...#.#", "#..####", "#.#####", "#######"],
  prompt: ["#......", ".#.....", "..#....", ".#.....", "#......", ".......", "...####"],
  play: ["#......", "###....", "#####..", "#######", "#####..", "###....", "#......"],
  drop: ["...#...", "..###..", ".#####.", "#######", "##.####", "#.#####", ".#####."],
  zoom: [".###...", "#...#..", "#...#..", "#...#..", ".###...", "....##.", ".....##"],
  cursor: ["#......", "##.....", "###....", "####...", "###....", "#.##...", "..##..."],
  cards: ["..#####", "..#...#", "#####.#", "#...#.#", "#...###", "#...#..", "#####.."],
  trophy: ["#######", "#.###.#", ".#####.", "..###..", "...#...", "..###..", ".#####."],
  hash: [".#..#..", "#######", ".#..#..", ".#..#..", "#######", ".#..#..", "......."],
  lock: ["..###..", ".#...#.", ".#...#.", "#######", "###.###", "###.###", "#######"],
  clock: [".#####.", "#..#..#", "#..#..#", "#..##.#", "#.....#", "#.....#", ".#####."],
} as const;

const TICKER: { text: string; badge: Badge; soon?: boolean }[] = [
  { text: "paste code, get a poster", badge: { icon: ICONS.frame, color: "#3ee68a" } },
  { text: "watch it type itself out", badge: { icon: ICONS.prompt, color: "#2fd6d0" } },
  { text: "brute force morphs into optimal", badge: { icon: ICONS.play, color: "#ff5c7a" } },
  { text: "24 themes, zero setup", badge: { icon: ICONS.drop, color: "#b06bff" } },
  { text: "crisp at 4x", badge: { icon: ICONS.zoom, color: "#5b8dff" } },
  { text: "point at the trick line", badge: { icon: ICONS.cursor, color: "#ffd84d" } },
  { text: "long solutions become carousels", badge: { icon: ICONS.cards, color: "#ff9a3c" } },
  { text: "codeforces & leetcode headers", badge: { icon: ICONS.trophy, color: "#3ee68a" } },
  { text: "one link, same image", badge: { icon: ICONS.hash, color: "#2fd6d0" } },
  { text: "your code never leaves the tab", badge: { icon: ICONS.lock, color: "#b06bff" } },
  { text: "vs code extension · soon", badge: { icon: ICONS.clock, color: "#9aa0ab" }, soon: true },
  { text: "chrome extension · soon", badge: { icon: ICONS.clock, color: "#9aa0ab" }, soon: true },
];

/** A notched pixel tile (corners cut like a sprite) with a dark pixel icon inside. */
function PixelBadge({ badge, blink }: { badge: Badge; blink?: boolean }) {
  const px = 2;
  return (
    <span
      className={`grid h-[24px] w-[24px] shrink-0 place-items-center ${blink ? "lamp-blink" : ""}`}
      style={{
        background: badge.color,
        clipPath: "polygon(3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px), 0 3px)",
      }}
      aria-hidden="true"
    >
      <svg width={14} height={14} viewBox="0 0 14 14" shapeRendering="crispEdges">
        {badge.icon.flatMap((row, y) =>
          [...row].map((ch, x) =>
            ch === "#" ? <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px} height={px} fill="#0b0a0f" /> : null,
          ),
        )}
      </svg>
    </span>
  );
}

function FrameCorners() {
  const c = "absolute h-[7px] w-[7px] border-[var(--line-2)]";
  return (
    <>
      <i className={`${c} left-0 top-0 border-l-2 border-t-2`} />
      <i className={`${c} right-0 top-0 border-r-2 border-t-2`} />
      <i className={`${c} bottom-0 left-0 border-b-2 border-l-2`} />
      <i className={`${c} bottom-0 right-0 border-b-2 border-r-2`} />
    </>
  );
}

function Marquee() {
  const row = (
    <div className="flex shrink-0 items-center gap-8 pr-8">
      {TICKER.map((item) => (
        <span key={item.text} className="relative flex items-center gap-3 px-4 py-2.5">
          <FrameCorners />
          <PixelBadge badge={item.badge} blink={item.soon} />
          <span
            className={`pix whitespace-nowrap text-[18px] uppercase leading-none tracking-[0.08em] ${
              item.soon ? "text-[var(--muted)]" : "text-[var(--text)]"
            }`}
          >
            {item.text}
          </span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="film-strip relative overflow-hidden border-y-2 border-[var(--line-2)] bg-[var(--panel)]" aria-hidden="true">
      <div className="marquee film-rails py-[18px]">
        {row}
        {row}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- problem set */

type Problem = {
  id: string;
  rating: number;
  title: string;
  body: string;
  tags: string[];
  status: "ac" | "queue";
  art: ReactNode;
};

const RATING_COLOR = (r: number) =>
  r < 1200
    ? "var(--cf-gray)"
    : r < 1400
      ? "var(--cf-green)"
      : r < 1600
        ? "var(--cf-cyan)"
        : r < 1900
          ? "var(--cf-blue)"
          : r < 2100
            ? "var(--cf-violet)"
            : r < 2400
              ? "var(--cf-orange)"
              : "var(--cf-red)";

const PROBLEMS: Problem[] = [
  {
    id: "A",
    rating: 800,
    title: "Pixel-perfect export",
    body: "PNG at 1x, 2x or 4x, SVG, or straight to your clipboard. What you see in the preview is exactly what you get.",
    tags: ["png", "svg", "clipboard"],
    status: "ac",
    art: <ArtExport />,
  },
  {
    id: "B",
    rating: 1000,
    title: "24 themes, 8 fonts",
    body: "Tokyo Night, Dracula, Catppuccin, Gruvbox and more, with JetBrains Mono, Fira Code and friends. Highlighting by Shiki, the engine VS Code uses.",
    tags: ["shiki", "themes", "fonts"],
    status: "ac",
    art: <ArtThemes />,
  },
  {
    id: "C",
    rating: 1200,
    title: "Links that remember",
    body: "Your code and every setting live in the URL. Send the link and anyone sees the exact same image, ready to remix.",
    tags: ["share", "no backend"],
    status: "ac",
    art: <ArtLink />,
  },
  {
    id: "D",
    rating: 1400,
    title: "Animated code",
    body: "Type out your solution, or morph brute force into the optimised version. Export as MP4 or GIF.",
    tags: ["mp4", "gif", "morph"],
    status: "ac",
    art: <ArtAnimate />,
  },
  {
    id: "E",
    rating: 1700,
    title: "Highlights & notes",
    body: "Point at the lines that matter, dim the rest, and add a note beside the code with a connector.",
    tags: ["highlight", "callouts"],
    status: "ac",
    art: <ArtHighlight />,
  },
  {
    id: "F",
    rating: 2000,
    title: "Carousels",
    body: "Long solution? Split it into numbered 1080 px slides and download a PDF for LinkedIn or PNGs for X.",
    tags: ["pdf", "4:5", "1:1"],
    status: "ac",
    art: <ArtCarousel />,
  },
  {
    id: "G",
    rating: 2300,
    title: "Problem cards",
    body: "Paste a Codeforces or LeetCode link. The image gets a header with the problem code, name, rating and tags.",
    tags: ["codeforces", "leetcode"],
    status: "ac",
    art: <ArtCard />,
  },
];

function ProblemSet() {
  return (
    <section id="problems" className="border-b border-[var(--line)] py-24">
      <div className={WRAP}>
        <SectionHeader
          eyebrow="The problem set · 7 problems · 7 solved"
          title={
            <>
              Every feature is a problem.
              <br />
              <span className="text-[var(--muted)]">We&apos;re solving them in order.</span>
            </>
          }
          sub="Ratings are how hard each one was to build. Every one of them is live in the studio today."
        />

        <div id="roadmap" className="mt-14 flex scroll-mt-24 flex-wrap justify-center gap-5">
          {PROBLEMS.map((p, i) => (
            <Reveal
              key={p.id}
              delay={(i % 4) * 70}
              as="div"
              className="w-full sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)]"
            >
              <ProblemCard p={p} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProblemCard({ p }: { p: Problem }) {
  const color = RATING_COLOR(p.rating);
  return (
    <article className="card group flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-[var(--muted)]">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
        <span className="tag text-[var(--muted)]">
          Problem <span className="text-[var(--text)]">{p.id}</span>
        </span>
        <span className="tag flex items-center gap-1.5" style={{ color }}>
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {p.rating}
        </span>
      </div>
      <div className="graph-paper grid h-36 place-items-center border-b border-[var(--line)]">{p.art}</div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[17px] font-bold tracking-tight">{p.title}</h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--muted)]">{p.body}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {p.tags.map((t) => (
            <span key={t} className="tag rounded-md bg-[var(--panel-3)] px-2 py-1 text-[var(--muted)]">
              {t}
            </span>
          ))}
        </div>
        <div className="mt-auto pt-4">
          {p.status === "ac" ? (
            <span className="tag inline-flex items-center gap-1.5 text-[var(--ac)]">
              <Check /> Accepted · live now
            </span>
          ) : (
            <span className="tag inline-flex items-center gap-1.5 text-[var(--tle)]">
              <span className="blink">●</span> In queue
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

/* ---- card illustrations (pure CSS, tiny) ---- */

function MiniWindow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg border border-[var(--line-2)] bg-[#1a1b26] p-2.5 shadow-[0_3px_0_0_#000] ${className}`}>
      <div className="mb-2 flex gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-[#ff5f57]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#febc2e]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#28c840]" />
      </div>
      {children}
    </div>
  );
}

const Bar = ({ w, c }: { w: number; c: string }) => (
  <span className="block h-1.5 rounded-full" style={{ width: w, background: c }} />
);

function ArtExport() {
  return (
    <div className="flex items-end gap-3">
      {[1, 2, 4].map((k, i) => (
        <div key={k} className="flex flex-col items-center gap-1.5">
          <div
            className="rounded-md border border-[var(--line-2)] bg-gradient-to-br from-[#22d3ee] via-[#a855f7] to-[#ec4899] transition duration-300 group-hover:-translate-y-1"
            style={{ width: 22 + i * 14, height: 16 + i * 11, transitionDelay: `${i * 60}ms` }}
          />
          <span className="tag text-[var(--muted)]">{k}x</span>
        </div>
      ))}
    </div>
  );
}

function ArtThemes() {
  const sw = ["#1a1b26", "#282a36", "#1e1e2e", "#282828", "#fafafa", "#191724"];
  const ac = ["#7aa2f7", "#ff79c6", "#cba6f7", "#fabd2f", "#d73a49", "#ebbcba"];
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {sw.map((c, i) => (
        <span
          key={c}
          className="grid h-8 w-12 place-items-center rounded-md border border-[var(--line-2)] transition duration-300 group-hover:rotate-[-3deg]"
          style={{ background: c, transitionDelay: `${i * 30}ms` }}
        >
          <span className="h-1.5 w-6 rounded-full" style={{ background: ac[i] }} />
        </span>
      ))}
    </div>
  );
}

function ArtLink() {
  return (
    <div className="flex items-center gap-2 rounded-full border border-[var(--line-2)] bg-[var(--panel-2)] py-1.5 pl-2 pr-3 shadow-[0_3px_0_0_#000]">
      <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ac)] text-[10px] text-[var(--ink)]">🔗</span>
      <span className="font-mono text-[11px] text-[var(--muted)]">
        algoframe.dev/studio<span className="text-[var(--violet)]">#s=N4Ig…</span>
      </span>
    </div>
  );
}

function ArtHighlight() {
  return (
    <div className="flex items-center gap-2">
      <MiniWindow className="w-[104px]">
        <div className="space-y-1.5">
          <div className="opacity-30">
            <Bar w={60} c="#7aa2f7" />
          </div>
          <div className="-mx-2.5 bg-[rgba(255,154,60,0.16)] px-2.5 py-1 shadow-[inset_2px_0_0_#ff9a3c]">
            <Bar w={70} c="#bb9af7" />
          </div>
          <div className="opacity-30">
            <Bar w={48} c="#9ece6a" />
          </div>
        </div>
      </MiniWindow>
      <span className="h-px w-3 bg-[var(--tle)]" />
      <span className="rounded-[6px] border border-[var(--tle)] bg-[var(--panel-2)] px-2 py-1 text-[10px] font-semibold text-[var(--text)]">
        O(n) here
      </span>
    </div>
  );
}

function ArtCarousel() {
  return (
    <div className="flex items-end gap-1.5">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="relative h-[66px] w-[52px] rounded-[6px] border border-[var(--line-2)] bg-gradient-to-br from-[#22d3ee] via-[#a855f7] to-[#ec4899] p-1.5 shadow-[0_3px_0_0_#000] transition duration-300 group-hover:-translate-y-1"
          style={{ transitionDelay: `${i * 60}ms`, opacity: 1 - i * 0.18 }}
        >
          <div className="h-8 rounded-[3px] bg-[#1a1b26]" />
          <span className="absolute bottom-1 left-1.5 rounded-full bg-black/40 px-1 font-mono text-[7px] font-bold text-white">
            {i + 1}/3
          </span>
        </div>
      ))}
    </div>
  );
}

function ArtAnimate() {
  return (
    <MiniWindow className="w-40">
      <div className="space-y-1.5 font-mono text-[10px] leading-none">
        <div className="text-[#bb9af7]">
          for <span className="text-[#c0caf5]">(i…)</span>
        </div>
        <div className="pl-3 text-[#7aa2f7]">
          dp[i] = <span className="text-[#ff9e64]">max</span>
          <span className="blink text-[var(--ac)]">▍</span>
        </div>
      </div>
    </MiniWindow>
  );
}

function ArtCard() {
  return (
    <div className="w-44 rounded-lg border border-[var(--line-2)] bg-[var(--panel-2)] p-2.5 shadow-[0_3px_0_0_#000]">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] font-bold text-[var(--cf-blue)]">D · 1700</span>
        <span className="rounded-full border border-[var(--cf-blue)] px-1.5 font-mono text-[8.5px] font-bold text-[var(--cf-blue)]">rating</span>
      </div>
      <div className="mt-1.5 text-[11px] font-semibold">Tree Queries</div>
      <div className="mt-1.5 flex gap-1">
        <span className="rounded bg-[var(--panel-3)] px-1 font-mono text-[8.5px] text-[var(--muted)]">dfs</span>
        <span className="rounded bg-[var(--panel-3)] px-1 font-mono text-[8.5px] text-[var(--muted)]">trees</span>
        <span className="rounded bg-[var(--panel-3)] px-1 font-mono text-[8.5px] text-[var(--muted)]">dp</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- how it works */

function HowItWorks() {
  const steps = [
    { n: "01", t: "Paste", d: "Drop in your solution. The language is picked from the filename." },
    { n: "02", t: "Style", d: "Choose a theme, font and background. Save it as a preset for next time." },
    { n: "03", t: "Ship", d: "Export a 2x PNG, copy it to your clipboard, or share a link." },
  ];
  return (
    <section id="how" className="graph-paper scroll-mt-16 border-b border-[var(--line)] py-24">
      <div className={WRAP}>
        <SectionHeader
          eyebrow="How it works"
          title={
            <>
              Paste. Style. <span className="text-[var(--ac)]">Ship.</span>
            </>
          }
        />
        <ol className="mt-14 grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <Reveal key={s.n} as="li" delay={i * 90}>
              <div className="card relative h-full p-6 text-center">
                <span className="display text-[64px] leading-none text-[var(--panel-3)]">{s.n}</span>
                <h3 className="mt-4 text-xl font-bold">{s.t}</h3>
                <p className="mx-auto mt-2 max-w-[18rem] text-[15px] leading-relaxed text-[var(--muted)]">{s.d}</p>
                {i < 2 && (
                  <span className="absolute -right-4 top-1/2 z-10 hidden -translate-y-1/2 font-mono text-xl text-[var(--ac)] md:block">
                    →
                  </span>
                )}
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- final CTA */

function FinalCta() {
  return (
    <section className="py-24">
      <div className={WRAP}>
        <Reveal>
          <div className="card relative overflow-hidden px-6 py-16 text-center sm:px-12">
            <div className="glow-ac pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2" />
            <p className="eyebrow relative">Verdict pending</p>
            <h2 className="display relative mt-5 text-[38px] sm:text-[60px]">
              Submit your <span className="verdict-word">code.</span>
            </h2>
            <p className="relative mx-auto mt-6 max-w-[32rem] text-lg text-[var(--muted)]">
              No sign-up, no limits, no uploads. Open the studio and make your first frame in under a minute.
            </p>
            <div className="relative mt-9 flex justify-center">
              <Link href="/studio" className="btn btn-ac btn-lg">
                Open the studio <Arrow />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-[var(--line)] py-10">
      <div className={`${WRAP} flex flex-col items-center gap-4 text-center md:flex-row md:justify-between md:text-left`}>
        <Logo />
        <p className="text-sm text-[var(--muted)]">Built for everyone who has ever stared at TLE at 2 a.m.</p>
        <p className="tag text-[var(--faint)]">Your code never leaves your browser</p>
      </div>
    </footer>
  );
}

/* ---------------------------------------------------------------- icons */

function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

function Check() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 6.5l2.5 2.5L10 3.5" />
    </svg>
  );
}
