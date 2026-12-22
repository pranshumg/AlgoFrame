"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Fades and un-blurs its children the first time they scroll into view. */
export default function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
  now = false,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "h2" | "p";
  /** For the top of the page: plays by itself in CSS, so it shows even before the scripts load. */
  now?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || now) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [now]);
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Tag ref={ref as any} className={`${now ? "reveal-now" : "reveal"} ${className}`} style={now ? { animationDelay: `${delay}ms` } : { transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}
