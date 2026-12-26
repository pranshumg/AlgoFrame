/**
 * Desktop-style wallpapers: original abstract pictures (no outside images), drawn by small shaders
 * on the graphics card. That gives every pixel its own lighting, keeps them sharp at any size, and
 * lets them move in Live mode. All motion is built from whole turns of one angle, so loops are seamless.
 */

import { colors, readyShader, runShader, type Values } from "./gl";

export type WallpaperId = "tide" | "canyon" | "lagoon" | "dawn" | "bloom" | "halo" | "silk" | "haze" | "dunes" | "glass" | "ink" | "mono";

/** `light`: text drawn straight on the picture should be dark. `plain`: colours used if there's no WebGL. */
export const WALLPAPERS: { id: WallpaperId; label: string; light?: boolean; plain: string[] }[] = [
  { id: "tide", label: "Tide", plain: ["#2f8bff", "#5a3df0", "#f58bd0"] },
  { id: "canyon", label: "Canyon", plain: ["#ffd08a", "#f2495f", "#4c1250"] },
  { id: "lagoon", label: "Lagoon", plain: ["#c9f7dc", "#1fa7c4", "#083a68"] },
  { id: "dawn", label: "Dawn", light: true, plain: ["#ffe6d8", "#ecc4f2", "#b5c8ff"] },
  { id: "bloom", label: "Bloom", plain: ["#5f7bff", "#e06bff", "#ff9a6b"] },
  { id: "halo", label: "Halo", plain: ["#1a1450", "#7a3fe0", "#ff9a8a"] },
  { id: "silk", label: "Silk", plain: ["#05070f", "#1d3a8f", "#05070f"] },
  { id: "haze", label: "Haze", light: true, plain: ["#ffc4d6", "#f3ecff", "#a9c8ff"] },
  { id: "dunes", label: "Dunes", plain: ["#f7b58a", "#d9704f", "#4a2550"] },
  { id: "glass", label: "Glass", plain: ["#1b1f6b", "#6a4df0", "#ff7fb0"] },
  { id: "ink", label: "Ink", plain: ["#0a1238", "#1f6fd0", "#ff6a5c"] },
  { id: "mono", label: "Mono", plain: ["#0a0a0b", "#3a3a3d", "#0a0a0b"] },
];

export const isWallpaper = (id: unknown): id is WallpaperId => WALLPAPERS.some((w) => w.id === id);

// ---------- shaders ----------

const WAVES = `
uniform vec3 S[3];    // sky, top left to bottom right
uniform vec3 C[15];   // three colours a sheet: left, middle, right
uniform vec4 F[5];    // height, tilt, size, phase
uniform vec3 G;       // the glow in the sky
uniform vec4 K;       // glow x, glow y, shadow strength, depth of colour at the foot
vec3 paint(vec2 uv, vec2 q, float px){
  float hy = R.y * px;
  float a = sat(uv.x * .55 + uv.y * .75);
  vec3 c = a < .5 ? mix(S[0], S[1], smoothstep(0., .5, a)) : mix(S[1], S[2], smoothstep(.5, 1., a));
  c = mix(c, G, .9 * exp(-5. * dot(q - K.xy, q - K.xy)));
  for (int i = 0; i < 5; i++){
    float n = float(i), x = q.x;
    float s1 = .42 * sin(T + n * 1.7), s2 = .5 * cos(T + n * 2.3);
    float p1 = x * 2.5 + F[i].w + s1, p2 = x * 4.3 - F[i].w * 1.7 + s2;
    float f = F[i].x + F[i].y * x + F[i].z * (sin(p1) + .36 * sin(p2)) + .008 * sin(T + n);
    float slope = (F[i].y + F[i].z * (2.5 * cos(p1) + 1.548 * cos(p2))) * hy;
    float d = (uv.y - f) * hy / sqrt(1. + slope * slope);
    // the sheet's soft shadow on whatever is behind it
    float up = max(-d, 0.);
    c = shade(c, K.z * (.75 * exp(-up * 13.) + .55 * exp(-up * 42.)));
    if (d < -2. * px) continue;
    float m = smoothstep(-px, px, d), e = max(d, 0.);
    // colour flows across the sheet and bends with its folds
    float bend = .22 * sin(e * 5. + x * 1.7 + F[i].w + s2);
    float h = sat(x * .62 + .5 + bend);
    vec3 b = h < .5 ? mix(C[i*3], C[i*3+1], smoothstep(0., .5, h)) : mix(C[i*3+1], C[i*3+2], smoothstep(.5, 1., h));
    // which way the cloth faces: slopes to the upper left catch the light
    float face = slope / sqrt(1. + slope * slope);
    float lit = .5 - .75 * face;
    b = shade(b, K.w * smoothstep(.02, .5, e));
    float fold = sin(e * 10.5 - x * 2.2 + F[i].w * 2. + s1 * 2.);
    b = shade(b, .2 * K.w * (1. - fold) * smoothstep(.03, .2, e));
    vec3 hi = pow(b, vec3(.5));
    b = mix(b, hi, sat(lit + .25) * (.7 * exp(-e * 8.) + .12));
    b = mix(b, vec3(1), .55 * sat(lit + .35) * exp(-e * 95.));
    c = mix(c, b, m);
  }
  return c;
}`;

const BLOOM = `
uniform vec3 C[8];
vec3 pal(float t){ t = sat(t) * 7.; int i = int(min(floor(t), 6.)); return mix(C[i], C[i+1], smoothstep(0., 1., t - float(i))); }
// distance to a petal: two half ovals of the same width, the lower one long
float oval(vec2 p, vec2 r){ float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, 1e-4); }
void petal(inout vec3 c, vec2 p, float an, float len, float r2, float t, float px, float row){
  float s = sin(an), k = cos(an);
  p = vec2(k * p.x + s * p.y, -s * p.x + k * p.y);
  float m = len * .6, up = p.y - m;
  float d = oval(vec2(p.x, up), vec2(r2, up > 0. ? len - m : m * 1.04));
  c = shade(c, .85 * exp(-max(d, 0.) * 17.));
  if (d > 2. * px) return;
  float y = sat(p.y / len), v = up / (up > 0. ? len - m : m * 1.04), w = r2 * sqrt(max(1. - v * v, .0004));
  float nx = clamp(p.x / w, -1., 1.), e = max(-d, 0.);
  vec3 b = mix(pal(t - .1), pal(t + .13), smoothstep(-1., 1., nx + (y - .6) * 1.4));
  // cupped like a real petal: one side turned to the light, a soft valley down the middle
  b = shade(b, .36 * smoothstep(-.5, 1., nx) + .22 * exp(-nx * nx * 14.) * smoothstep(1., .5, y));
  b = mix(b, vec3(1), smoothstep(.4, 1., y) * (.3 - .16 * nx));
  b = mix(b, shade(b, 1.6) * vec3(.62, .45, .95), smoothstep(.62, .05, y) * .8);
  b = mix(b, vec3(1), smoothstep(.2, .8, y) * (.6 * exp(-e * 110.) + .22 * exp(-e * 18.) * (.6 - .4 * nx)));
  c = mix(c, b, smoothstep(px, -px, d));
}
vec3 paint(vec2 uv, vec2 q, float px){
  float hy = R.y * px, hx = R.x * px;
  vec3 c = mix(vec3(.05,.06,.26), vec3(.17,.07,.42), uv.y);
  c += vec3(.22,.1,.55) * exp(-3.2 * dot(q - vec2(0., hy * .4), q - vec2(0., hy * .4)));
  vec2 p = vec2(q.x, hy * .5 + .1 - q.y);
  float L = length(vec2(min(hx, .9) * .5, hy)) * 1.02;
  // three rows, the back one first; in each row the outer petals first, the middle one last
  for (int r = 0; r < 3; r++){
    float fr = float(r), n = 5. - fr, open = 1.36 - fr * .13 + .045 * sin(T - fr * .9);
    float len = L * (1.04 - fr * .235) * (1. + .012 * cos(T - fr)), wide = L * (.142 - fr * .014);
    for (int i = 0; i < 5; i++){
      float k = n - float(i);
      if (k < 1.) break;
      float a = open * (k - .5 * mod(fr, 2.)) / 4.6;
      float t = .5 + a * .36;
      petal(c, p, a, len, wide, t, px, fr);
      petal(c, p, -a, len, wide, 1. - t, px, fr);
    }
    if (r != 1) petal(c, p, .012 * sin(T + fr), len, wide, .5, px, fr);
  }
  return c;
}`;

const HALO = `
uniform vec3 C[9];
vec3 paint(vec2 uv, vec2 q, float px){
  float hy = R.y * px, hx = R.x * px;
  vec2 o0 = vec2(0., hy * .5 + .04);
  float M = length(vec2(hx * .5, hy + .04));
  vec3 c = mix(C[0], C[1], uv.y);
  vec2 L = normalize(vec2(-.62 + .3 * sin(T), -.78));
  for (int i = 0; i < 8; i++){
    float n = float(i);
    float r = M * (.985 - n * .117) + .011 * sin(T - n * .8);
    // the rings lean a little, each further than the last, which gives the tunnel its depth
    vec2 p = q - o0 - vec2(.014 * n * sin(T + n * .2), 0.);
    float l = length(p), d = l - r;
    c = shade(c, .95 * exp(-max(d, 0.) * 17.));
    if (d > 2. * px) continue;
    float e = max(-d, 0.), f = dot(p / max(l, 1e-4), L);
    vec3 b = mix(C[i], C[i+1], smoothstep(-.9, .9, p.x / r + .35 * f));
    b = shade(b, .55 * sat(.5 - .6 * f) + .3 * smoothstep(0., M * .117, e));
    b = mix(b, mix(b, vec3(1), .6), sat(.35 + .75 * f) * (.55 * exp(-e * 24.)));
    b = mix(b, vec3(1), .6 * sat(.3 + .8 * f) * exp(-e * 150.));
    c = mix(c, b, smoothstep(px, -px, d));
  }
  float g = length(q - o0);
  c += vec3(1., .72, .5) * (.3 * exp(-g * 5.));
  return c;
}`;

const SILK = `
// one see-through ribbon: threads side by side, brighter where the cloth folds and they bunch up
vec3 ribbon(float x, float y, float ph, float wide, float px, vec3 c0, vec3 c1, vec3 c2){
  vec3 s = vec3(0);
  float prev = 0.;
  for (int i = 0; i <= 30; i++){
    float v = float(i) / 30.;
    float yy = .15 * sin(x * 1.9 + ph + .25 * sin(T))
             + wide * (v - .5) * (.35 + sin(x * 1.5 + ph * 1.3 + .26 * cos(T)))
             + .13 * sin(v * 3.6 + x * 2.6 + ph + .32 * sin(T + 1.)) * cos(x * 1.1 - ph);
    if (i > 0){
      float a = min(prev, yy), b = max(prev, yy), g = b - a, w = max(px * 1.5, .0035);
      float cover = smoothstep(a - w, a + w, y) * smoothstep(b + w, b - w, y);
      if (g < 2. * w) cover = max(cover, exp(-pow((y - (a + b) * .5) / w, 2.)));
      vec3 k = mix(mix(c0, c1, smoothstep(-.75, .05, x + v * .3)), c2, smoothstep(0., .85, x + v * .25));
      s += k * cover * .0052 / (g + .0085) * (.45 + .55 * sin(v * PI));
    }
    prev = yy;
  }
  return s;
}
vec3 paint(vec2 uv, vec2 q, float px){
  float ca = .87, sa = .49;
  vec2 p = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
  vec3 c = mix(vec3(.012,.018,.05), vec3(.03,.045,.13), sat(.5 + p.x));
  c += vec3(.05,.12,.42) * exp(-4.5 * dot(p - vec2(.35,-.02), p - vec2(.35,-.02)));
  c += vec3(.2,.05,.38) * exp(-5.5 * dot(p - vec2(-.42,.05), p - vec2(-.42,.05)));
  vec3 s = ribbon(p.x, p.y + .17, 2.2, .62, px, vec3(.25,.2,1.), vec3(.1,.45,1.), vec3(.2,.95,.95)) * .55;
  s += ribbon(p.x, p.y - .03, .5, .5, px, vec3(.95,.22,.85), vec3(.45,.35,1.), vec3(.2,.8,1.));
  s += ribbon(p.x, p.y - .24, 4.1, .66, px, vec3(1.,.35,.5), vec3(.7,.2,1.), vec3(.25,.4,1.)) * .5;
  return c + (1. - exp(-s * 1.9));
}`;

const HAZE = `
vec2 warp(vec2 p){
  p += .34 * vec2(sin(p.y * 1.9 + .5 + .36 * sin(T)), cos(p.x * 2.1 + .36 * cos(T)));
  p += .2 * vec2(sin(p.y * 2.9 + 1.9 + .4 * cos(T + 1.)), cos(p.x * 2.6 + 2.4 + .4 * sin(T + 2.)));
  p += .1 * vec2(sin(p.y * 4.7 + 4.), cos(p.x * 4.3 + 1. + .3 * sin(T)));
  return p;
}
float cloth(vec2 p){ return sin(p.x * 4.2 + p.y * 3.) * .5 + sin(p.y * 5.6 - p.x * 2.2) * .3; }
vec3 paint(vec2 uv, vec2 q, float px){
  vec2 p = warp(q * 1.25);
  float a = .5 + .5 * sin(p.x * 2.3 + .6), b = .5 + .5 * sin(p.y * 2.5 - p.x * .9 + 1.4), d = .5 + .5 * sin((p.x + p.y) * 1.9 + 3.3);
  vec3 c = mix(vec3(1.,.62,.78), vec3(1.,.84,.6), a);
  c = mix(c, vec3(.62,.8,1.), smoothstep(.35, 1., b));
  c = mix(c, vec3(.8,.66,1.), smoothstep(.45, 1., d) * .85);
  // light falling across the folds
  float e = .012, h = cloth(p);
  vec2 n = vec2(cloth(warp((q + vec2(e, 0.)) * 1.25)) - h, cloth(warp((q + vec2(0., e)) * 1.25)) - h) / e;
  float l = dot(n, vec2(-.6, -.8)) / sqrt(5. + dot(n, n));
  c = mix(c, vec3(1), .62 * smoothstep(.0, .95, l));
  c = shade(c, .55 * smoothstep(.0, .95, -l));
  return c;
}`;

const DUNES = `
const float AT[5] = float[5](.16, -.42, .5, -.12, .62); // where each dune comes to its crest
vec3 paint(vec2 uv, vec2 q, float px){
  float hy = R.y * px;
  vec3 c = mix(vec3(.36,.27,.55), vec3(.96,.56,.47), smoothstep(-.05, .3, uv.y));
  c = mix(c, vec3(1.,.8,.57), smoothstep(.16, .44, uv.y));
  vec2 sun = vec2(-.3, (.27 - .5) * hy);
  float sd = length(q - sun);
  c = mix(c, vec3(1.,.9,.7), .75 * exp(-sd * 5.5));
  c = mix(c, vec3(1.,.96,.86), smoothstep(.052 + px, .052 - px, sd));
  for (int i = 0; i < 5; i++){
    float n = float(i), k = n / 4., w = 4.9 - .5 * n;
    float x = q.x - AT[i] + .012 * (1. + n) * sin(T + n);
    // rounded hills that come to a crest
    float a = cos(x * w), b = sin(x * w * 2.3 + n * 2.);
    float hill = pow(.5 + .5 * a, 1.7) * (.1 + .034 * n) + .008 * b;
    float f = .4 + .125 * n + .012 * n * n - hill;
    float d = (uv.y - f) * hy;
    if (d < -2. * px) { c = mix(c, vec3(.98,.66,.52), .1 * exp(d * 14.)); continue; }
    // the ridge runs down from the crest in an S: sunlight on one side of it, shade on the other
    float turn = 2. * PI / w, off = x - turn * floor(x / turn + .5);
    float e = max(d, 0.);
    float ridge = .07 * sin(e * 8. + n * 1.7) * smoothstep(0., .16, e) - e * .35;
    float s = off - ridge;
    float shade = smoothstep(-px, px + .002 + e * .05, s) * (1. - smoothstep(turn * .12, turn * .5, s + e * .3));
    vec3 lit = mix(vec3(1.,.74,.53), vec3(.93,.47,.32), k), dark = mix(vec3(.78,.42,.46), vec3(.27,.11,.27), k);
    lit = mix(lit, lit * vec3(.86,.66,.68), smoothstep(0., .4, e));
    vec3 g = mix(lit, dark, shade * .92);
    // wind ripples, finer further away, fading before they get too small to draw
    float rf = 210. - 34. * n;
    float rip = sin((e + .16 * off + .012 * sin(off * 17. + n)) * rf + 1.5 * sin(off * 6.));
    g *= 1. + .035 * rip * (1. - .7 * shade) * smoothstep(.02, .12, e) * smoothstep(.5, .2, px * rf);
    g = mix(g, vec3(1.,.9,.72), .5 * exp(-e * 60.) * (1. - shade));
    // haze between the hills
    g = mix(g, vec3(.99,.7,.55), (.42 - .1 * n) * (1. - k));
    c = mix(c, g, smoothstep(-px, px, d));
  }
  return c;
}`;

const GLASS = `
vec3 room(vec2 p){
  vec3 c = mix(vec3(.07,.06,.24), vec3(.16,.07,.36), sat(.5 + p.x * .6 + p.y * .5));
  c = mix(c, vec3(.2,.3,.95), .75 * exp(-4.5 * dot(p - vec2(-.5,-.3), p - vec2(-.5,-.3))));
  c = mix(c, vec3(.95,.3,.6), .7 * exp(-5. * dot(p - vec2(.52,.3), p - vec2(.52,.3))));
  return mix(c, vec3(.1,.7,.85), .5 * exp(-8. * dot(p - vec2(-.35,.42), p - vec2(-.35,.42))));
}
void pane(inout vec3 c, vec2 q, vec2 at, float r, vec3 a, vec3 b, float px){
  vec2 p = q - at;
  float l = length(p), d = l - r;
  c = shade(c, .55 * exp(-max(length(p - vec2(.012, .03)) - r, 0.) * 16.) * step(0., d));
  if (d > 2. * px) return;
  float e = max(-d, 0.), t = e / r;
  vec2 n = p / max(l, 1e-4);
  // what's behind bends near the rim, like through a lens
  float bend = pow(1. - sat(t * 1.35), 3.);
  vec3 g = mix(c, room(q - n * bend * r * .8), .55 * bend + .12);
  float side = dot(n, normalize(vec2(-.6, -.8)));
  vec3 tint = mix(a, b, smoothstep(-r, r, p.x * .6 + p.y * .8));
  g = mix(g, tint, .5 + .22 * (1. - t));
  g += tint * .3 * exp(-e * 11.) ;
  g = mix(g, vec3(1), .34 * exp(-e * 20.) * sat(.45 + .75 * side));
  g = mix(g, vec3(1), (.8 * sat(side) + .28 * sat(-side) + .1) * exp(-e * 170.));
  // a soft window of light on the upper left
  vec2 h = p / r - vec2(-.3, -.42);
  g = mix(g, vec3(1), .2 * exp(-7. * dot(h * vec2(.8, 1.5), h * vec2(.8, 1.5))));
  c = mix(c, g, smoothstep(px, -px, d));
}
vec3 paint(vec2 uv, vec2 q, float px){
  vec2 z = R * px * .5;
  vec3 c = room(q);
  vec2 s = vec2(sin(T), cos(T));
  pane(c, q, z * vec2(-.86, -.62) + .03 * s.xy, .36, vec3(.36,.5,1.), vec3(.35,.22,.95), px);
  pane(c, q, z * vec2(.92, -.5) + .035 * s.yx, .3, vec3(1.,.62,.45), vec3(.98,.28,.55), px);
  pane(c, q, z * vec2(-.42, .82) - .03 * s.yx, .33, vec3(.25,.85,.9), vec3(.2,.35,.95), px);
  pane(c, q, z * vec2(.55, .7) - .035 * s.xy, .4, vec3(.98,.45,.75), vec3(.55,.25,.95), px);
  pane(c, q, z * vec2(.12, -.72) + .03 * vec2(-s.x, s.y), .25, vec3(.72,.55,1.), vec3(.42,.3,.98), px);
  pane(c, q, z * vec2(-.96, .3) + .025 * s.yx, .17, vec3(1.,.75,.5), vec3(1.,.42,.5), px);
  return c;
}`;

const INK = `
vec3 paint(vec2 uv, vec2 q, float px){
  vec2 p = q * 1.5 + vec2(.3, -.15);
  float sum = 0.;
  // each pass folds the water a little more, the way ink curls as it sinks
  for (int i = 1; i <= 5; i++){
    float n = float(i);
    vec2 o = p;
    p.x += .5 / n * sin(n * 1.3 * o.y + .24 * sin(T + n) + n * 1.9);
    p.y += .5 / n * cos(n * 1.25 * o.x + .24 * cos(T + n * 1.4) + n * .8);
    sum += sin(p.x * 1.6 + p.y * 1.3) / n;
  }
  float a = .5 + .5 * sin(p.x * 1.9 + .5), b = .5 + .5 * sin(p.y * 2.1 + sum * .8), v = .5 + .5 * sin((p.x - p.y) * 1.5 + sum);
  vec3 c = mix(vec3(.025,.045,.16), vec3(.05,.28,.72), smoothstep(.2, .95, a));
  c = mix(c, vec3(.1,.72,.86), smoothstep(.55, 1., b) * .85);
  c = mix(c, vec3(.98,.33,.36), smoothstep(.58, .98, v) * .92);
  c = mix(c, vec3(1.,.74,.45), smoothstep(.82, 1., v) * .8);
  c = mix(c, vec3(.36,.12,.6), smoothstep(.5, 1., (1. - a) * b) * .8);
  // thin threads of light along the folds, and depth between them
  float th = abs(sin(p.x * 3. + p.y * 2.2 + sum * 1.4));
  c += c * .28 * exp(-th * 4.5);
  return shade(c, .55 * smoothstep(.55, 0., b) * (1. - v));
}`;

const MONO = `
vec2 fold(vec2 p){
  p += .3 * vec2(sin(p.y * 2.1 + .3 * sin(T)), cos(p.x * 1.7 + .3 * cos(T) + 1.));
  p += .13 * vec2(sin(p.y * 3.7 + 2. + .3 * cos(T)), cos(p.x * 3.3 + .3 * sin(T)));
  return p;
}
float cloth(vec2 q){
  vec2 p = fold(q * 1.45);
  float w = p.x * .82 + p.y * 1.15;
  // wide soft folds, each leaning a little to one side
  return .085 * sin(w * 5.2) + .022 * sin(w * 10.4 + .9) + .05 * sin(w * 2.1 + p.x * 1.6) + .012 * sin(p.x * 6. - p.y * 4.);
}
vec3 paint(vec2 uv, vec2 q, float px){
  float e = .006;
  float h = cloth(q);
  vec2 g = vec2(cloth(q + vec2(e, 0.)) - cloth(q - vec2(e, 0.)), cloth(q + vec2(0., e)) - cloth(q - vec2(0., e))) / (2. * e);
  vec3 n = normalize(vec3(-g * 1.5, 1.));
  vec3 l = normalize(vec3(-.55, -.65, .62)), v = normalize(l + vec3(0., 0., 1.));
  float dif = max(dot(n, l), 0.), spec = max(dot(n, v), 0.);
  float c = .05 + .24 * dif * dif + .3 * pow(spec, 10.) + .3 * pow(spec, 60.);
  c += .16 * pow(max(dot(n, normalize(vec3(.8, .5, .35))), 0.), 5.);
  c *= .55 + .45 * smoothstep(-.12, .1, h);
  c *= 1. - .35 * smoothstep(.35, 1., length(uv - .5) * 1.25);
  return vec3(c * .985, c * .99, c * 1.02);
}`;

type Look = { shader: string } & Values;

const LOOK: Record<WallpaperId, Look> = {
  tide: {
    shader: WAVES,
    vec3: {
      S: colors("1c6cff 6f8bff ffb0de"),
      G: colors("ffc9e6"),
      C: colors("3a8dff 7468ff ff9ad6 1a9dff 5b45f5 ff76b8 1579ff 4a2ff0 e855c4 0f55e6 3a1fcf b03ad0 0a35b8 2a14a0 7a26b8"),
    },
    vec4: { F: [0.36, -0.1, 0.085, 5.6, 0.47, 0.12, 0.08, 2.4, 0.63, -0.14, 0.075, 4.7, 0.78, 0.08, 0.06, 1.1, 0.92, -0.06, 0.045, 3.4], K: [0.42, -0.4, 0.9, 0.75] },
  },
  canyon: {
    shader: WAVES,
    vec3: {
      S: colors("ffe2a8 ffb277 ff7a6e"),
      G: colors("fff4d2"),
      C: colors("ffc26a ff8f5a ffb86a ff8a50 fb5a5e ff9660 f4495c d92f6c ff6a52 bf2468 8f1f6e d93a60 6e1a62 4c1258 8c2262"),
    },
    vec4: { F: [0.33, 0.14, 0.08, 2.9, 0.48, -0.1, 0.085, 5.4, 0.62, 0.13, 0.075, 1.6, 0.79, -0.07, 0.06, 4.2, 0.93, 0.05, 0.04, 0.4], K: [-0.3, -0.42, 0.8, 0.7] },
  },
  lagoon: {
    shader: WAVES,
    vec3: {
      S: colors("d9ffe9 8ff0d8 3cc7d2"),
      G: colors("fffbd0"),
      C: colors("8ff2cf 45dcc8 c4f7b4 35d6c0 1fb4cc 6fe6bc 17a6c4 1287b8 2cc4b8 0f74a6 0b5a90 159aa6 0a4a7c 07335f 0c6c86"),
    },
    vec4: { F: [0.3, 0.06, 0.085, 0.9, 0.46, -0.13, 0.08, 3.6, 0.64, 0.1, 0.075, 5.9, 0.79, -0.08, 0.055, 2.2, 0.93, 0.05, 0.04, 4.9], K: [0.4, -0.42, 0.8, 0.75] },
  },
  dawn: {
    shader: WAVES,
    vec3: {
      S: colors("fff3e6 ffe0e0 ead9ff"),
      G: colors("fff6d0"),
      C: colors("ffe3d3 ffd2dc f2d6ff ffd0d0 f7c6ec d9ccff f8c3e0 d9bcfb bfd0ff d8bdf8 b9bdff b0dcff bfb6fb a5b8ff a4e2f6"),
    },
    vec4: { F: [0.34, -0.08, 0.085, 4.4, 0.47, 0.13, 0.08, 1.4, 0.63, -0.12, 0.075, 3.5, 0.78, 0.08, 0.055, 0.2, 0.92, -0.05, 0.04, 2.6], K: [0.3, -0.42, 0.42, 0.5] },
  },
  bloom: { shader: BLOOM, vec3: { C: colors("2fd3ff 3f86ff 6a5cff b04dff f04fc8 ff5a86 ff8a50 ffc85a") } },
  halo: { shader: HALO, vec3: { C: colors("1a1260 2f1d96 4a2bc4 6f38dc 9a44e0 cf50c8 fb6a9c ff9a7a ffd59a") } },
  silk: { shader: SILK },
  haze: { shader: HAZE },
  dunes: { shader: DUNES },
  glass: { shader: GLASS },
  ink: { shader: INK },
  mono: { shader: MONO },
};

// ---------- drawing ----------

type C = CanvasRenderingContext2D;

function draw(ctx: C, id: WallpaperId, w: number, h: number, W: number, H: number, angle: number | null) {
  const { shader, ...values } = LOOK[id];
  const src = runShader(shader, w, h, angle, angle === null, values);
  if (src) return ctx.drawImage(src, 0, 0, W, H);
  const { plain } = WALLPAPERS.find((x) => x.id === id)!;
  const g = ctx.createLinearGradient(0, 0, W, H);
  plain.forEach((c, i) => g.addColorStop(i / (plain.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// Still pictures are drawn once per size. The oldest go first when they add up to too many pixels.
const kept = new Map<string, HTMLCanvasElement>();
const MAX_PIXELS = 24e6;

function still(id: WallpaperId, w: number, h: number): HTMLCanvasElement {
  const key = `${id}:${w}x${h}`;
  let c = kept.get(key);
  if (c) kept.delete(key); // put back below as the newest
  else {
    c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!, id, w, h, w, h, null);
  }
  kept.set(key, c);
  let total = 0;
  for (const x of kept.values()) total += x.width * x.height;
  for (const [old, x] of kept) {
    if (total <= MAX_PIXELS || old === key) break;
    total -= x.width * x.height;
    kept.delete(old);
  }
  return c;
}

const px = (n: number) => Math.max(1, Math.round(n));

/** With `time` (seconds) the wallpaper moves, repeating after `loop` seconds. */
export function paintWallpaper(ctx: C, id: WallpaperId, W: number, H: number, opts: { time?: number; loop?: number } = {}) {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  if (opts.time === undefined) return ctx.drawImage(still(id, px(W * k), px(H * k)), 0, 0, W, H);
  // one slow turn about every ten seconds, always a whole number of them
  const loop = Math.max(1, opts.loop ?? 10);
  const turns = Math.max(1, Math.round(loop / 10));
  draw(ctx, id, px(W * k), px(H * k), W, H, (((opts.time / loop) % 1) * turns * Math.PI * 2));
}

/** Resolves once a wallpaper can be drawn without holding up the page. */
export const readyWallpaper = (id: WallpaperId): Promise<void> => readyShader(LOOK[id].shader);

const urls = new Map<string, string>();

/** The wallpaper as a PNG data URL (SVG export, small previews). */
export function wallpaperDataUrl(id: WallpaperId, W: number, H: number, k = 1): string {
  const key = `${id}:${W}x${H}@${k}`;
  let url = urls.get(key);
  if (!url) {
    url = still(id, px(W * k), px(H * k)).toDataURL("image/png");
    if (urls.size > 24) urls.delete(urls.keys().next().value!);
    urls.set(key, url);
  }
  return url;
}
