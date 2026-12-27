import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import { MobileMenu } from "./MobileMenu";
import { NavLinks, type Page } from "./NavLinks";
import HeroWordmark from "./HeroWordmark";
import FramesRing from "./FramesRing";
import HeroFan from "./HeroFan";
import HeroParticles from "./HeroParticles";
import { GithubStarButton, REPO_URL } from "./GithubPill";
import ScenesWall from "./ScenesWall";
import { Magnetic, RotatingWord, VerdictStamp } from "./Fx";
import Reveal from "./Reveal";
import FeatureReel from "./FeatureReel";
import CtaWall from "./CtaWall";
import { FRAMES } from "@/lib/frames";
import { SCENES } from "@/lib/scenes";
import { WALLPAPERS } from "@/lib/wallpapers";
import { THEMES } from "@/lib/options";

export const WRAP = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";

export default function Landing() {
  return (
    <div className="relative overflow-x-clip">
      <Nav />
      <main>
      <Hero />
      <Marquee />
      <FramesSection />
      <ScenesSection />
      <FeatureReel />
      <MarkdownSection />
      <FinalCta />
      </main>
      <Footer />
    </div>
  );
}

/* ---------------------------------------------------------------- nav */

/** Site navbar. Links point at the home page sections, so it works on every page. */
export function Nav({ active }: { active?: Page }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--ink)_95%,transparent)]">
      <div className={`${WRAP} flex h-[60px] items-center sm:h-[68px] justify-between gap-4`}>
        <Logo size="clamp(20px, 1.1vw + 13px, 25px)" mark={36} markClass="h-[30px] w-[30px] sm:h-9 sm:w-9" />
        <div className="flex items-center gap-1 sm:gap-2">
          <nav className="mr-2 hidden items-center gap-1 lg:flex xl:mr-3">
            <NavLinks active={active} />
          </nav>
          <GithubStarButton />
          <ThemeToggle />
          {/* phones and tablets: the links live in a menu */}
          <MobileMenu active={active} />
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

        <Reveal now delay={80}>
          <p className="display mt-7 text-[28px] max-sm:leading-[1.4] sm:text-[42px]">
            Make your code look <br className="sm:hidden" />
            <VerdictStamp />
          </p>
        </Reveal>

        <Reveal now delay={160}>
          <p className="mx-auto mt-5 max-w-[40rem] text-[18px] leading-relaxed text-[var(--muted)]">
            Crisp images and videos of your solutions, ready for{" "}
            <RotatingWord
              words={["LinkedIn.", "X.", "your blog.", "Discord.", "your portfolio.", "Reddit.", "Instagram.", "WhatsApp."]}
              className="font-semibold text-[var(--text)]"
            />
            <span className="mt-1 block">Free, no sign-up, and your code never leaves your browser.</span>
          </p>
        </Reveal>

        <Reveal now delay={240}>
          <dl className="hero-stats mt-8 grid grid-cols-2 justify-items-center gap-x-8 gap-y-2.5 text-[13.5px] text-[var(--muted)] sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-6">
            {[
              { n: FRAMES.length, l: "frames" },
              { n: SCENES.length + WALLPAPERS.length, l: "live backgrounds" },
              { n: THEMES.length, l: "themes" },
              { n: 4, l: "export", s: "x" },
            ].map((x, i) => (
              <div key={x.l} className="flex items-center gap-2">
                <dt className="flex items-center font-mono font-bold text-[var(--text)]">
                  {i > 0 && <span className="mr-6 hidden h-1 w-1 rounded-full bg-[var(--line-2)] sm:block" />}
                  {x.n}
                  {x.s}
                </dt>
                <dd>{x.l}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>

      {/* product shot */}
      <Reveal now delay={200} className="relative z-10 mt-14 px-5 sm:mt-16">
        <HeroFan />
      </Reveal>
    </section>
  );
}

/* ---------------------------------------------------------------- section header */

/** Every section opens the same way: eyebrow, title and one line, centred. */
function SectionHeader({ eyebrow, title, sub }: { eyebrow: ReactNode; title: ReactNode; sub?: ReactNode }) {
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
  page: ["#####..", "#...##.", "#.#.###", "#.....#", "#.###.#", "#.....#", "#######"],
  puzzle: ["..##...", "..##...", "######.", "#######", "#######", "######.", "######."],
} as const;

const TICKER: { text: string; badge: Badge }[] = [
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
  { text: "frame a whole readme at once", badge: { icon: ICONS.page, color: "#ff5c7a" } },
  { text: "right-click it in vs code", badge: { icon: ICONS.puzzle, color: "#5b8dff" } },
];

/** A notched pixel tile (corners cut like a sprite) with a dark pixel icon inside. */
function PixelBadge({ badge }: { badge: Badge }) {
  const px = 2;
  return (
    <span
      className="grid h-[24px] w-[24px] shrink-0 place-items-center"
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
        <span key={item.text} className="relative flex items-center gap-2.5 px-3.5 py-1.5">
          <FrameCorners />
          <PixelBadge badge={item.badge} />
          <span className="pix whitespace-nowrap text-[15px] uppercase leading-none tracking-[0.08em] text-[var(--text)]">{item.text}</span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="film-strip relative overflow-hidden border-y-2 border-[var(--line-2)] bg-[var(--panel)]" aria-hidden="true">
      <div className="marquee film-rails py-[11px]">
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
        <Link href="/frames" className="btn btn-lg btn-edge">
          See all frames <Arrow />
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
          eyebrow={
            <>
              {SCENES.length} scenes · {WALLPAPERS.length} wallpapers<span className="hover-only"> · hover to play</span>
            </>
          }
          title={
            <>
              Backgrounds that <span className="verdict-word">move.</span>
            </>
          }
          sub="Galaxies, northern lights, neon streets and desktop-style wallpapers. All of them loop perfectly in your GIFs and videos."
        />
      </div>
      <Reveal delay={150} className="mt-12">
        <ScenesWall />
      </Reveal>
      <Reveal delay={200} className="mt-10 flex justify-center">
        <Link href="/scenes" className="btn btn-lg btn-edge">
          See all backgrounds <Arrow />
        </Link>
      </Reveal>
    </section>
  );
}

/* ---------------------------------------------------------------- markdown */

/** A finished README with two code blocks, each in its own design. */
function FramedReadme() {
  const img = "block h-auto w-full rounded-[10px] shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_18px_40px_-20px_rgba(0,0,0,0.9)]";
  return (
    <div
      role="img"
      aria-label="A README with two code blocks shown as images: one on a flower wallpaper, one in a terminal frame on sand dunes"
      className="pcard force-dark overflow-hidden rounded-[20px] border border-[var(--line-2)] bg-[#0d1117] text-[#f0f6fc]"
    >
      <div className="flex items-center gap-2.5 border-b border-white/10 px-5 py-3 text-[13px] font-semibold text-white/80" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M8 3.6C6.6 2.6 4.6 2.3 1.8 2.4v9.8c2.8-.1 4.8.3 6.2 1.4 1.4-1.1 3.4-1.5 6.2-1.4V2.4C11.4 2.3 9.4 2.6 8 3.6Zm0 0v10" />
        </svg>
        README
      </div>
      <div className="px-5 pb-6 pt-5 sm:px-7" aria-hidden="true">
        <p className="border-b border-white/10 pb-2.5 text-[23px] font-bold leading-none">tiny-cache</p>
        <p className="mb-3 mt-4 text-[14px] text-white/75">Loads a value once, then remembers it.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/readme-code.webp" width={1344} height={600} loading="lazy" alt="" className={img} />
        <p className="mb-3 mt-5 text-[14px] text-white/75">To install it and run the tests:</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/readme-term.webp" width={1188} height={372} loading="lazy" alt="" className={`${img} max-w-[84%]`} />
      </div>
    </div>
  );
}

function MarkdownSection() {
  return (
    <section id="markdown" className="relative scroll-mt-16 overflow-hidden py-16 sm:py-20">
      <div className="glow-violet pointer-events-none absolute right-[2%] top-1/2 -z-10 h-[620px] w-[760px] -translate-y-1/2 opacity-60" />
      <div className={`${WRAP} grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-16`}>
        <div>
          <Reveal>
            <p className="eyebrow">
              <span className="text-[var(--ac)]">■</span> Markdown
            </p>
            <h2 className="display mt-5 text-[36px] sm:text-[52px]">
              Dress up a
              <br />
              <span className="shine-text">whole README.</span>
            </h2>
            <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-[var(--muted)]">
              Drop in the file and every code block comes back framed. Use one look for all of them, or give each its own.
            </p>
          </Reveal>
          <Reveal delay={100} className="mt-8">
            <Link href="/markdown" className="btn btn-lg btn-edge">
              Try it with your README <Arrow />
            </Link>
          </Reveal>
        </div>
        <Reveal delay={150}>
          <FramedReadme />
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- final CTA */

function FinalCta() {
  return (
    <section className="relative overflow-hidden py-16 sm:py-20">
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <Reveal>
          <div className="cta2 force-dark">
            <CtaWall />
            <div className="cta2-vignette" aria-hidden="true" />
            <div className="cta2-content">
              <p className="cta2-eyebrow">
                <span className="cta2-dot" /> Free forever <i>·</i> No sign-up
                <span className="hidden sm:contents">
                  <i>·</i> Runs in your browser
                </span>
              </p>
              <h2 className="display mt-7 text-[44px] leading-[0.98] sm:text-[80px]">
                Your next solution
                <br />
                deserves a <span className="cta2-grad">frame.</span>
              </h2>
              <p className="mx-auto mt-6 max-w-[34rem] text-[16.5px] leading-relaxed text-[#c9c2d8] sm:text-lg">
                Paste your code, pick a look, and ship an image you&apos;re proud of in under a minute.
              </p>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <Magnetic>
                  <Link href="/studio" className="btn btn-ac btn-lg btn-shine">
                    Open the studio <Arrow />
                  </Link>
                </Magnetic>
                <Link href="/frames" className="btn btn-lg btn-edge">
                  Browse frames
                </Link>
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
        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          {[
            { href: "/studio", label: "Studio" },
            { href: "/frames", label: "Frames" },
            { href: "/scenes", label: "Backgrounds" },
            { href: "/markdown", label: "Markdown" },
            { href: "/vscode", label: "VS Code" },
            { href: "/#features", label: "Features" },
          ].map((l) => (
            <Link key={l.label} href={l.href} className="foot-link">
              {l.label}
            </Link>
          ))}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="foot-link">
            GitHub
          </a>
        </nav>
        <p className="tag text-[var(--faint)]">Your code never leaves your browser</p>
      </div>
      <p className={`${WRAP} mt-6 text-center text-[11.5px] leading-relaxed text-[var(--faint)] md:text-left`}>
        AlgoFrame is not affiliated with Apple Inc., Google LLC or Microsoft. Mac, MacBook and iPhone are trademarks of Apple Inc.;
        Android is a trademark of Google LLC; Visual Studio Code is a trademark of Microsoft.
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

