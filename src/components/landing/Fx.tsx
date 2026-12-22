"use client";

// Small motion helpers for the landing page.

import { useEffect, useRef, useState, type ReactNode } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A grid whose cards light up their border and surface where the cursor is. */
export function Spotlight({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className={className}
      onPointerMove={(e) => {
        const cards = ref.current?.querySelectorAll<HTMLElement>(".spot-card");
        cards?.forEach((c) => {
          const r = c.getBoundingClientRect();
          c.style.setProperty("--mx", `${e.clientX - r.left}px`);
          c.style.setProperty("--my", `${e.clientY - r.top}px`);
        });
      }}
    >
      {children}
    </div>
  );
}

/** Counts up to `to` the first time it scrolls into view. */
export function CountUp({ to, suffix = "", ms = 1400 }: { to: number; suffix?: string; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(to); // the real number, until the count starts
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) return setV(to);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / ms);
        setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [to, ms]);
  return (
    <span ref={ref} className="tabular-nums">
      {v}
      {suffix}
    </span>
  );
}

/** Fills a line as the section scrolls past, and lights up each step as the line reaches it. */
export function ScrollTrack({ steps }: { steps: { n: string; t: string; d: string }[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      setP(Math.max(0, Math.min(1, (vh * 0.75 - r.top) / (r.height + vh * 0.25))));
    };
    const onScroll = () => (raf ||= requestAnimationFrame(on));
    on();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="relative mx-auto mt-12 max-w-[1000px]">
      {/* the track (desktop: across, mobile: down) */}
      <span className="absolute left-[16.6%] right-[16.6%] top-[34px] hidden h-[3px] rounded-full bg-[var(--line-2)] md:block" />
      <span
        className="track-fill absolute left-[16.6%] top-[34px] hidden h-[3px] rounded-full md:block"
        style={{ width: `calc(${p} * 66.8%)` }}
      />
      <ol ref={ref} className="relative grid gap-6 md:grid-cols-3">
      {steps.map((s, i) => {
        const on = p >= i / (steps.length - 1) - 0.02;
        return (
          <li key={s.n} className="relative text-center">
            <span
              className={`relative z-10 mx-auto grid h-[70px] w-[70px] place-items-center rounded-[20px] border-[1.5px] font-mono text-[22px] font-bold transition-all duration-500 ${
                on
                  ? "border-[var(--ac)] bg-[var(--ac)] text-[var(--ink)] shadow-[0_0_0_8px_rgba(62,230,138,0.12),0_0_40px_rgba(62,230,138,0.5)]"
                  : "border-[var(--line-2)] bg-[var(--panel)] text-[var(--faint)]"
              }`}
            >
              {s.n}
            </span>
            <h3 className={`display mt-6 text-[30px] transition-colors duration-500 ${on ? "text-[var(--text)]" : "text-[var(--faint)]"}`}>
              {s.t}
            </h3>
            <p className="mx-auto mt-2 max-w-[17rem] text-[15px] leading-relaxed text-[var(--muted)]">{s.d}</p>
          </li>
        );
      })}
      </ol>
    </div>
  );
}

/** A button that leans toward the cursor. */
export function Magnetic({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span
      ref={ref}
      className={`inline-block transition-transform duration-300 ease-out ${className}`}
      onPointerMove={(e) => {
        if (e.pointerType === "touch" || reduced()) return;
        const r = ref.current!.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.25;
        const y = (e.clientY - r.top - r.height / 2) * 0.35;
        ref.current!.style.transform = `translate(${x}px, ${y}px)`;
      }}
      onPointerLeave={() => ref.current && (ref.current.style.transform = "")}
    >
      {children}
    </span>
  );
}

/** A word that flips through a list, one after another. */
export function RotatingWord({ words, ms = 1800, className = "" }: { words: string[]; ms?: number; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const t = setInterval(() => setI((x) => (x + 1) % words.length), ms);
    return () => clearInterval(t);
  }, [words.length, ms]);
  return (
    <span className={`rot-word relative inline-grid align-bottom ${className}`}>
      {/* the longest word keeps the width steady */}
      <span className="invisible col-start-1 row-start-1">{words.reduce((a, b) => (b.length > a.length ? b : a))}</span>
      <span key={i} className="rot-in col-start-1 row-start-1">
        {words[i]}
      </span>
    </span>
  );
}

/**
 * The hero's verdict stamp: the word flips like a judge handing out new verdicts, each in its
 * own colour. The stamp smoothly resizes to fit each word, so the sentence never jumps.
 */
const VERDICTS = [
  { word: "Accepted.", bg: "#3ee68a", shadow: "#1f9c5a", ink: "#0b0a12" },
  { word: "Rated.", bg: "#5b8dff", shadow: "#2f56c4", ink: "#0b0a12" },
  { word: "alive.", bg: "#b06bff", shadow: "#7a3fc9", ink: "#0b0a12" },
  { word: "frame-worthy.", bg: "#ff9a3c", shadow: "#c4651a", ink: "#0b0a12" },
  { word: "Legendary.", bg: "#ff4d5e", shadow: "#b8283a", ink: "#0b0a12" },
];

export function VerdictStamp({ ms = 2200 }: { ms?: number }) {
  const [i, setI] = useState(0);
  const [widths, setWidths] = useState<number[]>([]);
  const measure = useRef<HTMLSpanElement>(null);

  // Measure every word once (and again when fonts finish loading or the size changes).
  useEffect(() => {
    const run = () => {
      const el = measure.current;
      if (!el) return;
      setWidths([...el.children].map((c) => (c as HTMLElement).getBoundingClientRect().width));
    };
    run();
    document.fonts?.ready.then(run);
    window.addEventListener("resize", run);
    return () => window.removeEventListener("resize", run);
  }, []);

  useEffect(() => {
    if (reduced()) return;
    const t = setInterval(() => setI((x) => (x + 1) % VERDICTS.length), ms);
    return () => clearInterval(t);
  }, [ms]);

  const v = VERDICTS[i];
  return (
    <span className="verdict-flip relative inline-block align-baseline">
      {/* hidden copies, used only to measure each word */}
      <span ref={measure} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap">
        {VERDICTS.map((x) => (
          <span key={x.word} className="verdict-word absolute left-0 top-0">
            {x.word}
          </span>
        ))}
      </span>
      <span
        className="verdict-word verdict-box inline-block overflow-hidden whitespace-nowrap text-left"
        style={{
          width: widths[i] ? `${widths[i]}px` : undefined,
          background: v.bg,
          color: v.ink,
          boxShadow: `0 0.09em 0 0 ${v.shadow}`,
        }}
      >
        <span key={i} className="verdict-in inline-block">
          {v.word}
        </span>
      </span>
      <span className="sr-only">
        {v.word}
      </span>
    </span>
  );
}
