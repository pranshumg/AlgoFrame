import Link from "next/link";
import { useId } from "react";

/** The AlgoFrame mark: a glossy green key with a dark screen, glowing brackets and a cursor. */
export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  // Gradient ids must be unique per copy on the page.
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const u = (n: string) => `url(#${id}${n})`;
  const left = "M12 11.6 8.6 15.9l3.4 4.3";
  const right = "M22 11.6l3.4 4.3L22 20.2";
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6af7ae" />
          <stop offset=".5" stopColor="#36dc85" />
          <stop offset="1" stopColor="#1fb86a" />
        </linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14804a" />
          <stop offset="1" stopColor="#0a4a2a" />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".7" />
          <stop offset=".35" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05040a" />
          <stop offset="1" stopColor="#16131f" />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b4ffd6" />
          <stop offset="1" stopColor="#3ee68a" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffc06a" />
          <stop offset="1" stopColor="#ff8730" />
        </linearGradient>
        <radialGradient id={`${id}h`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#3ee68a" stopOpacity=".28" />
          <stop offset="1" stopColor="#3ee68a" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* key: 3D edge, face, glossy rim */}
      <rect x="1" y="3.2" width="32" height="29.8" rx="9" fill={u("d")} />
      <rect x="1" y="1" width="32" height="29.8" rx="9" fill={u("f")} />
      <rect x="1.5" y="1.5" width="31" height="28.8" rx="8.5" fill="none" stroke={u("r")} />
      {/* screen with a soft glow and a glass reflection */}
      <rect x="5.2" y="5.2" width="23.6" height="21.4" rx="5.4" fill={u("s")} />
      <rect x="5.2" y="5.2" width="23.6" height="21.4" rx="5.4" fill="none" stroke="#0b3d22" strokeOpacity=".55" strokeWidth=".8" />
      <ellipse cx="17" cy="16" rx="11" ry="8" fill={u("h")} />
      <path d="M6.6 9.4Q7 6.6 9.8 6.6H24.2" fill="none" stroke="#fff" strokeOpacity=".12" strokeWidth=".8" strokeLinecap="round" />
      {/* brackets: a faint wide glow under a bright stroke */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g className="lm-left">
          <path d={left} stroke="#3ee68a" strokeOpacity=".13" strokeWidth="3.6" />
          <path d={left} stroke={u("g")} strokeWidth="2.3" />
        </g>
        <g className="lm-right">
          <path d={right} stroke="#3ee68a" strokeOpacity=".13" strokeWidth="3.6" />
          <path d={right} stroke={u("g")} strokeWidth="2.3" />
        </g>
      </g>
      <g className="lm-cursor">
        <rect x="13.6" y="14.3" width="6.8" height="3.7" rx="1.85" fill="#ff9a3c" fillOpacity=".16" />
        <rect x="14.2" y="14.9" width="5.6" height="2.5" rx="1.25" fill={u("c")} />
      </g>
    </svg>
  );
}

export function Logo({
  sub,
  size = 19,
  mark = 34,
  markClass,
}: {
  sub?: string;
  size?: number | string;
  mark?: number;
  markClass?: string;
}) {
  return (
    <Link href="/" className="logo-live group flex items-center gap-3" aria-label="AlgoFrame home">
      <span className="logo-mark relative inline-block shrink-0">
        <LogoMark size={mark} className={markClass} />
        <span className="logo-shine" aria-hidden="true" />
      </span>
      <span className="leading-none">
        {/* "Algo" in white, "Frame" in green. */}
        <span className="display block whitespace-nowrap tracking-[-0.03em]" style={{ fontSize: size, fontWeight: 800 }}>
          A<span className="trim-cap">l</span>go<span className="logo-frame text-[var(--ac)]">Frame</span>
        </span>
        {sub && <span className="tag mt-1 block text-[var(--faint)]">{sub}</span>}
      </span>
    </Link>
  );
}
