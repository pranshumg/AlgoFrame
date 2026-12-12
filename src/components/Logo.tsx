import Link from "next/link";

export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true" className={className}>
      <rect x="1" y="3" width="32" height="30" rx="8" fill="#157a43" />
      <rect x="1" y="1" width="32" height="30" rx="8" fill="#3ee68a" />
      <rect x="6" y="6" width="22" height="20" rx="4" fill="#0b0a0f" />
      <path
        d="M11 12l-3 4 3 4M23 12l3 4-3 4"
        stroke="#3ee68a"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="14" y="15" width="6" height="2.4" rx="1.2" fill="#ff9a3c" />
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
    <Link href="/" className="flex items-center gap-3" aria-label="AlgoFrame home">
      <LogoMark size={mark} className={markClass} />
      <span className="leading-none">
        {/* "Algo" in white, "Frame" in green. */}
        <span className="display block whitespace-nowrap tracking-[-0.03em]" style={{ fontSize: size, fontWeight: 800 }}>
          A<span className="trim-cap">l</span>go<span className="text-[var(--ac)]">Frame</span>
        </span>
        {sub && <span className="tag mt-1 block text-[var(--faint)]">{sub}</span>}
      </span>
    </Link>
  );
}
