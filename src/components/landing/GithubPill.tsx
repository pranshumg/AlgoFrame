"use client";

// The hero's GitHub button, lettered in the same pixel cells as the AlgoFrame wordmark:
// [★]  STAR ON GITHUB  |  128
// The count appears once it loads (and stays hidden if the repo is private).

import { useEffect, useState } from "react";
import PixelText from "./PixelText";

export const REPO_URL = "https://github.com/pranshumg/AlgoFrame";

/** A small star drawn as pixel cells. */
function PixelStar() {
  const rows = [
    "....#....",
    "....#....",
    "...###...",
    "#########",
    ".#######.",
    "..#####..",
    "..##.##..",
    ".##...##.",
  ];
  const step = 2.4;
  return (
    <svg width={9 * step} height={8 * step} viewBox={`0 0 ${9 * step} ${8 * step}`} aria-hidden="true" className="gh-star">
      {rows.flatMap((row, r) =>
        [...row].map((ch, c) =>
          ch === "#" ? <rect key={`${r}-${c}`} x={c * step} y={r * step} width={step - 0.5} height={step - 0.5} fill="currentColor" /> : null,
        ),
      )}
    </svg>
  );
}

export default function GithubPill() {
  const [stars, setStars] = useState<number | null>(null);
  useEffect(() => {
    fetch("/api/stars")
      .then((r) => r.json())
      .then((d: { stars: number | null }) => setStars(typeof d.stars === "number" ? d.stars : null))
      .catch(() => {});
  }, []);
  const count = stars === null ? null : stars >= 1000 ? `${(stars / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(stars);

  return (
    <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="hero2-pill gh-pill group" aria-label={`Star AlgoFrame on GitHub${count ? ` (${count} stars)` : ""}`}>
      <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[var(--ac)] text-[var(--ink)]">
        <PixelStar />
      </span>
      <PixelText text="Star on GitHub" size={28} step={3} />
      {count !== null && (
        <>
          <span className="h-5 w-px bg-[var(--line-2)]" aria-hidden="true" />
          <PixelText text={count} size={28} step={3} color="#3ee68a" shadow="#1a7a4a" />
        </>
      )}
      <span className="text-[var(--muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--text)]" aria-hidden="true">
        →
      </span>
    </a>
  );
}

/** The navbar's GitHub button: a dark key with a green edge, [GitHub mark] Star */
export function GithubStarButton() {
  return (
    <a
      href={REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Star AlgoFrame on GitHub"
      className="gh-nav inline-flex h-[36px] items-center gap-2 rounded-[11px] px-3.5 text-[14px] font-[700] sm:h-[40px] sm:px-4 sm:text-[15px]"
    >
      <svg viewBox="0 0 16 16" width="19" height="19" aria-hidden="true" fill="currentColor">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
      </svg>
      Star
    </a>
  );
}
