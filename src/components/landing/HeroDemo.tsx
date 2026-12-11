"use client";

// The hero's live demo: the real AlgoFrame renderer typing out real solutions,
// cycling through themes and backgrounds. No screenshots, no video.

import { useEffect, useRef, useState } from "react";
import { highlight, type Highlighted, type Token } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { fontStack } from "@/lib/options";
import { clearMeasureCache, renderToCanvas } from "@/lib/render";
import { DEFAULTS, type Settings } from "@/lib/store";

type Demo = { file: string; lang: string; theme: string; bg: string; code: string };

const DEMOS: Demo[] = [
  {
    file: "binary_search.cpp",
    lang: "cpp",
    theme: "tokyo-night",
    bg: "aurora",
    code: `// smallest x such that ok(x) is true
long long lo = 0, hi = 1e18;
while (lo < hi) {
    long long mid = lo + (hi - lo) / 2;
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
}
cout << lo << "\\n";`,
  },
  {
    file: "dijkstra.py",
    lang: "python",
    theme: "catppuccin-mocha",
    bg: "sunset",
    code: `import heapq

def dijkstra(adj, src):
    dist = [float("inf")] * len(adj)
    dist[src] = 0
    pq = [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (dist[v], v))
    return dist`,
  },
  {
    file: "segtree.rs",
    lang: "rust",
    theme: "vitesse-dark",
    bg: "ocean",
    code: `fn update(&mut self, mut i: usize, v: i64) {
    i += self.n;
    self.t[i] = v;
    while i > 1 {
        i >>= 1;
        self.t[i] = self.t[2 * i] + self.t[2 * i + 1];
    }
}`,
  },
  {
    file: "Kadane.java",
    lang: "java",
    theme: "github-dark",
    bg: "lime",
    code: `static long maxSubarray(int[] a) {
    long best = a[0], cur = a[0];
    for (int i = 1; i < a.length; i++) {
        cur = Math.max(a[i], cur + a[i]);
        best = Math.max(best, cur);
    }
    return best;
}`,
  },
];

const CARET: Token = { content: "▍", color: "#3ee68a" };

/** Keep every line (so the frame never changes size) but reveal only the first `n` characters. */
function reveal(hl: Highlighted, n: number, caret: boolean): Highlighted {
  let left = n;
  let placed = false;
  const lines = hl.lines.map((line) => {
    const out: Token[] = [];
    for (const t of line) {
      if (left <= 0) break;
      if (t.content.length <= left) {
        out.push(t);
        left -= t.content.length;
      } else {
        out.push({ ...t, content: t.content.slice(0, left) });
        left = 0;
      }
    }
    if (left > 0) left -= 1; // the newline
    else if (!placed && caret) {
      out.push(CARET);
      placed = true;
    }
    return out;
  });
  return { ...hl, lines };
}

function total(hl: Highlighted) {
  return hl.lines.reduce((a, l) => a + l.reduce((b, t) => b + t.content.length, 0) + 1, 0);
}

export default function HeroDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [idx, setIdx] = useState(0);
  const [ready, setReady] = useState(false);
  const cache = useRef(new Map<number, Highlighted>());

  useEffect(() => {
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = (hl: Highlighted, d: Demo) => {
      const s: Settings = {
        ...DEFAULTS,
        code: d.code,
        filename: d.file,
        lang: d.lang,
        theme: d.theme,
        background: { kind: "gradient", id: d.bg },
        fontSize: 14,
        padding: 40,
        width: 600,
        autoFit: true,
        watermark: "@algoframe",
      };
      if (canvasRef.current) renderToCanvas({ hl, s, fontStack: fontStack("jetbrains") }, 2, canvasRef.current);
    };

    (async () => {
      if (await ensureFont("jetbrains")) clearMeasureCache();
      const d = DEMOS[idx];
      let hl = cache.current.get(idx);
      if (!hl) {
        hl = await highlight(d.code, d.lang, d.theme);
        cache.current.set(idx, hl);
      }
      if (stopped) return;
      setReady(true);
      const n = total(hl);
      if (reduce) {
        draw(hl, d);
        timer = setTimeout(() => setIdx((i) => (i + 1) % DEMOS.length), 4500);
        return;
      }
      const start = performance.now();
      const speed = 0.11; // characters per ms (~110 chars/s)
      const tick = (now: number) => {
        if (stopped) return;
        const shown = Math.min(n, Math.floor((now - start) * speed));
        draw(reveal(hl!, shown, true), d);
        if (shown < n) raf = requestAnimationFrame(tick);
        else {
          draw(reveal(hl!, n, true), d);
          timer = setTimeout(() => setIdx((i) => (i + 1) % DEMOS.length), 2600);
        }
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [idx]);

  return (
    <div className="relative">
      <div className="glow-violet pointer-events-none absolute -inset-16 -z-10" />
      <div className="card overflow-hidden p-0">
        <div className="scroll-thin flex items-center gap-1 overflow-x-auto border-b border-[var(--line)] bg-[var(--panel-2)] px-3 py-2">
          {DEMOS.map((d, i) => (
            <button
              key={d.file}
              type="button"
              onClick={() => setIdx(i)}
              className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 font-mono text-[11.5px] font-semibold transition ${
                i === idx ? "bg-[var(--ink)] text-[var(--ac)]" : "text-[var(--faint)] hover:text-[var(--text)]"
              }`}
            >
              {d.file}
            </button>
          ))}
        </div>
        <div className="aspect-[600/450] bg-[var(--ink-2)] p-4">
          <canvas
            ref={canvasRef}
            aria-label={`AlgoFrame rendering ${DEMOS[idx].file}`}
            className={`block h-full w-full transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
            style={{ objectFit: "contain" }}
          />
        </div>
      </div>
    </div>
  );
}
