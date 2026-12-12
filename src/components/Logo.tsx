import Link from "next/link";

export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true" className={className}>
      <rect x="1" y="3" width="32" height="30" rx="8" fill="#157a43" />
      <rect x="1" y="1" width="32" height="30" rx="8" fill="#3ee68a" />
      <rect x="6" y="6" width="22" height="20" rx="4" fill="#0b0a0f" />
      <g stroke="#3ee68a" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path className="lm-left" d="M11 12l-3 4 3 4" />
        <path className="lm-right" d="M23 12l3 4-3 4" />
      </g>
      <rect className="lm-cursor" x="14" y="15" width="6" height="2.4" rx="1.2" fill="#ff9a3c" />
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
