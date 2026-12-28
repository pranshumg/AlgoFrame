// The top of the /markdown page: what it does, shown as a file and the picture that comes out of it.

import { Arrow, WRAP } from "./Landing";
import Reveal from "./Reveal";

const FILE = `## Binary search

Halve the range until one index is left.

\`\`\`cpp
while (lo < hi) {
    int mid = (lo + hi) / 2;
    if (a[mid] >= x) hi = mid;
    else lo = mid + 1;
}
\`\`\``.split("\n");

function BeforeAfter() {
  let inCode = false;
  return (
    <div className="relative mx-auto w-full max-w-[560px] pb-[29%]" role="img" aria-label="A Markdown file with a code block, and the same block as a framed image">
      <div className="pcard force-dark w-[88%] overflow-hidden rounded-[18px] border border-[var(--line-2)] bg-[var(--panel)] text-[var(--text)]" aria-hidden="true">
        <div className="flex border-b border-[var(--line)] bg-[var(--ink-2)]">
          <span className="border-t-2 border-[var(--ac)] bg-[var(--panel)] px-4 py-2.5 font-mono text-[12px]">README.md</span>
        </div>
        <pre className="overflow-hidden px-4 py-4 font-mono text-[11.5px] leading-[1.75] sm:px-5 sm:text-[13px]">
          {FILE.map((line, i) => {
            const fence = line.startsWith("```");
            if (fence) inCode = !inCode;
            const tone = fence ? "text-[var(--ac)]" : line.startsWith("#") ? "font-bold" : inCode ? "text-[var(--nav)]" : "text-[var(--muted)]";
            return (
              <span key={i} className={`block ${tone}`}>
                {line || " "}
              </span>
            );
          })}
        </pre>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/markdown-result.webp"
        width={1000}
        height={550}
        alt=""
        className="absolute bottom-0 right-0 h-auto w-[72%] rounded-[16px] shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_34px_70px_-24px_rgba(0,0,0,0.85)]"
      />
    </div>
  );
}

type Props = {
  own: string | null;
  github: { link: string; busy: boolean; error: string };
  onOpen: () => void;
  onStart: () => void;
  onLink: (link: string) => void;
  onRepo: (link: string) => void;
};

export default function MarkdownHero({ own, github, onOpen, onStart, onLink, onRepo }: Props) {
  return (
    <section className="relative isolate overflow-hidden">
      <div className="glow-violet pointer-events-none absolute right-[4%] top-[-25%] -z-10 h-[520px] w-[520px] opacity-60" />
      <div className="glow-ac pointer-events-none absolute bottom-[-55%] left-[-12%] -z-10 h-[460px] w-[760px] opacity-50" />
      <div className={`${WRAP} grid grid-cols-1 items-center gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}>
        <Reveal now>
          <p className="eyebrow">Markdown</p>
          <h1 className="display mt-5 text-[44px] leading-[0.97] sm:text-[66px] lg:text-[54px] xl:text-[66px]">
            Write Markdown.
            <br />
            <span className="shine-text">Get it framed.</span>
          </h1>
          <p className="mt-6 max-w-[44ch] text-[17px] leading-relaxed text-[var(--muted)]">
            Drop in a README or a blog post. Every code block becomes an image, and you get the file back with all of them in place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" className="btn btn-ac btn-lg" onClick={onOpen}>
              Open a file <Arrow />
            </button>
            <button type="button" className="btn btn-lg max-w-[260px]" onClick={onStart}>
              <span className="truncate">{own ? `Back to ${own}` : "Paste Markdown"}</span>
            </button>
          </div>
          <form
            className="mt-4 flex max-w-[460px] gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onRepo(github.link);
              if (!github.link.trim()) e.currentTarget.querySelector("input")?.focus();
            }}
          >
            <input
              value={github.link}
              onChange={(e) => onLink(e.target.value)}
              onPaste={(e) => {
                const v = e.clipboardData.getData("text").trim();
                if (!/^(https?:\/\/)?(www\.)?(raw\.githubusercontent|github)\.com\//i.test(v)) return;
                e.preventDefault();
                onLink(v);
                onRepo(v);
              }}
              placeholder="Or paste a GitHub repo link"
              aria-label="GitHub repo link"
              aria-invalid={!!github.error}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="field h-[46px] min-w-0 flex-1 text-ellipsis px-4 text-[14.5px]"
            />
            <button type="submit" className="btn h-[46px] w-[92px] justify-center" disabled={github.busy}>
              {github.busy ? "Loading…" : "Load"}
            </button>
          </form>
          <p role="status" className={github.error ? "mt-2.5 text-[13.5px] text-[var(--wa-text,var(--wa))]" : "sr-only"}>
            {github.error || (github.busy ? "Loading from GitHub" : "")}
          </p>
          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-[var(--muted)]">
            {["All the studio's settings", "A design for each block", "Never uploaded"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[rgba(62,230,138,0.15)] text-[10px] text-[var(--ac-text)]">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal now delay={120}>
          <BeforeAfter />
        </Reveal>
      </div>
    </section>
  );
}
