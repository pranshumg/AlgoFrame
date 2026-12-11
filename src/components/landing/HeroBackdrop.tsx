"use client";

// AlgoFrame's hero background: real AlgoFrame images floating in 3D around the wordmark.
//
// Every card is rendered live in the browser by the same renderer the studio uses.
// Cards sit at different depths (far ones smaller, softer, dimmer), bob gently, and shift
// and lean with the mouse (near cards move more: parallax). Everything is plain 2D
// transforms: real 3D layers made Chrome draw hairline seams on some GPUs.
// Every few seconds one card blinks out and comes back in a new theme and background.
// Reduced motion: still cards, no flips.

import { useEffect, useRef, useState } from "react";
import { highlight } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { fontStack } from "@/lib/options";
import { clearMeasureCache, renderToCanvas } from "@/lib/render";
import { DEFAULTS, type Settings } from "@/lib/store";

type Snippet = { file: string; lang: string; code: string };

const SNIPPETS: Snippet[] = [
  {
    file: "knapsack.cpp",
    lang: "cpp",
    code: `for (int i = 0; i < n; i++)
    for (int c = W; c >= w[i]; c--)
        dp[c] = max(dp[c], dp[c - w[i]] + v[i]);`,
  },
  {
    file: "two_sum.py",
    lang: "python",
    code: `l, r = 0, len(a) - 1
while l < r:
    s = a[l] + a[r]
    if s == k: return l, r
    l, r = (l + 1, r) if s < k else (l, r - 1)`,
  },
  {
    file: "fenwick.rs",
    lang: "rust",
    code: `fn add(&mut self, mut i: usize, d: i64) {
    while i <= self.n {
        self.t[i] += d;
        i += i & i.wrapping_neg();
    }
}`,
  },
  {
    file: "Kadane.java",
    lang: "java",
    code: `long best = a[0], cur = a[0];
for (int i = 1; i < n; i++) {
    cur = Math.max(a[i], cur + a[i]);
    best = Math.max(best, cur);
}`,
  },
  {
    file: "bfs.go",
    lang: "go",
    code: `for len(q) > 0 {
    u := q[0]; q = q[1:]
    for _, v := range adj[u] {
        if dist[v] < 0 {
            dist[v] = dist[u] + 1
            q = append(q, v)
        }
    }
}`,
  },
  {
    file: "sieve.py",
    lang: "python",
    code: `is_p = [True] * (n + 1)
for i in range(2, int(n**0.5) + 1):
    if is_p[i]:
        for j in range(i*i, n + 1, i):
            is_p[j] = False`,
  },
  {
    file: "dsu.cpp",
    lang: "cpp",
    code: `int find(int x) {
    return p[x] == x ? x : p[x] = find(p[x]);
}
void unite(int a, int b) { p[find(a)] = find(b); }`,
  },
  {
    file: "memo.ts",
    lang: "typescript",
    code: `const memo = new Map<number, bigint>();
const fib = (n: number): bigint =>
  n < 2 ? BigInt(n)
        : memo.get(n) ?? (memo.set(n, fib(n-1) + fib(n-2)), memo.get(n)!);`,
  },
];

const LOOKS: { theme: string; bg: string }[] = [
  { theme: "tokyo-night", bg: "aurora" },
  { theme: "catppuccin-mocha", bg: "sunset" },
  { theme: "vitesse-dark", bg: "ocean" },
  { theme: "github-dark", bg: "lime" },
  { theme: "nord", bg: "royal" },
  { theme: "gruvbox-dark-medium", bg: "ember" },
  { theme: "dracula", bg: "candy" },
  { theme: "rose-pine", bg: "peach" },
  { theme: "one-dark-pro", bg: "midnight" },
  { theme: "kanagawa-wave", bg: "forest" },
  { theme: "github-light", bg: "candy" },
  { theme: "synthwave-84", bg: "royal" },
];

// Where each card sits: x, y in % of the hero, z in px (negative = further away), tilt in degrees, width in px.
// The middle of the hero (the wordmark and copy) is kept clear.
type Slot = { x: number; y: number; z: number; rot: number; w: number };
const SLOTS: Slot[] = [
  { x: 1, y: 3, z: -160, rot: -9, w: 330 },
  { x: 74, y: 1, z: -300, rot: 8, w: 300 },
  { x: -4, y: 52, z: 60, rot: 7, w: 360 },
  { x: 79, y: 46, z: 30, rot: -7, w: 350 },
  { x: 17, y: 74, z: -420, rot: -4, w: 270 },
  { x: 59, y: 76, z: -380, rot: 5, w: 280 },
  { x: 36, y: -14, z: -640, rot: 3, w: 250 },
  { x: 93, y: 9, z: -700, rot: -3, w: 240 },
];
// Phones: four small cards tucked into the corners, clear of the wordmark and copy.
const SLOTS_MOBILE: Slot[] = [
  { x: -22, y: -2, z: -200, rot: -8, w: 230 },
  { x: 62, y: -4, z: -300, rot: 8, w: 230 },
  { x: -26, y: 90, z: -120, rot: 6, w: 240 },
  { x: 64, y: 92, z: -260, rot: -6, w: 230 },
];

type Card = { src: string | null; look: number; flip: boolean };

// Far cards get their blur baked into the image once, instead of a CSS filter that the
// browser would have to re-apply on every frame of the animation.
const blurFor = (i: number) => Math.max(0, -SLOTS[i % SLOTS.length].z / 260);

async function renderCard(sn: Snippet, look: number, blur: number): Promise<string> {
  const L = LOOKS[look % LOOKS.length];
  const hl = await highlight(sn.code, sn.lang, L.theme);
  const s: Settings = {
    ...DEFAULTS,
    code: sn.code,
    filename: sn.file,
    lang: sn.lang,
    theme: L.theme,
    background: { kind: "gradient", id: L.bg },
    fontSize: 14,
    padding: 30,
    width: "auto",
    watermark: "",
  };
  const { canvas } = renderToCanvas({ hl, s, fontStack: fontStack("jetbrains") }, 2);
  if (blur < 0.2) return canvas.toDataURL("image/png");
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = canvas.height;
  const o = out.getContext("2d")!;
  o.filter = `blur(${(blur * 2).toFixed(1)}px)`; // x2: the image is rendered at 2x
  o.drawImage(canvas, 0, 0);
  return out.toDataURL("image/png");
}

export default function HeroBackdrop() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [cards, setCards] = useState<Card[]>(() => SNIPPETS.map((_, i) => ({ src: null, look: i, flip: false })));
  const [reduce, setReduce] = useState(false);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // Render every card once.
  useEffect(() => {
    let cancelled = false;
    setReduce(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    (async () => {
      if (await ensureFont("jetbrains")) clearMeasureCache();
      for (let i = 0; i < SNIPPETS.length; i++) {
        const src = await renderCard(SNIPPETS[i], i, blurFor(i));
        if (cancelled) return;
        setCards((cs) => cs.map((c, k) => (k === i ? { ...c, src } : c)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Every few seconds, flip one card and bring it back in the next look.
  useEffect(() => {
    if (reduce) return;
    let last = -1;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const tick = async () => {
      if (cancelled || document.hidden) return;
      let i = (Math.random() * SNIPPETS.length) | 0;
      if (i === last) i = (i + 1) % SNIPPETS.length;
      last = i;
      const nextLook = (cardsRef.current[i].look + 5) % LOOKS.length;
      const src = await renderCard(SNIPPETS[i], nextLook, blurFor(i));
      if (cancelled) return;
      setCards((cs) => cs.map((c, k) => (k === i ? { ...c, flip: true } : c)));
      timers.push(
        setTimeout(() => {
          setCards((cs) => cs.map((c, k) => (k === i ? { src, look: nextLook, flip: false } : c)));
        }, 320),
      );
    };
    const id = setInterval(tick, 2600);
    return () => {
      cancelled = true;
      clearInterval(id);
      timers.forEach(clearTimeout);
    };
  }, [reduce]);

  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  // Mouse parallax: ease the scene towards the pointer.
  useEffect(() => {
    if (reduce) return;
    const scene = sceneRef.current!;
    const section = scene.parentElement!;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    const loop = () => {
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      scene.style.setProperty("--mx", x.toFixed(4));
      scene.style.setProperty("--my", y.toFixed(4));
      // Stop once the scene has caught up with the pointer; the next move restarts it.
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = section.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      kick();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      kick();
    };
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce]);

  return (
    <div
      ref={sceneRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      style={{ ["--mx" as string]: 0, ["--my" as string]: 0 }}
    >
      {/* Flat 2D layers (no 3D scene): depth comes from size, softness and parallax. */}
      <div className="absolute inset-0">
        {(mobile ? SLOTS_MOBILE : SLOTS).map((slot, i) => {
          const card = cards[i];
          const depth = (slot.z + 760) / 820; // 0 = far, 1 = near
          const scale = 0.62 + 0.42 * depth; // far cards are smaller
          const opacity = (0.32 + 0.5 * depth) * (mobile ? 0.6 : 1);
          const shift = 18 + 46 * depth; // px the card moves with the mouse
          // A gentle 2D lean towards the mouse stands in for the old 3D tilt.
          const lean = 1.5 + 2.5 * depth;
          return (
            <div
              key={i}
              className="absolute"
              style={{
                left: `${slot.x}%`,
                top: `${slot.y}%`,
                width: mobile ? `${slot.w}px` : `clamp(${Math.round(slot.w * 0.5)}px, ${(slot.w / 14.4).toFixed(2)}vw, ${slot.w}px)`,
                transform: `translate(calc(var(--mx) * ${shift}px), calc(var(--my) * ${shift * 0.7}px)) rotate(calc(${slot.rot}deg + var(--mx) * ${lean}deg)) scale(${scale.toFixed(3)})`,
                opacity: card.src ? opacity : 0,
                transition: "opacity 900ms ease",
                transitionDelay: `${i * 90}ms`,
              }}
            >
              <div className={reduce ? "" : "float"} style={{ animationDuration: `${6 + (i % 4) * 1.3}s`, animationDelay: `${-i * 0.9}s` }}>
                <div
                  className="overflow-hidden rounded-[14px] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.85)]"
                  style={{
                    // Theme change: squeeze + fade out, swap the image, then spring back in. All 2D.
                    transform: card.flip ? "scale(0.9, 0.86)" : "scale(1)",
                    opacity: card.flip ? 0 : 1,
                    filter: card.flip ? "brightness(1.8)" : "none",
                    transition: card.flip
                      ? "transform 300ms cubic-bezier(0.6, 0, 0.4, 1), opacity 260ms ease-in, filter 260ms ease-in"
                      : "transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 260ms ease-out 40ms, filter 400ms ease-out",
                  }}
                >
                  {card.src && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={card.src} alt="" className="block h-auto w-full" draggable={false} />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {/* Darken the centre so the wordmark and copy stay readable */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 46% 42% at 50% 46%, rgba(11,10,15,0.92) 0%, rgba(11,10,15,0.7) 45%, rgba(11,10,15,0) 100%)",
        }}
      />
      {/* Fade into the page at the bottom */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[var(--ink)] to-transparent" />
    </div>
  );
}
