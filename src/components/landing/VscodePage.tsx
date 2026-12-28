// The /vscode page: what the extension does, what comes out, and how to install it.

import { VSCODE_URL } from "@/lib/meta";
import { LANGUAGES } from "@/lib/options";
import { Arrow, Footer, Nav, WRAP } from "./Landing";
import Reveal from "./Reveal";
import { CopyCommand, EditorDrawing } from "./VscodeSection";

const DETAILS = [
  { t: "A selection or the whole file", d: "Select nothing and it takes the full file, up to 20,000 characters." },
  { t: "Markdown files too", d: "Open a README and every code block in it gets framed, all at once." },
  { t: "Tidied up", d: "Extra indentation is removed, and tabs become spaces." },
  { t: "Name and language filled in", d: `Your file name comes along, with the right colours for ${LANGUAGES.length} languages.` },
  { t: "Never uploaded", d: "Your code goes from your editor to your browser, not to a server." },
];

export default function VscodePage() {
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Nav active="vscode" />
      <main>
        <section className="relative isolate overflow-hidden">
          <div className="glow-violet pointer-events-none absolute right-[4%] top-[-25%] -z-10 h-[520px] w-[520px] opacity-60" />
          <div className="glow-ac pointer-events-none absolute bottom-[-55%] left-[-12%] -z-10 h-[460px] w-[760px] opacity-50" />
          <div className={`${WRAP} grid grid-cols-1 items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}>
            <Reveal now>
              <p className="eyebrow">VS Code extension</p>
              <h1 className="display mt-5 text-[46px] leading-[0.95] sm:text-[72px]">
                Solved it?
                <br />
                <span className="shine-text">Right-click it.</span>
              </h1>
              <p className="mt-6 max-w-[42ch] text-[17px] leading-relaxed text-[var(--muted)]">
                Send your code from the editor straight to the studio, without copying and pasting.
              </p>
              <a href={VSCODE_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ac btn-lg mt-8">
                Install for free <Arrow />
              </a>
              <p className="mb-2.5 mt-8 text-[13.5px] text-[var(--muted)]">Or press Ctrl / Cmd + P in VS Code and paste:</p>
              <CopyCommand />
            </Reveal>
            <Reveal now delay={120}>
              <EditorDrawing />
            </Reveal>
          </div>
        </section>

        <section className="pb-16 pt-6 sm:pb-24 sm:pt-10">
          <div className={`${WRAP} grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16`}>
            <Reveal>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/vscode-result.webp"
                width={1400}
                height={971}
                loading="lazy"
                alt="The selected code as an AlgoFrame image: a laptop frame on the Synthwave scene, with a LeetCode problem card above it."
                className="h-auto w-full rounded-[18px] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.7)]"
              />
            </Reveal>
            <Reveal delay={100}>
              <h2 className="display text-[36px] sm:text-[48px]">It arrives ready.</h2>
              <ul className="mt-8 space-y-6">
                {DETAILS.map((d) => (
                  <li key={d.t}>
                    <h3 className="text-[17px] font-bold">{d.t}</h3>
                    <p className="mt-1 max-w-[44ch] text-[15px] leading-relaxed text-[var(--muted)]">{d.d}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
