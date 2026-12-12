/**
 * Scene backgrounds: original illustrated backdrops drawn in code (no outside images),
 * so they're safe to ship and stay sharp at any export size.
 *
 * Each scene has up to three layers:
 *   base  – still, drawn once and cached
 *   live  – the moving part, drawn every frame
 *   top   – still, cached, drawn over the moving part (mountains, trees…)
 * Motion is a loop: every movement completes a whole number of cycles per loop,
 * so GIFs and videos repeat without a jump.
 */

export type SceneId =
  | "space"
  | "warp"
  | "city"
  | "sakura"
  | "comic"
  | "peaks"
  | "sea"
  | "dunes"
  | "forest"
  | "circuit"
  | "galaxy"
  | "pixel"
  | "storm"
  | "wormhole"
  | "meteors"
  | "embers";

export const SCENES: { id: SceneId; label: string }[] = [
  { id: "space", label: "Deep space" },
  { id: "warp", label: "Warp speed" },
  { id: "galaxy", label: "Galaxy" },
  { id: "city", label: "Neon city" },
  { id: "circuit", label: "Circuit" },
  { id: "pixel", label: "Pixel hills" },
  { id: "sakura", label: "Sakura sky" },
  { id: "sea", label: "Sunset sea" },
  { id: "dunes", label: "Desert dunes" },
  { id: "peaks", label: "Night peaks" },
  { id: "forest", label: "Fireflies" },
  { id: "comic", label: "Comic burst" },
  { id: "storm", label: "Thunderstorm" },
  { id: "wormhole", label: "Wormhole" },
  { id: "meteors", label: "Meteor shower" },
  { id: "embers", label: "Ember storm" },
];

export const isScene = (id: unknown): id is SceneId => SCENES.some((s) => s.id === id);

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Time inside the loop. `wave(period, offset)` → -1..1, `frac(period, offset)` → 0..1 (sawtooth). */
type Clock = {
  wave: (period: number, offset?: number) => number;
  frac: (period: number, offset?: number) => number;
};

function clock(p: number, loop: number): Clock {
  const cycles = (period: number) => Math.max(1, Math.round(loop / period));
  return {
    wave: (period, off = 0) => Math.sin(TAU * (p * cycles(period) + off)),
    frac: (period, off = 0) => (((p * cycles(period) + off) % 1) + 1) % 1,
  };
}

function linear(ctx: C, x0: number, y0: number, x1: number, y1: number, stops: string[]) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

function glow(ctx: C, x: number, y: number, r: number, color: string) {
  if (r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function fill(ctx: C, W: number, H: number, style: string | CanvasGradient) {
  ctx.fillStyle = style;
  ctx.fillRect(0, 0, W, H);
}

/** Twinkling stars (seeded positions; twinkle follows the clock). */
function stars(ctx: C, W: number, H: number, u: number, seed: number, density: number, k: Clock, maxY = H) {
  const r = rng(seed);
  const n = Math.round((W * maxY) / density);
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * maxY, big = r() > 0.94;
    const size = (big ? 1.6 : 0.5 + r() * 0.9) * u;
    const base = 0.35 + r() * 0.65;
    const tw = 0.6 + 0.4 * k.wave(2 + r() * 3, r());
    ctx.globalAlpha = base * tw;
    ctx.fillStyle = r() > 0.85 ? "#bfe3ff" : "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    if (big) glow(ctx, x, y, size * 6 * tw, "rgba(190,225,255,0.35)");
  }
  ctx.globalAlpha = 1;
}

function cloud(ctx: C, cx: number, cy: number, cw: number, alpha: number) {
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.ellipse(cx + (k - 2) * cw * 0.22, cy + (k % 2) * cw * 0.03, cw * 0.22, cw * 0.11, 0, 0, TAU);
    ctx.fill();
  }
}

type Draw = (ctx: C, W: number, H: number, u: number) => void;
type Live = (ctx: C, W: number, H: number, u: number, k: Clock) => void;
type Scene = { base: Draw; live?: Live; top?: Draw };

const SCENE: Record<SceneId, Scene> = {
  /* ------------------------------------------------------------ space */
  space: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#05060f", "#0b0f2a", "#120a24"]));
      const D = Math.hypot(W, H);
      glow(ctx, W * 0.2, H * 0.3, D * 0.45, "rgba(120,60,220,0.45)");
      glow(ctx, W * 0.8, H * 0.75, D * 0.4, "rgba(20,160,200,0.38)");
      glow(ctx, W * 0.55, H * 0.15, D * 0.25, "rgba(230,70,160,0.25)");
    },
    live(ctx, W, H, u, k) {
      stars(ctx, W, H, u, 7, 1800, k);
      // a shooting star crossing once per loop
      const f = k.frac(6);
      if (f < 0.25) {
        const q = f / 0.25;
        const x = W * (0.1 + q * 0.6), y = H * (0.08 + q * 0.3);
        const g = ctx.createLinearGradient(x, y, x - W * 0.12, y - H * 0.06);
        g.addColorStop(0, `rgba(255,255,255,${0.9 * Math.sin(q * Math.PI)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6 * u;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - W * 0.12, y - H * 0.06);
        ctx.stroke();
      }
    },
    top(ctx, W, H) {
      const px = W * 0.86, py = H * 0.86, pr = Math.min(W, H) * 0.2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.35);
      ctx.strokeStyle = "rgba(255,200,150,0.35)";
      ctx.lineWidth = pr * 0.08;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.8, pr * 0.45, 0, Math.PI, TAU);
      ctx.stroke();
      ctx.fillStyle = linear(ctx, -pr, -pr, pr, pr, ["#ff9e6b", "#b4447a", "#3a1a55"]);
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.8, pr * 0.45, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    },
  },

  /* ------------------------------------------------------------ warp */
  warp: {
    base(ctx, W, H) {
      fill(ctx, W, H, "#03040c");
      glow(ctx, W / 2, H / 2, Math.hypot(W, H) * 0.5, "rgba(60,90,255,0.35)");
    },
    live(ctx, W, H, u, k) {
      const r = rng(11);
      const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) * 0.55;
      ctx.lineCap = "round";
      for (let i = 0; i < 360; i++) {
        const a = r() * TAU;
        const f = k.frac(1.6 + r() * 1.6, r()); // 0 → 1 travel outwards
        const d0 = Math.pow(f, 2) * R;
        const len = (0.04 + f * 0.3) * R;
        const col = r() > 0.7 ? "160,200,255" : r() > 0.5 ? "190,150,255" : "255,255,255";
        ctx.strokeStyle = `rgba(${col},${Math.min(1, f * 1.6) * (0.5 + r() * 0.5)})`;
        ctx.lineWidth = (0.5 + f * 2) * u;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0);
        ctx.lineTo(cx + Math.cos(a) * (d0 + len), cy + Math.sin(a) * (d0 + len));
        ctx.stroke();
      }
      glow(ctx, cx, cy, Math.hypot(W, H) * (0.07 + 0.01 * k.wave(1.2)), "rgba(220,235,255,0.7)");
    },
  },

  /* ------------------------------------------------------------ galaxy */
  galaxy: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#04030a", "#0d0820", "#05040c"]));
      const r = rng(5);
      for (let i = 0; i < (W * H) / 2600; i++) {
        ctx.globalAlpha = 0.2 + r() * 0.5;
        ctx.fillStyle = "#fff";
        ctx.fillRect(r() * W, r() * H, 0.9 * u, 0.9 * u);
      }
      ctx.globalAlpha = 1;
    },
    live(ctx, W, H, u, k) {
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.62;
      const rot = k.frac(16) * Math.PI; // two arms: half a turn maps onto itself
      const r = rng(19);
      glow(ctx, cx, cy, R * 0.9, "rgba(120,80,255,0.22)");
      for (let i = 0; i < 900; i++) {
        const arm = i % 2;
        const t = Math.pow(r(), 0.7);
        const a = t * 4.2 + arm * Math.PI + (r() - 0.5) * 0.55 + rot;
        const d = t * R + (r() - 0.5) * 14 * u;
        const x = cx + Math.cos(a) * d * 1.25, y = cy + Math.sin(a) * d * 0.55;
        ctx.globalAlpha = (1 - t) * 0.8 + 0.15;
        ctx.fillStyle = t < 0.3 ? "#ffe9c2" : r() > 0.5 ? "#9fc2ff" : "#d6a8ff";
        ctx.beginPath();
        ctx.arc(x, y, (0.5 + r() * 1.3) * u, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      glow(ctx, cx, cy, R * 0.22, "rgba(255,230,190,0.85)");
    },
  },

  /* ------------------------------------------------------------ neon city */
  city: {
    base(ctx, W, H) {
      const horizon = H * 0.68;
      ctx.fillStyle = linear(ctx, 0, 0, 0, horizon, ["#120634", "#4a0f6b", "#d6336c", "#ff9a3c"]);
      ctx.fillRect(0, 0, W, horizon);
      const sr = Math.min(W, H) * 0.24, sx = W / 2, sy = horizon - sr * 0.15;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.clip();
      ctx.fillStyle = linear(ctx, 0, sy - sr, 0, sy + sr, ["#ffe66d", "#ff7a59", "#ff3d8b"]);
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      ctx.fillStyle = "#4a0f6b";
      for (let i = 0; i < 6; i++) ctx.fillRect(sx - sr, sy + sr * (0.1 + i * 0.16), sr * 2, sr * (0.03 + i * 0.012));
      ctx.restore();
      const r = rng(23);
      let x = -10;
      while (x < W) {
        const bw = (0.04 + r() * 0.07) * W, bh = (0.35 + r() * 0.65) * 0.32 * H;
        ctx.fillStyle = "#2a0a4a";
        ctx.fillRect(x, horizon - bh, bw + 1, bh);
        x += bw;
      }
      ctx.fillStyle = linear(ctx, 0, horizon, 0, H, ["#1a0533", "#07020f"]);
      ctx.fillRect(0, horizon, W, H - horizon);
    },
    live(ctx, W, H, u, k) {
      const horizon = H * 0.68;
      stars(ctx, W, H, u, 29, 6000, k, horizon * 0.45);
      // front skyline with flickering windows
      const r = rng(37);
      let x = -10;
      while (x < W) {
        const bw = (0.04 + r() * 0.07) * W, bh = (0.35 + r() * 0.65) * 0.22 * H;
        ctx.fillStyle = "#14062a";
        ctx.fillRect(x, horizon - bh, bw + 1, bh);
        for (let wy = horizon - bh + 8 * u; wy < horizon - 6 * u; wy += 9 * u)
          for (let wx = x + 5 * u; wx < x + bw - 6 * u; wx += 8 * u) {
            const lit = r() > 0.62, cyan = r() > 0.5, period = 2 + r() * 6, off = r();
            if (lit && k.wave(period, off) > -0.85) {
              ctx.fillStyle = cyan ? "rgba(90,230,255,0.8)" : "rgba(255,120,220,0.75)";
              ctx.fillRect(wx, wy, 3 * u, 4 * u);
            }
          }
        x += bw;
      }
      // grid rushing toward you
      ctx.strokeStyle = "rgba(255,70,200,0.6)";
      ctx.lineWidth = 1.2 * u;
      for (let i = -14; i <= 14; i++) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + i * W * 0.02, horizon);
        ctx.lineTo(W / 2 + i * W * 0.16, H);
        ctx.stroke();
      }
      const f = k.frac(1.4);
      for (let i = 0; i < 10; i++) {
        const y = horizon + (H - horizon) * Math.pow((i + f) / 10, 1.8);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,120,220,0.9)";
      ctx.fillRect(0, horizon - u, W, 2 * u);
    },
  },

  /* ------------------------------------------------------------ circuit */
  circuit: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#04140f", "#062a1f", "#031009"]));
      ctx.strokeStyle = "rgba(62,230,138,0.18)";
      ctx.lineWidth = 2 * u;
      ctx.lineJoin = "round";
      for (const path of circuitPaths(W, H, u)) {
        ctx.beginPath();
        path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        const [ex, ey] = path[path.length - 1];
        ctx.fillStyle = "rgba(62,230,138,0.35)";
        ctx.beginPath();
        ctx.arc(ex, ey, 3 * u, 0, TAU);
        ctx.fill();
      }
      const r = rng(3);
      for (let i = 0; i < 5; i++) {
        const cw = (40 + r() * 50) * u, ch = (24 + r() * 30) * u, x = r() * (W - cw), y = r() * (H - ch);
        ctx.fillStyle = "#0a1f17";
        ctx.strokeStyle = "rgba(62,230,138,0.3)";
        ctx.lineWidth = u;
        ctx.fillRect(x, y, cw, ch);
        ctx.strokeRect(x, y, cw, ch);
      }
    },
    live(ctx, W, H, u, k) {
      const r = rng(41);
      for (const path of circuitPaths(W, H, u)) {
        const lens: number[] = [];
        let total = 0;
        for (let i = 1; i < path.length; i++) {
          const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
          lens.push(l);
          total += l;
        }
        let d = k.frac(2 + r() * 3, r()) * total;
        let i = 0;
        while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
        const q = lens[i] ? d / lens[i] : 0;
        const x = path[i][0] + (path[i + 1][0] - path[i][0]) * q;
        const y = path[i][1] + (path[i + 1][1] - path[i][1]) * q;
        glow(ctx, x, y, 14 * u, "rgba(120,255,190,0.55)");
        ctx.fillStyle = "#d9ffe9";
        ctx.beginPath();
        ctx.arc(x, y, 1.8 * u, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ------------------------------------------------------------ pixel hills */
  pixel: {
    base(ctx, W, H) {
      const px = Math.max(4, Math.round(Math.min(W, H) / 90));
      const bands = ["#1b1a4a", "#2b2a6b", "#3d3c8c", "#5a4fa8", "#8a5ab8", "#c46aa8"];
      const bh = Math.ceil((H * 0.7) / bands.length / px) * px;
      ctx.fillStyle = bands[bands.length - 1];
      ctx.fillRect(0, 0, W, H);
      bands.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * bh, W, bh + 1);
      });
      ctx.fillStyle = "#ffe9a8";
      const mx = Math.round((W * 0.78) / px) * px, my = Math.round((H * 0.18) / px) * px, mr = 4;
      for (let y = -mr; y <= mr; y++)
        for (let x = -mr; x <= mr; x++) if (x * x + y * y <= mr * mr) ctx.fillRect(mx + x * px, my + y * px, px, px);
    },
    live(ctx, W, H, _u, k) {
      const px = Math.max(4, Math.round(Math.min(W, H) / 90));
      const r = rng(13);
      for (let i = 0; i < (W * H) / 9000; i++) {
        const x = Math.round((r() * W) / px) * px, y = Math.round((r() * H * 0.5) / px) * px;
        const yellow = r() > 0.7, period = 1.5 + r() * 3, off = r();
        if (k.wave(period, off) > -0.3) {
          ctx.fillStyle = yellow ? "#ffe9a8" : "#ffffff";
          ctx.fillRect(x, y, px, px);
        }
      }
      for (let c = 0; c < 4; c++) {
        const cw = Math.round(8 + r() * 8) * px;
        const x0 = Math.round((k.frac(14 + c * 4, r()) * (W + cw) - cw) / px) * px;
        const y0 = Math.round((H * (0.12 + r() * 0.3)) / px) * px;
        ctx.fillStyle = "rgba(255,220,240,0.55)";
        ctx.fillRect(x0, y0, cw, px * 2);
        ctx.fillRect(x0 + px * 2, y0 - px, cw - px * 4, px);
      }
    },
    top(ctx, W, H) {
      const px = Math.max(4, Math.round(Math.min(W, H) / 90));
      const hills = [
        { col: "#2a6b5a", base: 0.68, amp: 0.1, f: 2.2 },
        { col: "#1f4f45", base: 0.78, amp: 0.08, f: 3.1 },
        { col: "#143831", base: 0.88, amp: 0.06, f: 4.3 },
      ];
      for (const h of hills) {
        ctx.fillStyle = h.col;
        for (let x = 0; x < W; x += px) {
          const y = Math.round((H * (h.base - h.amp * (0.5 + 0.5 * Math.sin((x / W) * h.f * Math.PI + h.f)))) / px) * px;
          ctx.fillRect(x, y, px + 0.6, H - y); // slight overlap: no seams between columns
        }
      }
    },
  },

  /* ------------------------------------------------------------ sakura */
  sakura: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#7fb4ff", "#b9c8ff", "#ffd1e3", "#ffe8d6"]));
      glow(ctx, W * 0.8, H * 0.2, Math.min(W, H) * 0.5, "rgba(255,255,240,0.65)");
    },
    live(ctx, W, H, u, k) {
      const r = rng(31);
      for (let i = 0; i < 8; i++) {
        const cw = (0.12 + r() * 0.2) * W;
        const cx = k.frac(30 + r() * 20, r()) * (W + cw * 2) - cw;
        cloud(ctx, cx, H * (0.15 + r() * 0.6), cw, 0.35 + r() * 0.3);
      }
      const n = Math.round((W * H) / 9000);
      for (let i = 0; i < n; i++) {
        const x0 = r() * W, s = (3 + r() * 5) * u, period = 4 + r() * 4, off = r();
        const alpha = 0.55 + r() * 0.45, pink = r() > 0.5;
        const f = k.frac(period, off);
        const y = f * (H + 40 * u) - 20 * u;
        const x = x0 + Math.sin(TAU * (f * 2 + off)) * 20 * u;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(TAU * k.frac(period / 2, off));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pink ? "#ffc2d9" : "#ff9cc2";
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.55, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
    top(ctx, W, H, u) {
      const r = rng(32);
      ctx.strokeStyle = "#5a3a4a";
      ctx.lineCap = "round";
      const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        for (let j = 0; j < 6; j++) {
          const t = r();
          ctx.fillStyle = r() > 0.5 ? "#ffb3cf" : "#ff8fb8";
          ctx.beginPath();
          ctx.arc(x + (x2 - x) * t + (r() - 0.5) * 18 * u, y + (y2 - y) * t + (r() - 0.5) * 18 * u, (4 + r() * 4) * u, 0, TAU);
          ctx.fill();
        }
        if (depth > 0) {
          branch(x2, y2, a - 0.4 - r() * 0.3, len * 0.7, w * 0.65, depth - 1);
          branch(x2, y2, a + 0.3 + r() * 0.3, len * 0.6, w * 0.6, depth - 1);
        }
      };
      branch(-10, H * 0.05, 0.35, Math.min(W, H) * 0.28, 9 * u, 3);
    },
  },

  /* ------------------------------------------------------------ sunset sea */
  sea: {
    base(ctx, W, H) {
      const hz = H * 0.58;
      ctx.fillStyle = linear(ctx, 0, 0, 0, hz, ["#2b1a5a", "#a2398a", "#ff7a59", "#ffc46b"]);
      ctx.fillRect(0, 0, W, hz);
      const sr = Math.min(W, H) * 0.16;
      glow(ctx, W * 0.5, hz, sr * 4, "rgba(255,200,120,0.55)");
      ctx.fillStyle = "#ffe0a0";
      ctx.beginPath();
      ctx.arc(W * 0.5, hz, sr, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = linear(ctx, 0, hz, 0, H, ["#7a2f6e", "#2a1650", "#0d0a24"]);
      ctx.fillRect(0, hz, W, H - hz);
    },
    live(ctx, W, H, u, k) {
      const hz = H * 0.58;
      const r = rng(17);
      for (let i = 0; i < 160; i++) {
        const t = Math.pow(r(), 1.4);
        const y = hz + t * (H - hz);
        const spread = (0.04 + t * 0.22) * W;
        const x = W / 2 + (r() - 0.5) * spread * 2;
        const a = Math.max(0, k.wave(0.8 + r() * 1.2, r())) * (1 - t * 0.6);
        ctx.fillStyle = `rgba(255,220,150,${a})`;
        ctx.fillRect(x, y, (4 + t * 16) * u, (1 + t * 1.5) * u);
      }
      ctx.strokeStyle = "rgba(255,170,200,0.22)";
      ctx.lineWidth = 1.2 * u;
      const f0 = k.frac(3);
      for (let j = 0; j < 9; j++) {
        const f = (j + f0) / 9;
        const y = hz + Math.pow(f, 1.6) * (H - hz);
        ctx.beginPath();
        for (let x = 0; x <= W; x += W / 40) {
          const yy = y + Math.sin((x / W) * 12 + j * 1.7 + TAU * f0) * (1 + f * 4) * u;
          if (x) ctx.lineTo(x, yy);
          else ctx.moveTo(x, yy);
        }
        ctx.stroke();
      }
    },
  },

  /* ------------------------------------------------------------ desert dunes */
  dunes: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#ff9e5e", "#ffc77d", "#ffe3a8"]));
      glow(ctx, W * 0.72, H * 0.32, Math.min(W, H) * 0.5, "rgba(255,250,220,0.8)");
      ctx.fillStyle = "#fff6d8";
      ctx.beginPath();
      ctx.arc(W * 0.72, H * 0.32, Math.min(W, H) * 0.08, 0, TAU);
      ctx.fill();
    },
    live(ctx, W, H, u, k) {
      const r = rng(9);
      for (let i = 0; i < 4; i++) {
        const cw = (0.15 + r() * 0.15) * W;
        cloud(ctx, k.frac(40 + i * 8, r()) * (W + cw * 2) - cw, H * (0.12 + r() * 0.2), cw, 0.25);
      }
      ctx.fillStyle = "rgba(160,90,40,0.45)";
      for (let i = 0; i < (W * H) / 5000; i++) {
        const y = H * (0.55 + r() * 0.45), period = 1.5 + r() * 2, off = r();
        const f = k.frac(period, off);
        ctx.fillRect(f * (W + 40) - 20, y + Math.sin(TAU * f) * 3 * u, 2.2 * u, 0.9 * u);
      }
    },
    top(ctx, W, H) {
      const dunes = [
        { c0: "#f2a35e", c1: "#d9783f", base: 0.62, amp: 0.08, f: 1.4, ph: 0.2 },
        { c0: "#e58a48", c1: "#b85a2c", base: 0.75, amp: 0.09, f: 1.1, ph: 2 },
        { c0: "#c96a35", c1: "#8e4120", base: 0.88, amp: 0.07, f: 1.7, ph: 4 },
      ];
      for (const d of dunes) {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += W / 60) ctx.lineTo(x, H * (d.base - d.amp * Math.sin((x / W) * d.f * Math.PI + d.ph)));
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = linear(ctx, 0, H * (d.base - d.amp), W * 0.3, H, [d.c0, d.c1]);
        ctx.fill();
      }
    },
  },

  /* ------------------------------------------------------------ night peaks */
  peaks: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#050816", "#0c1a3a", "#1d3b5c"]));
      const mr = Math.min(W, H) * 0.07;
      glow(ctx, W * 0.78, H * 0.2, mr * 4, "rgba(230,240,255,0.35)");
      ctx.fillStyle = "#f2f5ff";
      ctx.beginPath();
      ctx.arc(W * 0.78, H * 0.2, mr, 0, TAU);
      ctx.fill();
    },
    live(ctx, W, H, u, k) {
      stars(ctx, W, H, u, 43, 2400, k, H * 0.7);
      for (let j = 0; j < 3; j++) {
        const base = H * (0.22 + j * 0.08);
        const sh = TAU * k.frac(8, j / 3);
        ctx.beginPath();
        ctx.moveTo(0, base);
        for (let x = 0; x <= W; x += W / 30) ctx.lineTo(x, base + Math.sin((x / W) * 6 + j + sh) * H * 0.05);
        ctx.lineTo(W, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, base - H * 0.2, 0, base + H * 0.05);
        const a = 0.2 + 0.08 * k.wave(5, j / 3);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, j === 1 ? `rgba(160,90,255,${a})` : `rgba(60,240,170,${a})`);
        ctx.fillStyle = g;
        ctx.fill();
      }
    },
    top(ctx, W, H) {
      const r = rng(44);
      ["#1b2c4f", "#122039", "#0a1426"].forEach((col, j) => {
        const base = H * (0.62 + j * 0.12);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(0, base);
        let x = 0;
        while (x < W) {
          const w = (0.08 + r() * 0.14) * W;
          ctx.lineTo(x + w / 2, base - (0.08 + r() * 0.18) * H * (1 - j * 0.25));
          ctx.lineTo(x + w, base - r() * H * 0.04);
          x += w;
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      });
    },
  },

  /* ------------------------------------------------------------ fireflies */
  forest: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#071a1f", "#0d2b2a", "#153a2c"]));
      glow(ctx, W * 0.5, H * 0.35, Math.min(W, H) * 0.6, "rgba(120,200,160,0.18)");
      const r = rng(51);
      ctx.fillStyle = "#0f2a28";
      for (let x = -20; x < W; x += (20 + r() * 30) * Math.max(1, W / 900)) {
        const h = H * (0.35 + r() * 0.3), w = Math.min(W, H) * (0.05 + r() * 0.04);
        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.lineTo(x + w / 2, H - h);
        ctx.lineTo(x + w, H);
        ctx.fill();
      }
    },
    live(ctx, W, H, u, k) {
      const r = rng(53);
      for (let i = 0; i < Math.max(24, (W * H) / 9000); i++) {
        const cx = r() * W, cy = H * (0.25 + r() * 0.7), rx = (20 + r() * 50) * u, ry = (10 + r() * 30) * u;
        const period = 5 + r() * 6, off = r(), bp = 1.5 + r() * 2, boff = r();
        const a = TAU * k.frac(period, off);
        const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a * 2) * ry;
        const on = 0.35 + 0.65 * Math.max(0, k.wave(bp, boff));
        glow(ctx, x, y, 12 * u * on, `rgba(220,255,120,${0.55 * on})`);
        ctx.fillStyle = `rgba(250,255,190,${on})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.6 * u, 0, TAU);
        ctx.fill();
      }
    },
    top(ctx, W, H) {
      const r = rng(55);
      ctx.fillStyle = "#04100f";
      for (let x = -30; x < W; x += (60 + r() * 90) * Math.max(1, W / 900)) {
        const h = H * (0.55 + r() * 0.4), w = Math.min(W, H) * (0.1 + r() * 0.06);
        for (let t = 0; t < 4; t++) {
          const y = H - h + (t * h) / 5, tw = w * (0.4 + t * 0.25);
          ctx.beginPath();
          ctx.moveTo(x + w / 2, y);
          ctx.lineTo(x + w / 2 - tw / 2, y + h / 3.5);
          ctx.lineTo(x + w / 2 + tw / 2, y + h / 3.5);
          ctx.fill();
        }
        ctx.fillRect(x + w / 2 - w * 0.06, H - h * 0.2, w * 0.12, h * 0.2);
      }
    },
  },

  /* ------------------------------------------------------------ comic burst */
  comic: {
    base(ctx, W, H) {
      fill(ctx, W, H, "#ffd23f");
    },
    live(ctx, W, H, _u, k) {
      const cx = W * 0.5, cy = H * 0.5, D = Math.hypot(W, H);
      const n = 28;
      const rot = k.frac(10) * ((2 * TAU) / n); // one ray pair per loop → seamless
      ctx.fillStyle = "#ff5a36";
      for (let i = 0; i < n; i += 2) {
        const a0 = (i / n) * TAU + rot, a1 = ((i + 1) / n) * TAU + rot;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * D, cy + Math.sin(a0) * D);
        ctx.lineTo(cx + Math.cos(a1) * D, cy + Math.sin(a1) * D);
        ctx.closePath();
        ctx.fill();
      }
      glow(ctx, cx, cy, D * (0.28 + 0.03 * k.wave(1.2)), "rgba(255,250,220,0.75)");
    },
    top(ctx, W, H, u) {
      const cx = W * 0.5, cy = H * 0.5, D = Math.hypot(W, H);
      const step = 14 * u;
      ctx.fillStyle = "rgba(120,10,40,0.35)";
      for (let y = 0; y < H + step; y += step)
        for (let x = (Math.round(y / step) % 2) * step * 0.5; x < W + step; x += step) {
          const rad = Math.max(0, Math.hypot(x - cx, y - cy) / (D * 0.5) - 0.35) * step * 0.6;
          if (rad > 0.3) {
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, TAU);
            ctx.fill();
          }
        }
    },
  },
  /* ------------------------------------------------------------ thunderstorm */
  storm: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#06070d", "#151a2b", "#232a3f", "#0b0d16"]));
    },
    live(ctx, W, H, u, k) {
      const r = rng(61);
      // rolling cloud banks
      for (let i = 0; i < 14; i++) {
        const cw = (0.25 + r() * 0.3) * W, y = H * (r() * 0.5), shade = 30 + Math.floor(r() * 25);
        const x = k.frac(24 + r() * 16, r()) * (W + cw * 2) - cw;
        ctx.fillStyle = `rgba(${shade},${shade + 6},${shade + 22},0.55)`;
        for (let j = 0; j < 5; j++) {
          ctx.beginPath();
          ctx.ellipse(x + (j - 2) * cw * 0.2, y + (j % 2) * cw * 0.04, cw * 0.24, cw * 0.1, 0, 0, TAU);
          ctx.fill();
        }
      }
      // two bolts per loop: a flash, then a fade
      for (let b = 0; b < 3; b++) {
        const f = k.frac(3.5, b * 0.37);
        if (f > 0.16) continue;
        const q = (1 - f / 0.16) * (f < 0.03 || f > 0.06 ? 1 : 0.4); // flicker

        ctx.fillStyle = `rgba(190,210,255,${0.28 * q})`;
        ctx.fillRect(0, 0, W, H);
        const rb = rng(70 + b);
        let x = W * (0.2 + rb() * 0.6), y = 0;
        ctx.strokeStyle = `rgba(230,240,255,${q})`;
        ctx.shadowColor = "rgba(150,180,255,0.9)";
        ctx.shadowBlur = 18 * u;
        ctx.lineWidth = 2.4 * u;
        ctx.beginPath();
        ctx.moveTo(x, y);
        while (y < H * 0.85) {
          x += (rb() - 0.5) * 60 * u;
          y += (20 + rb() * 40) * u;
          ctx.lineTo(x, y);
          if (rb() > 0.8) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + (rb() - 0.5) * 90 * u, y + 50 * u);
            ctx.moveTo(x, y);
          }
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      // rain
      ctx.strokeStyle = "rgba(170,190,230,0.35)";
      ctx.lineWidth = 1 * u;
      ctx.beginPath();
      for (let i = 0; i < (W * H) / 2500; i++) {
        const x0 = r() * W, period = 0.6 + r() * 0.4, off = r();
        const y = k.frac(period, off) * (H + 40 * u) - 20 * u;
        const x = x0 + y * 0.18;
        ctx.moveTo(x % W, y);
        ctx.lineTo((x % W) + 3 * u, y + 14 * u);
      }
      ctx.stroke();
    },
  },

  /* ------------------------------------------------------------ wormhole */
  wormhole: {
    base(ctx, W, H) {
      fill(ctx, W, H, "#02020a");
      glow(ctx, W * 0.72, H * 0.36, Math.hypot(W, H) * 0.6, "rgba(70,30,140,0.55)");
      glow(ctx, W * 0.2, H * 0.85, Math.hypot(W, H) * 0.35, "rgba(20,120,170,0.25)");
    },
    live(ctx, W, H, u, k) {
      const cx = W * 0.72, cy = H * 0.36, R = Math.hypot(W, H) * 0.75;
      const f0 = k.frac(2.5), twist = TAU * k.frac(20);
      ctx.lineCap = "round";
      for (let i = 0; i < 16; i++) {
        const f = (i + f0) / 16;
        const rad = Math.pow(f, 2.2) * R;
        const a = Math.min(1, f * 2.5);
        const hue = 290 - f * 110; // magenta in the middle → cyan at the edge
        const rot = twist + f * 0.9;
        // soft wide glow, then a bright thin core
        ctx.strokeStyle = `hsla(${hue}, 95%, 60%, ${0.18 * a})`;
        ctx.lineWidth = (4 + f * 22) * u;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * 0.58, rot, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = `hsla(${hue}, 100%, 75%, ${0.85 * a})`;
        ctx.lineWidth = (0.8 + f * 2.6) * u;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * 0.58, rot, 0, TAU);
        ctx.stroke();
      }
      const r = rng(83);
      for (let i = 0; i < 300; i++) {
        const a0 = r() * TAU, period = 1.5 + r() * 2, off = r(), cyan = r() > 0.5;
        const f = k.frac(period, off);
        const a = a0 + f * 1.8 + twist * 0.2;
        const d = Math.pow(f, 2) * R;
        ctx.globalAlpha = Math.min(1, f * 2.5);
        ctx.fillStyle = cyan ? "#9be8ff" : "#f0a8ff";
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.58, (0.5 + f * 2.4) * u, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const m = Math.min(W, H);
      glow(ctx, cx, cy, m * (0.22 + 0.02 * k.wave(1.25)), "rgba(255,160,255,0.55)");
      glow(ctx, cx, cy, m * 0.08, "rgba(255,255,255,0.95)");
    },
  },

  /* ------------------------------------------------------------ meteor shower */
  meteors: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#0a0618", "#2a0f3a", "#7a2a3a", "#e0703a"]));
    },
    live(ctx, W, H, u, k) {
      stars(ctx, W, H, u, 91, 3000, k, H * 0.6);
      const r = rng(93);
      for (let i = 0; i < 14; i++) {
        const period = 2.5 + r() * 3, off = r();
        const sx = W * (0.1 + r() * 1.1), sy = -H * 0.1 - r() * H * 0.2;
        const len = (0.12 + r() * 0.15) * Math.hypot(W, H), size = (1.5 + r() * 2.5) * u;
        const f = k.frac(period, off);
        if (f > 0.55) continue; // rest between passes
        const q = f / 0.55;
        const x = sx - q * W * 0.9, y = sy + q * H * 1.2;
        const dx = W * 0.9, dy = H * 1.2, dl = Math.hypot(dx, dy);
        const tx = x + (dx / dl) * len, ty = y - (dy / dl) * len;
        const g = ctx.createLinearGradient(x, y, tx, ty);
        g.addColorStop(0, "rgba(255,240,200,1)");
        g.addColorStop(0.2, "rgba(255,150,70,0.8)");
        g.addColorStop(1, "rgba(255,80,40,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = size * 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        glow(ctx, x, y, size * 7, "rgba(255,200,120,0.7)");
      }
    },
    top(ctx, W, H) {
      // dark ridge line
      const r = rng(95);
      ctx.fillStyle = "#0c0510";
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += W / 40) ctx.lineTo(x, H * (0.86 - r() * 0.05 - 0.04 * Math.sin((x / W) * 5)));
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
    },
  },

  /* ------------------------------------------------------------ ember storm */
  embers: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#0b0606", "#1f0c08", "#4a1a0c", "#8a2e10"]));
      glow(ctx, W * 0.5, H * 1.05, Math.hypot(W, H) * 0.55, "rgba(255,90,30,0.45)");
    },
    live(ctx, W, H, u, k) {
      const r = rng(101);
      // drifting smoke
      for (let i = 0; i < 10; i++) {
        const cw = (0.3 + r() * 0.3) * W, y = H * (0.1 + r() * 0.6);
        const x = k.frac(20 + r() * 14, r()) * (W + cw * 2) - cw;
        ctx.fillStyle = `rgba(40,25,25,${0.25 + r() * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(x, y, cw * 0.5, cw * 0.12, 0, 0, TAU);
        ctx.fill();
      }
      // rising embers that sway and fade
      for (let i = 0; i < Math.max(90, (W * H) / 2200); i++) {
        const x0 = r() * W, period = 2.5 + r() * 3.5, off = r(), sz = (1.2 + r() * 2.8) * u, hot = r() > 0.55;
        const f = k.frac(period, off);
        const y = H * 1.05 - f * H * 1.15;
        const x = x0 + Math.sin(TAU * (f * 1.5 + off)) * 18 * u;
        const a = Math.sin(f * Math.PI);
        glow(ctx, x, y, sz * 7, `rgba(255,120,40,${0.55 * a})`);
        ctx.fillStyle = hot ? `rgba(255,230,160,${a})` : `rgba(255,140,60,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, sz, 0, TAU);
        ctx.fill();
      }
    },
  },

};

/** Fixed trace layout for the circuit scene (same every call for a given size). */
const pathCache = new Map<string, [number, number][][]>();
function circuitPaths(W: number, H: number, u: number) {
  const key = `${W}x${H}`;
  const hit = pathCache.get(key);
  if (hit) return hit;
  const r = rng(77);
  const g = 28 * u;
  const out: [number, number][][] = [];
  for (let i = 0; i < Math.round((W * H) / 14000) + 8; i++) {
    let x = Math.round((r() * W) / g) * g, y = Math.round((r() * H) / g) * g;
    const pts: [number, number][] = [[x, y]];
    let dir = Math.floor(r() * 4);
    const segs = 3 + Math.floor(r() * 4);
    for (let s = 0; s < segs; s++) {
      const len = (1 + Math.floor(r() * 4)) * g;
      if (dir === 0) x += len;
      else if (dir === 1) y += len;
      else if (dir === 2) x -= len;
      else y -= len;
      pts.push([x, y]);
      dir = (dir + (r() > 0.5 ? 1 : 3)) % 4;
    }
    out.push(pts);
  }
  if (pathCache.size > 8) pathCache.delete(pathCache.keys().next().value!);
  pathCache.set(key, out);
  return out;
}

/* ---------------------------------------------------------------- caching + public API */

const layers = new Map<string, HTMLCanvasElement>();
const urls = new Map<string, string>();

const unit = (W: number, H: number) => Math.max(0.6, Math.min(W, H) / 600);
const norm = (W: number, H: number, k: number) =>
  [Math.max(1, Math.round(W)), Math.max(1, Math.round(H)), Math.min(4, Math.max(0.25, Math.round(k * 100) / 100))] as const;

function layer(id: SceneId, which: "base" | "top" | "still", W: number, H: number, k: number) {
  const key = `${id}:${which}:${W}x${H}@${k}`;
  let c = layers.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = Math.round(W * k);
  c.height = Math.round(H * k);
  const ctx = c.getContext("2d")!;
  ctx.scale(k, k);
  const u = unit(W, H);
  const sc = SCENE[id] ?? SCENE.space;
  if (which === "base") sc.base(ctx, W, H, u);
  else if (which === "top") sc.top?.(ctx, W, H, u);
  else {
    sc.base(ctx, W, H, u);
    sc.live?.(ctx, W, H, u, clock(0, 8));
    sc.top?.(ctx, W, H, u);
  }
  if (layers.size > 24) layers.delete(layers.keys().next().value!);
  layers.set(key, c);
  return c;
}

/**
 * Paint a scene filling 0,0 → W,H on ctx (in layout units).
 * `time` (seconds) makes it move; leave it out for the still picture.
 * `loop` is the length the motion repeats over (the animation length in Animate mode).
 */
export function paintScene(ctx: C, id: SceneId, W0: number, H0: number, opts: { time?: number; loop?: number } = {}) {
  const m = ctx.getTransform();
  const [W, H, k] = norm(W0, H0, Math.hypot(m.a, m.b) || 1);
  const sc = SCENE[id] ?? SCENE.space;
  if (opts.time === undefined || !sc.live) {
    ctx.drawImage(layer(id, "still", W, H, k), 0, 0, W, H);
    return;
  }
  const loop = Math.max(1, opts.loop ?? 8);
  const p = (((opts.time % loop) + loop) % loop) / loop;
  ctx.drawImage(layer(id, "base", W, H, k), 0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  sc.live(ctx, W, H, unit(W, H), clock(p, loop));
  ctx.restore();
  if (sc.top) ctx.drawImage(layer(id, "top", W, H, k), 0, 0, W, H);
}

/** The still scene as a PNG data URL (SVG export, small previews). */
export function sceneDataUrl(id: SceneId, W0: number, H0: number, k0 = 1): string {
  const [W, H, k] = norm(W0, H0, k0);
  const key = `${id}:${W}x${H}@${k}`;
  let url = urls.get(key);
  if (!url) {
    url = layer(id, "still", W, H, k).toDataURL("image/png");
    if (urls.size > 24) urls.delete(urls.keys().next().value!);
    urls.set(key, url);
  }
  return url;
}
