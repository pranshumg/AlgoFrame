/**
 * Draws a picture with a small shader on the graphics card: every pixel gets its own colour and light,
 * at any size. Used by the wallpapers and by many of the scenes.
 *
 * A shader is one GLSL function, `vec3 paint(vec2 uv, vec2 q, float px)`:
 *   uv  0 to 1 from the top left
 *   q   centred; one unit is the side of a square with the same area as the picture
 *   px  the size of one pixel in units of q
 *   T   the loop as an angle, 0 to 2 pi. Motion built from whole turns of it repeats seamlessly.
 */

const HEAD = `#version 300 es
precision highp float;
uniform vec2 R;   // size in pixels
uniform float T;  // the loop as an angle, 0 to 2 pi
uniform int Z;    // always 0. It keeps some drivers from writing every loop out in full, which takes them seconds
uniform float N;  // 1: smooth the steps between close colours
out vec4 o;
#define PI 3.14159265
// a fixed 8 x 8 pattern of thresholds, 0 to 1
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer(vec2 a){ return (bayer2(a * .25) * .25 + bayer2(a * .5)) * .25 + bayer2(a); }
float hash(vec2 p){
  uvec2 u = uvec2(ivec2(floor(p)));
  uint h = u.x * 1597334677u ^ u.y * 3812015801u;
  h = (h ^ (h >> 16)) * 2246822519u;
  h = (h ^ (h >> 13)) * 3266489917u;
  return float(h ^ (h >> 16)) / 4294967295.;
}
float sat(float x){ return clamp(x, 0., 1.); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p, int n){
  float s = 0., a = .5;
  for (int i = 0; i < n + Z; i++){
    s += a * vn(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3;
    a *= .5;
  }
  return s;
}
// stars of a few sizes; each twinkles a whole number of times per loop
vec3 stars(vec2 q, float px, float amount){
  vec3 c = vec3(0);
  for (int l = 0; l < 3; l++){
    float size = l == 0 ? .022 : l == 1 ? .05 : .16;
    vec2 g = q / size + float(l) * 7.7, i = floor(g);
    float h = hash(i + 3.1), k = hash(i + 41.7);
    if (h > amount * (l == 2 ? .55 : .7)) continue;
    vec2 at = .2 + .6 * vec2(hash(i + 11.3), hash(i + 23.9));
    float d = length(fract(g) - at) * size, r = max(px * .55, (l == 0 ? .0006 : l == 1 ? .0009 : .0014) * (.6 + k));
    float b = (.25 + .75 * k) * (.72 + .28 * sin(T * floor(1. + k * 3.) + h * 40.));
    vec3 tint = mix(vec3(.7,.82,1.), vec3(1.,.88,.74), hash(i + 5.5));
    c += tint * b * (exp(-d * d / (r * r)) + (l == 2 ? .22 * exp(-d / (r * 4.5)) : 0.));
  }
  return c;
}
// shade without going grey: the strongest colour stays, the others fall away
vec3 shade(vec3 c, float k){ return pow(max(c, 1e-4), vec3(1. + k)) * (1. - .16 * k); }
`;

// uv: 0 to 1 from the top left. q: centred, one unit is the side of a square with the same area.
const MAIN = `
void main(){
  vec2 uv = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y) / R;
  float u = sqrt(R.x * R.y);
  vec3 c = paint(uv, (uv - .5) * R / u, 1. / u);
  // a pattern too faint to see hides the steps between close colours. Only on stills: in a GIF or
  // video nobody could tell, and the file would be much bigger.
  c += N * (bayer(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

type GL = WebGL2RenderingContext;
type Program = { p: WebGLProgram; checked: boolean; R?: WebGLUniformLocation | null; T?: WebGLUniformLocation | null; N?: WebGLUniformLocation | null };
let gl: GL | null | undefined; // null: this browser can't
let parallel: { COMPLETION_STATUS_KHR: number } | null = null;
const programs = new Map<string, Program>();

function context(): GL | null {
  if (gl === undefined) {
    const c = document.createElement("canvas");
    gl = c.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
    parallel = gl?.getExtension("KHR_parallel_shader_compile") ?? null;
    // The graphics driver can restart: begin again with a new context the next time something is drawn.
    c.addEventListener("webglcontextlost", () => {
      gl = undefined;
      programs.clear();
    });
  }
  return gl;
}

/** Hands a shader to the graphics driver, which builds it on its own time. */
function start(g: GL, shader: string): Program {
  const hit = programs.get(shader);
  if (hit) return hit;
  const p = g.createProgram();
  const add = (type: number, src: string) => {
    const s = g.createShader(type)!;
    g.shaderSource(s, src);
    g.compileShader(s);
    g.attachShader(p, s);
  };
  add(g.VERTEX_SHADER, "#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }");
  add(g.FRAGMENT_SHADER, HEAD + shader + MAIN);
  g.linkProgram(p);
  const out = { p, checked: false };
  programs.set(shader, out);
  return out;
}

/** The built shader. Asking for one that isn't ready waits for the driver, so call `readyShader` first where a pause would show. */
function program(g: GL, shader: string): Program | null {
  const P = start(g, shader);
  if (!P.checked) {
    if (!g.getProgramParameter(P.p, g.LINK_STATUS)) {
      if (!g.isContextLost()) console.error("Background shader:", g.getAttachedShaders(P.p)?.map((s) => g.getShaderInfoLog(s)).join(""), g.getProgramInfoLog(P.p));
      return null;
    }
    P.checked = true;
    P.R = g.getUniformLocation(P.p, "R");
    P.T = g.getUniformLocation(P.p, "T");
    P.N = g.getUniformLocation(P.p, "N");
  }
  return P;
}

/** Resolves once a shader can be drawn with, without holding up the page in the meantime. */
export async function readyShader(shader: string): Promise<void> {
  const g = context();
  if (!g) return;
  const P = start(g, shader);
  while (!P.checked && parallel && !g.isContextLost() && !g.getProgramParameter(P.p, parallel.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
}

/** Numbers a shader needs, by name. */
export type Values = { vec3?: Record<string, number[]>; vec4?: Record<string, number[]> };

/**
 * Runs a shader w × h pixels big and returns the canvas it's on (reused by the next call), or null if
 * this browser can't. `angle` null: the still picture. `smooth` hides the steps between close colours.
 */
export function runShader(shader: string, w: number, h: number, angle: number | null, smooth: boolean, { vec3 = {}, vec4 = {} }: Values = {}): HTMLCanvasElement | null {
  const g = context();
  const P = g && program(g, shader);
  if (!g || !P) return null;
  const c = g.canvas as HTMLCanvasElement;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  // The card may give less than asked for with huge pictures; the result is then scaled up.
  g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight);
  g.useProgram(P.p);
  g.uniform2f(P.R!, g.drawingBufferWidth, g.drawingBufferHeight);
  g.uniform1f(P.T!, angle ?? 0);
  g.uniform1f(P.N!, smooth ? 1 : 0);
  for (const k in vec3) g.uniform3fv(g.getUniformLocation(P.p, k), vec3[k]);
  for (const k in vec4) g.uniform4fv(g.getUniformLocation(P.p, k), vec4[k]);
  g.drawArrays(g.TRIANGLES, 0, 3);
  return g.isContextLost() ? null : c;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** "ff0000 00ff00" as the numbers a shader wants. */
export const colors = (list: string) => list.split(" ").flatMap((h) => rgb("#" + h));

