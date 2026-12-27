"use client";

// Parts of the /vscode page: the drawing of the right-click menu, and the install command.

import { useEffect, useRef, useState, type ReactNode } from "react";

const COMMAND = "ext install pranshumg.algoframe";

const K = ({ children }: { children: ReactNode }) => <span className="text-[#bb9af7]">{children}</span>;
const F = ({ children }: { children: ReactNode }) => <span className="text-[#7aa2f7]">{children}</span>;

const LINES: { code: ReactNode; on?: boolean }[] = [
  { code: <><K>int</K> <F>lengthOfLIS</F>(vector&lt;<K>int</K>&gt;&amp; a) {"{"}</> },
  { code: <>{"    "}vector&lt;<K>int</K>&gt; t;</>, on: true },
  { code: <>{"    "}<K>for</K> (<K>int</K> x : a) {"{"}</>, on: true },
  { code: <>{"        "}<K>auto</K> it = <F>lower_bound</F>(<F>begin</F>(t), <F>end</F>(t), x);</>, on: true },
  { code: <>{"        "}<K>if</K> (it == <F>end</F>(t)) t.<F>push_back</F>(x);</>, on: true },
  { code: <>{"        "}<K>else</K> *it = x;</>, on: true },
  { code: <>{"    "}{"}"}</>, on: true },
  { code: <>{"    "}<K>return</K> t.<F>size</F>();</> },
  { code: <>{"}"}</> },
];

export function CopyCommand() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(COMMAND);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the command is on screen, so it can still be selected by hand */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy the install command: ${COMMAND}`}
      className="flex w-full max-w-[380px] items-center justify-between gap-3 rounded-[11px] border-[1.5px] border-[var(--line-2)] bg-[var(--panel-2)] px-3.5 py-2.5 text-left font-mono text-[12.5px] text-[var(--text)] transition-colors hover:border-[var(--ac)]"
    >
      <span className="min-w-0 truncate">{COMMAND}</span>
      <span className={`shrink-0 text-[11.5px] font-bold ${copied ? "text-[var(--ac-text)]" : "text-[var(--muted)]"}`} aria-live="polite">
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}

/** An editor with some lines selected and its right-click menu open. */
export function EditorDrawing() {
  return (
    <div className="force-dark relative" aria-hidden="true">
      <div className="overflow-hidden rounded-[16px] border-[1.5px] border-[var(--line-2)] bg-[#1a1b26] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]">
        <div className="flex items-center border-b border-white/[0.06] bg-[#16161e]">
          <span className="border-t-2 border-[var(--ac)] bg-[#1a1b26] px-4 py-2.5 font-mono text-[12px] text-[#c0caf5]">lis.cpp</span>
        </div>
        <pre className="overflow-hidden pb-24 pt-3 font-mono text-[11.5px] leading-[1.85] text-[#c0caf5] sm:text-[13px]">
          {LINES.map((l, i) => (
            <div key={i} className="flex">
              <span className="w-10 shrink-0 select-none pr-3 text-right text-[#565f89] sm:w-12 sm:pr-4">{i + 1}</span>
              <span className={l.on ? "bg-[#33467c]" : ""}>{l.code}</span>
            </div>
          ))}
        </pre>
      </div>
      <div className="absolute bottom-5 right-4 w-[210px] rounded-[11px] border border-white/10 bg-[#1f2030] p-1.5 text-[12.5px] text-[#c0caf5] shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)] sm:right-8 sm:w-[232px] sm:text-[13px]">
        {["Cut", "Copy", "Paste"].map((t) => (
          <div key={t} className="px-3 py-1.5 text-[#8b93b8]">
            {t}
          </div>
        ))}
        <div className="mt-1 flex items-center justify-between rounded-[7px] bg-[var(--ac)] px-3 py-2 font-bold text-[#0b0a0f]">
          Open in AlgoFrame <span>→</span>
        </div>
      </div>
    </div>
  );
}
