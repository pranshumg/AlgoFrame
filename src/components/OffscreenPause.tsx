"use client";

// Rests the endless CSS decorations (spinning borders, shimmers, moving walls) of every section
// that isn't on screen, so scrolling only pays for what you can see.

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export default function OffscreenPause() {
  const path = usePathname();
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)),
      { rootMargin: "150px" },
    );
    const parts = document.querySelectorAll("main > *, footer, .deck, .stage-ring, .reel-stage");
    parts.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      parts.forEach((el) => el.removeAttribute("data-off"));
    };
  }, [path]);
  return null;
}
