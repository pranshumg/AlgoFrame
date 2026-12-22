"use client";

// The closing section's background: a tilted 3D wall of real AlgoFrame images, drawn by the
// studio's renderer, drifting in endless columns.

import { useEffect, useRef, useState } from "react";
import { highlight } from "@/lib/highlight";
import { ensureFont } from "@/lib/fonts";
import { clearMeasureCache, renderToCanvas, type RenderInput } from "@/lib/render";
import { fontStack } from "@/lib/options";
import { DEFAULTS, type Background, type Settings } from "@/lib/store";
import { EMPTY_PROBLEM } from "@/lib/problem";
import type { FrameId } from "@/lib/frames";

type Tile = { frame: FrameId; bg: Background; theme: string; font: string; file: string; lang: string; code: string };

const TILES: Tile[] = [
  {
    frame: "classic", bg: { kind: "scene", id: "neonrain" }, theme: "tokyo-night", font: "jetbrains", file: "dijkstra.cpp", lang: "cpp",
    code: `while (!pq.empty()) {
    auto [d, u] = pq.top(); pq.pop();
    if (d > dist[u]) continue;
    for (auto [v, w] : g[u])
        if (dist[u] + w < dist[v])
            pq.push({dist[v] = dist[u] + w, v});
}`,
  },
  {
    frame: "terminal", bg: { kind: "gradient", id: "candy" }, theme: "dracula", font: "fira", file: "lis.py", lang: "python",
    code: `from bisect import bisect_left

def lis(a):
    tails = []
    for x in a:
        i = bisect_left(tails, x)
        tails[i:i + 1] = [x]
    return len(tails)`,
  },
  {
    frame: "macbook", bg: { kind: "scene", id: "cometsky" }, theme: "catppuccin-mocha", font: "jetbrains", file: "sieve.rs", lang: "rust",
    code: `fn sieve(n: usize) -> Vec<bool> {
    let mut p = vec![true; n + 1];
    p[0] = false; p[1] = false;
    let mut i = 2;
    while i * i <= n {
        if p[i] { (i * i..=n).step_by(i).for_each(|j| p[j] = false); }
        i += 1;
    }
    p
}`,
  },
  {
    frame: "comic", bg: { kind: "gradient", id: "mango" }, theme: "github-light", font: "plex", file: "two_sum.ts", lang: "typescript",
    code: `function twoSum(a: number[], t: number) {
  const seen = new Map<number, number>();
  for (let i = 0; i < a.length; i++) {
    const j = seen.get(t - a[i]);
    if (j !== undefined) return [j, i];
    seen.set(a[i], i);
  }
}`,
  },
  {
    frame: "glass", bg: { kind: "scene", id: "aura" }, theme: "synthwave-84", font: "space", file: "pow.go", lang: "go",
    code: `func power(a, b, m int) int {
	res := 1
	for a %= m; b > 0; b >>= 1 {
		if b&1 == 1 {
			res = res * a % m
		}
		a = a * a % m
	}
	return res
}`,
  },
  {
    frame: "polaroid", bg: { kind: "gradient", id: "ocean" }, theme: "rose-pine-dawn", font: "source", file: "Bfs.java", lang: "java",
    code: `Deque<Integer> q = new ArrayDeque<>();
q.add(src); dist[src] = 0;
while (!q.isEmpty()) {
    int u = q.poll();
    for (int v : adj.get(u))
        if (dist[v] == -1) {
            dist[v] = dist[u] + 1;
            q.add(v);
        }
}`,
  },
  {
    frame: "gaming", bg: { kind: "scene", id: "embers" }, theme: "one-dark-pro", font: "jetbrains", file: "dsu.cpp", lang: "cpp",
    code: `int find(int x) {
    return p[x] == x ? x : p[x] = find(p[x]);
}
bool unite(int a, int b) {
    a = find(a), b = find(b);
    if (a == b) return false;
    if (sz[a] < sz[b]) swap(a, b);
    p[b] = a, sz[a] += sz[b];
    return true;
}`,
  },
  {
    frame: "notebook", bg: { kind: "scene", id: "sakura" }, theme: "vitesse-light", font: "inconsolata", file: "kadane.py", lang: "python",
    code: `def max_subarray(a):
    best = cur = a[0]
    for x in a[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    return best`,
  },
  {
    frame: "arcade", bg: { kind: "scene", id: "outrun" }, theme: "night-owl", font: "jetbrains", file: "gcd.c", lang: "c",
    code: `long long gcd(long long a, long long b) {
    while (b) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}`,
  },
];

/** Three columns of three; each column's list is doubled so it can loop without a seam. */
const COLUMNS = [
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

export default function CtaWall() {
  const box = useRef<HTMLDivElement>(null);
  const [urls, setUrls] = useState<(string | null)[]>(() => TILES.map(() => null));
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    let started = false;
    const start = async () => {
      if (started) return;
      started = true;
      const fonts = Array.from(new Set(TILES.map((t) => t.font)));
      const fontsReady = Promise.all(fonts.map((f) => ensureFont(f)));
      // highlighting runs in the background worker, so ask for all of it at once
      const hls = TILES.map((t) => highlight(t.code, t.lang, t.theme));
      if ((await fontsReady).some(Boolean)) clearMeasureCache();
      const k = Math.min(1.5, window.devicePixelRatio || 1);
      for (let i = 0; i < TILES.length; i++) {
        const t = TILES[i];
        const hl = await hls[i];
        if (cancelled) return;
        const device = t.frame === "macbook" || t.frame === "gaming";
        const s: Settings = {
          ...DEFAULTS,
          code: t.code,
          filename: t.file,
          lang: t.lang,
          theme: t.theme,
          font: t.font,
          frame: t.frame,
          background: t.bg,
          liveBg: false,
          padding: device ? 24 : 40,
          width: 520,
          autoFit: true,
          fontSize: 14,
          watermark: "",
          highlights: [],
          problem: EMPTY_PROBLEM,
          lineNumbers: true,
          showWindow: true,
        };
        const inp: RenderInput = { hl, s, fontStack: fontStack(t.font) };
        const canvas = renderToCanvas(inp, k).canvas;
        // the PNG is encoded in the background; move on to the next tile meanwhile
        canvas.toBlob((b) => {
          if (!b || cancelled) return;
          const url = URL.createObjectURL(b);
          setUrls((u) => u.map((x, j) => (j === i ? url : x)));
        }, "image/png");
        await new Promise((r) => setTimeout(r, 30));
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) start();
        setMoving(e.isIntersecting);
      },
      { rootMargin: "500px 0px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, []);

  return (
    <div ref={box} className={`cta-wall ${moving ? "" : "paused"}`} aria-hidden="true">
      <div className="cta-wall-plane">
        {COLUMNS.map((col, c) => (
          <div key={c} className={`cta-wall-col ${c % 2 ? "down" : "up"}`} style={{ animationDuration: `${46 + c * 9}s` }}>
            {[...col, ...col].map((i, n) => (
              <div key={n} className="cta-wall-tile">
                {urls[i] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[i]!} alt="" draggable={false} />
                ) : (
                  <div className="cta-wall-skel" />
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
