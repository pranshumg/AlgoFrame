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
  | "planes"
  | "snowfall"
  | "bubbles"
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
  | "embers"
  | "rooftop"
  | "neonrain"
  | "cometsky"
  | "dusktrain"
  | "lanterns"
  | "aura"
  | "aurora"
  | "blackhole"
  | "outrun"
  | "abyss"
  | "coderain"
  | "holo"
  | "graph"
  | "chrome"
  | "volcano"
  | "planetrise"
  | "arcade"
  | "prism";

export const SCENES: { id: SceneId; label: string }[] = [
  { id: "space", label: "Deep space" },
  { id: "warp", label: "Warp speed" },
  { id: "galaxy", label: "Galaxy" },
  { id: "blackhole", label: "Event horizon" },
  { id: "planetrise", label: "Planet rise" },
  { id: "city", label: "City lights" },
  { id: "outrun", label: "Synthwave" },
  { id: "circuit", label: "Circuit" },
  { id: "coderain", label: "Code rain" },
  { id: "graph", label: "Graph network" },
  { id: "pixel", label: "Pixel hills" },
  { id: "arcade", label: "Retro arcade" },
  { id: "sakura", label: "Sakura sky" },
  { id: "planes", label: "Paper planes" },
  { id: "snowfall", label: "Snowfall" },
  { id: "bubbles", label: "Bubbles" },
  { id: "sea", label: "Ocean breeze" },
  { id: "abyss", label: "Deep sea" },
  { id: "dunes", label: "Desert dunes" },
  { id: "peaks", label: "Night peaks" },
  { id: "aurora", label: "Aurora" },
  { id: "volcano", label: "Volcano night" },
  { id: "forest", label: "Fireflies" },
  { id: "comic", label: "Comic burst" },
  { id: "storm", label: "Thunderstorm" },
  { id: "wormhole", label: "Wormhole" },
  { id: "embers", label: "Campfire" },
  { id: "rooftop", label: "Sakura rooftop" },
  { id: "neonrain", label: "Neon rain" },
  { id: "cometsky", label: "Comet sky" },
  { id: "dusktrain", label: "Dusk train" },
  { id: "lanterns", label: "Lantern festival" },
  { id: "aura", label: "Power aura" },
  { id: "holo", label: "Holo silk" },
  { id: "chrome", label: "Liquid metal" },
  { id: "prism", label: "Crystal prism" },
];

export const isScene = (id: unknown): id is SceneId => SCENES.some((s) => s.id === id);

/** Scenes that were retired, and what old share links and presets should use instead. */
export const RETIRED_SCENES: Record<string, SceneId> = { meteors: "cometsky" };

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

/** Like glow, but fades to its own colour instead of transparent black, so it stays clean on light backgrounds. */
function softGlow(ctx: C, x: number, y: number, r: number, color: string) {
  if (r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.replace(/,\s*[\d.]+\)$/, ",0)"));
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
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#020309", "#060a1e", "#0b0620"]));
      // faint star dust everywhere
      starDust(ctx, W, H, u, 71, 900);
      // two nebulae: a magenta-violet one and a teal one, cut by dark dust
      nebula(ctx, W, H, u, { seed: 72, from: [-0.1, 0.75], via: [0.45, 0.2], to: [1.1, 0.45], width: 0.32, cols: ["255,70,170", "150,70,255", "70,120,255"] });
      nebula(ctx, W, H, u, { seed: 73, from: [0.55, 1.1], via: [0.85, 0.6], to: [1.15, 0.1], width: 0.22, cols: ["40,220,210", "60,140,255", "120,90,255"] });
      // a few bright stars with spikes
      const r = rng(74);
      for (let i = 0; i < 7; i++) brightStar(ctx, r() * W, r() * H, (2 + r() * 4) * u, r() > 0.5 ? "190,220,255" : "255,220,200");
    },
    live(ctx, W, H, u, k) {
      stars(ctx, W, H, u, 7, 2600, k);
      // a shooting star once per loop
      const f = k.frac(6);
      if (f < 0.22) {
        const q = f / 0.22;
        const x = W * (0.12 + q * 0.55), y = H * (0.1 + q * 0.28);
        const tail = Math.min(W, H) * 0.22;
        const g = ctx.createLinearGradient(x, y, x - tail, y - tail * 0.5);
        g.addColorStop(0, `rgba(255,255,255,${0.95 * Math.sin(q * Math.PI)})`);
        g.addColorStop(1, "rgba(160,200,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 2 * u;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - tail, y - tail * 0.5);
        ctx.stroke();
        glow(ctx, x, y, 10 * u, `rgba(220,235,255,${0.8 * Math.sin(q * Math.PI)})`);
      }
    },
    top(ctx, W, H, u) {
      // a ringed planet in the corner, lit from the upper left
      const pr = Math.min(W, H) * 0.22, px = W * 0.88, py = H * 0.86;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.35);
      const ring = (front: boolean) => {
        for (const [a, w, c] of [[1.5, 0.1, "rgba(255,210,170,0.45)"], [1.72, 0.16, "rgba(255,190,150,0.35)"], [1.95, 0.06, "rgba(230,170,140,0.25)"]] as const) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.ellipse(0, 0, pr * (a + w / 2), pr * (a + w / 2) * 0.26, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
          ctx.ellipse(0, 0, pr * (a - w / 2), pr * (a - w / 2) * 0.26, 0, front ? Math.PI : TAU, front ? 0 : Math.PI, true);
          ctx.fill();
        }
      };
      ring(false);
      glow(ctx, 0, 0, pr * 1.5, "rgba(255,120,160,0.22)");
      const g = ctx.createRadialGradient(-pr * 0.45, -pr * 0.45, pr * 0.1, 0, 0, pr);
      g.addColorStop(0, "#ffc39a");
      g.addColorStop(0.45, "#d0567f");
      g.addColorStop(0.85, "#3d1a5c");
      g.addColorStop(1, "#140a26");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.18;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#ffd2b0" : "#5a1f60";
        ctx.fillRect(-pr, -pr + i * pr * 0.33 + pr * 0.05, pr * 2, pr * 0.12);
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(255,190,220,0.55)";
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      ctx.arc(0, 0, pr, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
      ring(true);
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
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#020208", "#070818", "#0a0614"]));
      starDust(ctx, W, H, u, 231, 900);
      stars(ctx, W, H, u, 232, 3000, clock(0, 8));
      const { cx, cy, R } = galaxyGeom(W, H);
      glow(ctx, cx, cy, R * 1.9, "rgba(120,100,255,0.18)");
    },
    live(ctx, W, H, u, k) {
      const { cx, cy, R } = galaxyGeom(W, H);
      const tex = galaxyTexture(R, deviceScale(ctx));
      const T = tex.width / deviceScale(ctx);
      // the spiral is symmetric under a half turn, so turning half a circle per loop is seamless
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(cx, cy);
      ctx.rotate(-0.35);
      ctx.scale(1, 0.5);
      ctx.rotate(Math.PI * k.frac(12));
      ctx.drawImage(tex, -T / 2, -T / 2, T, T);
      ctx.restore();
      const pulse = 0.9 + 0.1 * k.wave(3);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, cx, cy, R * 0.42 * pulse, "rgba(255,220,170,0.55)");
      glow(ctx, cx, cy, R * 0.1, "rgba(255,250,235,0.95)");
      ctx.restore();
      void u;
    },
  },

  /* ------------------------------------------------------------ city lights */
  city: {
    base(ctx, W, H, u) {
      // blue-hour night over the city, warm light pollution at the horizon
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H * 0.8, ["#060a1f", "#0f1640", "#232b63", "#4a3f74", "#8a5a6e"]));
      starDust(ctx, W, H * 0.45, u, 3231, 2200);
      const m = Math.min(W, H), mx = W * 0.14, my = H * 0.17;
      glow(ctx, mx, my, m * 0.25, "rgba(200,215,255,0.25)");
      ctx.fillStyle = "#f1f3ff";
      ctx.beginPath();
      ctx.arc(mx, my, m * 0.04, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#0f1640";
      ctx.beginPath();
      ctx.arc(mx + m * 0.018, my - m * 0.01, m * 0.036, 0, TAU);
      ctx.fill();
      const L = cityLayout(W, H, u);
      for (const [li, layer] of L.layers.entries()) {
        for (const b of layer) {
          const g = ctx.createLinearGradient(0, b.y, 0, L.ground);
          g.addColorStop(0, b.top);
          g.addColorStop(1, b.bottom);
          ctx.fillStyle = g;
          ctx.fillRect(b.x, b.y, b.w, L.ground - b.y);
          if (b.spire) ctx.fillRect(b.x + b.w / 2 - u, b.y - b.spire, 2 * u, b.spire);
          // lit windows
          const r = rng(b.seed);
          const wx = (li === 2 ? 5 : li === 1 ? 4 : 3) * u, wy = wx * 1.5;
          for (let y = b.y + wy; y < L.ground - wy; y += wy * 1.6) {
            for (let x = b.x + wx * 0.8; x < b.x + b.w - wx * 1.2; x += wx * 1.8) {
              const v = r();
              if (v > b.lit) continue;
              ctx.fillStyle = v < b.lit * 0.2 ? `rgba(170,210,255,${0.35 + li * 0.2})` : `rgba(255,${200 + Math.round(r() * 30)},140,${0.35 + li * 0.22})`;
              ctx.fillRect(x, y, wx, wx * 0.9);
            }
          }
        }
        // haze between the layers
        const hz = ctx.createLinearGradient(0, L.ground - H * 0.25, 0, L.ground);
        hz.addColorStop(0, "rgba(120,90,140,0)");
        hz.addColorStop(1, `rgba(120,90,140,${0.28 - li * 0.08})`);
        ctx.fillStyle = hz;
        ctx.fillRect(0, L.ground - H * 0.25, W, H * 0.25);
      }
      // the highway in front
      ctx.fillStyle = "#07080f";
      ctx.fillRect(0, L.ground, W, H - L.ground);
      ctx.fillStyle = "#1a1c2c";
      ctx.fillRect(0, L.road, W, 2 * u);
      ctx.fillRect(0, L.road + L.lane * 2 + 2 * u, W, 2 * u);
      for (let x = 0; x < W; x += 26 * u) ctx.fillRect(x, L.road - 9 * u, 2 * u, 9 * u);
    },
    live(ctx, W, H, u, k) {
      const L = cityLayout(W, H, u);
      // red warning lights on the tallest towers
      for (const t of L.beacons) {
        const on = k.frac(2, t.off) < 0.35;
        if (!on) continue;
        glow(ctx, t.x, t.y, 9 * u, "rgba(255,60,60,0.8)");
        ctx.fillStyle = "#ff5a5a";
        ctx.fillRect(t.x - 1.2 * u, t.y - 1.2 * u, 2.4 * u, 2.4 * u);
      }
      // traffic: white headlights one way, red tail lights the other
      const r = rng(3232);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 0; i < 22; i++) {
        const dir = i % 2 ? 1 : -1, f = k.frac(2 + r() * 2, r()), len = (40 + r() * 60) * u;
        const y = L.road + 3 * u + (dir > 0 ? L.lane * 0.5 : L.lane * 1.5) + (r() - 0.5) * 3 * u;
        const x = dir > 0 ? -len + f * (W + len * 2) : W + len - f * (W + len * 2);
        const col = dir > 0 ? "255,240,210" : "255,70,60";
        const g = ctx.createLinearGradient(x, y, x - dir * len, y);
        g.addColorStop(0, `rgba(${col},0.95)`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 2 * u;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - dir * len, y);
        ctx.stroke();
      }
      ctx.restore();
    },
  },

  /* ------------------------------------------------------------ circuit */
  circuit: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#021410", "#052a20", "#021008"]));
      // fine solder-mask grid
      ctx.fillStyle = "rgba(80,255,180,0.05)";
      for (let y = 0; y < H; y += 7 * u) ctx.fillRect(0, y, W, 0.6 * u);
      const paths = circuitPaths(W, H, u);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      // traces: a soft glow under a copper-green core
      for (const [w, c] of [[6, "rgba(62,230,138,0.08)"], [2.2, "rgba(90,230,160,0.45)"], [0.8, "rgba(200,255,225,0.35)"]] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w * u;
        for (const path of paths) {
          ctx.beginPath();
          path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
      }
      // vias at the ends
      for (const path of paths) {
        for (const [x, y] of [path[0], path[path.length - 1]]) {
          ctx.fillStyle = "#0a2a1f";
          ctx.strokeStyle = "rgba(200,255,220,0.6)";
          ctx.lineWidth = 1.4 * u;
          ctx.beginPath();
          ctx.arc(x, y, 3.6 * u, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }
      // chips with pins and a glossy top
      const r = rng(3);
      for (let i = 0; i < 5; i++) {
        const cw = (54 + r() * 60) * u, ch = (34 + r() * 34) * u, x = r() * (W - cw), y = r() * (H - ch);
        ctx.fillStyle = "rgba(200,255,220,0.5)";
        for (let p = 6 * u; p < cw - 4 * u; p += 7 * u) {
          ctx.fillRect(x + p, y - 4 * u, 2.4 * u, 4 * u);
          ctx.fillRect(x + p, y + ch, 2.4 * u, 4 * u);
        }
        const g = ctx.createLinearGradient(x, y, x, y + ch);
        g.addColorStop(0, "#1b2a26");
        g.addColorStop(1, "#070d0c");
        ctx.fillStyle = g;
        ctx.fillRect(x, y, cw, ch);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.fillRect(x, y, cw, ch * 0.35);
        ctx.strokeStyle = "rgba(120,255,190,0.35)";
        ctx.lineWidth = u;
        ctx.strokeRect(x, y, cw, ch);
        ctx.fillStyle = "rgba(160,255,210,0.45)";
        ctx.font = `600 ${Math.max(7, 9 * u)}px "JetBrains Mono", monospace`;
        ctx.fillText(`U${i + 1}`, x + 5 * u, y + 12 * u);
      }
    },
    live(ctx, W, H, u, k) {
      const r = rng(41);
      const spr = glowSprite("120,255,190");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const path of circuitPaths(W, H, u)) {
        const lens: number[] = [];
        let total = 0;
        for (let i = 1; i < path.length; i++) {
          const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
          lens.push(l);
          total += l;
        }
        const head = k.frac(2 + r() * 3, r()) * total;
        // a pulse with a fading tail
        for (let t = 0; t < 6; t++) {
          let d = head - t * 6 * u;
          if (d < 0) break;
          let i = 0;
          while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
          const q = lens[i] ? Math.min(1, d / lens[i]) : 0;
          const x = path[i][0] + (path[i + 1][0] - path[i][0]) * q;
          const y = path[i][1] + (path[i + 1][1] - path[i][1]) * q;
          const s = (t === 0 ? 16 : 9) * u;
          ctx.globalAlpha = 1 - t / 6;
          ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      // status LEDs on the chips
      const rr = rng(3);
      for (let i = 0; i < 5; i++) {
        const cw = (54 + rr() * 60) * u, ch = (34 + rr() * 34) * u, x = rr() * (W - cw), y = rr() * (H - ch);
        const on = k.frac(1 + i * 0.5, i * 0.2) < 0.5;
        if (on) glow(ctx, x + cw - 8 * u, y + 8 * u, 6 * u, i % 2 ? "rgba(255,80,80,0.95)" : "rgba(80,255,160,0.95)");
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
      softGlow(ctx, W * 0.8, H * 0.2, Math.min(W, H) * 0.5, "rgba(255,255,240,0.65)");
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

  /* ------------------------------------------------------------ light scenes */
  planes: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#4fa9f5", "#8ccdfb", "#d6eeff", "#fff4e4"]));
      const m = Math.min(W, H);
      softGlow(ctx, W * 0.82, H * 0.14, m * 0.55, "rgba(255,255,245,0.75)");
      softGlow(ctx, W * 0.82, H * 0.14, m * 0.09, "rgba(255,255,255,1)");
    },
    live(ctx, W, H, u, k) {
      const r = rng(801);
      // big fluffy clouds drifting slowly
      for (let i = 0; i < 7; i++) {
        const cw = (0.18 + r() * 0.24) * W, y = H * (0.2 + r() * 0.7), period = 40 + r() * 30, off = r(), a = 0.55 + r() * 0.35;
        const cx = k.frac(period, off) * (W + cw * 2) - cw;
        cloud(ctx, cx, y + cw * 0.03, cw * 1.02, a * 0.25);
        cloud(ctx, cx, y, cw, a);
      }
      // paper planes gliding left to right, each with a dotted trail
      for (let i = 0; i < 5; i++) {
        const y0 = H * (0.15 + r() * 0.65), period = 9 + r() * 7, off = r(), s = (22 + r() * 16) * u, bob = r();
        const span = W + 320 * u;
        const at = (f: number) => {
          const x = f * span - 160 * u;
          const y = y0 + Math.sin(TAU * (f * 2 + bob)) * 26 * u;
          return [x, y] as const;
        };
        const f = k.frac(period, off);
        // trail
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        for (let d = 1; d <= 14; d++) {
          const ft = f - d * 0.012;
          if (ft < 0) break;
          const [tx, ty] = at(ft);
          ctx.globalAlpha = 1 - d / 15;
          ctx.beginPath();
          ctx.arc(tx - s * 0.9, ty, 2 * u, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        const [x, y] = at(f), [x2, y2] = at(Math.min(1, f + 0.002));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(y2 - y, x2 - x));
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(-s * 0.8, -s * 0.55);
        ctx.lineTo(-s * 0.45, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#d9e4f2";
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(-s * 0.45, 0);
        ctx.lineTo(-s * 0.7, s * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(90,120,170,0.35)";
        ctx.lineWidth = u;
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(-s * 0.45, 0);
        ctx.stroke();
        ctx.restore();
      }
    },
  },

  snowfall: {
    base(ctx, W, H, u) {
      // winter twilight: deep blue overhead, rose at the horizon, so white snow stands out
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H * 0.75, ["#2e3d73", "#5866a3", "#9c92c4", "#e2b3c6", "#f6d7cc"]));
      const m = Math.min(W, H);
      // a low winter moon behind thin haze
      const mx = W * 0.72, my = H * 0.34;
      for (const [rad, al] of [[0.9, 0.18], [0.3, 0.35], [0.12, 0.6]] as const) {
        const g = ctx.createRadialGradient(mx, my, 0, mx, my, m * rad);
        g.addColorStop(0, `rgba(255,236,236,${al})`);
        g.addColorStop(1, "rgba(255,220,230,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = "#fff6f2";
      ctx.beginPath();
      ctx.arc(mx, my, m * 0.055, 0, TAU);
      ctx.fill();
      // faint stars high up
      starDust(ctx, W, H * 0.35, u, 813, 2600);
      // far mountains, hazy lavender with snowy tops
      const ridge = (seed: number, y: number, amp: number, col: string, snow: string) => {
        const r = rng(seed), pts: [number, number][] = [];
        for (let x = -W * 0.05; x <= W * 1.05; x += W * (0.06 + r() * 0.06)) pts.push([x, H * (y - amp * r())]);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-W * 0.05, H);
        pts.forEach(([x, yy]) => ctx.lineTo(x, yy));
        ctx.lineTo(W * 1.05, H);
        ctx.fill();
        ctx.save();
        ctx.clip();
        const g = ctx.createLinearGradient(0, H * (y - amp), 0, H * y);
        g.addColorStop(0, snow);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, H * (y - amp), W, H * amp);
        ctx.restore();
      };
      ridge(814, 0.6, 0.16, "#8d8fc0", "rgba(255,240,245,0.75)");
      ridge(815, 0.66, 0.1, "#7b83b8", "rgba(250,240,250,0.55)");
      // mist at the foot of the mountains
      const mist = ctx.createLinearGradient(0, H * 0.56, 0, H * 0.7);
      mist.addColorStop(0, "rgba(240,215,225,0)");
      mist.addColorStop(1, "rgba(240,215,225,0.6)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, H * 0.56, W, H * 0.14);
      // a far snowy hill with a line of tiny trees
      ctx.fillStyle = "#c6cbe6";
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.72);
      ctx.quadraticCurveTo(W * 0.3, H * 0.64, W * 0.55, H * 0.71);
      ctx.quadraticCurveTo(W * 0.8, H * 0.77, W, H * 0.68);
      ctx.lineTo(W, H);
      ctx.fill();
      const r = rng(816);
      ctx.fillStyle = "#7c85b5";
      for (let i = 0; i < 40; i++) {
        const x = r() * W, t = x / W;
        const y = t < 0.55 ? H * (0.72 - 0.16 * t + 0.25 * t * t) : H * (0.71 + (t - 0.55) * 0.05 - (t - 0.55) * (t - 0.55) * 0.3);
        const h = (6 + r() * 8) * u;
        ctx.beginPath();
        ctx.moveTo(x, y - h);
        ctx.lineTo(x + h * 0.3, y + 1);
        ctx.lineTo(x - h * 0.3, y + 1);
        ctx.fill();
      }
    },
    live(ctx, W, H, u, k) {
      // three depths of snow: tiny and slow far away, crisp in the middle, big and soft up close
      const r = rng(811);
      const soft = glowSprite("255,255,255");
      const n = Math.round((W * H) / 2200), span = H + 40 * u;
      for (let i = 0; i < n; i++) {
        const depth = r(), x0 = r() * W, y0 = r() * span, off = r(), sway = r();
        const near = depth > 0.93;
        const period = near ? 4 + r() * 2 : 6 + (1 - depth) * 7 + r() * 2;
        const f = k.frac(period, off);
        const y = ((y0 + f * span) % span) - 20 * u;
        const x = x0 + Math.sin(TAU * (f * 2 + sway)) * (8 + depth * 16) * u;
        if (near) {
          const s = (9 + r() * 7) * u;
          ctx.globalAlpha = 0.55;
          ctx.drawImage(soft, x - s, y - s, s * 2, s * 2);
        } else {
          const s = (0.7 + depth * 2.2) * u;
          ctx.globalAlpha = 0.55 + depth * 0.45;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(x, y, s, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
    top(ctx, W, H, u) {
      const r = rng(812);
      // the near snowy hill, shaded blue where the moon doesn't reach
      const hill = new Path2D();
      hill.moveTo(0, H);
      hill.lineTo(0, H * 0.8);
      hill.quadraticCurveTo(W * 0.35, H * 0.7, W * 0.62, H * 0.82);
      hill.quadraticCurveTo(W * 0.85, H * 0.9, W, H * 0.8);
      hill.lineTo(W, H);
      hill.closePath();
      const hg = ctx.createLinearGradient(0, H * 0.72, 0, H);
      hg.addColorStop(0, "#fbf7fb");
      hg.addColorStop(0.5, "#e3e6f5");
      hg.addColorStop(1, "#c3cae6");
      ctx.fillStyle = hg;
      ctx.fill(hill);
      ctx.save();
      ctx.clip(hill);
      const sh = ctx.createLinearGradient(0, 0, W, 0);
      sh.addColorStop(0, "rgba(120,135,190,0.25)");
      sh.addColorStop(0.6, "rgba(120,135,190,0)");
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, W, H);
      // glints in the snow
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`;
        ctx.fillRect(r() * W, H * (0.8 + r() * 0.2), 1.3 * u, 1.3 * u);
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.8);
      ctx.quadraticCurveTo(W * 0.35, H * 0.7, W * 0.62, H * 0.82);
      ctx.quadraticCurveTo(W * 0.85, H * 0.9, W, H * 0.8);
      ctx.stroke();
      // a little cabin with a warm window
      const cx = W * 0.3, cy = H * 0.755, cw = Math.min(W, H) * 0.09, ch = cw * 0.6;
      {
        const wg = ctx.createRadialGradient(cx, cy - ch * 0.3, 0, cx, cy - ch * 0.3, cw * 1.6);
        wg.addColorStop(0, "rgba(255,190,110,0.4)");
        wg.addColorStop(1, "rgba(255,190,110,0)");
        ctx.fillStyle = wg;
        ctx.fillRect(cx - cw * 1.6, cy - ch * 0.3 - cw * 1.6, cw * 3.2, cw * 3.2);
      }
      ctx.fillStyle = "#4a4466";
      ctx.fillRect(cx - cw / 2, cy - ch, cw, ch);
      ctx.fillStyle = "#3a3454";
      ctx.fillRect(cx + cw * 0.18, cy - ch * 1.75, cw * 0.12, ch * 0.6);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.65, cy - ch * 0.92);
      ctx.lineTo(cx, cy - ch * 1.6);
      ctx.lineTo(cx + cw * 0.65, cy - ch * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffc978";
      ctx.fillRect(cx - cw * 0.3, cy - ch * 0.6, cw * 0.22, ch * 0.3);
      ctx.fillRect(cx + cw * 0.08, cy - ch * 0.6, cw * 0.22, ch * 0.3);
      ctx.fillStyle = "rgba(255,200,120,0.35)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + ch * 0.25, cw * 0.6, ch * 0.18, 0, 0, TAU);
      ctx.fill();
      // snow-laden pines in two clusters
      const pineTree = (x: number, base: number, h: number) => {
        const w = h * 0.46;
        ctx.fillStyle = "#4b4a6e";
        ctx.fillRect(x - w * 0.05, base - h * 0.1, w * 0.1, h * 0.12);
        for (let t = 0; t < 4; t++) {
          const ty = base - h * 0.08 - t * h * 0.21, tw = w * (1 - t * 0.2);
          ctx.fillStyle = t % 2 ? "#3c5a7c" : "#35506f";
          ctx.beginPath();
          ctx.moveTo(x, ty - h * 0.34);
          ctx.lineTo(x + tw / 2, ty);
          ctx.lineTo(x - tw / 2, ty);
          ctx.fill();
          // snow resting on each tier, thicker on top
          ctx.fillStyle = "#f6f7fd";
          ctx.beginPath();
          ctx.moveTo(x, ty - h * 0.34);
          ctx.lineTo(x + tw * 0.3, ty - h * 0.12);
          ctx.quadraticCurveTo(x + tw * 0.1, ty - h * 0.08, x, ty - h * 0.13);
          ctx.quadraticCurveTo(x - tw * 0.15, ty - h * 0.06, x - tw * 0.34, ty - h * 0.1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.beginPath();
          ctx.moveTo(x - tw / 2, ty);
          ctx.quadraticCurveTo(x, ty - h * 0.05, x + tw / 2, ty);
          ctx.quadraticCurveTo(x, ty + h * 0.02, x - tw / 2, ty);
          ctx.fill();
        }
      };
      for (const [cx2, spread, cnt] of [[0.08, 0.16, 5], [0.88, 0.16, 5]] as const) {
        const trees: [number, number, number][] = [];
        for (let i = 0; i < cnt; i++) trees.push([W * (cx2 + (r() - 0.5) * spread), H * (0.84 + r() * 0.08), (0.16 + r() * 0.13) * H]);
        trees.sort((a, b) => a[1] - b[1]).forEach(([x, b, h]) => pineTree(x, b, h));
      }
    },
  },

  bubbles: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#c4f1e4", "#dfe3ff", "#ffe0ee", "#ffeedd"]));
    },
    live(ctx, W, H, u, k) {
      const m = Math.min(W, H);
      // soft colour blobs drifting around
      const blobs: [number, number, string][] = [
        [0.2, 0.3, "rgba(140,235,205,0.55)"],
        [0.78, 0.25, "rgba(200,180,255,0.5)"],
        [0.6, 0.8, "rgba(255,190,215,0.55)"],
      ];
      blobs.forEach(([bx, by, col], i) => {
        softGlow(ctx, W * bx + k.wave(20, i * 0.3) * W * 0.06, H * by + k.wave(16, i * 0.21) * H * 0.06, m * 0.6, col);
      });
      const r = rng(821);
      const n = Math.max(30, Math.round((W * H) / 26000));
      for (let i = 0; i < n; i++) {
        const x0 = r() * W, rad = (10 + Math.pow(r(), 2) * 46) * u, period = 8 + r() * 8, off = r(), sway = r(), hue = r() * 360;
        const f = k.frac(period, off);
        const y = H + rad - f * (H + rad * 2);
        const x = x0 + Math.sin(TAU * (f * 2 + sway)) * 16 * u;
        // body
        const g = ctx.createRadialGradient(x, y, rad * 0.2, x, y, rad);
        g.addColorStop(0, "rgba(255,255,255,0.04)");
        g.addColorStop(0.85, "rgba(255,255,255,0.18)");
        g.addColorStop(1, "rgba(255,255,255,0.45)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, TAU);
        ctx.fill();
        // shimmering rim
        const rim = ctx.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
        rim.addColorStop(0, `hsla(${hue},90%,70%,0.75)`);
        rim.addColorStop(0.5, `hsla(${(hue + 120) % 360},90%,70%,0.6)`);
        rim.addColorStop(1, `hsla(${(hue + 240) % 360},90%,70%,0.75)`);
        ctx.strokeStyle = rim;
        ctx.lineWidth = Math.max(1, rad * 0.06);
        ctx.stroke();
        // highlight
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.ellipse(x - rad * 0.38, y - rad * 0.42, rad * 0.22, rad * 0.11, -0.6, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ------------------------------------------------------------ ocean breeze */
  sea: {
    base(ctx, W, H, u) {
      const hy = H * 0.6, m = Math.min(W, H);
      fill(ctx, W, H, linear(ctx, 0, 0, 0, hy, ["#2f86dc", "#5eaeea", "#a6d8f6", "#e4f5fc"]));
      // a high, bright sun
      const sx = W * 0.8, sy = H * 0.16;
      for (const [rad, al] of [[0.9, 0.3], [0.25, 0.55], [0.09, 0.95]] as const) {
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, m * rad);
        g.addColorStop(0, `rgba(255,252,235,${al})`);
        g.addColorStop(1, "rgba(255,250,230,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = "#fffdf4";
      ctx.beginPath();
      ctx.arc(sx, sy, m * 0.045, 0, TAU);
      ctx.fill();
      // fair-weather clouds, flat underneath
      const r = rng(9141);
      for (let i = 0; i < 6; i++) {
        const cx = r() * W, cy = hy * (0.25 + r() * 0.5), cw = (0.12 + r() * 0.14) * W;
        puffCloud(ctx, cx, cy, cw);
      }
      // a far island on the horizon
      ctx.fillStyle = "#6f9fb8";
      ctx.beginPath();
      ctx.moveTo(W * 0.06, hy);
      ctx.quadraticCurveTo(W * 0.14, hy - H * 0.06, W * 0.2, hy - H * 0.035);
      ctx.quadraticCurveTo(W * 0.25, hy - H * 0.05, W * 0.32, hy);
      ctx.fill();
      // the sea: light at the horizon, deep blue up close
      ctx.fillStyle = linear(ctx, 0, hy, 0, H, ["#7fc4e6", "#2f8fc8", "#11609e", "#0a3f74"]);
      ctx.fillRect(0, hy, W, H - hy);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(0, hy - 0.5 * u, W, 1 * u);
    },
    live(ctx, W, H, u, k) {
      const hy = H * 0.6;
      // gentle swells: light crests and soft shadows, closer ones bigger
      for (let i = 0; i < 16; i++) {
        const f = k.frac(6, i / 16), y = hy + Math.pow(f, 1.8) * (H - hy), a = Math.min(1, f * 3) * (1 - f * 0.3);
        const amp = (1 + f * 6) * u, len = (40 + f * 140) * u, ph = i * 1.3;
        ctx.strokeStyle = `rgba(255,255,255,${0.25 * a})`;
        ctx.lineWidth = (0.6 + f * 2) * u;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8 * u) ctx.lineTo(x, y + Math.sin(x / len + ph) * amp);
        ctx.stroke();
        ctx.strokeStyle = `rgba(5,40,80,${0.18 * a})`;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8 * u) ctx.lineTo(x, y + Math.sin(x / len + ph) * amp + (2 + f * 5) * u);
        ctx.stroke();
      }
      // sunlight glinting on the water below the sun
      const r = rng(9142);
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 120; i++) {
        const t = r(), y = hy + t * (H - hy) * 0.8, x = W * 0.8 + (r() - 0.5) * W * (0.08 + t * 0.4);
        const tw = Math.max(0, k.wave(0.7 + r() * 1.3, r()));
        if (tw < 0.3) continue;
        ctx.globalAlpha = tw * 0.9;
        ctx.fillRect(x, y, (3 + t * 10) * u, (0.8 + t) * u);
      }
      ctx.globalAlpha = 1;
      // a sailboat rocking on the swell
      const bx = W * 0.16, by = hy + (H - hy) * 0.22 + k.wave(4) * 2 * u, s = Math.min(W, H) * 0.06;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(k.wave(4, 0.25) * 0.05);
      ctx.fillStyle = "#1d2d44";
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, 0);
      ctx.lineTo(s * 0.7, 0);
      ctx.lineTo(s * 0.5, s * 0.22);
      ctx.lineTo(-s * 0.5, s * 0.22);
      ctx.fill();
      ctx.fillStyle = "#fbfcff";
      ctx.beginPath();
      ctx.moveTo(-s * 0.02, -s * 1.3);
      ctx.lineTo(-s * 0.02, -s * 0.06);
      ctx.lineTo(-s * 0.6, -s * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e8eef8";
      ctx.beginPath();
      ctx.moveTo(s * 0.04, -s * 1.1);
      ctx.lineTo(s * 0.04, -s * 0.06);
      ctx.lineTo(s * 0.5, -s * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // two gulls gliding by
      for (let i = 0; i < 2; i++) {
        const f = k.frac(12, i / 2), x = -W * 0.1 + f * W * 1.2, y = H * (0.22 + i * 0.08) + Math.sin(TAU * f * 2) * 6 * u;
        const flap = k.wave(0.7, i * 0.3) * 4 * u, w = (8 - i * 2) * u;
        ctx.strokeStyle = "rgba(40,60,90,0.8)";
        ctx.lineWidth = 1.5 * u;
        ctx.beginPath();
        ctx.moveTo(x - w, y - flap);
        ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.5, x, y);
        ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.5, x + w, y - flap);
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
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#030617", "#0b1a3c", "#1d3a66", "#3a5d8a"]));
      starDust(ctx, W, H * 0.5, u, 781, 1100);
      const mx = W * 0.72, my = H * 0.22, m = Math.min(W, H);
      glow(ctx, mx, my, m * 0.9, "rgba(170,200,255,0.22)");
      glow(ctx, mx, my, m * 0.2, "rgba(230,240,255,0.5)");
      const mg = ctx.createRadialGradient(mx - m * 0.02, my - m * 0.02, 0, mx, my, m * 0.065);
      mg.addColorStop(0, "#ffffff");
      mg.addColorStop(1, "#d6e2f5");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, m * 0.065, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(150,170,200,0.25)";
      for (const [dx, dy, rr] of [[-0.02, -0.015, 0.012], [0.018, 0.01, 0.009], [-0.008, 0.022, 0.007]]) {
        ctx.beginPath();
        ctx.arc(mx + dx * m, my + dy * m, rr * m, 0, TAU);
        ctx.fill();
      }
      // five ranges, fading into the mist with distance
      const ranges = [
        { base: 0.62, h: 0.34, col: [60, 90, 140], snow: 0.5, seed: 782 },
        { base: 0.7, h: 0.3, col: [38, 62, 108], snow: 0.45, seed: 783 },
        { base: 0.78, h: 0.26, col: [22, 40, 78], snow: 0.35, seed: 784 },
        { base: 0.88, h: 0.22, col: [12, 24, 52], snow: 0.25, seed: 785 },
        { base: 1.0, h: 0.2, col: [5, 10, 26], snow: 0.12, seed: 786 },
      ];
      for (const [i, rg] of ranges.entries()) {
        mountainRange(ctx, W, H, u, rg, mx);
        if (i < 4) {
          const mist = ctx.createLinearGradient(0, H * (rg.base - 0.06), 0, H * rg.base);
          mist.addColorStop(0, "rgba(140,170,220,0)");
          mist.addColorStop(1, "rgba(140,170,220,0.28)");
          ctx.fillStyle = mist;
          ctx.fillRect(0, H * (rg.base - 0.06), W, H * 0.06);
        }
      }
    },
    live(ctx, W, H, u, k) {
      stars(ctx, W, H, u, 787, 3800, k, H * 0.5);
      // clouds of mist drifting between the ranges
      const r = rng(788);
      for (let i = 0; i < 6; i++) {
        const y = H * (0.6 + r() * 0.3), w = W * (0.4 + r() * 0.4), f = k.frac(12, r());
        const x = -w + f * (W + w * 2) - w * 0.5;
        const g = ctx.createRadialGradient(x + w / 2, y, 0, x + w / 2, y, w / 2);
        g.addColorStop(0, "rgba(170,195,235,0.14)");
        g.addColorStop(1, "rgba(170,195,235,0)");
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(x + w / 2, y);
        ctx.scale(1, 0.18);
        ctx.translate(-(x + w / 2), -y);
        ctx.fillRect(x, y - w / 2, w, w);
        ctx.restore();
      }
    },
  },

  /* ------------------------------------------------------------ fireflies */
  forest: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#030a12", "#082027", "#0c3328", "#04130e"]));
      const m = Math.min(W, H);
      // the moon peeking through the canopy
      const mx = W * 0.7, my = H * 0.14;
      glow(ctx, mx, my, Math.hypot(W, H) * 0.55, "rgba(140,230,210,0.16)");
      glow(ctx, mx, my, m * 0.22, "rgba(220,255,240,0.35)");
      ctx.fillStyle = "#eefcf4";
      ctx.beginPath();
      ctx.arc(mx, my, m * 0.05, 0, TAU);
      ctx.fill();
      starDust(ctx, W, H * 0.3, u, 840, 3000);
      // moonlight shafts falling through the trees, soft-edged
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const r0 = rng(845);
      for (let i = 0; i < 6; i++) {
        const x = mx + (r0() - 0.65) * W * 0.55, w = W * (0.02 + r0() * 0.03), top = H * 0.22;
        for (const spread of [2.2, 1.4, 0.7]) {
          const g = ctx.createLinearGradient(0, top, 0, H);
          g.addColorStop(0, "rgba(180,255,230,0)");
          g.addColorStop(0.2, "rgba(180,255,230,0.028)");
          g.addColorStop(1, "rgba(180,255,230,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x - w * spread * 0.5, top);
          ctx.lineTo(x + w * spread * 0.5, top);
          ctx.lineTo(x + w * spread * 1.2 - W * 0.2, H);
          ctx.lineTo(x - w * spread * 1.2 - W * 0.2, H);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      // three rows of pines; far rows fade into the fog, the middle row is rimmed by moonlight
      const rows = [
        { y: 0.7, h: 0.4, col: "#0e3429", n: 28, seed: 841, fog: 0.3, rim: 0 },
        { y: 0.82, h: 0.55, col: "#08221a", n: 18, seed: 842, fog: 0.2, rim: 0.12 },
        { y: 1.02, h: 0.75, col: "#020a09", n: 9, seed: 843, fog: 0, rim: 0.1 },
      ];
      for (const row of rows) {
        const r = rng(row.seed);
        for (let i = 0; i < row.n; i++) {
          const x = (i + r() * 0.8) * (W / row.n), h = H * row.h * (0.6 + r() * 0.4), w = h * 0.26;
          if (row.rim) {
            // a thin bright edge on the side facing the moon
            ctx.fillStyle = `rgba(150,240,205,${row.rim})`;
            pine(ctx, x + (x < mx ? 1 : -1) * u, H * row.y, h, w);
          }
          ctx.fillStyle = row.col;
          pine(ctx, x, H * row.y, h, w);
        }
        if (row.fog) {
          const g = ctx.createLinearGradient(0, H * (row.y - 0.22), 0, H * row.y);
          g.addColorStop(0, "rgba(120,200,175,0)");
          g.addColorStop(1, `rgba(120,200,175,${row.fog})`);
          ctx.fillStyle = g;
          ctx.fillRect(0, H * (row.y - 0.22), W, H * 0.22);
        }
      }
    },
    live(ctx, W, H, u, k) {
      // fireflies: a bright core in a soft halo, glowing up and fading out as they wander
      const r = rng(844);
      const halo = glowSprite("190,255,110"), core = glowSprite("255,255,210");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 85; i++) {
        const cx = r() * W, cy = H * (0.4 + r() * 0.55), ax = (25 + r() * 55) * u, ay = (12 + r() * 26) * u;
        const p = 8 + r() * 6, off = r(), near = r() > 0.88;
        const t = TAU * k.frac(p, off);
        // a gentle loop rather than straight back-and-forth
        const x = cx + ax * Math.sin(t), y = cy + ay * Math.sin(t * 2 + off * TAU) * 0.6;
        // glow on, then off for a while
        const on = Math.pow(Math.max(0, k.wave(2 + r() * 2.5, r())), 2);
        if (on < 0.03) continue;
        const s = (near ? 34 : 18) * u;
        ctx.globalAlpha = on * (near ? 0.5 : 0.9);
        ctx.drawImage(halo, x - s, y - s, s * 2, s * 2);
        const c = (near ? 6 : 2.6) * u;
        ctx.globalAlpha = on;
        ctx.drawImage(core, x - c, y - c, c * 2, c * 2);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      // low fog drifting along the ground
      for (let i = 0; i < 4; i++) {
        const f = k.frac(12, i / 4), w = W * 0.8, x = -w + f * (W + w * 2) - w * 0.4, y = H * (0.86 + i * 0.03);
        const g = ctx.createRadialGradient(x + w / 2, y, 0, x + w / 2, y, w / 2);
        g.addColorStop(0, "rgba(150,220,190,0.12)");
        g.addColorStop(1, "rgba(150,220,190,0)");
        ctx.save();
        ctx.translate(x + w / 2, y);
        ctx.scale(1, 0.15);
        ctx.translate(-(x + w / 2), -y);
        ctx.fillStyle = g;
        ctx.fillRect(x, y - w / 2, w, w);
        ctx.restore();
      }
    },
    top(ctx, W, H, u) {
      // ferns and grass in the foreground
      const r = rng(846);
      ctx.fillStyle = "#010605";
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 4 * u) ctx.lineTo(x, H * 0.95 - r() * 18 * u * (0.4 + 0.6 * Math.abs(Math.sin(x / (W * 0.13)))));
      ctx.lineTo(W, H);
      ctx.fill();
      ctx.strokeStyle = "#010605";
      ctx.lineCap = "round";
      for (let i = 0; i < 26; i++) {
        const x = r() * W, h = (20 + r() * 40) * u, lean = (r() - 0.5) * 30 * u;
        ctx.lineWidth = (1 + r() * 1.5) * u;
        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.quadraticCurveTo(x + lean * 0.3, H - h * 0.6, x + lean, H - h);
        ctx.stroke();
      }
    },
  },

  /* ------------------------------------------------------------ comic burst */
  comic: {
    base(ctx, W, H) {
      fill(ctx, W, H, "#ffd23f");
    },
    live(ctx, W, H, u, k) {
      const cx = W * 0.5, cy = H * 0.5, L = Math.hypot(W, H);
      const n = 18, step = TAU / n;
      // rays turn by exactly one ray per loop, so the loop is seamless
      const rot = step * k.frac(12);
      for (let i = 0; i < n; i++) {
        const a = rot + i * step;
        ctx.fillStyle = i % 2 ? "#ff4f6d" : "#ffb03a";
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
        ctx.lineTo(cx + Math.cos(a + step) * L, cy + Math.sin(a + step) * L);
        ctx.closePath();
        ctx.fill();
      }
      // a glowing core
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.55);
      g.addColorStop(0, "rgba(255,250,220,0.95)");
      g.addColorStop(0.35, "rgba(255,230,120,0.45)");
      g.addColorStop(1, "rgba(255,200,80,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // speed lines streaking outward
      const r = rng(891);
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineCap = "round";
      for (let i = 0; i < 34; i++) {
        const a = r() * TAU, f = k.frac(0.8 + r() * 0.8, r()), d = Math.min(W, H) * (0.25 + f * 0.9), len = Math.min(W, H) * (0.06 + r() * 0.1);
        ctx.globalAlpha = (1 - f) * 0.8;
        ctx.lineWidth = (1.5 + r() * 3) * u;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        ctx.lineTo(cx + Math.cos(a) * (d + len), cy + Math.sin(a) * (d + len));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    top(ctx, W, H, u) {
      // halftone dots, bigger toward the edges
      const cx = W / 2, cy = H / 2, D = Math.hypot(cx, cy);
      ctx.fillStyle = "rgba(120,20,60,0.22)";
      const step = 11 * u;
      for (let y = 0; y < H + step; y += step) {
        for (let x = (Math.round(y / step) % 2) * (step / 2); x < W + step; x += step) {
          const d = Math.hypot(x - cx, y - cy) / D;
          const rr = step * 0.42 * Math.pow(d, 1.4);
          if (rr < 0.4) continue;
          ctx.beginPath();
          ctx.arc(x, y, rr, 0, TAU);
          ctx.fill();
        }
      }
      // a thick panel border
      ctx.strokeStyle = "#1a0f1f";
      ctx.lineWidth = 10 * u;
      ctx.strokeRect(5 * u, 5 * u, W - 10 * u, H - 10 * u);
    },
  },
  /* ------------------------------------------------------------ thunderstorm */
  storm: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#05070f", "#111827", "#1d2638", "#0d1220"]));
      // towering storm clouds: soft blobs, lit faintly from above, dark underneath
      stormClouds(ctx, W, H, u, 921);
    },
    live(ctx, W, H, u, k) {
      // lightning: two strikes per loop, each lighting up the clouds
      const strikes = [{ at: 0.18, x: 0.32, seed: 923 }, { at: 0.64, x: 0.74, seed: 924 }];
      for (const st of strikes) {
        const f = k.frac(12) - st.at;
        if (f < 0 || f > 0.06) continue;
        const flick = f < 0.015 || (f > 0.025 && f < 0.035) ? 1 : 0.35;
        // the whole sky flashes
        ctx.fillStyle = `rgba(190,210,255,${0.22 * flick})`;
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        glow(ctx, W * st.x, H * 0.2, Math.min(W, H) * 0.7, `rgba(170,190,255,${0.55 * flick})`);
        const bolt = boltPath(W * st.x, H * 0.18, H * 0.92, u, st.seed);
        ctx.strokeStyle = `rgba(150,180,255,${0.5 * flick})`;
        ctx.lineWidth = 8 * u;
        ctx.lineJoin = "round";
        ctx.stroke(bolt);
        ctx.strokeStyle = `rgba(245,250,255,${flick})`;
        ctx.lineWidth = 2 * u;
        ctx.stroke(bolt);
        ctx.restore();
      }
      // rain, slanted
      const r = rng(925);
      ctx.strokeStyle = "rgba(170,190,230,0.28)";
      ctx.lineWidth = 1.1 * u;
      ctx.beginPath();
      for (let i = 0; i < 320; i++) {
        const x0 = r() * W * 1.2, f = k.frac(0.6 + r() * 0.4, r()), len = (14 + r() * 22) * u;
        const y = f * (H + len) - len, x = x0 - f * H * 0.25;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.25, y + len);
      }
      ctx.stroke();
    },
    top(ctx, W, H, u) {
      // hills and a little town on the horizon
      ctx.fillStyle = "#04060c";
      ctx.beginPath();
      ctx.moveTo(0, H);
      const r = rng(926);
      for (let x = 0; x <= W; x += W / 18) ctx.lineTo(x, H * (0.86 + r() * 0.05));
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 14; i++) {
        const x = W * (0.55 + r() * 0.4), w = (8 + r() * 16) * u, h = (10 + r() * 30) * u;
        ctx.fillRect(x, H * 0.9 - h, w, h + H * 0.1);
        ctx.fillStyle = "rgba(255,210,140,0.7)";
        if (r() > 0.4) ctx.fillRect(x + w * 0.3, H * 0.9 - h * 0.6, 2 * u, 2 * u);
        ctx.fillStyle = "#04060c";
      }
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

  /* ------------------------------------------------------------ campfire */
  embers: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#03050d", "#0a1129", "#141a3a", "#1a1426"]));
      starDust(ctx, W, H * 0.6, u, 1401, 1500);
      const F = fireGeom(W, H);
      // a line of pines against the sky
      const r = rng(1402);
      ctx.fillStyle = "#05060c";
      for (let i = 0; i < 30; i++) {
        const x = (i + r() * 0.8) * (W / 30), h = H * (0.18 + r() * 0.16);
        pine(ctx, x, F.ground + 2 * u, h, h * 0.25);
      }
      ctx.fillStyle = "#08070c";
      ctx.fillRect(0, F.ground, W, H - F.ground);
      // the fire lights the ground and the nearest trees
      const g = ctx.createRadialGradient(F.x, F.y, 0, F.x, F.y, Math.min(W, H) * 0.6);
      g.addColorStop(0, "rgba(255,140,50,0.45)");
      g.addColorStop(0.4, "rgba(255,90,30,0.14)");
      g.addColorStop(1, "rgba(255,80,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // stones around the fire
      const s = F.size;
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.05 + (i / 8) * 0.9), x = F.x + Math.cos(a) * s * 0.75, y = F.y + Math.sin(a) * s * 0.16 + s * 0.04;
        const sg = ctx.createLinearGradient(x, y - s * 0.07, x, y + s * 0.07);
        sg.addColorStop(0, "#8a5a44");
        sg.addColorStop(1, "#1c1418");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(x, y, s * 0.12, s * 0.07, 0, 0, TAU);
        ctx.fill();
      }
      // crossed logs, lit on the side facing the flames
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(F.x, F.y);
        ctx.rotate(dir * 0.32);
        const lg = ctx.createLinearGradient(0, -s * 0.06, 0, s * 0.06);
        lg.addColorStop(0, "#c66a32");
        lg.addColorStop(0.4, "#4a2a1e");
        lg.addColorStop(1, "#1a1012");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.roundRect(-s * 0.6, -s * 0.06, s * 1.2, s * 0.12, s * 0.06);
        ctx.fill();
        ctx.restore();
      }
    },
    live(ctx, W, H, u, k) {
      const F = fireGeom(W, H), s = F.size;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // the glow breathes with the flames
      glow(ctx, F.x, F.y - s * 0.3, s * (1.6 + 0.12 * k.wave(0.9) + 0.06 * k.wave(0.37, 0.2)), "rgba(255,120,40,0.35)");
      // flame tongues: outer red, then orange, then a bright core
      const layers = [
        { n: 10, w: 0.55, h: 1.25, from: "rgba(255,110,30,0.75)", to: "rgba(255,40,10,0)" },
        { n: 8, w: 0.4, h: 1.0, from: "rgba(255,180,60,0.8)", to: "rgba(255,90,20,0)" },
        { n: 5, w: 0.24, h: 0.65, from: "rgba(255,250,215,0.95)", to: "rgba(255,190,90,0)" },
      ];
      for (const [li, L] of layers.entries()) {
        for (let i = 0; i < L.n; i++) {
          const t = L.n > 1 ? i / (L.n - 1) - 0.5 : 0;
          const p1 = 0.5 + ((i * 37 + li * 11) % 7) * 0.08, p2 = 0.3 + ((i * 13 + li * 5) % 5) * 0.06;
          const h = s * L.h * (1 - Math.abs(t) * 0.9) * (0.75 + 0.25 * k.wave(p1, i * 0.17 + li * 0.3));
          const sway = s * 0.08 * k.wave(p2, i * 0.23);
          const bx = F.x + t * s * L.w * 1.4, bw = s * L.w * 0.45;
          const fg = ctx.createLinearGradient(0, F.y, 0, F.y - h);
          fg.addColorStop(0, L.from);
          fg.addColorStop(0.35, L.from);
          fg.addColorStop(1, L.to);
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(bx - bw, F.y);
          ctx.bezierCurveTo(bx - bw, F.y - h * 0.5, bx + sway - bw * 0.3, F.y - h * 0.7, bx + sway, F.y - h);
          ctx.bezierCurveTo(bx + sway + bw * 0.3, F.y - h * 0.7, bx + bw, F.y - h * 0.5, bx + bw, F.y);
          ctx.closePath();
          ctx.fill();
        }
      }
      // sparks lifting off
      const r = rng(1403), spr = glowSprite("255,170,70");
      for (let i = 0; i < 55; i++) {
        const f = k.frac(1.5 + r() * 2, r()), dx = (r() - 0.5) * s * 0.6, drift = (r() - 0.3) * s * 1.2;
        const x = F.x + dx + drift * f + Math.sin(TAU * (f * 2 + r())) * s * 0.08, y = F.y - s * 0.3 - f * H * 0.55;
        const sz = (3 + r() * 4) * u * (1 - f * 0.5);
        ctx.globalAlpha = (1 - f) * 0.95;
        ctx.drawImage(spr, x - sz, y - sz, sz * 2, sz * 2);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    },
  },  /* ------------------------------------------------ anime-style scenes (original art) */
  rooftop: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H * 0.86, ["#2b1d4f", "#7b3f8f", "#ff7a8a", "#ffc38a"]));
      const m = Math.min(W, H);
      glow(ctx, W * 0.32, H * 0.74, m * 0.45, "rgba(255,214,160,0.75)");
      ctx.fillStyle = "#ffe6bf";
      ctx.beginPath();
      ctx.arc(W * 0.32, H * 0.74, m * 0.075, 0, TAU);
      ctx.fill();
      // far skyline, then a nearer one
      const r = rng(201);
      for (const [col, top, h, lit] of [["#6a3a72", 0.66, 0.16, "rgba(255,210,150,0.35)"], ["#43264f", 0.72, 0.2, "rgba(255,200,130,0.6)"]] as const) {
        let x = -10 * u;
        while (x < W) {
          const bw = (26 + r() * 64) * u, bh = H * (h * (0.35 + r()));
          const y = H * top + H * 0.14 - bh;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, bw, H - y);
          for (let wy = y + 8 * u; wy < H * 0.86; wy += 11 * u)
            for (let wx = x + 5 * u; wx < x + bw - 6 * u; wx += 9 * u) {
              const on = r() > 0.82;
              if (on) {
                ctx.fillStyle = lit;
                ctx.fillRect(wx, wy, 3.5 * u, 5 * u);
              }
            }
          x += bw + r() * 6 * u;
        }
      }
    },
    live(ctx, W, H, u, k) {
      const r = rng(202);
      for (let i = 0; i < 5; i++) {
        const cw = (0.16 + r() * 0.2) * W;
        const cx = k.frac(36 + r() * 20, r()) * (W + cw * 2) - cw;
        cloud(ctx, cx, H * (0.1 + r() * 0.35), cw, 0.12 + r() * 0.14);
      }
      // petals blown across the roof by the wind
      const n = Math.round((W * H) / 11000);
      const sx = W + 40 * u, sy = H + 40 * u;
      for (let i = 0; i < n; i++) {
        const x0 = r() * sx, y0 = r() * sy, s = (2.5 + r() * 4.5) * u, period = 6 + r() * 5, off = r(), pink = r() > 0.5, a = 0.6 + r() * 0.4;
        const f = k.frac(period, off);
        const x = ((x0 + f * sx) % sx) - 20 * u;
        const y = ((y0 + f * sy) % sy) - 20 * u + Math.sin(TAU * (f * 3 + off)) * 10 * u;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(TAU * k.frac(period / 3, off));
        ctx.globalAlpha = a;
        ctx.fillStyle = pink ? "#ffc9dd" : "#ff9fc4";
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.5, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
    top(ctx, W, H, u) {
      const dark = "#1b1026";
      // roof slab and railing
      ctx.fillStyle = dark;
      ctx.fillRect(0, H * 0.87, W, H);
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3.5 * u;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.8);
      ctx.lineTo(W, H * 0.8);
      ctx.moveTo(0, H * 0.835);
      ctx.lineTo(W, H * 0.835);
      for (let x = 12 * u; x < W; x += 34 * u) {
        ctx.moveTo(x, H * 0.8);
        ctx.lineTo(x, H * 0.87);
      }
      ctx.stroke();
      // water tank on the right
      const tx = W * 0.84, tw = Math.min(W, H) * 0.13, ty = H * 0.62;
      ctx.fillStyle = dark;
      ctx.fillRect(tx, ty, tw, tw * 0.85);
      ctx.beginPath();
      ctx.ellipse(tx + tw / 2, ty, tw / 2, tw * 0.12, 0, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.moveTo(tx + tw * 0.15, ty + tw * 0.85);
      ctx.lineTo(tx + tw * 0.05, H * 0.87);
      ctx.moveTo(tx + tw * 0.85, ty + tw * 0.85);
      ctx.lineTo(tx + tw * 0.95, H * 0.87);
      ctx.stroke();
      // a blossom branch reaching in from the top right
      const r = rng(203);
      ctx.strokeStyle = "#3a2034";
      ctx.lineCap = "round";
      const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        for (let j = 0; j < 7; j++) {
          const t = r(), pink = r() > 0.5, ox = (r() - 0.5) * 20 * u, oy = (r() - 0.5) * 20 * u, rad = (3.5 + r() * 4.5) * u;
          ctx.fillStyle = pink ? "#ffb8d2" : "#ff8db6";
          ctx.beginPath();
          ctx.arc(x + (x2 - x) * t + ox, y + (y2 - y) * t + oy, rad, 0, TAU);
          ctx.fill();
        }
        if (depth > 0) {
          const a1 = a - 0.35 - r() * 0.3, a2 = a + 0.3 + r() * 0.3;
          branch(x2, y2, a1, len * 0.68, w * 0.65, depth - 1);
          branch(x2, y2, a2, len * 0.6, w * 0.6, depth - 1);
        }
      };
      branch(W + 10 * u, H * 0.02, Math.PI - 0.45, Math.min(W, H) * 0.26, 9 * u, 3);
    },
  },

  neonrain: {
    base(ctx, W, H, u) {
      const hz = H * 0.7;
      fill(ctx, W, H, linear(ctx, 0, 0, 0, hz, ["#04050d", "#0d1030", "#22123a"]));
      glow(ctx, W * 0.5, hz, Math.max(W, H) * 0.45, "rgba(255,60,140,0.18)");
      // buildings: tall on the edges, lower toward the vanishing point in the middle
      const r = rng(301);
      let x = -8 * u;
      while (x < W) {
        const bw = (40 + r() * 70) * u, edge = Math.abs(x + bw / 2 - W / 2) / (W / 2);
        const bh = hz * (0.25 + edge * 0.7 + r() * 0.12);
        ctx.fillStyle = edge > 0.5 ? "#080914" : "#0e0f22";
        ctx.fillRect(x, hz - bh, bw, bh);
        for (let wy = hz - bh + 10 * u; wy < hz - 6 * u; wy += 13 * u)
          for (let wx = x + 6 * u; wx < x + bw - 8 * u; wx += 11 * u) {
            const on = r() > 0.86, warm = r() > 0.5;
            if (on) {
              ctx.fillStyle = warm ? "rgba(255,200,140,0.35)" : "rgba(140,190,255,0.3)";
              ctx.fillRect(wx, wy, 4 * u, 6 * u);
            }
          }
        x += bw;
      }
      // wet street
      ctx.fillStyle = linear(ctx, 0, hz, 0, H, ["#10102a", "#05050c"]);
      ctx.fillRect(0, hz, W, H - hz);
      for (const s of neonSigns(W, H, u)) {
        // the sign itself
        glow(ctx, s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) * 1.2, s.glow);
        ctx.fillStyle = s.col;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        for (let i = 0; i < s.bars; i++) ctx.fillRect(s.x + s.w * 0.22, s.y + s.h * (0.12 + i * (0.8 / s.bars)), s.w * 0.56, s.h * (0.45 / s.bars));
        // its reflection on the wet road: broken streaks that fade toward the viewer
        const rx = s.x + s.w / 2, top = hz + (hz - (s.y + s.h)) * 0.25;
        for (let yy = top; yy < H; yy += 5 * u) {
          const t = (yy - top) / (H - top);
          const w = s.w * (0.7 + t * 0.9) * (0.6 + 0.4 * Math.sin(yy * 0.37));
          ctx.globalAlpha = 0.55 * (1 - t);
          ctx.fillStyle = s.col;
          ctx.fillRect(rx - w / 2, yy, w, 2 * u);
        }
        ctx.globalAlpha = 1;
      }
    },
    live(ctx, W, H, u, k) {
      const hz = H * 0.7;
      // flickering signs
      for (const s of neonSigns(W, H, u)) {
        const fl = k.wave(s.period, s.off);
        if (s.flicker && fl > 0.8) {
          ctx.fillStyle = "rgba(4,5,13,0.75)";
          ctx.fillRect(s.x - 1, s.y - 1, s.w + 2, s.h + 2);
        } else glow(ctx, s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) * (1.6 + 0.3 * fl), s.glow.replace(/[\d.]+\)$/, "0.16)"));
      }
      const r = rng(302);
      // rain
      const n = Math.round((W * H) / 2600), span = H + 60 * u;
      ctx.strokeStyle = "rgba(190,205,255,0.32)";
      ctx.lineWidth = Math.max(1, u);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x0 = r() * (W + H * 0.2), y0 = r() * span, len = (12 + r() * 20) * u, period = 0.7 + r() * 0.6, off = r();
        const y = ((y0 + k.frac(period, off) * span) % span) - 30 * u;
        const x = x0 - y * 0.18;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.18, y + len);
      }
      ctx.stroke();
      // ripples on the road
      for (let i = 0; i < 30; i++) {
        const x = r() * W, y = hz + r() * (H - hz), period = 0.8 + r() * 0.8, off = r();
        const f = k.frac(period, off), depth = (y - hz) / (H - hz);
        ctx.strokeStyle = `rgba(200,210,255,${(1 - f) * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(x, y, (2 + f * 14) * u * (0.5 + depth), (0.6 + f * 3.5) * u * (0.5 + depth), 0, 0, TAU);
        ctx.stroke();
      }
    },
  },

  cometsky: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H * 0.82, ["#081640", "#1b3f94", "#3f8fd6", "#9fd0ee", "#ffd6a8", "#ff9a6e"]));
      const m = Math.min(W, H);
      glow(ctx, W * 0.62, H * 0.8, m * 0.7, "rgba(255,200,150,0.55)");
      // towering cumulus clouds: puffs clustered into heaps, warm on top, lavender underneath
      const r = rng(401);
      const heaps = Math.max(5, Math.round(W / (m * 0.32)));
      for (let h = 0; h < heaps; h++) {
        const hx = (h + 0.3 + r() * 0.4) * (W / heaps), base = H * (0.7 + r() * 0.06), size = m * (0.11 + r() * 0.09);
        const puffs: [number, number, number][] = [];
        for (let i = 0; i < 16; i++) {
          const t = r(), spread = (1 - t * 0.7) * size * 1.5;
          puffs.push([hx + (r() - 0.5) * spread * 2, base - t * size * 1.9, size * (0.32 + r() * 0.3) * (1 - t * 0.45)]);
        }
        const top = base - size * 2.3;
        const g = ctx.createLinearGradient(0, top, 0, base + size * 0.3);
        g.addColorStop(0, "#fff3ea");
        g.addColorStop(0.45, "#ffd2c4");
        g.addColorStop(0.8, "#c8a6d6");
        g.addColorStop(1, "#8f86c8");
        ctx.fillStyle = g;
        for (const [x, y, rad] of puffs) {
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, TAU);
          ctx.fill();
        }
      }
      ctx.fillStyle = linear(ctx, 0, H * 0.7, 0, H * 0.85, ["rgba(143,134,200,0)", "#a98fc6"]);
      ctx.fillRect(0, H * 0.7, W, H * 0.15);
    },
    live(ctx, W, H, u, k) {
      const m = Math.min(W, H);
      stars(ctx, W, H, u, 402, 2400, k, H * 0.42);
      // soft light rays from the horizon, gently breathing
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const sx = W * 0.62, sy = H * 0.82;
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.17, a2 = a + 0.06;
        const alpha = 0.018 + 0.016 * (0.5 + 0.5 * k.wave(5 + i, i * 0.13));
        ctx.fillStyle = `rgba(255,230,200,${alpha})`;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * H * 1.2, sy + Math.sin(a) * H * 1.2);
        ctx.lineTo(sx + Math.cos(a2) * H * 1.2, sy + Math.sin(a2) * H * 1.2);
        ctx.closePath();
        ctx.fill();
      }
      // the big comet: a bright head and two long tails that shimmer
      const hx = W * 0.3, hy = H * 0.22, tx = W * 0.92, ty = -H * 0.05;
      const sh = 0.85 + 0.15 * k.wave(3);
      for (const [off, col, wdt] of [[0, "rgba(170,225,255,", 7], [0.05, "rgba(255,190,230,", 4]] as const) {
        const g = ctx.createLinearGradient(hx, hy, tx, ty + off * H);
        g.addColorStop(0, col + 0.9 * sh + ")");
        g.addColorStop(1, col + "0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = wdt * u;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo((hx + tx) / 2, (hy + ty) / 2 + off * H * 2, tx, ty + off * H * 3);
        ctx.stroke();
      }
      glow(ctx, hx, hy, m * 0.09 * sh, "rgba(200,240,255,0.8)");
      glow(ctx, hx, hy, m * 0.025, "rgba(255,255,255,1)");
      ctx.restore();
      // a few shooting stars
      const r = rng(403);
      for (let i = 0; i < 3; i++) {
        const x0 = W * (0.2 + r() * 0.7), y0 = H * (0.02 + r() * 0.2), period = 3 + r() * 3, off = r();
        const f = k.frac(period, off);
        if (f < 0.18) {
          const t = f / 0.18, len = 90 * u;
          const x = x0 - t * 160 * u, y = y0 + t * 70 * u;
          ctx.strokeStyle = `rgba(255,255,255,${Math.sin(t * Math.PI) * 0.9})`;
          ctx.lineWidth = 1.6 * u;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + len, y - len * 0.44);
          ctx.stroke();
        }
      }
    },
    top(ctx, W, H, u) {
      const dark = "#12152e";
      // hills and a small town
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.84);
      ctx.quadraticCurveTo(W * 0.2, H * 0.78, W * 0.42, H * 0.86);
      ctx.quadraticCurveTo(W * 0.7, H * 0.92, W, H * 0.83);
      ctx.lineTo(W, H);
      ctx.fill();
      const r = rng(404);
      for (let x = W * 0.38; x < W * 0.74; ) {
        const bw = (10 + r() * 18) * u, bh = (8 + r() * 22) * u, lit = r() > 0.4;
        const base = H * 0.885;
        ctx.fillStyle = dark;
        ctx.fillRect(x, base - bh, bw, bh + 10 * u);
        if (lit) {
          ctx.fillStyle = "rgba(255,210,140,0.8)";
          ctx.fillRect(x + bw * 0.35, base - bh * 0.6, 2.5 * u, 3 * u);
        }
        x += bw + 2 * u;
      }
      // a power pole and its sagging wires, very anime
      const px = W * 0.86, ptop = H * 0.48;
      ctx.strokeStyle = dark;
      ctx.lineWidth = 6 * u;
      ctx.beginPath();
      ctx.moveTo(px, H);
      ctx.lineTo(px, ptop);
      ctx.moveTo(px - 30 * u, ptop + 18 * u);
      ctx.lineTo(px + 30 * u, ptop + 18 * u);
      ctx.moveTo(px - 22 * u, ptop + 40 * u);
      ctx.lineTo(px + 22 * u, ptop + 40 * u);
      ctx.stroke();
      ctx.lineWidth = 1.4 * u;
      for (const [dx, dy] of [[-30, 18], [30, 18], [-22, 40], [22, 40]]) {
        ctx.beginPath();
        ctx.moveTo(px + dx * u, ptop + dy * u);
        ctx.quadraticCurveTo(px * 0.5, ptop + dy * u + H * 0.1, -10, ptop + dy * u + H * 0.02);
        ctx.stroke();
      }
    },
  },

  dusktrain: {
    base(ctx, W, H, u) {
      const hz = H * 0.62, m = Math.min(W, H);
      fill(ctx, W, H, linear(ctx, 0, 0, 0, hz, ["#1c1440", "#5e2c6e", "#e2566a", "#ffb36b"]));
      glow(ctx, W * 0.62, hz, m * 0.6, "rgba(255,190,120,0.6)");
      ctx.fillStyle = "#ffdca4";
      ctx.beginPath();
      ctx.arc(W * 0.62, hz - m * 0.02, m * 0.12, Math.PI, TAU);
      ctx.fill();
      // far hills
      ctx.fillStyle = "#3a1c46";
      ctx.beginPath();
      ctx.moveTo(0, hz);
      for (let x = 0; x <= W; x += W / 12) ctx.lineTo(x, hz - (Math.sin(x / W * 9) * 0.5 + 0.7) * H * 0.04);
      ctx.lineTo(W, hz);
      ctx.fill();
      // water
      ctx.fillStyle = linear(ctx, 0, hz, 0, H, ["#7a3a5e", "#3b1c40", "#160b22"]);
      ctx.fillRect(0, hz, W, H - hz);
    },
    live(ctx, W, H, u, k) {
      const hz = H * 0.62, m = Math.min(W, H);
      // shimmering sun path on the water
      const r = rng(501);
      for (let i = 0; i < 40; i++) {
        const y = hz + 4 * u + Math.pow(r(), 1.4) * (H - hz), spread = (y - hz) / (H - hz);
        const w = (12 + r() * 40) * u * (0.5 + spread), x = W * 0.62 + (r() - 0.5) * m * 0.22 * (0.4 + spread);
        const a = 0.25 + 0.35 * (0.5 + 0.5 * k.wave(1.2 + r() * 1.5, r()));
        ctx.fillStyle = `rgba(255,214,160,${a * (1 - spread * 0.6)})`;
        ctx.fillRect(x - w / 2, y, w, 2 * u);
      }
      // the train crossing the bridge
      const deck = H * 0.5, th = m * 0.048, cars = 5, carW = Math.max(W * 0.11, th * 4.2), gap = 5 * u;
      const L = cars * (carW + gap);
      const x0 = k.frac(16) * (W + L) - L;
      for (let c = 0; c < cars; c++) {
        const x = x0 + c * (carW + gap), y = deck - th;
        ctx.fillStyle = "#170c22";
        ctx.beginPath();
        ctx.roundRect(x, y, carW, th, c === cars - 1 ? [th * 0.2, th * 0.7, th * 0.2, th * 0.2] : th * 0.18);
        ctx.fill();
        for (let wx = x + th * 0.35; wx < x + carW - th * 0.55; wx += th * 0.62) {
          glow(ctx, wx + th * 0.2, y + th * 0.42, th * 0.7, "rgba(255,200,120,0.35)");
          ctx.fillStyle = "#ffd98a";
          ctx.fillRect(wx, y + th * 0.25, th * 0.38, th * 0.32);
        }
        // pantograph
        ctx.strokeStyle = "#170c22";
        ctx.lineWidth = 1.5 * u;
        ctx.beginPath();
        ctx.moveTo(x + carW * 0.4, y);
        ctx.lineTo(x + carW * 0.5, y - th * 0.45);
        ctx.lineTo(x + carW * 0.6, y);
        ctx.stroke();
      }
      // overhead wire
      ctx.strokeStyle = "rgba(23,12,34,0.8)";
      ctx.lineWidth = 1.2 * u;
      ctx.beginPath();
      ctx.moveTo(0, deck - th * 1.5);
      ctx.lineTo(W, deck - th * 1.5);
      ctx.stroke();
    },
    top(ctx, W, H, u) {
      const deck = H * 0.5, hz = H * 0.62, m = Math.min(W, H), dark = "#170c22";
      ctx.fillStyle = dark;
      ctx.fillRect(0, deck, W, m * 0.018);
      // arches and piers under the deck, with their reflections
      const span = Math.max(W / 6, m * 0.3);
      for (let x = -span * 0.3; x < W + span; x += span) {
        ctx.fillRect(x - 5 * u, deck, 10 * u, hz - deck + 4 * u);
        ctx.strokeStyle = dark;
        ctx.lineWidth = 4 * u;
        ctx.beginPath();
        ctx.ellipse(x + span / 2, hz, span / 2, (hz - deck) * 0.92, 0, Math.PI, TAU);
        ctx.stroke();
        ctx.fillStyle = "rgba(23,12,34,0.35)";
        ctx.fillRect(x - 5 * u, hz, 10 * u, (hz - deck) * 1.4);
        ctx.fillStyle = dark;
        for (let p = x + span * 0.12; p < x + span * 0.9; p += span * 0.13) {
          const t = (p - x) / span, yArc = hz - Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))) * (hz - deck) * 0.92;
          ctx.fillRect(p - 1.2 * u, deck, 2.4 * u, yArc - deck);
        }
      }
    },
  },

  lanterns: {
    base(ctx, W, H, u) {
      const hz = H * 0.7;
      fill(ctx, W, H, linear(ctx, 0, 0, 0, hz, ["#040714", "#101a3c", "#2b2352", "#55304f"]));
      glow(ctx, W * 0.5, hz, Math.max(W, H) * 0.5, "rgba(255,150,80,0.22)");
      ctx.fillStyle = linear(ctx, 0, hz, 0, H, ["#2a1c38", "#0a0812"]);
      ctx.fillRect(0, hz, W, H - hz);
      // far shore
      ctx.fillStyle = "#0b0a18";
      ctx.beginPath();
      ctx.moveTo(0, hz + 2 * u);
      for (let x = 0; x <= W; x += W / 10) ctx.lineTo(x, hz - (0.4 + 0.6 * Math.abs(Math.sin(x / W * 5.3))) * H * 0.035);
      ctx.lineTo(W, hz + 2 * u);
      ctx.fill();
    },
    live(ctx, W, H, u, k) {
      const hz = H * 0.7;
      stars(ctx, W, H, u, 601, 2600, k, H * 0.5);
      const r = rng(602);
      const n = Math.max(34, Math.round((W * H) / 30000));
      for (let i = 0; i < n; i++) {
        const x0 = r() * W, depth = r(), period = 12 + r() * 10, off = r(), sway = r();
        const s = (5 + depth * 13) * u;
        const f = k.frac(period, off);
        const y = hz - f * H * (0.78 + depth * 0.15);
        const x = x0 + Math.sin(TAU * (f * 2 + sway)) * 14 * u;
        const a = Math.min(1, f * 6) * (1 - f * 0.55);
        const draw = (yy: number, alpha: number, squash: number) => {
          glow(ctx, x, yy, s * 3.2, `rgba(255,150,60,${0.5 * alpha})`);
          const g = ctx.createLinearGradient(0, yy - s, 0, yy + s);
          g.addColorStop(0, `rgba(255,226,150,${alpha})`);
          g.addColorStop(1, `rgba(255,110,50,${alpha})`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x - s * 0.62, yy - s * squash);
          ctx.lineTo(x + s * 0.62, yy - s * squash);
          ctx.lineTo(x + s * 0.45, yy + s * squash);
          ctx.lineTo(x - s * 0.45, yy + s * squash);
          ctx.closePath();
          ctx.fill();
        };
        draw(y, a, 1);
        const ry = 2 * hz - y;
        if (ry < H) draw(ry, a * 0.22 * (1 - (ry - hz) / (H - hz)), 0.6);
      }
    },
    top(ctx, W, H, u) {
      // pine silhouettes on both shores
      const hz = H * 0.7, r = rng(603);
      ctx.fillStyle = "#06050d";
      for (const side of [0, 1]) {
        for (let i = 0; i < 7; i++) {
          const x = side ? W - (r() * W * 0.18) : r() * W * 0.18, h = (0.12 + r() * 0.16) * H, w = h * 0.36;
          ctx.beginPath();
          ctx.moveTo(x, hz - h);
          ctx.lineTo(x + w / 2, hz + 2 * u);
          ctx.lineTo(x - w / 2, hz + 2 * u);
          ctx.fill();
        }
      }
    },
  },

  aura: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#05040c", "#0c0a20", "#150d2c"]));
      const cx = W / 2, gy = H * 0.84, m = Math.min(W, H);
      glow(ctx, cx, H * 0.6, m * 0.9, "rgba(70,130,255,0.22)");
      // cracked ground
      ctx.fillStyle = "#0a0816";
      ctx.fillRect(0, gy, W, H - gy);
      ctx.fillStyle = "#07060f";
      ctx.beginPath();
      ctx.ellipse(cx, gy + 6 * u, m * 0.34, m * 0.05, 0, 0, TAU);
      ctx.fill();
      const r = rng(701);
      ctx.strokeStyle = "rgba(120,180,255,0.4)";
      ctx.lineWidth = 1.6 * u;
      for (let i = 0; i < 14; i++) {
        const side = r() > 0.5 ? 1 : -1;
        let x = cx + side * m * 0.05, y = gy + (r() * 10 - 2) * u;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let j = 0; j < 6; j++) {
          x += side * (14 + r() * 30) * u;
          y += (r() - 0.35) * 8 * u;
          ctx.lineTo(x, Math.max(gy, y));
        }
        ctx.stroke();
      }
    },
    live(ctx, W, H, u, k) {
      const cx = W / 2, cy = H * 0.7, m = Math.min(W, H);
      const r = rng(702);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // speed lines rushing outward
      ctx.lineCap = "round";
      for (let i = 0; i < 80; i++) {
        const a = r() * TAU, period = 0.8 + r() * 0.9, off = r(), len = (0.08 + r() * 0.2) * m;
        const f = k.frac(period, off), d = m * (0.28 + f * 0.9);
        ctx.strokeStyle = `rgba(200,225,255,${(1 - f) * 0.3})`;
        ctx.lineWidth = (1 + r() * 2) * u;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7);
        ctx.lineTo(cx + Math.cos(a) * (d + len), cy + Math.sin(a) * (d + len) * 0.7);
        ctx.stroke();
      }
      // the aura's body, so the flames have no gap in the middle
      {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy - m * 0.08, m * 0.24);
        g.addColorStop(0, "rgba(170,220,255,0.75)");
        g.addColorStop(0.55, "rgba(90,150,255,0.4)");
        g.addColorStop(1, "rgba(60,90,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy - m * 0.08, m * 0.16, m * 0.24, 0, 0, TAU);
        ctx.fill();
      }
      // flame tongues of the aura
      for (let i = 0; i < 30; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 0.8, period = 0.5 + r() * 0.6, off = r(), wide = 0.05 + r() * 0.07;
        const h = m * (0.22 + r() * 0.22) * (0.75 + 0.25 * k.wave(period, off));
        const bx = cx + Math.cos(a) * m * 0.06, by = cy + Math.sin(a) * m * 0.06;
        const tx = cx + Math.cos(a) * h, ty = cy + Math.sin(a) * h - h * 0.25;
        const nx = -Math.sin(a) * m * wide, ny = Math.cos(a) * m * wide;
        const g = ctx.createLinearGradient(bx, by, tx, ty);
        g.addColorStop(0, "rgba(120,200,255,0.55)");
        g.addColorStop(0.6, "rgba(80,120,255,0.25)");
        g.addColorStop(1, "rgba(60,80,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx + nx, by + ny);
        ctx.quadraticCurveTo((bx + tx) / 2 + nx * 0.6, (by + ty) / 2 + ny * 0.6, tx, ty);
        ctx.quadraticCurveTo((bx + tx) / 2 - nx * 0.6, (by + ty) / 2 - ny * 0.6, bx - nx, by - ny);
        ctx.closePath();
        ctx.fill();
      }
      const pulse = 0.85 + 0.15 * k.wave(0.8);
      glow(ctx, cx, cy, m * 0.3 * pulse, "rgba(110,180,255,0.55)");
      glow(ctx, cx, cy, m * 0.08 * pulse, "rgba(235,248,255,0.95)");
      // electric sparks that snap on and off
      ctx.strokeStyle = "rgba(210,235,255,0.95)";
      ctx.lineWidth = 1.8 * u;
      for (let i = 0; i < 6; i++) {
        const a = r() * TAU, period = 0.6 + r() * 0.8, off = r();
        const pts: [number, number][] = [];
        let d = m * 0.07;
        for (let j = 0; j < 6; j++) {
          d += (0.025 + r() * 0.03) * m;
          const aa = a + (r() - 0.5) * 0.5;
          pts.push([cx + Math.cos(aa) * d, cy + Math.sin(aa) * d * 0.8]);
        }
        if (k.frac(period, off) < 0.25) {
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * m * 0.07, cy + Math.sin(a) * m * 0.056);
          for (const [x, y] of pts) ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
      ctx.restore();
      // rocks lifting off the ground
      for (let i = 0; i < 18; i++) {
        const x0 = cx + (r() - 0.5) * m * 1.1, period = 4 + r() * 4, off = r(), s = (3 + r() * 7) * u, spin = r();
        const f = k.frac(period, off), y = H * 0.86 - f * H * 0.6;
        ctx.save();
        ctx.translate(x0 + Math.sin(TAU * (f + spin)) * 8 * u, y);
        ctx.rotate(TAU * (f + spin));
        ctx.globalAlpha = Math.sin(f * Math.PI);
        ctx.fillStyle = "#2a2444";
        ctx.strokeStyle = "rgba(140,190,255,0.6)";
        ctx.lineWidth = u;
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.4);
        ctx.lineTo(-s * 0.2, -s);
        ctx.lineTo(s, -s * 0.3);
        ctx.lineTo(s * 0.6, s * 0.8);
        ctx.lineTo(-s * 0.7, s * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  },


  /* ------------------------------------------------------------ aurora */
  aurora: {
    base(ctx, W, H, u) {
      const lakeY = H * AURORA_LAKE;
      fill(ctx, W, H, linear(ctx, 0, 0, 0, lakeY, ["#01030a", "#031026", "#062a3c", "#0d4a52"]));
      glow(ctx, W * 0.5, lakeY, Math.hypot(W, H) * 0.45, "rgba(40,220,170,0.16)");
      // the lake: dark water, a little lighter near the far shore
      ctx.fillStyle = linear(ctx, 0, lakeY, 0, H, ["#06202a", "#030c14", "#010409"]);
      ctx.fillRect(0, lakeY, W, H - lakeY);
      void u;
    },
    live(ctx, W, H, u, k) {
      const lakeY = H * AURORA_LAKE;
      stars(ctx, W, H, u, 911, 2600, k, H * 0.58);
      // The curtains are soft, so they're drawn at half size into a scratch canvas and reused
      // twice: once in the sky, once mirrored in the lake.
      const s = deviceScale(ctx);
      const ow = Math.max(8, Math.ceil(W * s * 0.5)), oh = Math.max(8, Math.ceil(H * s * 0.5));
      const oc = scratch("aurora", ow, oh);
      const o = oc.getContext("2d")!;
      o.setTransform(1, 0, 0, 1, 0, 0);
      o.clearRect(0, 0, ow, oh);
      o.setTransform(ow / W, 0, 0, oh / H, 0, 0);
      o.globalCompositeOperation = "lighter";
      const ribbons = [
        { y: 0.3, amp: 0.07, h: 0.42, f1: 1.1, f2: 2.7, p1: 9, p2: 6, p3: 4, sprite: "green", a: 0.3 },
        { y: 0.2, amp: 0.05, h: 0.34, f1: 1.7, f2: 3.3, p1: 12, p2: 7, p3: 5, sprite: "violet", a: 0.22 },
        { y: 0.4, amp: 0.05, h: 0.3, f1: 0.8, f2: 2.1, p1: 8, p2: 5, p3: 3, sprite: "teal", a: 0.24 },
      ] as const;
      const step = Math.max(3, 5 * u);
      for (const [ri, rb] of ribbons.entries()) {
        const sp = raySprite(rb.sprite);
        const ph1 = TAU * k.frac(rb.p1, ri * 0.31), ph2 = TAU * k.frac(rb.p2, ri * 0.17), ph3 = TAU * k.frac(rb.p3, ri * 0.53);
        const rayH = H * rb.h;
        for (let x = -W * 0.05; x < W * 1.05; x += step) {
          const t = x / W;
          const y = H * rb.y + H * rb.amp * (Math.sin(t * TAU * rb.f1 + ph1) * 0.65 + Math.sin(t * TAU * rb.f2 - ph2) * 0.35);
          const band = 0.5 + 0.5 * Math.sin(t * TAU * 2.3 + ph3);
          const fold = 0.5 + 0.5 * Math.sin(t * TAU * 5.7 - ph1 * 2);
          const edge = Math.min(1, t * 6, (1 - t) * 6);
          o.globalAlpha = Math.max(0, rb.a * (0.25 + 0.75 * band) * (0.7 + 0.3 * fold) * edge);
          o.drawImage(sp, x - step, y - rayH * 0.82, step * 3, rayH);
        }
      }
      o.globalAlpha = 1;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(oc, 0, 0, W, H);
      // reflection in the lake: mirrored, dimmer, a little squashed
      ctx.beginPath();
      ctx.rect(0, lakeY, W, H - lakeY);
      ctx.clip();
      ctx.globalAlpha = 0.42;
      ctx.translate(0, lakeY);
      ctx.scale(1, -0.85);
      ctx.translate(0, -lakeY);
      ctx.drawImage(oc, 0, 0, W, H);
      ctx.restore();
      // ripples catching the light
      const r = rng(913);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 40; i++) {
        const y = lakeY + Math.pow(r(), 1.6) * (H - lakeY), x = r() * W, len = (30 + r() * 120) * u * (0.5 + (y - lakeY) / (H - lakeY));
        ctx.globalAlpha = (0.05 + 0.12 * (0.5 + 0.5 * k.wave(2 + r() * 3, r()))) * (0.4 + r() * 0.6);
        ctx.fillStyle = r() > 0.5 ? "#7dffd2" : "#c4a0ff";
        ctx.fillRect(x, y, len, Math.max(1, 0.8 * u));
      }
      ctx.restore();
    },
    top(ctx, W, H, u) {
      const lakeY = H * AURORA_LAKE;
      // two mountain ranges and their dark reflections
      const ranges = [
        { seed: 921, peak: 0.95, col: "#0b1a2a", snow: "rgba(190,230,255,0.55)", n: 6 },
        { seed: 922, peak: 0.8, col: "#050c16", snow: "rgba(170,220,255,0.35)", n: 8 },
      ];
      for (const rg of ranges) {
        const r = rng(rg.seed);
        const pts: [number, number][] = [[-W * 0.05, lakeY]];
        for (let i = 0; i <= rg.n; i++) {
          const x = (i / rg.n) * W * 1.1 - W * 0.05;
          pts.push([x - (W / rg.n) * 0.5 * r(), lakeY - H * 0.26 * rg.peak * (0.35 + r() * 0.65) - H * 0.02]);
          pts.push([x, lakeY - H * (0.03 + r() * 0.08)]);
        }
        pts.push([W * 1.05, lakeY]);
        const path = new Path2D();
        pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
        path.closePath();
        ctx.fillStyle = rg.col;
        ctx.fill(path);
        // snow on the peaks, lit by the aurora
        ctx.save();
        ctx.clip(path);
        ctx.strokeStyle = rg.snow;
        ctx.lineWidth = 2.2 * u;
        ctx.beginPath();
        pts.slice(1, -1).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        ctx.restore();
        // reflection
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.translate(0, lakeY);
        ctx.scale(1, -0.85);
        ctx.translate(0, -lakeY);
        ctx.fillStyle = "#02070d";
        ctx.fill(path);
        ctx.restore();
      }
      // pines along the shore
      const r = rng(925);
      ctx.fillStyle = "#010307";
      for (let i = 0; i < 46; i++) {
        const x = r() * W, h = (16 + r() * 34) * u, w = h * 0.32;
        if (x > W * 0.3 && x < W * 0.7 && r() > 0.25) continue;
        ctx.beginPath();
        ctx.moveTo(x, lakeY - h);
        for (let t = 1; t <= 4; t++) {
          ctx.lineTo(x + w * (t / 4), lakeY - h + (h * t) / 4);
          ctx.lineTo(x + w * (t / 4) * 0.45, lakeY - h + (h * t) / 4);
        }
        for (let t = 4; t >= 1; t--) {
          ctx.lineTo(x - w * (t / 4) * 0.45, lakeY - h + (h * t) / 4);
          ctx.lineTo(x - w * (t / 4), lakeY - h + (h * t) / 4);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(120,255,210,0.18)";
      ctx.fillRect(0, lakeY, W, Math.max(1, u));
    },
  },

  /* ------------------------------------------------------------ black hole */
  blackhole: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, "#010103");
      const m = Math.min(W, H);
      glow(ctx, W * 0.12, H * 0.18, m * 0.8, "rgba(60,40,140,0.28)");
      glow(ctx, W * 0.92, H * 0.92, m * 0.7, "rgba(140,60,20,0.22)");
      stars(ctx, W, H, u, 931, 1300, clock(0, 8));
      const { cx, cy, R } = holeGeom(W, H);
      glow(ctx, cx, cy, R * 6, "rgba(255,120,40,0.14)");
      glow(ctx, cx, cy, R * 3.2, "rgba(255,170,90,0.26)");
    },
    live(ctx, W, H, u, k) {
      const { cx, cy, R, tilt } = holeGeom(W, H);
      const s = deviceScale(ctx);
      const spin = TAU * k.frac(10);
      const tex = diskTexture(R, s);
      const T = tex.width / s; // texture size in layout units
      // one pass of the spinning disk, squashed into perspective and clipped to one half
      const big = Math.hypot(W, H) * 2;
      const drawDisk = (half: "back" | "front", alpha: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt);
        ctx.beginPath();
        if (half === "back") ctx.rect(-big, -big, big * 2, big);
        else ctx.rect(-big, 0, big * 2, big);
        ctx.clip();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        ctx.scale(1, 0.17);
        ctx.rotate(spin);
        ctx.drawImage(tex, -T / 2, -T / 2, T, T);
        ctx.restore();
      };
      drawDisk("back", 0.85);
      // the far side of the disk, bent up over the top and down under the bottom (gravitational lensing)
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const ring = ringTexture(R, s);
      const RT = ring.width / s;
      ctx.translate(cx, cy);
      ctx.rotate(-spin * 0.7);
      ctx.drawImage(ring, -RT / 2, -RT / 2, RT, RT);
      ctx.restore();
      // brighter above, where the lensed light is strongest
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const lg = ctx.createRadialGradient(cx, cy - R * 0.9, 0, cx, cy - R * 0.9, R * 1.2);
      lg.addColorStop(0, "rgba(255,220,170,0.35)");
      lg.addColorStop(1, "rgba(255,160,80,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(cx - R * 2, cy - R * 2.2, R * 4, R * 2.4);
      ctx.restore();
      // the shadow and its razor-thin photon ring
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255,190,120,0.35)";
      ctx.lineWidth = 6 * u;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.04, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,244,225,${0.9 + 0.1 * k.wave(2)})`;
      ctx.lineWidth = 1.5 * u;
      ctx.stroke();
      ctx.restore();
      drawDisk("front", 1);
      // the side spinning toward us is brighter (Doppler beaming)
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const dx = Math.cos(tilt), dy = Math.sin(tilt);
      glow(ctx, cx - R * 1.9 * dx, cy - R * 1.9 * dy, R * 1.6, "rgba(255,225,180,0.3)");
      glow(ctx, cx - R * 1.3 * dx, cy - R * 1.3 * dy, R * 0.6, "rgba(255,250,235,0.4)");
      ctx.restore();
    },
  },

  /* ------------------------------------------------------------ synthwave */
  outrun: {
    base(ctx, W, H, u) {
      const hy = H * OUTRUN_HORIZON;
      fill(ctx, W, H, linear(ctx, 0, 0, 0, hy, ["#06011a", "#1c0645", "#4a0d6e", "#a3137a", "#ff3d7f"]));
      stars(ctx, W, H, u, 941, 2200, clock(0, 8), hy * 0.6);
      const m = Math.min(W, H);
      const sx = W * 0.5, R = m * 0.3, sy = hy - R * 0.18;
      glow(ctx, sx, sy, R * 2.4, "rgba(255,80,150,0.35)");
      glow(ctx, sx, sy, R * 1.5, "rgba(255,170,80,0.3)");
      // the striped sun: solid on top, cut by widening gaps toward the horizon
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, R, 0, TAU);
      ctx.clip();
      const g = ctx.createLinearGradient(0, sy - R, 0, sy + R);
      g.addColorStop(0, "#fff36b");
      g.addColorStop(0.45, "#ffa23c");
      g.addColorStop(0.75, "#ff4f7b");
      g.addColorStop(1, "#d6197a");
      ctx.fillStyle = g;
      let y = sy - R;
      const gap0 = sy - R * 0.05;
      ctx.fillRect(sx - R, y, R * 2, gap0 - y);
      y = gap0;
      let gap = 1.5 * u, band = R * 0.11;
      while (y < sy + R) {
        y += gap;
        ctx.fillRect(sx - R, y, R * 2, band);
        y += band;
        gap *= 1.45;
        band *= 0.86;
      }
      ctx.restore();
      // ground
      ctx.fillStyle = linear(ctx, 0, hy, 0, H, ["#1a0230", "#0b011c", "#050010"]);
      ctx.fillRect(0, hy, W, H - hy);
      // mountain ranges with neon ridges
      const ranges = [
        { seed: 942, hgt: 0.16, col: "#2a0a4a", edge: "rgba(255,90,200,0.8)" },
        { seed: 943, hgt: 0.1, col: "#14052a", edge: "rgba(80,220,255,0.85)" },
      ];
      for (const rg of ranges) {
        const r = rng(rg.seed);
        ctx.beginPath();
        ctx.moveTo(0, hy);
        const n = 14;
        const ridge: [number, number][] = [];
        for (let i = 0; i <= n; i++) {
          const x = (i / n) * W;
          const mid = Math.abs(i / n - 0.5) < 0.18 ? 0.25 : 1; // lower in the middle so the sun shows
          const yy = hy - H * rg.hgt * mid * (0.3 + r() * 0.7);
          ridge.push([x, yy]);
          ctx.lineTo(x, yy);
        }
        ctx.lineTo(W, hy);
        ctx.closePath();
        ctx.fillStyle = rg.col;
        ctx.fill();
        ctx.strokeStyle = rg.edge;
        ctx.lineWidth = 1.6 * u;
        ctx.beginPath();
        ridge.forEach(([x, yy], i) => (i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy)));
        ctx.stroke();
      }
      // horizon line
      ctx.fillStyle = "rgba(255,120,220,0.9)";
      ctx.fillRect(0, hy - u, W, 2 * u);
      glow(ctx, W * 0.5, hy, W * 0.5, "rgba(255,60,200,0.18)");
    },
    live(ctx, W, H, u, k) {
      const hy = H * OUTRUN_HORIZON, vx = W * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, hy, W, H - hy);
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      const drawGrid = (width: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        // lines running to the vanishing point
        const n = 22, spread = W * 1.9;
        for (let i = -n; i <= n; i++) {
          ctx.moveTo(vx + (i / n) * W * 0.06, hy);
          ctx.lineTo(vx + (i / n) * spread, H);
        }
        // cross lines rushing toward us
        const f = k.frac(1.2);
        for (let j = 0; j < 16; j++) {
          const t = (j + f) / 16;
          const y = hy + (H - hy) * Math.pow(t, 2.6);
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
        }
        ctx.stroke();
      };
      drawGrid(5 * u, "rgba(255,40,200,0.16)");
      drawGrid(1.4 * u, "rgba(255,120,230,0.85)");
      ctx.restore();
      // haze at the horizon hides where the lines bunch up
      ctx.fillStyle = linear(ctx, 0, hy, 0, hy + (H - hy) * 0.3, ["rgba(40,0,60,0.95)", "rgba(40,0,60,0)"]);
      ctx.fillRect(0, hy, W, (H - hy) * 0.3);
      // the sun shimmers in the heat
      glow(ctx, W * 0.5, hy, Math.min(W, H) * (0.22 + 0.02 * k.wave(3)), "rgba(255,110,170,0.18)");
    },
    top(ctx, W, H, u) {
      const hy = H * OUTRUN_HORIZON;
      // palm silhouettes on both sides
      // in tall (portrait) images the leaves and lean shrink with the width, so the palms stay at the sides
      const fs = Math.min(1, W / H);
      const palm = (x: number, base: number, h0: number, lean: number) => {
        const h = h0 * fs;
        ctx.strokeStyle = "#07010f";
        ctx.lineWidth = h * 0.035;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.quadraticCurveTo(x + lean * h * 0.15, base - h0 * 0.6, x + lean * h * 0.3, base - h0);
        ctx.stroke();
        const tx = x + lean * h * 0.3, ty = base - h0;
        ctx.fillStyle = "#07010f";
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI / 2 + (i - 3) * 0.55 + lean * 0.2, len = h * (0.42 + (i % 2) * 0.1);
          const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * 0.6 + len * 0.35;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo((tx + ex) / 2 + Math.sin(a) * len * 0.12, (ty + ey) / 2 - len * 0.28, ex, ey);
          ctx.quadraticCurveTo((tx + ex) / 2, (ty + ey) / 2 - len * 0.12, tx, ty + h * 0.02);
          ctx.fill();
        }
      };
      palm(W * 0.06, H * 1.02, H * 0.62, 1);
      palm(W * 0.16, H * 1.02, H * 0.45, 0.6);
      palm(W * 0.93, H * 1.02, H * 0.58, -1);
      palm(W * 0.84, H * 1.02, H * 0.4, -0.5);
      // faint scanlines for the retro screen look
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      for (let y = 0; y < H; y += 3 * u) ctx.fillRect(0, y, W, Math.max(0.5, u));
      void hy;
    },
  },

  /* ------------------------------------------------------------ deep sea */
  abyss: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#0b4a6e", "#07304e", "#031a31", "#010a17", "#00040a"]));
      glow(ctx, W * 0.45, -H * 0.1, Math.hypot(W, H) * 0.55, "rgba(120,220,255,0.28)");
    },
    live(ctx, W, H, u, k) {
      const m = Math.min(W, H);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // light shafts from the surface, swaying; drawn at quarter size so their edges come out soft
      const r = rng(951);
      const sc = deviceScale(ctx), qw = Math.max(8, Math.ceil(W * sc * 0.25)), qh = Math.max(8, Math.ceil(H * sc * 0.25));
      const qc = scratch("abyss", qw, qh), q = qc.getContext("2d")!;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.clearRect(0, 0, qw, qh);
      q.setTransform(qw / W, 0, 0, qh / H, 0, 0);
      for (let i = 0; i < 7; i++) {
        const x = W * (0.05 + i * 0.15 + r() * 0.06), w0 = (10 + r() * 26) * u, w1 = w0 * (4 + r() * 3);
        const sway = W * 0.06 * k.wave(6 + r() * 4, r());
        const g = q.createLinearGradient(0, 0, 0, H * 0.85);
        const a = (0.08 + r() * 0.08) * (0.75 + 0.25 * k.wave(3 + r() * 2, r()));
        g.addColorStop(0, `rgba(170,235,255,${a * 0.55})`);
        g.addColorStop(1, "rgba(170,235,255,0)");
        q.fillStyle = g;
        // a few nested widths, so each shaft fades out at its edges
        for (const kw of [1, 0.72, 0.46, 0.22]) {
          q.beginPath();
          q.moveTo(x - w0 * kw, 0);
          q.lineTo(x + w0 * kw, 0);
          q.lineTo(x + sway + w1 * kw, H * 0.85);
          q.lineTo(x + sway - w1 * kw, H * 0.85);
          q.closePath();
          q.fill();
        }
      }
      ctx.drawImage(qc, 0, 0, W, H);
      // marine snow drifting down
      for (let i = 0; i < 160; i++) {
        const x0 = r() * W, period = 8 + r() * 8, off = r(), sz = (0.5 + r() * 1.4) * u;
        const y = k.frac(period, off) * (H + 20 * u) - 10 * u;
        const x = x0 + 10 * u * k.wave(4 + r() * 3, r());
        ctx.globalAlpha = 0.25 + r() * 0.45;
        ctx.fillStyle = "#cfefff";
        ctx.fillRect(x, y, sz, sz);
      }
      // glowing plankton
      for (let i = 0; i < 60; i++) {
        const x = r() * W, y = H * (0.35 + r() * 0.6), tw = 0.5 + 0.5 * k.wave(1.5 + r() * 2, r());
        ctx.globalAlpha = tw * 0.9;
        glow(ctx, x, y, (3 + r() * 5) * u * tw, r() > 0.5 ? "rgba(80,255,230,0.9)" : "rgba(120,160,255,0.9)");
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      // jellyfish rising and pulsing; far ones smaller and bluer
      const jellies = [
        { x: 0.2, s: 0.16, hue: "pink", period: 12, off: 0.1, far: false },
        { x: 0.78, s: 0.2, hue: "cyan", period: 12, off: 0.55, far: false },
        { x: 0.52, s: 0.09, hue: "violet", period: 12, off: 0.3, far: true },
        { x: 0.92, s: 0.07, hue: "cyan", period: 12, off: 0.85, far: true },
        { x: 0.36, s: 0.06, hue: "pink", period: 12, off: 0.7, far: true },
      ] as const;
      for (const [i, j] of jellies.entries()) {
        const size = m * j.s;
        const f = k.frac(j.period, j.off);
        const y = H + size * 2 - f * (H + size * 4);
        const x = W * j.x + size * 0.25 * k.wave(j.period / 2, j.off);
        jelly(ctx, x, y, size, u, k, j.hue, i, j.far);
      }
    },
    top(ctx, W, H, u) {
      // coral and rocks along the bottom, lit faintly from above
      const r = rng(955);
      ctx.fillStyle = "#01060c";
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += W / 24) ctx.lineTo(x, H - (18 + r() * 40) * u);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#01060c";
      ctx.lineCap = "round";
      for (let i = 0; i < 16; i++) {
        const x = r() * W, h = (40 + r() * 90) * u;
        ctx.lineWidth = (3 + r() * 4) * u;
        let px = x, py = H - 20 * u;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let s = 0; s < 4; s++) {
          px += (r() - 0.5) * 18 * u;
          py -= h / 4;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(0, H * 0.92, W, H * 0.08);
    },
  },

  /* ------------------------------------------------------------ code rain */
  coderain: {
    base(ctx, W, H) {
      fill(ctx, W, H, "#010503");
      glow(ctx, W * 0.5, H * 0.55, Math.hypot(W, H) * 0.6, "rgba(20,160,80,0.18)");
    },
    live(ctx, W, H, u, k) {
      const s = deviceScale(ctx);
      for (const layerNo of [0, 1]) {
        const far = layerNo === 0;
        const fs = (far ? 11 : 17) * u;
        const atlas = glyphAtlas(fs * s);
        const cw = fs * 0.78, rows = Math.ceil(H / fs) + 1;
        const cols = Math.ceil(W / cw);
        const r = rng(far ? 961 : 962);
        for (let c = 0; c < cols; c++) {
          const period = 2.2 + r() * 4, off = r(), len = Math.round((far ? 8 : 10) + r() * (far ? 14 : 22)), seed = Math.floor(r() * 9999);
          if (!far && r() > 0.7) continue; // gaps in the near layer give depth
          const head = k.frac(period, off) * (rows + len);
          const x = c * cw;
          const flick = Math.floor(k.frac(3, off) * 24);
          for (let n = 0; n < len; n++) {
            const row = Math.floor(head) - n;
            if (row < 0 || row >= rows) continue;
            const glyph = hash(seed + row * 31 + (n < 3 ? flick : Math.floor(flick / 6)) * 7) % GLYPHS.length;
            const fade = 1 - n / len;
            ctx.globalAlpha = (far ? 0.5 : 1) * Math.pow(fade, 1.6);
            const tint = n === 0 ? 1 : 0; // the leading glyph is white
            ctx.drawImage(atlas.canvas, glyph * atlas.cell, tint * atlas.cell, atlas.cell, atlas.cell, x, row * fs - fs, fs, fs);
          }
          if (!far) {
            const hy = Math.floor(head) * fs - fs * 0.5;
            if (hy > 0 && hy < H) {
              ctx.globalAlpha = 0.5;
              glow(ctx, x + fs * 0.4, hy, fs * 1.6, "rgba(140,255,180,0.45)");
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    },
    top(ctx, W, H, u) {
      // vignette and scanlines, like an old monitor
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.62);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.75)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      for (let y = 0; y < H; y += 3 * u) ctx.fillRect(0, y, W, Math.max(0.5, u));
    },
  },

  /* ------------------------------------------------------------ holo silk */
  holo: {
    base(ctx, W, H) {
      fill(ctx, W, H, "#07060d");
    },
    live(ctx, W, H, u, k) {
      const m = Math.max(W, H);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // soft colour blobs drifting on slow loops
      const blobs = [
        { c: "rgba(0,210,255,0.8)", px: 12, py: 8, ox: 0.0, oy: 0.2, r: 0.5 },
        { c: "rgba(255,50,200,0.75)", px: 8, py: 12, ox: 0.3, oy: 0.6, r: 0.45 },
        { c: "rgba(120,70,255,0.8)", px: 12, py: 6, ox: 0.6, oy: 0.1, r: 0.55 },
        { c: "rgba(150,255,80,0.45)", px: 6, py: 12, ox: 0.8, oy: 0.45, r: 0.35 },
        { c: "rgba(255,140,50,0.5)", px: 12, py: 12, ox: 0.45, oy: 0.9, r: 0.38 },
      ];
      // soft, so drawn at quarter size and scaled up
      const sc = deviceScale(ctx), qw = Math.max(8, Math.ceil(W * sc * 0.25)), qh = Math.max(8, Math.ceil(H * sc * 0.25));
      const qc = scratch("holo", qw, qh), q = qc.getContext("2d")!;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.clearRect(0, 0, qw, qh);
      q.setTransform(qw / W, 0, 0, qh / H, 0, 0);
      q.globalCompositeOperation = "lighter";
      for (const b of blobs) {
        const x = W * (0.5 + 0.42 * k.wave(b.px, b.ox)), y = H * (0.5 + 0.4 * k.wave(b.py, b.oy));
        glow(q, x, y, m * b.r, b.c);
      }
      ctx.drawImage(qc, 0, 0, W, H);
      ctx.restore();
      // glossy silk ribbons
      for (let i = 0; i < 3; i++) {
        const ph = TAU * k.frac(12 / (i + 1), i * 0.27), y0 = H * (0.3 + i * 0.22), amp = H * (0.12 - i * 0.02), th = H * (0.1 - i * 0.02);
        const top: [number, number][] = [], bot: [number, number][] = [];
        for (let x = -W * 0.05; x <= W * 1.05; x += W / 60) {
          const t = x / W;
          const y = y0 + amp * Math.sin(t * TAU * (0.8 + i * 0.3) + ph) + amp * 0.4 * Math.sin(t * TAU * 2.1 - ph * 2);
          const twist = Math.cos(t * TAU * (0.9 + i * 0.25) + ph * 1.5); // the ribbon turns, so it gets thinner and wider
          top.push([x, y - th * 0.5 * twist]);
          bot.push([x, y + th * 0.5 * twist]);
        }
        const g = ctx.createLinearGradient(0, 0, W, 0);
        const off = k.frac(12, i * 0.33);
        const hues = ["rgba(255,130,225,0.75)", "rgba(120,235,255,0.75)", "rgba(200,255,150,0.65)", "rgba(175,135,255,0.75)", "rgba(255,130,225,0.75)"];
        hues.forEach((c, j) => g.addColorStop(((j / 4) + off) % 1, c));
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = g;
        ctx.beginPath();
        top.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        for (let j = bot.length - 1; j >= 0; j--) ctx.lineTo(bot[j][0], bot[j][1]);
        ctx.closePath();
        ctx.fill();
        // a bright edge where the light catches it
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = 1.2 * u;
        ctx.beginPath();
        top.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        ctx.restore();
      }
    },
    top(ctx, W, H) {
      // fine film grain, so the gradients look rich instead of flat
      ctx.save();
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    },
  },


  /* ------------------------------------------------------------ graph network (BFS) */
  graph: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#03050d", "#060a1c", "#0a0820"]));
      ctx.fillStyle = "rgba(120,150,255,0.07)";
      const step = 26 * u;
      for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) ctx.fillRect(x, y, 1.2 * u, 1.2 * u);
      const G = graphLayout(W, H);
      ctx.strokeStyle = "rgba(120,150,255,0.16)";
      ctx.lineWidth = 1.1 * u;
      ctx.beginPath();
      for (const [a, b] of G.edges) {
        ctx.moveTo(G.nodes[a].x, G.nodes[a].y);
        ctx.lineTo(G.nodes[b].x, G.nodes[b].y);
      }
      ctx.stroke();
      for (const n of G.nodes) {
        ctx.fillStyle = "#0b1024";
        ctx.strokeStyle = "rgba(140,170,255,0.45)";
        ctx.lineWidth = 1.2 * u;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 4.5 * u, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    },
    live(ctx, W, H, u, k) {
      const G = graphLayout(W, H);
      // the BFS frontier moves one hop at a time, then everything fades and it starts again
      const span = G.maxHop + 3;
      const phase = k.frac(6) * span - 0.5;
      const fade = Math.min(1, Math.max(0, (G.maxHop + 2.2 - phase) / 0.8));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // tree edges: light up once crossed, with a pulse travelling along the one being crossed
      for (const [p, c] of G.tree) {
        const h = G.hop[c], t = phase - (h - 1);
        if (t <= 0) continue;
        const A = G.nodes[p], B = G.nodes[c];
        ctx.strokeStyle = `rgba(80,230,255,${0.5 * fade})`;
        ctx.lineWidth = 1.6 * u;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        const tt = Math.min(1, t);
        ctx.lineTo(A.x + (B.x - A.x) * tt, A.y + (B.y - A.y) * tt);
        ctx.stroke();
        if (t < 1) {
          const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t;
          glow(ctx, x, y, 14 * u, "rgba(120,240,255,0.8)");
          ctx.fillStyle = "#eaffff";
          ctx.beginPath();
          ctx.arc(x, y, 2.4 * u, 0, TAU);
          ctx.fill();
        }
      }
      // little data packets wandering along other edges
      const r = rng(1011);
      for (let i = 0; i < 10; i++) {
        const [a, b] = G.edges[Math.floor(r() * G.edges.length)];
        const t = k.frac(2 + r() * 2, r()), A = G.nodes[a], B = G.nodes[b];
        glow(ctx, A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, 7 * u, "rgba(190,120,255,0.6)");
      }
      ctx.restore();
      // nodes: the source glows green; reached nodes turn cyan and show their distance
      ctx.font = `600 ${Math.max(8, 10 * u)}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < G.nodes.length; i++) {
        const n = G.nodes[i], h = G.hop[i];
        const hit = Math.exp(-Math.pow(phase - h, 2) * 3);
        const seen = phase >= h - 0.15;
        if (!seen) continue;
        const src = i === G.source;
        const col = src ? "62,230,138" : "80,230,255";
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        glow(ctx, n.x, n.y, (16 + 22 * hit) * u, `rgba(${col},${(0.25 + 0.6 * hit) * fade})`);
        ctx.restore();
        ctx.globalAlpha = fade;
        ctx.fillStyle = src ? "#3ee68a" : `rgba(${col},${0.55 + 0.45 * hit})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, (4.5 + 2 * hit) * u, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(220,240,255,${0.75 * fade})`;
        ctx.fillText(String(h), n.x, n.y - 13 * u);
        ctx.globalAlpha = 1;
      }
    },
  },

  /* ------------------------------------------------------------ liquid metal */
  chrome: {
    base(ctx, W, H) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#0b0a12", "#14111f", "#0a0910"]));
      glow(ctx, W * 0.5, H * 0.35, Math.hypot(W, H) * 0.5, "rgba(150,120,255,0.16)");
      glow(ctx, W * 0.5, H * 1.05, Math.hypot(W, H) * 0.45, "rgba(255,120,170,0.14)");
    },
    live(ctx, W, H, u, k) {
      // grid sized by real device pixels (sharp on retina screens and small thumbnails), capped for speed
      const gw = Math.max(120, Math.min(440, Math.round((W * deviceScale(ctx)) / 2.4))), gh = Math.max(70, Math.round((gw * H) / W));
      const c = scratch("chrome", gw, gh), g = c.getContext("2d")!;
      const img = metalField(gw, gh, W, H, k);
      g.putImageData(img, 0, 0);
      ctx.drawImage(c, 0, 0, W, H);
      void u;
    },
    top(ctx, W, H) {
      ctx.save();
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    },
  },

  /* ------------------------------------------------------------ volcano night */
  volcano: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, 0, H, ["#030208", "#0f050e", "#2a0a0e", "#5a1608"]));
      stars(ctx, W, H, u, 1021, 2600, clock(0, 8), H * 0.45);
      const V = volcanoGeom(W, H);
      glow(ctx, V.cx, V.cy, Math.min(W, H) * 0.9, "rgba(255,90,30,0.28)");
      // distant ridge
      ctx.fillStyle = "#12060a";
      ctx.beginPath();
      ctx.moveTo(0, H * 0.8);
      const r = rng(1022);
      for (let x = 0; x <= W; x += W / 14) ctx.lineTo(x, H * (0.72 + r() * 0.08));
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
      // the volcano
      ctx.fillStyle = "#0a0405";
      ctx.beginPath();
      ctx.moveTo(V.cx - W * 0.55, H);
      ctx.quadraticCurveTo(V.cx - W * 0.16, H * 0.62, V.cx - V.cw, V.cy);
      ctx.lineTo(V.cx - V.cw * 0.4, V.cy + 6 * u);
      ctx.lineTo(V.cx + V.cw * 0.3, V.cy + 5 * u);
      ctx.lineTo(V.cx + V.cw, V.cy);
      ctx.quadraticCurveTo(V.cx + W * 0.18, H * 0.64, V.cx + W * 0.6, H);
      ctx.closePath();
      ctx.fill();
      // rim lit by the crater
      ctx.strokeStyle = "rgba(255,120,50,0.55)";
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(V.cx - V.cw * 2.2, V.cy + H * 0.08);
      ctx.quadraticCurveTo(V.cx - V.cw * 1.3, V.cy + H * 0.02, V.cx - V.cw, V.cy);
      ctx.lineTo(V.cx + V.cw, V.cy);
      ctx.quadraticCurveTo(V.cx + V.cw * 1.4, V.cy + H * 0.02, V.cx + V.cw * 2.4, V.cy + H * 0.09);
      ctx.stroke();
      // lava channels, glowing (the flow inside them moves in the live layer)
      for (const path of lavaPaths(W, H, V)) {
        ctx.strokeStyle = "rgba(255,80,20,0.35)";
        ctx.lineWidth = 9 * u;
        ctx.lineCap = "round";
        ctx.stroke(path);
        ctx.strokeStyle = "rgba(255,150,60,0.75)";
        ctx.lineWidth = 3 * u;
        ctx.stroke(path);
      }
    },
    live(ctx, W, H, u, k) {
      const V = volcanoGeom(W, H);
      const m = Math.min(W, H);
      // smoke plume, lit from below
      const r = rng(1023);
      for (let i = 0; i < 16; i++) {
        const f = k.frac(6, i / 16), off = r();
        const y = V.cy - f * H * 0.55, x = V.cx + (f * f) * W * 0.18 + Math.sin(TAU * (f + off)) * 12 * u;
        const rad = m * (0.06 + f * 0.16);
        const g = ctx.createRadialGradient(x, y + rad * 0.5, 0, x, y, rad);
        g.addColorStop(0, `rgba(255,110,50,${0.35 * (1 - f)})`);
        g.addColorStop(0.45, `rgba(70,35,40,${0.55 * (1 - f * 0.7)})`);
        g.addColorStop(1, "rgba(30,15,20,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // the crater breathing
      const pulse = 0.75 + 0.25 * k.wave(1.5);
      glow(ctx, V.cx, V.cy, m * 0.22 * pulse, "rgba(255,120,40,0.55)");
      glow(ctx, V.cx, V.cy + 4 * u, m * 0.06, "rgba(255,230,160,0.9)");
      // lava moving down the channels
      ctx.lineCap = "round";
      for (const [i, path] of lavaPaths(W, H, V).entries()) {
        ctx.setLineDash([10 * u, 22 * u]);
        ctx.lineDashOffset = -k.frac(2 + i * 0.4) * 32 * u * 3;
        ctx.strokeStyle = "rgba(255,220,140,0.85)";
        ctx.lineWidth = 2.2 * u;
        ctx.stroke(path);
      }
      ctx.setLineDash([]);
      // lava bombs flying out in arcs
      for (let i = 0; i < 46; i++) {
        const period = 1.6 + r() * 1.6, off = r(), vx = (r() - 0.5) * W * 0.5, vy = H * (0.35 + r() * 0.35), s = (1.2 + r() * 2.6) * u;
        const f = k.frac(period, off);
        const x = V.cx + vx * f, y = V.cy - vy * f + H * 0.9 * f * f;
        ctx.globalAlpha = (1 - f) * 0.95;
        ctx.strokeStyle = "rgba(255,140,50,0.6)";
        ctx.lineWidth = s * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const pf = Math.max(0, f - 0.04);
        ctx.lineTo(V.cx + vx * pf, V.cy - vy * pf + H * 0.9 * pf * pf);
        ctx.stroke();
        ctx.fillStyle = f < 0.4 ? "#fff1c4" : "#ff9a3c";
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      // ash drifting down
      for (let i = 0; i < 70; i++) {
        const x0 = r() * W, f = k.frac(5 + r() * 5, r());
        ctx.globalAlpha = 0.2 + r() * 0.3;
        ctx.fillStyle = r() > 0.7 ? "#ff8a4a" : "#9b8c8a";
        ctx.fillRect(x0 + Math.sin(TAU * f) * 14 * u, f * H, 1.4 * u, 1.4 * u);
      }
      ctx.globalAlpha = 1;
    },
    top(ctx, W, H, u) {
      ctx.fillStyle = "#040203";
      ctx.beginPath();
      ctx.moveTo(0, H);
      const r = rng(1024);
      for (let x = 0; x <= W; x += W / 20) ctx.lineTo(x, H * (0.9 + r() * 0.05));
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,110,40,0.25)";
      ctx.fillRect(0, H * 0.985, W, 2 * u);
    },
  },

  /* ------------------------------------------------------------ planet rise */
  planetrise: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, "#020207");
      const m = Math.min(W, H);
      glow(ctx, W * 0.2, H * 0.25, m * 0.8, "rgba(70,50,150,0.22)");
      stars(ctx, W, H, u, 1031, 1500, clock(0, 8));
      const P = planetGeom(W, H);
      glow(ctx, P.cx, P.cy, P.R * 2.2, "rgba(255,190,130,0.12)");
    },
    live(ctx, W, H, u, k) {
      const P = planetGeom(W, H);
      planetRings(ctx, P, u, k, "back");
      // the planet: drifting cloud bands, a soft night side and a thin atmosphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(P.cx, P.cy, P.R, 0, TAU);
      ctx.clip();
      const bands = ["#e9d3b0", "#c99b6d", "#f3e2c4", "#b0744f", "#e2c49a", "#8f5a3e", "#efd9b6", "#c08a62", "#dfc5a0", "#a86d4b"];
      const shift = k.frac(12) * P.R * 0.6;
      const bh = (P.R * 2) / bands.length;
      for (let i = -1; i <= bands.length; i++) {
        const y = P.cy - P.R + i * bh + Math.sin(i * 1.7) * bh * 0.15;
        ctx.fillStyle = bands[((i % bands.length) + bands.length) % bands.length];
        ctx.beginPath();
        ctx.moveTo(P.cx - P.R * 2, y);
        for (let x = -1.2; x <= 1.2; x += 0.15) {
          ctx.lineTo(P.cx + x * P.R, y + Math.sin(x * 4 + i + shift / (P.R * 0.1)) * bh * 0.12);
        }
        ctx.lineTo(P.cx + P.R * 2, y + bh * 1.3);
        ctx.lineTo(P.cx - P.R * 2, y + bh * 1.3);
        ctx.closePath();
        ctx.fill();
      }
      // a storm spot drifting across
      const sx = P.cx - P.R + ((k.frac(12) * 2.6 * P.R) % (2.6 * P.R)) - P.R * 0.3;
      ctx.fillStyle = "rgba(170,80,50,0.7)";
      ctx.beginPath();
      ctx.ellipse(sx, P.cy + P.R * 0.25, P.R * 0.14, P.R * 0.07, 0, 0, TAU);
      ctx.fill();
      // night side
      const sh = ctx.createRadialGradient(P.cx + P.R * 0.45, P.cy - P.R * 0.45, P.R * 0.2, P.cx + P.R * 0.2, P.cy - P.R * 0.2, P.R * 1.5);
      sh.addColorStop(0, "rgba(0,0,0,0)");
      sh.addColorStop(0.55, "rgba(0,0,0,0.25)");
      sh.addColorStop(1, "rgba(0,0,10,0.92)");
      ctx.fillStyle = sh;
      ctx.fillRect(P.cx - P.R, P.cy - P.R, P.R * 2, P.R * 2);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255,210,160,0.4)";
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.arc(P.cx, P.cy, P.R + 1.5 * u, -Math.PI * 0.95, -Math.PI * 0.05);
      ctx.stroke();
      ctx.restore();
      planetRings(ctx, P, u, k, "front");
      // two small moons on their orbits
      for (const [i, mo] of [{ a: 1.6, b: 0.32, p: 12, s: 0.045, c: "#cfd6e6" }, { a: 2.3, b: 0.42, p: 6, s: 0.03, c: "#e6c9a8" }].entries()) {
        const t = TAU * k.frac(mo.p, i * 0.4);
        const x = P.cx + Math.cos(t) * P.R * mo.a, y = P.cy + Math.sin(t) * P.R * mo.b * Math.cos(P.tilt) + Math.cos(t) * P.R * mo.a * Math.sin(P.tilt);
        const behind = Math.sin(t) < 0 && Math.hypot(x - P.cx, y - P.cy) < P.R;
        if (behind) continue;
        const rr = P.R * mo.s;
        const g = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.4, 0, x, y, rr);
        g.addColorStop(0, mo.c);
        g.addColorStop(1, "#2a2a35");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, TAU);
        ctx.fill();
      }
    },
    top(ctx, W, H, u) {
      // the cratered moon we're standing on
      const hy = H * 0.84, R = W * 2.2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(W * 0.5, hy + R, R, 0, TAU);
      ctx.clip();
      ctx.fillStyle = linear(ctx, 0, hy, 0, H, ["#4a4954", "#2a2a33", "#141419"]);
      ctx.fillRect(0, hy - 10 * u, W, H - hy + 10 * u);
      const r = rng(1035);
      for (let i = 0; i < 26; i++) {
        const x = r() * W, y = hy + Math.pow(r(), 0.8) * (H - hy), w = (8 + r() * 40) * u * (0.5 + (y - hy) / (H - hy));
        ctx.fillStyle = "rgba(10,10,14,0.55)";
        ctx.beginPath();
        ctx.ellipse(x, y, w, w * 0.28, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(200,200,215,0.25)";
        ctx.lineWidth = u;
        ctx.beginPath();
        ctx.ellipse(x, y + w * 0.04, w, w * 0.28, 0, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(220,215,230,0.45)";
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath();
      ctx.arc(W * 0.5, hy + R, R, -Math.PI / 2 - 0.4, -Math.PI / 2 + 0.4);
      ctx.stroke();
    },
  },

  /* ------------------------------------------------------------ retro arcade */
  arcade: {
    base(ctx, W, H) {
      fill(ctx, W, H, "#020106");
      glow(ctx, W / 2, H / 2, Math.hypot(W, H) * 0.55, "rgba(60,40,140,0.2)");
    },
    live(ctx, W, H, u, k) {
      const px = Math.max(2, Math.round(3 * u));
      // starfield scrolling down in three speeds
      const r = rng(1041);
      for (let l = 0; l < 3; l++) {
        for (let i = 0; i < 40; i++) {
          const x = Math.floor((r() * W) / px) * px, y0 = r() * H;
          const y = Math.floor(((y0 + k.frac(12 / (l + 1)) * H) % H) / px) * px;
          ctx.fillStyle = l === 2 ? "#ffffff" : l === 1 ? "#8aa0ff" : "#4a4a8a";
          ctx.fillRect(x, y, px, px);
        }
      }
      // the alien formation marches in steps
      const cols = 9, rows = 4, sw = 11 * px, gap = 5 * px;
      const fw = cols * sw + (cols - 1) * gap;
      const tri = 1 - Math.abs(k.frac(8) * 2 - 1);
      const steps = 14;
      const ox = Math.round((W - fw) / 2 - W * 0.12 + Math.floor(tri * steps) * (W * 0.24 / steps));
      const oy = H * 0.12;
      const frame = Math.floor(k.frac(1) * 2);
      const rowCols = ["#ff4fd8", "#4fe8ff", "#7dff6a", "#ffd84f"];
      const sprites = [ALIEN_A, ALIEN_B, ALIEN_B, ALIEN_C];
      const boom = Math.floor(k.frac(12) * 6); // which alien is exploding right now
      for (let rr = 0; rr < rows; rr++) {
        for (let c = 0; c < cols; c++) {
          const x = ox + c * (sw + gap), y = oy + rr * 10 * px;
          const id = rr * cols + c;
          if ((hash(id * 13 + boom) % 37) === 0) {
            pixelBurst(ctx, x + sw / 2, y + 4 * px, px, k.frac(2, id * 0.1), rowCols[rr]);
            continue;
          }
          drawBits(ctx, sprites[rr][frame], x, y, px, rowCols[rr]);
        }
      }
      // a mystery ship crossing the top now and then
      const uf = k.frac(6);
      if (uf < 0.5) drawBits(ctx, UFO[0], -16 * px + uf * 2 * (W + 32 * px), H * 0.05, px, "#ff5a5a");
      // the player ship and its shots
      const sx = Math.round((W / 2 + W * 0.3 * k.wave(4)) / px) * px, sy = H * 0.84;
      drawBits(ctx, SHIP[0], sx - 6 * px, sy, px, "#3ee68a");
      for (let i = 0; i < 4; i++) {
        const f = k.frac(1, i / 4);
        const bx = Math.round((W / 2 + W * 0.3 * k.wave(4, -f * 0.1)) / px) * px;
        ctx.fillStyle = "#eaffef";
        ctx.fillRect(bx, sy - f * H * 0.75, px, px * 3);
      }
      // shields
      for (let i = 0; i < 4; i++) drawBits(ctx, SHIELD[0], W * (0.18 + i * 0.22) - 11 * px, H * 0.72, px, "#3ee68a");
      // score
      const score = 4200 + Math.floor(k.frac(12) * 60) * 10;
      pixelText(ctx, "SCORE", W * 0.04, H * 0.04, px, "#ffffff");
      pixelText(ctx, String(score).padStart(6, "0"), W * 0.04 + 22 * px, H * 0.04, px, "#4fe8ff");
      pixelText(ctx, "HI", W * 0.7, H * 0.04, px, "#ffffff");
      pixelText(ctx, "099990", W * 0.7 + 10 * px, H * 0.04, px, "#ff4fd8");
      ctx.fillStyle = "#3ee68a";
      ctx.fillRect(0, H * 0.93, W, px);
    },
    top(ctx, W, H, u) {
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      for (let y = 0; y < H; y += 3 * u) ctx.fillRect(0, y, W, Math.max(0.6, u));
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.7)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    },
  },

  /* ------------------------------------------------------------ crystal prism */
  prism: {
    base(ctx, W, H, u) {
      fill(ctx, W, H, linear(ctx, 0, 0, W, H, ["#05040b", "#0b0918", "#07060f"]));
      const C = crystalGeom(W, H);
      glow(ctx, C.cx, C.cy, Math.min(W, H) * 0.7, "rgba(140,120,255,0.16)");
      void u;
    },
    live(ctx, W, H, u, k) {
      const C = crystalGeom(W, H);
      const spin = TAU * k.frac(12);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // the white beam coming in
      const bx = -W * 0.05, by = H * 0.08;
      const bg = ctx.createLinearGradient(bx, by, C.cx, C.cy);
      bg.addColorStop(0, "rgba(255,255,255,0)");
      bg.addColorStop(1, "rgba(255,255,255,0.75)");
      ctx.strokeStyle = bg;
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(C.cx, C.cy);
      ctx.stroke();
      // rainbow fans leaving the crystal in several directions, sweeping as it turns
      const spectrum = ["255,60,80", "255,150,40", "255,235,60", "80,255,120", "60,200,255", "90,110,255", "190,90,255"];
      const L = Math.hypot(W, H);
      for (let f = 0; f < 5; f++) {
        const a0 = f * (TAU / 5) + 0.6 * Math.sin(spin + f * 1.3) + spin * 0.15;
        const spread = 0.09 + 0.03 * Math.sin(spin * 2 + f);
        for (let i = 0; i < spectrum.length; i++) {
          const a = a0 + (i - 3) * spread / 3;
          const g = ctx.createLinearGradient(C.cx, C.cy, C.cx + Math.cos(a) * L, C.cy + Math.sin(a) * L);
          g.addColorStop(0, `rgba(${spectrum[i]},0.5)`);
          g.addColorStop(0.5, `rgba(${spectrum[i]},0.12)`);
          g.addColorStop(1, `rgba(${spectrum[i]},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(C.cx, C.cy);
          ctx.lineTo(C.cx + Math.cos(a - spread / 7) * L, C.cy + Math.sin(a - spread / 7) * L);
          ctx.lineTo(C.cx + Math.cos(a + spread / 7) * L, C.cy + Math.sin(a + spread / 7) * L);
          ctx.closePath();
          ctx.fill();
        }
      }
      // drifting rainbow bokeh
      const r = rng(1051);
      for (let i = 0; i < 26; i++) {
        const x = r() * W + 20 * u * k.wave(8 + r() * 4, r()), y = r() * H + 20 * u * k.wave(6 + r() * 6, r());
        const col = spectrum[Math.floor(r() * spectrum.length)];
        glow(ctx, x, y, (10 + r() * 30) * u, `rgba(${col},${0.08 + 0.08 * (0.5 + 0.5 * k.wave(3, r()))})`);
      }
      ctx.restore();
      crystal(ctx, C, u, spin);
      // glints on the crystal's tips
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 4; i++) {
        const tw = Math.max(0, k.wave(2, i * 0.25));
        if (tw <= 0) continue;
        const a = i * 1.7 + spin * 0.5;
        sparkle(ctx, C.cx + Math.cos(a) * C.R * 0.7, C.cy + Math.sin(a) * C.R * 0.9, C.R * 0.5 * tw, u);
      }
      ctx.restore();
    },
  },

};

/* ---------------------------------------------------------------- helpers for the newer scenes */

const AURORA_LAKE = 0.72; // where the lake starts, as a share of the height
const OUTRUN_HORIZON = 0.6;

/** How many device pixels one layout unit is on this canvas (the export/preview scale). */
function deviceScale(ctx: C) {
  const m = ctx.getTransform();
  return Math.max(0.25, Math.hypot(m.a, m.b) || 1);
}

/** A reusable off-screen canvas for scenes that draw something once and stamp it twice. */
const scratches = new Map<string, HTMLCanvasElement>();
function scratch(key: string, w: number, h: number) {
  let c = scratches.get(key);
  if (!c) {
    c = document.createElement("canvas");
    scratches.set(key, c);
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

/** One vertical light ray for the aurora: bright just above its foot, fading up into another colour. */
const sprites = new Map<string, HTMLCanvasElement>();
function raySprite(kind: "green" | "violet" | "teal") {
  let c = sprites.get(kind);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 256, 0, 0);
  const foot = kind === "violet" ? "200,120,255" : kind === "teal" ? "80,230,255" : "90,255,170";
  const mid = kind === "violet" ? "255,90,200" : kind === "teal" ? "90,255,200" : "60,240,150";
  const tip = kind === "violet" ? "150,80,255" : kind === "teal" ? "120,120,255" : "190,90,255";
  gr.addColorStop(0, `rgba(${foot},0)`);
  gr.addColorStop(0.1, `rgba(${foot},0.95)`);
  gr.addColorStop(0.18, `rgba(${foot},0.75)`);
  gr.addColorStop(0.45, `rgba(${mid},0.35)`);
  gr.addColorStop(0.75, `rgba(${tip},0.14)`);
  gr.addColorStop(1, `rgba(${tip},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  sprites.set(kind, c);
  return c;
}

/** Where the black hole sits and how big its shadow is. */
function holeGeom(W: number, H: number) {
  const m = Math.min(W, H);
  return { cx: W * 0.74, cy: H * 0.27, R: m * 0.14, tilt: -0.2 };
}

/** The accretion disk seen from straight above: rings of hot gas with streaks, drawn once per size
 *  and then rotated and squashed each frame, which is far cheaper than redrawing it. */
const diskTextures = new Map<string, HTMLCanvasElement>();
function diskTexture(R: number, s: number) {
  const outer = R * 4.4, inner = R * 1.25;
  const px = Math.min(2400, Math.ceil(outer * 2 * s));
  const key = `${px}`;
  let c = diskTextures.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d")!;
  const k = px / (outer * 2);
  g.translate(px / 2, px / 2);
  g.scale(k, k);
  // smooth glowing body
  const body = g.createRadialGradient(0, 0, inner, 0, 0, outer);
  body.addColorStop(0, "rgba(255,248,230,1)");
  body.addColorStop(0.12, "rgba(255,214,150,0.95)");
  body.addColorStop(0.35, "rgba(255,150,70,0.6)");
  body.addColorStop(0.7, "rgba(200,70,30,0.22)");
  body.addColorStop(1, "rgba(120,30,10,0)");
  g.fillStyle = body;
  g.beginPath();
  g.arc(0, 0, outer, 0, TAU);
  g.arc(0, 0, inner, 0, TAU, true);
  g.fill();
  // streaks of hotter and cooler gas
  const r = rng(939);
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 260; i++) {
    const rad = inner + Math.pow(r(), 1.5) * (outer - inner), a0 = r() * TAU, len = 0.2 + r() * 1.1;
    const f = (rad - inner) / (outer - inner);
    g.strokeStyle = `rgba(255,${220 - f * 120},${170 - f * 130},${(0.12 + r() * 0.25) * (1 - f)})`;
    g.lineWidth = (0.4 + r() * 1.4) * (R / 60);
    g.beginPath();
    g.arc(0, 0, rad, a0, a0 + len);
    g.stroke();
  }
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 70; i++) {
    const rad = inner + r() * (outer - inner), a0 = r() * TAU;
    g.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.3})`;
    g.lineWidth = (0.6 + r() * 2) * (R / 60);
    g.beginPath();
    g.arc(0, 0, rad, a0, a0 + 0.3 + r() * 0.9);
    g.stroke();
  }
  if (diskTextures.size > 4) diskTextures.delete(diskTextures.keys().next().value!);
  diskTextures.set(key, c);
  return c;
}

/** The lensed ring around the shadow: a bright, streaky band just outside the photon ring. */
const ringTextures = new Map<string, HTMLCanvasElement>();
function ringTexture(R: number, s: number) {
  const outer = R * 1.75, inner = R * 1.02;
  const px = Math.min(1600, Math.ceil(outer * 2 * s));
  const key = `${px}`;
  let c = ringTextures.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d")!;
  const k = px / (outer * 2);
  g.translate(px / 2, px / 2);
  g.scale(k, k);
  const body = g.createRadialGradient(0, 0, inner, 0, 0, outer);
  body.addColorStop(0, "rgba(255,240,210,0.95)");
  body.addColorStop(0.18, "rgba(255,190,110,0.7)");
  body.addColorStop(0.55, "rgba(255,120,50,0.22)");
  body.addColorStop(1, "rgba(200,60,20,0)");
  g.fillStyle = body;
  g.beginPath();
  g.arc(0, 0, outer, 0, TAU);
  g.arc(0, 0, inner, 0, TAU, true);
  g.fill();
  const r = rng(940);
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 120; i++) {
    const rad = inner + Math.pow(r(), 2) * (outer - inner), a0 = r() * TAU;
    g.strokeStyle = `rgba(255,${200 + r() * 50},${150 + r() * 80},${0.1 + r() * 0.25})`;
    g.lineWidth = (0.4 + r()) * (R / 60);
    g.beginPath();
    g.arc(0, 0, rad, a0, a0 + 0.3 + r() * 1.2);
    g.stroke();
  }
  if (ringTextures.size > 4) ringTextures.delete(ringTextures.keys().next().value!);
  ringTextures.set(key, c);
  return c;
}

/** A glowing jellyfish: a pulsing bell with a bright rim and trailing tentacles. */
function jelly(ctx: C, x: number, y: number, size: number, u: number, k: Clock, hue: "pink" | "cyan" | "violet", seed: number, far: boolean) {
  const col = hue === "pink" ? "255,120,210" : hue === "cyan" ? "90,235,255" : "170,130,255";
  const pulse = k.wave(2.4, seed * 0.21); // -1..1
  const bw = size * (1 + 0.08 * pulse), bh = size * (0.72 - 0.1 * pulse);
  const a = far ? 0.45 : 1;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, x, y, size * 2.2, `rgba(${col},${0.18 * a})`);
  // tentacles
  ctx.lineCap = "round";
  const r = rng(970 + seed);
  for (let t = 0; t < 9; t++) {
    const sx = x + (t / 8 - 0.5) * bw * 1.4, len = size * (1.6 + r() * 1.6), ph = r();
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(${col},${0.55 * a})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = (t % 3 === 0 ? 2.2 : 1) * u * (far ? 0.6 : 1);
    ctx.beginPath();
    ctx.moveTo(sx, y + bh * 0.1);
    for (let s = 1; s <= 8; s++) {
      const ty = y + (len * s) / 8;
      ctx.lineTo(sx + Math.sin(TAU * (s / 8 + k.frac(2.4, ph))) * size * 0.12 * (s / 8), ty);
    }
    ctx.stroke();
  }
  // bell
  const g = ctx.createRadialGradient(x, y - bh * 0.4, 0, x, y, bw * 0.75);
  g.addColorStop(0, `rgba(255,255,255,${0.55 * a})`);
  g.addColorStop(0.35, `rgba(${col},${0.45 * a})`);
  g.addColorStop(1, `rgba(${col},${0.08 * a})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - bw * 0.7, y + bh * 0.15);
  ctx.bezierCurveTo(x - bw * 0.75, y - bh * 1.2, x + bw * 0.75, y - bh * 1.2, x + bw * 0.7, y + bh * 0.15);
  ctx.quadraticCurveTo(x + bw * 0.35, y + bh * 0.02, x, y + bh * 0.18);
  ctx.quadraticCurveTo(x - bw * 0.35, y + bh * 0.02, x - bw * 0.7, y + bh * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(${col},${0.9 * a})`;
  ctx.lineWidth = 1.3 * u;
  ctx.stroke();
  // glowing organs inside
  glow(ctx, x, y - bh * 0.35, size * 0.32, `rgba(255,255,255,${0.35 * a})`);
  ctx.restore();
}

/** Characters for the code rain: code symbols, digits and letters every font has. */
const GLYPHS = "01{}[]()<>=+-*/%&|!?;:#$@^~ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function hash(n: number) {
  n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  n ^= n >>> 13;
  n = Math.imul(n, 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

/** Every glyph drawn once in green (row 0) and white (row 1), at the canvas's real pixel size. */
const atlases = new Map<number, { canvas: HTMLCanvasElement; cell: number }>();
function glyphAtlas(px: number) {
  const cell = Math.max(6, Math.round(px));
  let a = atlases.get(cell);
  if (a) return a;
  const c = document.createElement("canvas");
  c.width = cell * GLYPHS.length;
  c.height = cell * 2;
  const g = c.getContext("2d")!;
  g.font = `600 ${Math.round(cell * 0.82)}px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < GLYPHS.length; i++) {
    g.fillStyle = "#3dff8a";
    g.fillText(GLYPHS[i], i * cell + cell / 2, cell / 2);
    g.fillStyle = "#eafff1";
    g.fillText(GLYPHS[i], i * cell + cell / 2, cell * 1.5);
  }
  a = { canvas: c, cell };
  if (atlases.size > 6) atlases.delete(atlases.keys().next().value!);
  atlases.set(cell, a);
  return a;
}

/** A small tile of random grain, repeated across the holo scene. */
let grainTile: HTMLCanvasElement | null = null;
function grain() {
  if (grainTile) return grainTile;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const img = g.createImageData(128, 128);
  const r = rng(999);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(r() * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainTile = c;
  return c;
}


/* ---------------------------------------------------------------- graph network */

type GraphLayout = { nodes: { x: number; y: number }[]; edges: [number, number][]; tree: [number, number][]; hop: number[]; maxHop: number; source: number };
const graphs = new Map<string, GraphLayout>();
/** Scattered nodes joined to their nearest neighbours, plus the BFS tree from a source node. */
function graphLayout(W: number, H: number): GraphLayout {
  const key = `${Math.round(W)}x${Math.round(H)}`;
  const hit = graphs.get(key);
  if (hit) return hit;
  const r = rng(1001);
  const want = Math.max(16, Math.min(60, Math.round((W * H) / 24000)));
  const minD = Math.sqrt((W * H) / want) * 0.62;
  const nodes: { x: number; y: number }[] = [];
  for (let tries = 0; nodes.length < want && tries < want * 60; tries++) {
    const x = W * (0.04 + r() * 0.92), y = H * (0.06 + r() * 0.88);
    if (nodes.every((n) => Math.hypot(n.x - x, n.y - y) > minD)) nodes.push({ x, y });
  }
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  const add = (a: number, b: number) => {
    const k = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (a === b || seen.has(k)) return;
    seen.add(k);
    edges.push([a, b]);
  };
  nodes.forEach((n, i) => {
    const near = nodes.map((m, j) => [Math.hypot(m.x - n.x, m.y - n.y), j] as const).sort((a, b) => a[0] - b[0]);
    add(i, near[1][1]);
    add(i, near[2][1]);
    if (r() > 0.5) add(i, near[3][1]);
  });
  // source: the node nearest the top-left; BFS gives each node its hop count and a parent
  let source = 0;
  nodes.forEach((n, i) => {
    if (Math.hypot(n.x - W * 0.15, n.y - H * 0.2) < Math.hypot(nodes[source].x - W * 0.15, nodes[source].y - H * 0.2)) source = i;
  });
  const adj: number[][] = nodes.map(() => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const hop = nodes.map(() => -1);
  const tree: [number, number][] = [];
  const bfs = (start: number, base: number) => {
    hop[start] = base;
    const q = [start];
    while (q.length) {
      const v = q.shift()!;
      for (const w of adj[v]) if (hop[w] < 0) {
        hop[w] = hop[v] + 1;
        tree.push([v, w]);
        q.push(w);
      }
    }
  };
  bfs(source, 0);
  // join any separate pieces to the nearest reached node, so every node gets visited
  for (let i = 0; i < nodes.length; i++) {
    if (hop[i] >= 0) continue;
    let best = -1;
    nodes.forEach((n, j) => {
      if (hop[j] >= 0 && (best < 0 || Math.hypot(n.x - nodes[i].x, n.y - nodes[i].y) < Math.hypot(nodes[best].x - nodes[i].x, nodes[best].y - nodes[i].y))) best = j;
    });
    add(best, i);
    adj[best].push(i);
    adj[i].push(best);
    tree.push([best, i]);
    bfs(i, hop[best] + 1);
  }
  const g = { nodes, edges, tree, hop, maxHop: Math.max(...hop), source };
  if (graphs.size > 8) graphs.delete(graphs.keys().next().value!);
  graphs.set(key, g);
  return g;
}

/* ---------------------------------------------------------------- liquid metal */

/** Metaballs on a small grid, shaded like polished chrome. Each blob only touches the pixels near
 *  it (a smooth kernel that falls to zero), and the buffers are reused, so this stays fast. */
/** 0 → 1 as x goes from a to b, with eased ends. */
function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
let metalBuf: { w: number; h: number; f: Float32Array; gx: Float32Array; gy: Float32Array; img: ImageData } | null = null;
function metalField(gw: number, gh: number, W: number, H: number, k: Clock) {
  if (!metalBuf || metalBuf.w !== gw || metalBuf.h !== gh) {
    metalBuf = { w: gw, h: gh, f: new Float32Array(gw * gh), gx: new Float32Array(gw * gh), gy: new Float32Array(gw * gh), img: new ImageData(gw, gh) };
  }
  const { f, gx, gy, img } = metalBuf;
  f.fill(0);
  gx.fill(0);
  gy.fill(0);
  const m = Math.min(W, H), sx = gw / W;
  const blobs = [
    { px: 12, py: 6, ox: 0, oy: 0.1, ax: 0.42, ay: 0.36, r: 0.26 },
    { px: 6, py: 12, ox: 0.3, oy: 0.5, ax: 0.4, ay: 0.38, r: 0.22 },
    { px: 12, py: 12, ox: 0.6, oy: 0.2, ax: 0.44, ay: 0.34, r: 0.24 },
    { px: 4, py: 6, ox: 0.15, oy: 0.75, ax: 0.38, ay: 0.4, r: 0.17 },
    { px: 6, py: 4, ox: 0.85, oy: 0.35, ax: 0.42, ay: 0.36, r: 0.18 },
    { px: 12, py: 4, ox: 0.45, oy: 0.9, ax: 0.46, ay: 0.3, r: 0.15 },
    { px: 3, py: 12, ox: 0.7, oy: 0.6, ax: 0.3, ay: 0.42, r: 0.13 },
  ];
  for (const b of blobs) {
    const bx = W * (0.5 + b.ax * k.wave(b.px, b.ox)) * sx, by = H * (0.5 + b.ay * k.wave(b.py, b.oy)) * sx;
    const R = m * b.r * sx, R2 = R * R;
    const x0 = Math.max(0, Math.floor(bx - R)), x1 = Math.min(gw - 1, Math.ceil(bx + R));
    const y0 = Math.max(0, Math.floor(by - R)), y1 = Math.min(gh - 1, Math.ceil(by + R));
    for (let y = y0; y <= y1; y++) {
      const dy = y - by;
      for (let x = x0; x <= x1; x++) {
        const dx = x - bx, q = 1 - (dx * dx + dy * dy) / R2;
        if (q <= 0) continue;
        const i = y * gw + x;
        f[i] += q * q * q;
        const dq = (-6 * q * q) / R2; // d(q³)/d(d²) * 2
        gx[i] += dq * dx;
        gy[i] += dq * dy;
      }
    }
  }
  const d = img.data, T = 0.28, scale = Math.min(W, H) * sx * 0.55;
  for (let i = 0, n = gw * gh; i < n; i++) {
    const p = i * 4, v = f[i];
    // anti-aliased edge: distance to the outline in grid cells = (v - T) / slope, faded over one cell
    const gm = Math.sqrt(gx[i] * gx[i] + gy[i] * gy[i]);
    const edge = gm > 1e-6 ? 0.5 + (v - T) / gm : v >= T ? 1 : 0;
    if (edge <= 0) {
      d[p + 3] = 0;
      continue;
    }
    // surface normal: the field is a height map, so its slope gives the tilt
    let nx = -gx[i] * scale, ny = -gy[i] * scale;
    const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    nx *= inv; ny *= inv;
    const nz = inv;
    // reflect the view ray (straight in) to see which part of the world the chrome shows:
    // bright sky above, a dark horizon band, a warm floor below, blended smoothly
    const ry = 2 * nz * ny;
    const sky = smooth(-0.02, -0.14, ry), floor = smooth(0.02, 0.14, ry);
    const ts = Math.min(1, Math.max(0, (-ry - 0.1) / 0.85)), tf = Math.min(1, Math.max(0, (ry - 0.1) / 0.85));
    let r = 18 + sky * (132 + 105 * ts) + floor * (72 + 160 * tf);
    let g = 16 + sky * (154 + 85 * ts) + floor * (24 + 70 * tf);
    let b = 30 + sky * (185 + 40 * ts) + floor * (50 + 60 * tf);
    // facing us: the dark studio, softly lit
    let face = nz * nz;
    face *= face * face;
    r = r * (1 - face) + 40 * face; g = g * (1 - face) + 38 * face; b = b * (1 - face) + 62 * face;
    // highlight from a light up and to the left
    let sp = Math.max(0, -nx * 0.45 - ny * 0.6 + nz * 0.66);
    sp *= sp; sp *= sp; sp *= sp; sp *= sp; sp *= sp; // ^32
    r += sp * 255; g += sp * 255; b += sp * 255;
    // iridescent sheen near the rim
    const rim = (1 - nz) * (1 - nz) * (1 - nz);
    if (rim > 0.02) {
      const hue = Math.atan2(ny, nx);
      r += rim * 70 * (0.5 + 0.5 * Math.sin(hue));
      g += rim * 70 * (0.5 + 0.5 * Math.sin(hue + 2.1));
      b += rim * 70 * (0.5 + 0.5 * Math.sin(hue + 4.2));
    }
    d[p] = r;
    d[p + 1] = g;
    d[p + 2] = b;
    d[p + 3] = Math.min(1, edge) * 255;
  }
  return img;
}

/* ---------------------------------------------------------------- volcano */

function volcanoGeom(W: number, H: number) {
  return { cx: W * 0.84, cy: H * 0.36, cw: W * 0.05 };
}
function lavaPaths(W: number, H: number, V: { cx: number; cy: number; cw: number }) {
  const ps: Path2D[] = [];
  const r = rng(1025);
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1, sx = V.cx + side * V.cw * (0.3 + r() * 0.5);
    const p = new Path2D();
    p.moveTo(sx, V.cy + 4);
    p.bezierCurveTo(sx + side * W * (0.03 + r() * 0.04), V.cy + H * 0.15, sx + side * W * (0.02 + r() * 0.08), V.cy + H * 0.3, sx + side * W * (0.06 + r() * 0.12), H * (0.86 + r() * 0.05));
    ps.push(p);
  }
  return ps;
}

/* ---------------------------------------------------------------- planet */

type PlanetG = { cx: number; cy: number; R: number; tilt: number };
function planetGeom(W: number, H: number): PlanetG {
  const m = Math.min(W, H);
  return { cx: W * 0.8, cy: H * 0.5, R: m * 0.4, tilt: -0.28 };
}
function planetRings(ctx: C, P: PlanetG, u: number, k: Clock, half: "back" | "front") {
  ctx.save();
  ctx.translate(P.cx, P.cy);
  ctx.rotate(P.tilt);
  ctx.beginPath();
  const big = P.R * 4;
  if (half === "back") ctx.rect(-big, -big, big * 2, big);
  else ctx.rect(-big, 0, big * 2, big);
  ctx.clip();
  const rings = [
    { a: 1.33, w: 0.12, c: "rgba(225,200,165,0.38)" },
    { a: 1.5, w: 0.2, c: "rgba(240,222,190,0.62)" },
    { a: 1.66, w: 0.06, c: "rgba(180,150,120,0.22)" },
    { a: 1.8, w: 0.2, c: "rgba(232,208,172,0.5)" },
    { a: 1.98, w: 0.1, c: "rgba(205,180,145,0.28)" },
  ];
  // broad bands: each ring is a filled ellipse band (outer minus inner), so there are no seams
  for (const rg of rings) {
    const ro = P.R * (rg.a + rg.w / 2), ri = P.R * (rg.a - rg.w / 2);
    ctx.fillStyle = rg.c;
    ctx.beginPath();
    ctx.ellipse(0, 0, ro, ro * 0.22, 0, 0, TAU);
    ctx.ellipse(0, 0, ri, ri * 0.22, 0, 0, TAU, true);
    ctx.fill("evenodd");
  }
  // fine ringlets shimmering as they turn
  ctx.lineWidth = Math.max(0.5, 0.7 * u);
  for (let i = 0; i < 8; i++) {
    const a = P.R * (1.27 + i * 0.09);
    ctx.strokeStyle = `rgba(255,240,215,${0.08 + 0.1 * (0.5 + 0.5 * k.wave(4 + (i % 4) * 2, i * 0.13))})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, a, a * 0.22, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------------------------------------------------------- pixel art */

// Original pixel critters (a one-eyed blob, a bat and a little robot), two frames each.
const ALIEN_A = [
  ["..#####..", ".#######.", "###...###", "##..#..##", "###...###", ".#######.", "#.#...#.#", "#.......#"],
  ["..#####..", ".#######.", "###...###", "##.#...##", "###...###", ".#######.", ".#.#.#.#.", "..#...#.."],
];
const ALIEN_B = [
  ["#.........#", "##.......##", "###.#.#.###", "###########", ".###.#.###.", "..#######..", "...#...#...", "..........."],
  ["...........", "....#.#....", "#..#####..#", "###########", "####.#.####", ".#.#####.#.", "...#...#...", "..#.....#.."],
];
const ALIEN_C = [
  ["....#.#....", "...#####...", "..#.###.#..", ".#########.", ".##.###.##.", "..#######..", "..#.....#..", ".##.....##."],
  ["....#.#....", "...#####...", "..###.###..", ".#########.", ".##.###.##.", "..#######..", ".#.......#.", "##.......##"],
];
const UFO = [[".....######.....", "...##########...", "..############..", ".##.##.##.##.##.", "################", "..###..##..###..", "...#........#..."]];
const SHIP = [[".....#.....", "....###....", "....###....", ".#########.", "###########", "###########", "###########"]];
const SHIELD = [["....##############....", "...################...", "..##################..", ".####################.", "######################", "######################", "######################", "#######........#######", "######..........######"]];

function drawBits(ctx: C, rows: string[], x: number, y: number, px: number, col: string) {
  ctx.fillStyle = col;
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) if (row[i] === "#") ctx.fillRect(Math.round(x + i * px), Math.round(y + j * px), px, px);
  }
}

function pixelBurst(ctx: C, x: number, y: number, px: number, f: number, col: string) {
  ctx.fillStyle = col;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU, d = (2 + f * 8) * px;
    ctx.globalAlpha = 1 - f;
    ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), px, px);
  }
  ctx.globalAlpha = 1;
}

/** A tiny 3×5 pixel font for the score line. */
const FONT3: Record<string, string[]> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"], "1": [".#.", "##.", ".#.", ".#.", "###"], "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", ".##", "..#", "###"], "4": ["#.#", "#.#", "###", "..#", "..#"], "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"], "7": ["###", "..#", ".#.", ".#.", ".#."], "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"], S: ["###", "#..", "###", "..#", "###"], C: ["###", "#..", "#..", "#..", "###"],
  O: ["###", "#.#", "#.#", "#.#", "###"], R: ["##.", "#.#", "##.", "#.#", "#.#"], E: ["###", "#..", "##.", "#..", "###"],
  H: ["#.#", "#.#", "###", "#.#", "#.#"], I: ["###", ".#.", ".#.", ".#.", "###"],
};
function pixelText(ctx: C, text: string, x: number, y: number, px: number, col: string) {
  let cx = x;
  for (const ch of text) {
    const g = FONT3[ch];
    if (g) drawBits(ctx, g, cx, y, px, col);
    cx += 4 * px;
  }
}

/* ---------------------------------------------------------------- crystal */

type CrystalG = { cx: number; cy: number; R: number };
function crystalGeom(W: number, H: number): CrystalG {
  return { cx: W * 0.86, cy: H * 0.2, R: Math.min(W, H) * 0.14 };
}

/** A faceted gem (an elongated octahedron with a flat waist), turning in 3D. */
function crystal(ctx: C, G: CrystalG, u: number, spin: number) {
  const ring = 6;
  const pts: [number, number, number][] = [[0, -1.35, 0], [0, 1.05, 0]];
  for (let i = 0; i < ring; i++) {
    const a = (i / ring) * TAU;
    pts.push([Math.cos(a) * 0.72, -0.25, Math.sin(a) * 0.72]);
  }
  const tiltX = 0.35;
  const proj = pts.map(([x, y, z]) => {
    const cs = Math.cos(spin), sn = Math.sin(spin);
    let X = x * cs + z * sn, Z = -x * sn + z * cs;
    const Y = y * Math.cos(tiltX) - Z * Math.sin(tiltX);
    Z = y * Math.sin(tiltX) + Z * Math.cos(tiltX);
    return { x: G.cx + X * G.R, y: G.cy + Y * G.R, z: Z };
  });
  const faces: [number, number, number][] = [];
  for (let i = 0; i < ring; i++) {
    const a = 2 + i, b = 2 + ((i + 1) % ring);
    faces.push([0, a, b], [1, b, a]);
  }
  const spectrum = ["255,90,120", "255,180,70", "255,240,120", "120,255,170", "90,210,255", "150,130,255"];
  const shaded = faces
    .map((f) => {
      const [A, B, Cc] = f.map((i) => proj[i]);
      const cross = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
      return { f, z: (A.z + B.z + Cc.z) / 3, facing: cross < 0 };
    })
    .sort((a, b) => a.z - b.z);
  ctx.save();
  glow(ctx, G.cx, G.cy, G.R * 2, "rgba(190,170,255,0.25)");
  for (const [n, s] of shaded.entries()) {
    const [A, B, Cc] = s.f.map((i) => proj[i]);
    const col = spectrum[n % spectrum.length];
    const g = ctx.createLinearGradient(A.x, A.y, (B.x + Cc.x) / 2, (B.y + Cc.y) / 2);
    g.addColorStop(0, s.facing ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.12)");
    g.addColorStop(1, `rgba(${col},${s.facing ? 0.38 : 0.14})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(Cc.x, Cc.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = s.facing ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.18)";
    ctx.lineWidth = (s.facing ? 1.3 : 0.8) * u;
    ctx.stroke();
  }
  ctx.restore();
}

/** A four-pointed star glint. */
function sparkle(ctx: C, x: number, y: number, s: number, u: number) {
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s * 0.18, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s * 0.18, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.moveTo(x - s * 0.6, y);
  ctx.quadraticCurveTo(x, y, x, y - s * 0.12);
  ctx.quadraticCurveTo(x, y, x + s * 0.6, y);
  ctx.quadraticCurveTo(x, y, x, y + s * 0.12);
  ctx.quadraticCurveTo(x, y, x - s * 0.6, y);
  ctx.fill();
  glow(ctx, x, y, s * 0.8, "rgba(255,255,255,0.5)");
  void u;
}


/* ---------------------------------------------------------------- helpers for the rebuilt scenes */

/** A soft glow drawn once per colour and stamped many times (much faster than a new gradient each time). */
const glowSprites = new Map<string, HTMLCanvasElement>();
function glowSprite(rgb: string) {
  let c = glowSprites.get(rgb);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},1)`);
  gr.addColorStop(0.18, `rgba(${rgb},0.75)`);
  gr.addColorStop(0.45, `rgba(${rgb},0.22)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowSprites.set(rgb, c);
  return c;
}

/** Very faint, very dense stars: the dust that makes the sky feel deep. */
function starDust(ctx: C, W: number, H: number, u: number, seed: number, density: number) {
  const r = rng(seed);
  const n = Math.round((W * H) / density);
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.15 + r() * 0.35;
    ctx.fillStyle = r() > 0.8 ? "#c8dcff" : r() > 0.9 ? "#ffd9c4" : "#ffffff";
    const s = (0.4 + r() * 0.6) * u;
    ctx.fillRect(r() * W, r() * H, s, s);
  }
  ctx.globalAlpha = 1;
}

/** A bright star with soft diffraction spikes. */
function brightStar(ctx: C, x: number, y: number, s: number, rgb: string) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, x, y, s * 6, `rgba(${rgb},0.35)`);
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const g = ctx.createLinearGradient(x - dx * s * 9, y - dy * s * 9, x + dx * s * 9, y + dy * s * 9);
    g.addColorStop(0, `rgba(${rgb},0)`);
    g.addColorStop(0.5, `rgba(${rgb},0.8)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    if (dx) ctx.fillRect(x - s * 9, y - s * 0.12, s * 18, s * 0.24);
    else ctx.fillRect(x - s * 0.12, y - s * 9, s * 0.24, s * 18);
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, s * 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A nebula: hundreds of soft clouds along a curving band, colours shifting along it, cut by dark dust. */
function nebula(
  ctx: C, W: number, H: number, u: number,
  o: { seed: number; from: [number, number]; via: [number, number]; to: [number, number]; width: number; cols: string[] },
) {
  const r = rng(o.seed), m = Math.min(W, H);
  const at = (t: number) => {
    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
    return [W * (a * o.from[0] + b * o.via[0] + c * o.to[0]), H * (a * o.from[1] + b * o.via[1] + c * o.to[1])];
  };
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 260; i++) {
    const t = r(), [x, y] = at(t), spread = m * o.width * (0.3 + r() * 0.7);
    const px = x + (r() - 0.5) * spread, py = y + (r() - 0.5) * spread * 0.7;
    const col = o.cols[Math.min(o.cols.length - 1, Math.floor(t * o.cols.length + (r() - 0.5)))] ?? o.cols[0];
    glow(ctx, px, py, m * (0.04 + r() * 0.14), `rgba(${col},${0.03 + r() * 0.06})`);
  }
  // bright knots
  for (let i = 0; i < 24; i++) {
    const [x, y] = at(r());
    glow(ctx, x + (r() - 0.5) * m * 0.1, y + (r() - 0.5) * m * 0.08, m * (0.01 + r() * 0.03), "rgba(255,240,255,0.25)");
  }
  ctx.restore();
  // dark dust lanes
  for (let i = 0; i < 70; i++) {
    const [x, y] = at(r());
    glow(ctx, x + (r() - 0.5) * m * o.width * 0.6, y + (r() - 0.5) * m * o.width * 0.3, m * (0.02 + r() * 0.06), "rgba(2,2,10,0.35)");
  }
  void u;
}

/** Where the galaxy sits. */
function galaxyGeom(W: number, H: number) {
  return { cx: W * 0.5, cy: H * 0.46, R: Math.min(W, H) * 0.62 };
}

/** A two-armed spiral galaxy seen from above, built once from thousands of stars and turned each frame. */
const galaxyTextures = new Map<string, HTMLCanvasElement>();
function galaxyTexture(R: number, s: number) {
  const px = Math.min(2200, Math.ceil(R * 2 * s));
  const key = `${px}`;
  let c = galaxyTextures.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d")!;
  g.translate(px / 2, px / 2);
  const k = px / 2; // 1 = the galaxy's radius
  g.globalCompositeOperation = "lighter";
  // a soft disk under the arms
  const disk = g.createRadialGradient(0, 0, 0, 0, 0, k);
  disk.addColorStop(0, "rgba(255,220,180,0.55)");
  disk.addColorStop(0.25, "rgba(200,170,255,0.18)");
  disk.addColorStop(0.7, "rgba(90,110,255,0.06)");
  disk.addColorStop(1, "rgba(60,80,255,0)");
  g.fillStyle = disk;
  g.beginPath();
  g.arc(0, 0, k, 0, TAU);
  g.fill();
  const r = rng(233);
  const dot = (x: number, y: number, size: number, col: string, a: number) => {
    g.globalAlpha = a;
    g.fillStyle = col;
    g.fillRect(x * k, y * k, size, size);
    g.fillRect(-x * k, -y * k, size, size); // the mirror star on the other arm, so a half turn looks identical
  };
  const sz = Math.max(1, px / 700);
  for (let i = 0; i < 7000; i++) {
    const t = Math.pow(r(), 0.8); // 0 = centre, 1 = edge
    const a = t * 4.6 + (r() - 0.5) * (0.35 + t * 0.5);
    const d = 0.06 + t * 0.94;
    const x = Math.cos(a) * d + (r() - 0.5) * 0.05, y = Math.sin(a) * d + (r() - 0.5) * 0.05;
    const col = t < 0.2 ? "#ffe8c8" : r() > 0.85 ? "#ff9ad0" : r() > 0.5 ? "#bcd4ff" : "#ffffff";
    dot(x, y, sz * (r() > 0.97 ? 2.2 : 1), col, 0.25 + r() * 0.6);
  }
  // pink star-forming knots along the arms
  for (let i = 0; i < 60; i++) {
    const t = 0.25 + r() * 0.7, a = t * 4.6 + (r() - 0.5) * 0.25, d = 0.06 + t * 0.94;
    g.globalAlpha = 0.5;
    const x = Math.cos(a) * d * k, y = Math.sin(a) * d * k, rr = k * (0.01 + r() * 0.02);
    for (const sgn of [1, -1]) {
      const gr = g.createRadialGradient(x * sgn, y * sgn, 0, x * sgn, y * sgn, rr);
      gr.addColorStop(0, "rgba(255,150,210,0.8)");
      gr.addColorStop(1, "rgba(255,150,210,0)");
      g.fillStyle = gr;
      g.fillRect(x * sgn - rr, y * sgn - rr, rr * 2, rr * 2);
    }
  }
  g.globalAlpha = 1;
  // dark dust along the inner edge of each arm
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 400; i++) {
    const t = 0.15 + r() * 0.7, a = t * 4.6 - 0.3, d = 0.06 + t * 0.94;
    const x = Math.cos(a) * d * k, y = Math.sin(a) * d * k, rr = k * (0.012 + r() * 0.02);
    g.globalAlpha = 0.25;
    g.beginPath();
    g.arc(x, y, rr, 0, TAU);
    g.arc(-x, -y, rr, 0, TAU);
    g.fill();
  }
  if (galaxyTextures.size > 4) galaxyTextures.delete(galaxyTextures.keys().next().value!);
  galaxyTextures.set(key, c);
  return c;
}

/** A mountain range lit by the moon: snow on the moon-facing ridges, a soft gradient down to its foot. */
function mountainRange(
  ctx: C, W: number, H: number, u: number,
  o: { base: number; h: number; col: number[]; snow: number; seed: number }, moonX: number,
) {
  const r = rng(o.seed);
  const pts: [number, number][] = [[-W * 0.05, H * o.base]];
  let x = -W * 0.05;
  while (x < W * 1.05) {
    x += W * (0.05 + r() * 0.09);
    pts.push([x, H * (o.base - o.h * (0.25 + r() * 0.75))]);
    x += W * (0.03 + r() * 0.06);
    pts.push([x, H * (o.base - o.h * (0.1 + r() * 0.3))]);
  }
  pts.push([W * 1.05, H * o.base], [W * 1.05, H], [-W * 0.05, H]);
  const [cr, cg, cb] = o.col;
  const g = ctx.createLinearGradient(0, H * (o.base - o.h), 0, H * o.base);
  g.addColorStop(0, `rgb(${cr + 30},${cg + 35},${cb + 40})`);
  g.addColorStop(1, `rgb(${cr},${cg},${cb})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fill();
  // soft snow caps: each peak fades from snow to rock, brighter on the side facing the moon
  ctx.save();
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.clip();
  for (let i = 1; i < pts.length - 3; i++) {
    const [px, py] = pts[i], [lx, ly] = pts[i - 1], [nx, ny] = pts[i + 1];
    if (py > ly || py > ny) continue; // only real peaks
    const depth = Math.min(ly, ny) - py;
    if (depth < H * 0.03) continue;
    const capH = depth * 0.55;
    for (const side of [-1, 1]) {
      const [ex, ey] = side < 0 ? [lx, ly] : [nx, ny];
      const lit = (side > 0) === (moonX > px) ? 1 : 0.45;
      const g = ctx.createLinearGradient(0, py, 0, py + capH);
      g.addColorStop(0, `rgba(225,238,255,${o.snow * lit})`);
      g.addColorStop(0.6, `rgba(205,222,250,${o.snow * lit * 0.55})`);
      g.addColorStop(1, "rgba(200,220,250,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(px, py);
      const q = capH / Math.max(1, ey - py);
      ctx.lineTo(px + (ex - px) * q, py + capH);
      ctx.lineTo(px, py + capH);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  void u;
}

/** A layered pine silhouette. */
function pine(ctx: C, x: number, base: number, h: number, w: number) {
  ctx.beginPath();
  ctx.moveTo(x, base - h);
  const tiers = 5;
  for (let t = 1; t <= tiers; t++) {
    const yy = base - h + (h * t) / tiers;
    ctx.lineTo(x + (w * t) / tiers, yy);
    ctx.lineTo(x + ((w * t) / tiers) * 0.4, yy);
  }
  ctx.lineTo(x + w * 0.08, base);
  ctx.lineTo(x - w * 0.08, base);
  for (let t = tiers; t >= 1; t--) {
    const yy = base - h + (h * t) / tiers;
    ctx.lineTo(x - ((w * t) / tiers) * 0.4, yy);
    ctx.lineTo(x - (w * t) / tiers, yy);
  }
  ctx.closePath();
  ctx.fill();
}

/** Towering storm clouds: soft blobs, light on top and dark underneath, in three layers. */
function stormClouds(ctx: C, W: number, H: number, u: number, seed: number) {
  const r = rng(seed), m = Math.min(W, H);
  for (let layer = 0; layer < 3; layer++) {
    const yBase = H * (0.15 + layer * 0.18);
    for (let i = 0; i < 46; i++) {
      const x = r() * W * 1.2 - W * 0.1, y = yBase + (r() - 0.5) * H * 0.18, rad = m * (0.06 + r() * 0.12);
      const g = ctx.createRadialGradient(x, y - rad * 0.5, 0, x, y, rad);
      const top = 95 + layer * 12;
      g.addColorStop(0, `rgba(${top},${top + 12},${top + 38},0.6)`);
      g.addColorStop(0.6, `rgba(${30 + layer * 6},${36 + layer * 6},${52 + layer * 6},0.5)`);
      g.addColorStop(1, "rgba(15,18,28,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, TAU);
      ctx.fill();
    }
  }
  void u;
}

/** A branching lightning bolt from (x, y0) down to y1. */
function boltPath(x: number, y0: number, y1: number, u: number, seed: number) {
  const r = rng(seed);
  const p = new Path2D();
  const walk = (sx: number, sy: number, ey: number, depth: number) => {
    let cx = sx, cy = sy;
    p.moveTo(cx, cy);
    while (cy < ey) {
      cx += (r() - 0.5) * 40 * u;
      cy += (10 + r() * 22) * u;
      p.lineTo(cx, cy);
      if (depth < 2 && r() > 0.86) {
        const bx = cx, by = cy;
        walk(bx, by, by + (ey - by) * (0.2 + r() * 0.3), depth + 1);
        p.moveTo(bx, by);
      }
    }
  };
  walk(x, y0, y1, 0);
  return p;
}

/* ---------------------------------------------------------------- the finishing layer */

/** How strong a vignette each scene gets (grain is kept in the table but no longer drawn).
 *  Light, pastel scenes get a gentle, tinted one; scenes with their own look (holo, chrome, code rain, arcade) get none. */
const FINISH: Partial<Record<SceneId, { grain: number; vignette: number; tint?: string }>> = {
  sakura: { grain: 0.04, vignette: 0.12, tint: "120,60,120" },
  planes: { grain: 0.035, vignette: 0.1, tint: "40,80,140" },
  snowfall: { grain: 0.035, vignette: 0.1, tint: "60,80,140" },
  bubbles: { grain: 0.035, vignette: 0.1, tint: "120,80,140" },
  comic: { grain: 0.05, vignette: 0.18, tint: "120,20,40" },
  dunes: { grain: 0.05, vignette: 0.28, tint: "90,40,30" },
  sea: { grain: 0.035, vignette: 0.15, tint: "20,60,120" },
  cometsky: { grain: 0.04, vignette: 0.2 },
  holo: { grain: 0, vignette: 0 },
  chrome: { grain: 0, vignette: 0 },
  coderain: { grain: 0.03, vignette: 0 },
  arcade: { grain: 0.03, vignette: 0 },
};
function finish(ctx: C, id: SceneId, W: number, H: number) {
  const f = FINISH[id] ?? { grain: 0.06, vignette: 0.5 };
  if (f.vignette > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    const tint = f.tint ?? "0,0,6";
    g.addColorStop(0, `rgba(${tint},0)`);
    g.addColorStop(1, `rgba(${tint},${f.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // No film grain here: random noise roughly doubles the size of GIF exports.
}


/* ---------------------------------------------------------------- helpers for city lights, ocean breeze, campfire */

type Tower = { x: number; y: number; w: number; top: string; bottom: string; lit: number; seed: number; spire: number };
const cityCache = new Map<string, { layers: Tower[][]; beacons: { x: number; y: number; off: number }[]; ground: number; road: number; lane: number }>();
/** The skyline: three layers of towers, far ones hazy and short, near ones dark and tall. */
function cityLayout(W: number, H: number, u: number) {
  const key = `${W}x${H}`;
  const hit = cityCache.get(key);
  if (hit) return hit;
  const ground = H * 0.84, r = rng(3230);
  const specs = [
    { hMin: 0.12, hMax: 0.34, wMin: 0.03, wMax: 0.06, top: "#3a3f72", bottom: "#4b4470", lit: 0.25 },
    { hMin: 0.18, hMax: 0.48, wMin: 0.04, wMax: 0.08, top: "#1d2247", bottom: "#2a2648", lit: 0.35 },
    { hMin: 0.1, hMax: 0.36, wMin: 0.06, wMax: 0.11, top: "#0b0d1f", bottom: "#100f1d", lit: 0.42 },
  ];
  const layers: Tower[][] = [];
  const beacons: { x: number; y: number; off: number }[] = [];
  for (const sp of specs) {
    const row: Tower[] = [];
    let x = -W * 0.02;
    while (x < W) {
      const w = W * (sp.wMin + r() * (sp.wMax - sp.wMin)), h = H * (sp.hMin + r() * (sp.hMax - sp.hMin));
      const spire = r() > 0.85 ? h * 0.15 : 0;
      row.push({ x, y: ground - h, w, top: sp.top, bottom: sp.bottom, lit: sp.lit, seed: Math.floor(r() * 1e6), spire });
      if (sp === specs[1] && h > H * 0.36) beacons.push({ x: x + w / 2, y: ground - h - spire, off: r() });
      x += w + W * 0.004 * r();
    }
    layers.push(row);
  }
  const out = { layers, beacons, ground, road: ground + H * 0.05, lane: H * 0.03 };
  if (cityCache.size > 6) cityCache.delete(cityCache.keys().next().value!);
  cityCache.set(key, out);
  void u;
  return out;
}

/** A fluffy daytime cloud with a flat, slightly shaded base. */
function puffCloud(ctx: C, cx: number, cy: number, cw: number) {
  const g = ctx.createLinearGradient(0, cy - cw * 0.25, 0, cy + cw * 0.06);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#dbe9f6");
  ctx.fillStyle = g;
  ctx.beginPath();
  for (const [dx, dy, rr] of [[-0.3, 0, 0.16], [-0.12, -0.08, 0.2], [0.1, -0.12, 0.22], [0.3, -0.02, 0.16], [0.42, 0.02, 0.1], [-0.44, 0.02, 0.09]]) {
    ctx.moveTo(cx + dx * cw + rr * cw, cy + dy * cw);
    ctx.arc(cx + dx * cw, cy + dy * cw, rr * cw, 0, TAU);
  }
  ctx.fill();
}

/** Where the campfire sits: lower right, clear of the code window. */
function fireGeom(W: number, H: number) {
  const size = Math.min(W, H) * 0.2;
  return { x: W * 0.82, y: H * 0.86, ground: H * 0.8, size };
}

/** Fixed trace layout for the circuit scene (same every call for a given size). */
/** Neon signs for the rainy street (same positions for the still and moving layers). */
type Sign = { x: number; y: number; w: number; h: number; col: string; glow: string; bars: number; flicker: boolean; period: number; off: number };
const signCache = new Map<string, Sign[]>();
function neonSigns(W: number, H: number, u: number): Sign[] {
  const key = `${W}x${H}x${u}`;
  const hit = signCache.get(key);
  if (hit) return hit;
  const r = rng(303), hz = H * 0.7, out: Sign[] = [];
  const cols: [string, string][] = [["#ff3d8b", "rgba(255,61,139,0.5)"], ["#2ef2ff", "rgba(46,242,255,0.45)"], ["#ffd23d", "rgba(255,210,61,0.45)"], ["#b56bff", "rgba(181,107,255,0.5)"]];
  for (let i = 0; i < 9; i++) {
    const left = i % 2 === 0, vertical = r() > 0.35;
    const w = (vertical ? 16 + r() * 10 : 46 + r() * 40) * u, h = (vertical ? 60 + r() * 70 : 18 + r() * 12) * u;
    const x = left ? r() * W * 0.3 : W - r() * W * 0.3 - w;
    const y = hz * (0.18 + r() * 0.55);
    const [col, glowCol] = cols[Math.floor(r() * cols.length)];
    out.push({ x, y, w, h, col, glow: glowCol, bars: vertical ? 3 + Math.floor(r() * 2) : 1, flicker: r() > 0.7, period: 1.5 + r() * 2, off: r() });
  }
  signCache.set(key, out);
  return out;
}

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

// Layer cache, least-recently-used first. Limited by total pixels rather than count, so the
// many tiny thumbnails never push out the big full-screen layers (which are slow to rebuild).
const LAYER_PIXEL_BUDGET = 28_000_000; // ≈110 MB of canvas memory
let layerPixels = 0;
function remember(key: string, c: HTMLCanvasElement) {
  layers.set(key, c);
  layerPixels += c.width * c.height;
  while (layerPixels > LAYER_PIXEL_BUDGET && layers.size > 1) {
    const [oldKey, old] = layers.entries().next().value!;
    if (oldKey === key) break;
    layers.delete(oldKey);
    layerPixels -= old.width * old.height;
  }
}




/** The moment (as a fraction of the loop) a still image is taken from, for scenes that look wrong at 0 s:
 *  the graph search hasn't started yet, the train hasn't reached the bridge, a cloud covers the sun. */
const STILL_AT: Partial<Record<SceneId, number>> = { graph: 0.6, dusktrain: 0.42, dunes: 0.6 };
function layer(id: SceneId, which: "base" | "top" | "still" | "finish", W: number, H: number, k: number) {
  const key = `${id}:${which}:${W}x${H}@${k}`;
  let c = layers.get(key);
  if (c) {
    // mark as recently used
    layers.delete(key);
    layers.set(key, c);
    return c;
  }
  c = document.createElement("canvas");
  c.width = Math.round(W * k);
  c.height = Math.round(H * k);
  const ctx = c.getContext("2d")!;
  ctx.scale(k, k);
  const u = unit(W, H);
  const sc = SCENE[id] ?? SCENE.space;
  if (which === "base") sc.base(ctx, W, H, u);
  else if (which === "top") sc.top?.(ctx, W, H, u);
  else if (which === "finish") finish(ctx, id, W, H);
  else {
    sc.base(ctx, W, H, u);
    sc.live?.(ctx, W, H, u, clock(STILL_AT[id] ?? 0, 8));
    sc.top?.(ctx, W, H, u);
    finish(ctx, id, W, H);
  }
  remember(key, c);
  return c;
}

/**
 * Build a scene's still layers ahead of time (e.g. the next scene in a slideshow), so switching
 * to it later costs nothing. The background and foreground are built in separate small steps,
 * with a pause between, so the page never freezes. Safe to call repeatedly.
 */
export function prepareScene(id: SceneId, W0: number, H0: number, k0 = 1): Promise<void> {
  const [W, H, k] = norm(W0, H0, k0);
  const sc = SCENE[id];
  if (!sc || typeof document === "undefined") return Promise.resolve();
  const steps: ("base" | "top" | "still" | "finish")[] = sc.live ? (sc.top ? ["base", "top", "finish"] : ["base", "finish"]) : ["still"];
  return steps.reduce<Promise<void>>(
    (p, which) => p.then(() => new Promise<void>((r) => setTimeout(() => (layer(id, which, W, H, k), r()), 30))),
    Promise.resolve(),
  );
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
  ctx.drawImage(layer(id, "finish", W, H, k), 0, 0, W, H);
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
