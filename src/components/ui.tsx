"use client";

import type { ReactNode } from "react";

/** One row of settings: a title (optional, with something on the right) and its controls. */
export function Section({
  title,
  children,
  right,
}: {
  /** Leave out when the group heading already says it. */
  title?: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section
      className="spot row-glow relative -mx-3 rounded-[16px] px-3 py-5"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
    >
      {(title || right) && (
        <div className="mb-3.5 flex items-center gap-2.5">
          {title && <h3 className="text-[14.5px] font-semibold text-[var(--text)]">{title}</h3>}
          <div className="ml-auto">{right}</div>
        </div>
      )}
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <span className="tag text-[var(--muted)]">{children}</span>;
}

export function Select({
  value,
  onChange,
  options,
  ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className="relative">
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`field cursor-pointer appearance-none pr-8 ${className}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
        width="10"
        height="6"
        viewBox="0 0 10 6"
      >
        <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; title?: string }[];
  ariaLabel?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="flex w-full gap-1 rounded-[11px] border-[1.5px] border-[var(--line)] bg-[var(--panel-2)] p-1"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`h-7 flex-1 rounded-[7px] px-1.5 font-mono text-[11.5px] font-bold transition ${
              on
                ? "bg-[var(--text)] text-[var(--ink)] shadow-[0_2px_0_0_var(--violet)]"
                : "text-[var(--muted)] hover:bg-[var(--panel-3)] hover:text-[var(--text)]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between text-sm text-[var(--text)]"
    >
      <span>{label}</span>
      <span
        className={`relative h-[22px] w-10 rounded-[7px] border-[1.5px] transition ${
          checked ? "border-[var(--ac)] bg-[var(--ac)]" : "border-[var(--line-2)] bg-[var(--panel-3)]"
        }`}
      >
        <span
          className={`absolute top-[2px] h-[15px] w-[15px] rounded-[4px] transition-all ${
            checked ? "left-[20px] bg-[var(--ink)]" : "left-[2px] bg-[var(--muted)]"
          }`}
        />
      </span>
    </button>
  );
}

export function Button({
  children,
  onClick,
  variant = "ghost",
  title,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: "primary" | "ghost";
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`btn ${variant === "primary" ? "btn-ac" : ""}`}
    >
      {children}
    </button>
  );
}
