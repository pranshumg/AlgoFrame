import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "../Logo";
import HeroWordmark from "./HeroWordmark";
import FramesRing from "./FramesRing";
import HeroFan from "./HeroFan";
import HeroParticles from "./HeroParticles";
import { GithubStarButton } from "./GithubPill";
import ScenesWall from "./ScenesWall";
import { CountUp, Magnetic, RotatingWord, ScrollTrack, Spotlight, VerdictStamp } from "./Fx";
import Reveal from "./Reveal";
import { FRAMES } from "@/lib/frames";
import { SCENES } from "@/lib/scenes";
import { FONTS, THEMES } from "@/lib/options";

export const WRAP = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";

export default function Landing() {
  return (
    <div className="relative overflow-x-clip">
      <Nav />
      <Hero />
      <Marquee />
      <FramesSection />
      <ScenesSection />
      <ProblemSet />
      <HowItWorks />
      <FinalCta />
      <Footer />
    </div>
  );
}

/* ---------------------------------------------------------------- nav */

/** Site navbar. Links point at the home page sections, so it works on every page. */
export function Nav({ active }: { active?: "frames" | "scenes" }) {
  // Same type as piixpal's navbar: Bricolage Grotesque for the logo, links and button,
  // and the Silkscreen pixel font for the tiny badge.
  const link =
    "whitespace-nowrap rounded-[10px] px-3 py-2 text-[15px] xl:px-4 font-[550] text-[#cdc6da] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)]";
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[rgba(11,10,15,0.84)] backdrop-blur-md">
      <div className={`${WRAP} flex h-[60px] items-center sm:h-[68px] justify-between gap-4`}>
        <Logo size="clamp(20px, 1.1vw + 13px, 25px)" mark={36} markClass="h-[30px] w-[30px] sm:h-9 sm:w-9" />
        <div className="flex items-center gap-1 sm:gap-2">
          <nav className="mr-2 hidden items-center gap-1 lg:flex xl:mr-3">
            <Link
              href="/frames"
              className={`${link} inline-flex items-center gap-1.5 ${active === "frames" ? "bg-[var(--panel-2)] !text-[var(--text)]" : ""}`}
            >
              Frames
            </Link>
            <Link
              href="/scenes"
              className={`${link} inline-flex items-center gap-1.5 ${active === "scenes" ? "bg-[var(--panel-2)] !text-[var(--text)]" : ""}`}
            >
              Scenes
              <b className="pix flex items-center gap-1 rounded-[4px] bg-[var(--ac)] px-1.5 py-1 text-[9px] uppercase leading-none tracking-[0.04em] text-[var(--ink)]">
                live
              </b>
            </Link>
            <a href="/#problems" className={link}>
              Features
            </a>
            <a href="/#how" className={link}>
              How it works
            </a>
            <Link href="/studio" className={link}>
              Studio
            </Link>
          </nav>
          {/* phones: the links are hidden, so keep a way into the studio */}
          <Link href="/studio" className={`${link} !px-2 lg:hidden`}>
            Studio
          </Link>
          <GithubStarButton />
        </div>
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- hero */

function Hero() {
  return (
    <section className="hero2 relative isolate overflow-hidden">
      {/* background: aurora light, a perspective grid floor and fine grain */}
      <div className="hero2-aurora" aria-hidden="true">
        <span className="hero2-blob hero2-blob-a" />
        <span className="hero2-blob hero2-blob-b" />
        <span className="hero2-blob hero2-blob-c" />
      </div>
      <div className="hero2-floor" aria-hidden="true" />
      <HeroParticles />
      <div className="hero2-spot" aria-hidden="true" />

      <div className={`${WRAP} relative z-10 flex flex-col items-center pt-20 text-center sm:pt-28`}>

        <h1 className="sr-only">AlgoFrame</h1>
        <div className="mt-10 w-full max-w-[1120px]">
          <HeroWordmark />
        </div>

        <Reveal delay={500}>
          <p className="display mt-7 text-[28px] sm:text-[42px]">
            Make your code look <VerdictStamp />
          </p>
        </Reveal>

        <Reveal delay={620}>
          <p className="mx-auto mt-5 max-w-[40rem] text-[18px] leading-relaxed text-[var(--muted)]">
            Crisp images and videos of your solutions, ready for{" "}
            <RotatingWord
              words={["LinkedIn.", "X.", "your blog.", "Discord.", "your portfolio.", "Reddit.", "Instagram.", "WhatsApp."]}
              className="font-semibold text-[var(--text)]"
            />
            <span className="mt-1 block">Free, no sign-up, and your code never leaves your browser.</span>
          </p>
        </Reveal>

        <Reveal delay={860}>
          <dl className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13.5px] text-[var(--muted)]">
            {[
              { n: FRAMES.length, l: "frames" },
              { n: SCENES.length, l: "live scenes" },
              { n: THEMES.length, l: "themes" },
              { n: 4, l: "export", s: "x" },
            ].map((x, i) => (
              <div key={x.l} className="flex items-center gap-2">
                {i > 0 && <span className="mr-4 hidden h-1 w-1 rounded-full bg-[var(--line-2)] sm:block" />}
                <dt className="font-mono font-bold text-[var(--text)]">
                  <CountUp to={x.n} suffix={x.s ?? ""} />
                </dt>
                <dd>{x.l}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>

      {/* product shot */}
      <Reveal delay={250} className="relative z-10 mt-14 px-5 sm:mt-16">
        <HeroFan />
      </Reveal>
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
  { text: "export it as mp4 or gif", badge: { icon: ICONS.play, color: "#ff5c7a" } },
  { text: `${THEMES.length} themes, zero setup`, badge: { icon: ICONS.drop, color: "#b06bff" } },
  { text: "crisp at 4x", badge: { icon: ICONS.zoom, color: "#5b8dff" } },
  { text: "point at the trick line", badge: { icon: ICONS.cursor, color: "#ffd84d" } },
  { text: "long solutions become carousels", badge: { icon: ICONS.cards, color: "#ff9a3c" } },
  { text: "cf, leetcode, atcoder & codechef cards", badge: { icon: ICONS.trophy, color: "#3ee68a" } },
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

/* ---------------------------------------------------------------- frames ring */

function FramesSection() {
  return (
    <section id="frames" className="relative scroll-mt-16 overflow-hidden py-16 sm:py-20">
      <div className="glow-violet pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[620px] w-[1100px] -translate-x-1/2 -translate-y-1/2 opacity-70" />
      <div className={WRAP}>
        <SectionHeader
          eyebrow={`${FRAMES.length} frames · drag to spin`}
          title={
            <>
              Not just a window.
              <br />
              <span className="shine-text">A whole wardrobe.</span>
            </>
          }
          sub="Laptops, terminals, comics, tickets, glass, pixel art. Every frame is drawn live with your theme and font."
        />
      </div>
      <Reveal delay={150} className="mt-10">
        <FramesRing />
      </Reveal>
      {/* the ring's stage leaves room for its floor glow; pull the button up so it sits 40px under the cards, like the scenes button */}
      <Reveal delay={200} className="relative z-10 -mt-11 flex justify-center">
        <Link href="/frames" className="btn btn-lg gh-nav">
          See all {FRAMES.length} frames <Arrow />
        </Link>
      </Reveal>
    </section>
  );
}

/* ---------------------------------------------------------------- scenes wall */

function ScenesSection() {
  return (
    <section id="scenes" className="relative scroll-mt-16 overflow-hidden py-16 sm:py-20">
      <div className={WRAP}>
        <SectionHeader
          eyebrow={`${SCENES.length} live scenes · hover to play`}
          title={
            <>
              Backgrounds that <span className="verdict-word">move.</span>
            </>
          }
          sub="Warp speed, neon cities, thunderstorms, wormholes. Drawn in code, looping perfectly in your GIFs and videos."
        />
      </div>
      <Reveal delay={150} className="mt-12">
        <ScenesWall />
      </Reveal>
      <Reveal delay={200} className="mt-10 flex justify-center">
        <Link href="/scenes" className="btn btn-lg gh-nav">
          See all {SCENES.length} scenes <Arrow />
        </Link>
      </Reveal>
    </section>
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
    title: `${THEMES.length} themes, ${FONTS.length} fonts`,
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
    title: "Highlights & notes",
    body: "Point at the lines that matter, dim the rest, and add a note beside the code with a connector.",
    tags: ["highlight", "callouts"],
    status: "ac",
    art: <ArtHighlight />,
  },
  {
    id: "E",
    rating: 1700,
    title: "Animated code",
    body: "Watch your solution type itself out, line by line, with a blinking cursor. Export as MP4 or GIF.",
    tags: ["mp4", "gif", "typing"],
    status: "ac",
    art: <ArtAnimate />,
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
    body: "Paste a Codeforces, LeetCode, AtCoder or CodeChef link. The image gets a header with the problem code, name, rating and tags.",
    tags: ["codeforces", "leetcode", "atcoder", "codechef"],
    status: "ac",
    art: <ArtCard />,
  },
  {
    id: "H",
    rating: 2400,
    title: `${FRAMES.length} frames`,
    body: "MacBook, iPhone, Android, gaming laptop, terminal, comic, glass and more. Pick one and the whole image changes character.",
    tags: ["devices", "retro", "bold"],
    status: "ac",
    art: <ArtFrames />,
  },
  {
    id: "I",
    rating: 2600,
    title: "Live scenes",
    body: `${SCENES.length} animated backgrounds drawn in code. They move in the preview and loop seamlessly in GIF and MP4.`,
    tags: ["animated", "loops"],
    status: "ac",
    art: <ArtScenes />,
  },
  {
    id: "J",
    rating: 2900,
    title: "Frosted glass",
    body: "Blur the background through any frame, from a light frost to deep glass. Device frames frost just the screen.",
    tags: ["blur", "glass"],
    status: "ac",
    art: <ArtGlass />,
  },
];

/** Bigger tiles in the bento grid. */
const WIDE = new Set(["E", "I"]);

function ProblemSet() {
  return (
    <section id="problems" className="relative scroll-mt-16 py-16 sm:py-20">
      <div className={WRAP}>
        <SectionHeader
          eyebrow={`The problem set · ${PROBLEMS.length} problems · ${PROBLEMS.length} solved`}
          title={
            <>
              Every feature is a problem.
              <br />
              <span className="text-[var(--muted)]">All of them</span> <span className="shine-text">Accepted.</span>
            </>
          }
          sub="Ratings are how hard each one was to build. Every one of them is live in the studio today."
        />

        <Spotlight className="mt-12 grid scroll-mt-24 grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <span id="roadmap" className="sr-only" />
          {PROBLEMS.map((p, i) => (
            <Reveal key={p.id} delay={(i % 4) * 70} as="div" className={WIDE.has(p.id) ? "lg:col-span-2" : ""}>
              <ProblemCard p={p} />
            </Reveal>
          ))}
        </Spotlight>
      </div>
    </section>
  );
}

function ProblemCard({ p }: { p: Problem }) {
  const color = RATING_COLOR(p.rating);
  return (
    <article className="spot-card card group relative flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1.5">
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

/** The problem-card art cycles through all four sites. */
const ART_CARDS = [
  { site: "CF", code: "1843D", pill: "1700", color: "#5b8dff", name: "Tree Queries", tags: ["dfs", "trees"] },
  { site: "LC", code: "#1", pill: "Easy", color: "#00b8a3", name: "Two Sum", tags: ["hash-table"] },
  { site: "AC", code: "ABC300 D", pill: "1395", color: "#2fd6d0", name: "AABCC", tags: ["math"] },
  { site: "CC", code: "FLOW001", pill: "3★ 1650", color: "#5b8dff", name: "Chef & Strings", tags: ["greedy"] },
];

function ArtCard() {
  return (
    <div className="w-48">
      <div className="mb-2 flex gap-1">
        {ART_CARDS.map((c, i) => (
          <span key={c.site} className="art-site pix rounded px-1.5 py-0.5 text-[8.5px]" style={{ animationDelay: `${i * 2}s`, ["--c" as string]: c.color }}>
            {c.site}
          </span>
        ))}
      </div>
      <div className="relative h-[78px]">
        {ART_CARDS.map((c, i) => (
          <div
            key={c.site}
            className="art-cycle absolute inset-0 rounded-lg border border-[var(--line-2)] bg-[var(--panel-2)] p-2.5 shadow-[0_3px_0_0_#000]"
            style={{ animationDelay: `${i * 2}s` }}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold" style={{ color: c.color }}>
                {c.code}
              </span>
              <span className="rounded-full border px-1.5 font-mono text-[8.5px] font-bold" style={{ color: c.color, borderColor: c.color }}>
                {c.pill}
              </span>
            </div>
            <div className="mt-1.5 truncate text-[11px] font-semibold">{c.name}</div>
            <div className="mt-1.5 flex gap-1">
              {c.tags.map((t) => (
                <span key={t} className="rounded bg-[var(--panel-3)] px-1 font-mono text-[8.5px] text-[var(--muted)]">
                  {t}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ArtFrames() {
  const looks = [
    "rounded-[10px] border-[#3a3a4a] bg-[#0e0e12]",
    "rounded-[4px] border-[#ffd84a] bg-[#1a1b26] shadow-[4px_4px_0_0_#ff5c7a]",
    "rounded-[14px] border-white/30 bg-white/10 backdrop-blur",
  ];
  return (
    <div className="relative h-[92px] w-[170px]">
      {looks.map((c, i) => (
        <div
          key={i}
          className={`art-fan absolute left-1/2 top-1/2 h-[64px] w-[104px] border-[1.5px] p-2 ${c}`}
          style={{ ["--i" as string]: i - 1 }}
        >
          <div className="mb-1.5 flex gap-1">
            <i className="h-1.5 w-1.5 rounded-full bg-[#ff5f57]" />
            <i className="h-1.5 w-1.5 rounded-full bg-[#febc2e]" />
            <i className="h-1.5 w-1.5 rounded-full bg-[#28c840]" />
          </div>
          <Bar w={56} c="#bb9af7" />
          <div className="mt-1 pl-2">
            <Bar w={40} c="#7aa2f7" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ArtScenes() {
  return (
    <div className="art-warp relative h-[104px] w-[min(100%,320px)] overflow-hidden rounded-[12px] border border-[var(--line-2)] bg-[#03040c]">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="art-streak"
          style={{ ["--a" as string]: `${(i * 137.5) % 360}deg`, animationDelay: `${-(i * 0.173) % 1.6}s` }}
        />
      ))}
      <div className="absolute left-1/2 top-1/2 w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-[8px] border border-white/10 bg-[#14121c]/90 p-2">
        <div className="mb-1.5 flex gap-1">
          <i className="h-1.5 w-1.5 rounded-full bg-[#ff5f57]" />
          <i className="h-1.5 w-1.5 rounded-full bg-[#febc2e]" />
          <i className="h-1.5 w-1.5 rounded-full bg-[#28c840]" />
        </div>
        <Bar w={60} c="#bb9af7" />
      </div>
    </div>
  );
}

function ArtGlass() {
  return (
    <div className="relative h-[96px] w-[170px]">
      <span className="art-blob absolute left-4 top-3 h-14 w-14 rounded-full bg-[#ff5c7a]" />
      <span className="art-blob absolute right-5 top-8 h-12 w-12 rounded-full bg-[#59c9ff]" style={{ animationDelay: "-2s" }} />
      <span className="art-blob absolute left-16 bottom-1 h-10 w-10 rounded-full bg-[#3ee68a]" style={{ animationDelay: "-4s" }} />
      <div className="absolute inset-x-4 inset-y-3 rounded-[12px] border border-white/30 bg-white/10 p-2.5 backdrop-blur-md">
        <Bar w={70} c="rgba(255,255,255,0.85)" />
        <div className="mt-1.5 pl-3">
          <Bar w={50} c="rgba(255,255,255,0.6)" />
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- how it works */

function HowItWorks() {
  const steps = [
    { n: "01", t: "Paste", d: "Drop in your solution. The language is picked from the filename." },
    { n: "02", t: "Style", d: "Pick a frame, a theme and a live scene. Save it as a preset for next time." },
    { n: "03", t: "Ship", d: "Export PNG, SVG, GIF or MP4, copy it, or share a link that reopens it." },
  ];
  return (
    <section id="how" className="relative scroll-mt-16 py-16 sm:py-20">
      <div className={WRAP}>
        <SectionHeader
          eyebrow="How it works · under a minute"
          title={
            <>
              Paste. Style. <span className="text-[var(--ac)]">Ship.</span>
            </>
          }
        />
        <ScrollTrack steps={steps} />
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- final CTA */

function FinalCta() {
  return (
    <section className="relative overflow-hidden py-16 sm:py-20">
      <div className={WRAP}>
        <Reveal>
          <div className="deck relative rounded-[30px]">
            <div className="cta-inner relative overflow-hidden rounded-[29px] px-6 py-20 text-center sm:px-12">
              <div className="cta-grid pointer-events-none absolute inset-0" aria-hidden="true" />
              <div className="glow-ac pointer-events-none absolute left-1/2 top-0 h-[480px] w-[820px] -translate-x-1/2 -translate-y-1/2" />
              {/* floating code chips */}
              {[
                { t: "dp[i] = max(dp[i], dp[j] + 1);", c: "left-[4%] top-[18%]", d: "0s" },
                { t: "while (lo < hi)", c: "right-[6%] top-[14%]", d: "-2s" },
                { t: "return ans;", c: "left-[9%] bottom-[16%]", d: "-4s" },
                { t: "for (auto [v, w] : g[u])", c: "right-[5%] bottom-[20%]", d: "-1s" },
              ].map((x) => (
                <span key={x.t} className={`cta-chip absolute hidden font-mono text-[12px] lg:block ${x.c}`} style={{ animationDelay: x.d }}>
                  {x.t}
                </span>
              ))}
              <p className="eyebrow relative">
                <span className="blink text-[var(--tle)]">●</span> Verdict pending
              </p>
              <h2 className="display relative mt-6 text-[44px] leading-[0.95] sm:text-[76px]">
                Submit your <span className="verdict-word cta-stamp">code.</span>
              </h2>
              <p className="relative mx-auto mt-7 max-w-[32rem] text-lg text-[var(--muted)]">
                No sign-up, no limits, no uploads. Open the studio and make your first frame in under a minute.
              </p>
              <div className="relative mt-10 flex justify-center">
                <Magnetic>
                  <Link href="/studio" className="btn btn-lg gh-nav btn-shine">
                    Open the studio <Arrow />
                  </Link>
                </Magnetic>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="py-10">
      <div className={`${WRAP} flex flex-col items-center gap-4 text-center md:flex-row md:justify-between md:text-left`}>
        <Logo />
        <p className="text-sm text-[var(--muted)]">Built for everyone who has ever stared at TLE at 2 a.m.</p>
        <p className="tag text-[var(--faint)]">Your code never leaves your browser</p>
      </div>
      <p className={`${WRAP} mt-6 text-center text-[11.5px] leading-relaxed text-[var(--faint)] md:text-left`}>
        AlgoFrame is not affiliated with Apple Inc. or Google LLC. Mac, MacBook and iPhone are trademarks of Apple Inc.;
        Android is a trademark of Google LLC.
      </p>
    </footer>
  );
}

/* ---------------------------------------------------------------- icons */

export function Arrow() {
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
