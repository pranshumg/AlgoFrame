"use client";

// Small motion helpers for the landing page.

import { useEffect, useRef, useState, type ReactNode } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
