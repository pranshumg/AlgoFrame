/** Shaders for the scenes (see gl.ts for what a shader is given). */

/** A spiral galaxy seen at an angle, turning half way round per loop: it looks the same after half a turn. */
export const GALAXY = `
vec3 paint(vec2 uv, vec2 q, float px){
  vec3 c = mix(vec3(.008,.01,.03), vec3(.03,.018,.06), uv.y) + .9 * stars(q, px, .3);
  float ca = .94, sa = .34;
  vec2 p = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  p.y *= 2.05;
  float r = length(p), a = atan(p.y, p.x), t = T * .5;
  vec2 g = mat2(cos(t), -sin(t), sin(t), cos(t)) * p;
  // mirrored through the middle, so half a turn repeats exactly
  float n = .5 * (fbm(g * 6. + 9., 5) + fbm(-g * 6. + 9., 5)), f = .5 * (fbm(g * 19. + 3., 4) + fbm(-g * 19. + 3., 4));
  float turn = 2. * a + 2. * t - 5.4 * log(r + .035);
  float arm = pow(.5 + .5 * cos(turn + (n - .5) * 3.4), 2.4), lane = pow(.5 + .5 * cos(turn + 1.15 + (n - .5) * 4.), 5.);
  float disk = exp(-r * r * 9.) * smoothstep(.62, .3, r);
  float gas = disk * (.16 + 1.25 * arm) * (.35 + 1.5 * f);
  vec3 col = mix(vec3(1.,.74,.5), vec3(.42,.5,1.), smoothstep(.04, .34, r));
  col = mix(col, vec3(.86,.38,.95), smoothstep(.45, .75, n) * smoothstep(.06, .2, r) * .75);
  c += col * gas * 1.25;
  c += vec3(1.,.36,.55) * disk * arm * smoothstep(.56, .74, f) * smoothstep(.08, .2, r) * 1.2;
  c *= 1. - .62 * lane * smoothstep(.6, .1, r) * smoothstep(.03, .1, r) * (.5 + f);
  c += (.35 + arm) * disk * 2.4 * .5 * (stars(g, px, .95) + stars(-g, px, .95));
  c += vec3(1.,.8,.55) * (.95 * exp(-r * 13.) + .16 * exp(-r * 4.5)) + vec3(1.,.95,.86) * exp(-r * r * 900.);
  return 1. - exp(-c * 1.35);
}`;

/** Curtains of light over snowy mountains, mirrored in a lake. */
export const AURORA = `
float ridge(float x, float s){ return fbm(vec2(x, s), 6); }
vec3 sky(vec2 p, float px, bool lake){
  // p.y: 0 at the shore, up to 1 at the top
  vec3 c = mix(vec3(.02,.13,.17), vec3(.006,.014,.05), smoothstep(0., .75, p.y));
  if (!lake) c += stars(p * 1.1, px, .32) * smoothstep(.02, .4, p.y);
  for (int i = 0; i < 3; i++){
    float n = float(i), x = p.x + n * 2.3;
    float y0 = .215 + .1 * n + .055 * sin(x * 2.7 + .5 * sin(T + n) + n) + .035 * sin(x * 6.1 - .45 * sin(T + n * 2.) + n * 3.);
    float up = p.y - y0;
    float bend = x + .05 * sin(p.y * 9. + n);
    float rays = .45 + .75 * vn(vec2(bend * 34. + 1.2 * sin(T + n), n)) * (.6 + .8 * vn(vec2(bend * 9. - .6 * cos(T), n + 4.)));
    float band = smoothstep(.1, .75, vn(vec2(x * 1.7 + .35 * sin(T + n * 1.3), n + 8.)));
    float light = smoothstep(-.012, .03, up) * exp(-max(up, 0.) * (5.2 + 1.6 * n)) * rays * (.25 + band);
    vec3 col = mix(vec3(.16,1.,.6), vec3(.1,.62,.85), smoothstep(0., .16, up));
    col = mix(col, vec3(.62,.24,.95), smoothstep(.1, .34, up));
    c += col * light * (n == 0. ? 1.05 : n == 1. ? .85 : .6);
    c += vec3(.05,.42,.3) * exp(-abs(up) * 7.) * band * .16;
  }
  return 1. - exp(-c * 1.25);
}
vec3 land(vec3 c, vec2 p, float px){
  for (int i = 0; i < 3; i++){
    float n = float(i);
    float h = (.2 - .045 * n) * pow(1. - abs(ridge(p.x * (2.3 + n) + n * 9.3 + 4., n * 3.1) * 2. - 1.), 1.7) + .02 * ridge(p.x * 14., n) + .004;
    if (p.y > h + px) continue;
    float e = .006, d = h - p.y;
    float g = fbm(vec2(p.x * 9. + n * 5., p.y * 13. - p.x * 3.), 5) - fbm(vec2((p.x + e) * 9. + n * 5., p.y * 13. - (p.x + e) * 3.), 5);
    float lit = sat(.5 + g * 16.), snow = smoothstep(.11, .0, d + (fbm(p * 26., 3) - .5) * .07) * (1. - .22 * n);
    vec3 m = mix(vec3(.02,.06,.09), vec3(.008,.02,.035), n * .5);
    m += snow * mix(vec3(.05,.15,.19), vec3(.3,.62,.62), lit) * (.75 - .2 * n);
    m = mix(m, vec3(.03,.17,.19), .35 * exp(-p.y * 22.) * (1. - n * .3));
    c = mix(c, m, smoothstep(h + px, h - px, p.y));
  }
  return c;
}
vec3 paint(vec2 uv, vec2 q, float px){
  float hy = R.y * px, shore = .7;
  float y = (shore - uv.y) * hy;
  if (y > 0.){
    vec3 c = land(sky(vec2(q.x, y), px, false), vec2(q.x, y), px);
    // pines along the shore
    for (int l = 0; l < 2; l++){
      float s = l == 0 ? .021 : .034, i = floor(q.x / s), f = fract(q.x / s) - .5, k = hash(vec2(i, 3. + float(l)));
      float grow = smoothstep(.1, .42, abs(uv.x - .5) + .1 * vn(vec2(i * .3, 1.)));
      float h = s * (1.1 + 1.7 * k) * grow * (l == 0 ? 1. : 1.15);
      float t = y / max(h, 1e-4), saw = .62 + .38 * fract(t * 5.);
      if (t < 1. && k > .2) c = mix(c, vec3(.004,.012,.018), smoothstep(px / s, -px / s, abs(f) - .42 * (1. - t) * saw));
    }
    return c;
  }
  // the lake: the same view upside down, pulled apart by small waves
  float d = -y, w = d * 8. + .02;
  float wave = (vn(vec2(q.x * 7. / (w + .25) + .5 * sin(T), 60. * sqrt(d) + 1.2 * sin(T))) - .5) + .5 * (vn(vec2(q.x * 24. / (w + .3), 130. * sqrt(d) - sin(T))) - .5);
  vec2 p = vec2(q.x + wave * .035 * w, d * 1.12 + wave * .09 * w);
  vec3 c = land(sky(p, px, true), p, px) * vec3(.6,.72,.78) * (1. - .45 * smoothstep(0., .35, d));
  c += vec3(.2,.8,.65) * pow(sat(wave + .28), 5.) * .55 * smoothstep(.0, .05, d);
  return c + vec3(.1,.5,.42) * exp(-d * 190.) * .35;
}`;

/** Falling down a tunnel of light. */
export const WORMHOLE = `
vec3 paint(vec2 uv, vec2 q, float px){
  vec2 p = q - vec2(.24, -.1);
  p = vec2(.95 * p.x + .31 * p.y, (-.31 * p.x + .95 * p.y) * 1.35);
  float r = length(p), a = atan(p.y, p.x);
  float z = .32 / (r + .02);
  float s = a + z * .55;
  // sines only, so both the turn round the tunnel and the fall down it join up
  float w = .5 * sin(2. * s + z * .9 - T * 2.) + .25 * sin(4. * s - z * 1.3 + T * 2. + 1.);
  float l1 = abs(sin(1.5 * (z * 1.7 - T * 2.) + a + w)), l2 = abs(sin(3. * s + w * 1.3));
  vec3 far = vec3(1.,.42,.86), mid = vec3(.46,.3,1.), near = vec3(.1,.72,1.);
  vec3 col = mix(mix(far, mid, smoothstep(.03, .2, r)), near, smoothstep(.2, .7, r));
  // walls of soft gas with bright rings and seams running down them
  float gas = .5 + .5 * sin(z * 2.6 - T * 3. + w * 2.4 + 2. * a);
  vec3 c = vec3(.01,.008,.035) + col * (.1 + .3 * gas * gas) * exp(-r * 1.5);
  c += col * (.1 / (l1 + .1) - .06) * (.35 + .7 * exp(-r * 2.)) + col * (.03 / (l2 + .06)) * .55 * smoothstep(.02, .2, r) * exp(-r * 3.);
  c += col * .5 * pow(gas, 5.) * smoothstep(.04, .3, r) * .55;
  // dust streaming past
  float n = 90., k = floor((a / (2. * PI) + .5) * n), h = hash(vec2(k, 2.));
  float run = fract(z * .22 + T / (2. * PI) * floor(1. + 2. * h) + h * 7.);
  float side = abs(fract((a / (2. * PI) + .5) * n) - .5) * 2. * PI * r / n;
  c += (col * .5 + .5) * exp(-side * side / (px * px * 1.6 + r * r * 5e-6)) * smoothstep(.93, 1., run) * smoothstep(1., .995, run) * step(.62, h) * smoothstep(.05, .3, r) * .55;
  c += far * .32 * exp(-r * 8.) + vec3(1.,.9,1.) * (exp(-r * 26.) + .7 * exp(-r * r * 1400.));
  return 1. - exp(-c * 1.5);
}`;

/** Folded film that shows a rainbow where it turns, like a soap bubble or a hologram. */
export const HOLO = `
vec2 flow(vec2 p){
  p += .36 * vec2(sin(p.y * 1.9 + .32 * sin(T) + .7), cos(p.x * 1.6 + .32 * cos(T)));
  p += .19 * vec2(sin(p.y * 3.1 + 2.1 + .34 * cos(T)), cos(p.x * 2.9 + 1.3 + .34 * sin(T)));
  return p;
}
float film(vec2 q){ vec2 p = flow(q * 1.6); float w = p.x * .95 + p.y * 1.3; return .1 * sin(w * 5.2) + .03 * sin(w * 10.6 + 1.) + .05 * sin(p.x * 3.1 - p.y * 2.4); }
vec3 paint(vec2 uv, vec2 q, float px){
  float e = .005;
  float h = film(q);
  vec2 g = vec2(film(q + vec2(e, 0.)) - film(q - vec2(e, 0.)), film(q + vec2(0., e)) - film(q - vec2(0., e))) / (2. * e);
  vec3 n = normalize(vec3(-g * 1.7, 1.));
  // pearl colours that slide along with the angle of the film
  float t = 1.9 * h + .55 * n.x - .38 * n.y + .16 * (q.x + q.y);
  vec3 rain = vec3(.8,.74,.93) + vec3(.2,.2,.09) * cos(2. * PI * (t * 1.05 + vec3(.0, .4, .62)));
  vec3 l = normalize(vec3(-.5, -.7, .6));
  float dif = max(dot(n, l), 0.), hv = max(dot(n, normalize(l + vec3(0,0,1))), 0.);
  vec3 c = shade(rain, 2.3 * (1. - dif) * (1. - dif) + .3);
  c = mix(c, vec3(.2,.12,.5) * (.4 + rain), .55 * smoothstep(.45, .05, dif));
  c += rain * .22 * pow(hv, 9.) + vec3(1.) * .55 * pow(hv, 60.);
  c += vec3(.5,.85,1.) * .22 * pow(max(dot(n, normalize(vec3(.75,.6,.3))), 0.), 4.);
  return c * (1. - .3 * smoothstep(.45, 1., length(uv - .5) * 1.3));
}`;

/** Drops of mercury that join and part, reflecting a studio at dusk. */
export const CHROME = `
vec2 at(int i){
  float n = float(i);
  vec2 z = R / sqrt(R.x * R.y) * .5;
  vec2 h = i == 0 ? vec2(-.56,-.34) : i == 1 ? vec2(-.3,.5) : i == 2 ? vec2(.6,.34) : i == 3 ? vec2(.34,-.55) : i == 4 ? vec2(.86,-.42) : i == 5 ? vec2(-.9,.62) : vec2(.08,.86);
  return h * z + vec2(.05 * sin(T + n * 1.9), .045 * cos(T * (mod(n, 2.) == 0. ? 1. : -1.) + n * 2.7));
}
float size(int i){ return i == 0 ? .17 : i == 1 ? .15 : i == 2 ? .2 : i == 3 ? .1 : i == 4 ? .085 : i == 5 ? .09 : .07; }
// x: 1 in the middle of a drop, 0 on its edge, below 0 outside; it melts together where drops come close.
// y: the size of the drops nearby
vec2 drops(vec2 q){
  float s = 0., w = 0.;
  for (int i = 0; i < 7; i++){
    vec2 p = q - at(i);
    float r = size(i), e = exp(-min((dot(p, p) / (r * r) - 1.) * 2.6, 40.));
    s += e; w += e * r;
  }
  return vec2(log(s) / 2.6, w / s);
}
vec3 studio(vec3 d){
  float y = -d.y;
  vec3 c = mix(vec3(.98,.66,.74), vec3(.42,.6,1.), smoothstep(.0, .62, y));
  c = mix(c, vec3(.93,.97,1.), smoothstep(.5, .95, y));
  vec3 g = mix(vec3(.06,.03,.1), vec3(.55,.2,.5), smoothstep(-.12, -.85, y));
  c = mix(g, c, smoothstep(-.05, .03, y));
  c += vec3(1.) * smoothstep(.08, .0, abs(y - .42 - .12 * d.x)) * smoothstep(.75, .3, abs(d.x + .15)) * .5;
  return c;
}
vec3 paint(vec2 uv, vec2 q, float px){
  vec3 c = mix(vec3(.05,.042,.09), vec3(.13,.075,.17), uv.y);
  c += vec3(.16,.12,.4) * exp(-3.5 * dot(q - vec2(-.35,-.4), q - vec2(-.35,-.4))) + vec3(.34,.1,.24) * exp(-4. * dot(q - vec2(.45,.5), q - vec2(.45,.5)));
  vec2 s = drops(q - vec2(.012, .05)), f = drops(q);
  c = shade(c, .9 * smoothstep(-1.7, .4, s.x));
  float d = -f.x * f.y * .5;
  if (d < px * 2.){
    float e = .0015;
    vec2 g = vec2(drops(q + vec2(e, 0.)).x - drops(q - vec2(e, 0.)).x, drops(q + vec2(0., e)).x - drops(q - vec2(0., e)).x) / (2. * e);
    vec3 n = normalize(vec3(-g * f.y * .5, sqrt(clamp(f.x, .002, 1.))));
    vec3 v = reflect(vec3(0, 0, -1), n);
    v.xy += .06 * vec2(sin(q.y * 7. + T), cos(q.x * 7. + T));
    vec3 m = studio(normalize(v));
    m = mix(m * vec3(.93,.92,1.), vec3(1.,.93,1.), .5 * pow(1. - n.z, 4.));
    m += pow(max(dot(n, normalize(vec3(-.45,-.62,.64))), 0.), 160.) * 1.2;
    c = mix(c, m, smoothstep(px, -px, d));
  }
  return c;
}`;

/** Sand under a full moon and the Milky Way. */
export const DESERT = `
const float AT[5] = float[5](-.3, .46, -.02, -.62, .34);
vec3 paint(vec2 uv, vec2 q, float px){
  float hy = R.y * px;
  vec3 c = mix(vec3(.012,.02,.075), vec3(.09,.12,.3), smoothstep(-.05, .5, uv.y));
  c = mix(c, vec3(.3,.25,.45), smoothstep(.28, .56, uv.y) * .8);
  // the Milky Way, leaning across the sky
  vec2 m = vec2(.82 * q.x + .57 * q.y, -.57 * q.x + .82 * q.y) + vec2(0., .3);
  float cloud = fbm(m * vec2(4., 7.) + 3., 6), way = exp(-pow((m.y + .08 * sin(m.x * 3.)) * 7.5, 2.));
  c += mix(vec3(.24,.26,.62), vec3(.75,.5,.68), cloud) * way * smoothstep(.28, .8, cloud) * 1.05;
  c *= 1. - .5 * way * smoothstep(.5, .72, fbm(m * vec2(7., 15.) + 9., 5));
  c += stars(q, px, .4 + .5 * way) * (1. + .5 * way) * smoothstep(.6, .3, uv.y);
  vec2 moon = vec2(.29, (.2 - .5) * hy);
  float md = length(q - moon);
  c += vec3(.55,.62,.95) * (.34 * exp(-md * 7.) + .4 * exp(-max(md - .04, 0.) * 30.));
  vec3 face = vec3(.93,.94,1.) * (.84 + .24 * fbm((q - moon) * 34. + 5., 4)) * (1. - .22 * smoothstep(.02, .045, md));
  c = mix(c, face, smoothstep(.042 + px, .042 - px, md));
  for (int i = 0; i < 5; i++){
    float n = float(i), k = n / 4., w = 4.7 - .48 * n;
    float x = q.x - AT[i];
    float a = cos(x * w), b = sin(x * w * 2.3 + n * 2.);
    float hill = pow(.5 + .5 * a, 1.7) * (.1 + .034 * n) + .008 * b;
    float f = .5 + .105 * n + .011 * n * n - hill;
    float d = (uv.y - f) * hy;
    if (d < -2. * px) { c = mix(c, vec3(.33,.32,.58), .08 * exp(d * 14.)); continue; }
    float turn = 2. * PI / w, off = -(x - turn * floor(x / turn + .5)), e = max(d, 0.);
    // moonlight from the right: the ridge splits each dune into a bright and a dark side
    float ridge = .07 * sin(e * 8. + n * 1.7) * smoothstep(0., .16, e) - e * .35, s = off - ridge;
    float dark = smoothstep(-px, px + .002 + e * .05, s) * (1. - smoothstep(turn * .12, turn * .5, s + e * .3));
    vec3 lit = mix(vec3(.5,.5,.74), vec3(.33,.33,.6), k), low = mix(vec3(.2,.2,.42), vec3(.045,.05,.16), k);
    lit *= mix(1., .62, smoothstep(0., .4, e));
    vec3 g = mix(lit, low, dark * .94);
    float rf = 210. - 34. * n, rip = sin((e + .16 * off + .012 * sin(off * 17. + n)) * rf + 1.5 * sin(off * 6.));
    g *= 1. + .05 * rip * (1. - .7 * dark) * smoothstep(.02, .12, e) * smoothstep(.5, .2, px * rf);
    g = mix(g, vec3(.82,.85,1.), .5 * exp(-e * 70.) * (1. - dark));
    g = mix(g, vec3(.33,.31,.55), (.42 - .1 * n) * (1. - k));
    c = mix(c, g, smoothstep(-px, px, d));
  }
  return c;
}`;

/** Ranges of snowy peaks fading into the mist, under a full moon. */
export const PEAKS = `
float crest(float x, float n){
  float s = 0., a = .55, f = 1.7 + .35 * n;
  for (int i = 0; i < 6; i++){
    float v = vn(vec2(x * f + n * 13.7, n * 5.1 + float(i) * 3.3));
    s += a * (1. - abs(v * 2. - 1.));
    f *= 2.05; a *= .47;
  }
  return s;
}
vec3 paint(vec2 uv, vec2 q, float px){
  float hy = R.y * px, y = (1. - uv.y) * hy;
  vec3 c = mix(vec3(.3,.42,.66), vec3(.016,.03,.1), smoothstep(.3, .98, 1. - uv.y));
  c += stars(q, px, .36) * smoothstep(.62, .2, uv.y);
  vec2 moon = vec2(.22 * R.x * px, (.2 - .5) * hy);
  float md = length(q - moon);
  c += vec3(.5,.62,.95) * (.36 * exp(-md * 4.5) + .4 * exp(-max(md - .05, 0.) * 26.));
  float sea = fbm((q - moon) * 22. + 2., 5);
  c = mix(c, vec3(.95,.97,1.) * (.8 + .32 * sea) * (1. - .16 * smoothstep(.02, .055, md)), smoothstep(.052 + px, .052 - px, md));
  for (int i = 0; i < 5; i++){
    float n = float(i), k = n / 4.;
    float base = hy * (.42 - .1 * n), h = base + hy * (.3 - .03 * n) * (crest(q.x, n) - .52) * 1.25;
    float d = h - y;
    if (d > -px){
      // the slopes: gullies run down from the crest, bright where they face the moon
      float e = .004, gx = q.x * 10. + n * 9.;
      float a = fbm(vec2(gx * .8 + d * 3.2, d * 4. - q.x * 3.), 5), b = fbm(vec2((gx + e * 10.) * .8 + d * 3.2, d * 4. - (q.x + e) * 3.), 5);
      float slope = (crest(q.x + e, n) - crest(q.x - e, n)) / (2. * e) * hy * .3;
      float lit = sat(.42 - slope * .3 + (a - b) * 9.);
      float snow = smoothstep(.17 - .02 * n, .04, d + (a - .5) * .3) * (1. - .16 * n);
      vec3 rock = mix(vec3(.15,.23,.41), vec3(.014,.026,.07), k), white = mix(vec3(.66,.78,.98), vec3(.13,.2,.38), k);
      vec3 m = rock * (.55 + .8 * lit);
      m = mix(m, white * (.32 + .85 * lit), snow * .92);
      m = mix(m, vec3(.36,.5,.76) * (1. - .5 * k), (.52 - .3 * k) * smoothstep(.0, .3, d) + .22 * (1. - k));
      c = mix(c, m, smoothstep(-px, px, d));
    }
    // mist lying in the valley in front of this range
    float roll = fbm(vec2(q.x * 2.4 + .25 * sin(T + n) + n * 4., y * 9. + n), 5);
    c = mix(c, vec3(.5,.63,.86) * (1. - .62 * k), .85 * (1. - .5 * k) * smoothstep(.16, .0, abs(y - base + hy * .06)) * smoothstep(.2, .7, roll));
  }
  return c;
}`;

/** Clouds of gas in deep space: magenta and teal, cut by dark dust. */
export const NEBULA = `
vec3 paint(vec2 uv, vec2 q, float px){
  vec3 c = mix(vec3(.01,.012,.04), vec3(.028,.014,.06), uv.x) + stars(q, px, .55);
  vec2 p = q * 1.7 + vec2(4.2, 1.3);
  vec2 w = vec2(fbm(p + vec2(0., 3.1), 6), fbm(p + vec2(5.2, 1.3), 6));
  vec2 v = vec2(fbm(p + 2.4 * w + vec2(1.7, 9.2), 6), fbm(p + 2.4 * w + vec2(8.3, 2.8), 6));
  float f = fbm(p + 2.6 * v, 7), fine = fbm(p * 5. + 3. * v, 5);
  // two rivers of gas
  float a = exp(-pow((q.y + .1 - .28 * q.x + .22 * (w.x - .5)) * 3.6, 2.)), b = exp(-pow((q.x * .75 + q.y * .5 - .5 + .3 * (w.y - .5)) * 3.8, 2.));
  float gas = smoothstep(.32, .78, f) * (.55 + .9 * fine);
  vec3 warm = mix(vec3(.5,.1,.7), vec3(1.,.28,.5), smoothstep(.35, .7, v.x)), cool = mix(vec3(.12,.24,.85), vec3(.12,.85,.82), smoothstep(.35, .68, v.y));
  c += warm * a * gas * 1.25 + cool * b * gas * .95;
  c += vec3(1.,.7,.62) * a * pow(smoothstep(.5, .85, f), 2.) * .9 + vec3(.6,.95,1.) * b * pow(smoothstep(.5, .85, f), 2.) * .4;
  float dust = smoothstep(.46, .7, fbm(p * 2.1 + 3.4 * w + 7., 6));
  c *= 1. - .72 * dust * sat(a + b);
  c += stars(q + 3., px, .3) * .8;
  return 1. - exp(-c * 1.3);
}`;

/** Heavy clouds piled up before a storm. */
export const STORM = `
float pile(vec2 p){ vec2 w = vec2(fbm(p * 1.3, 5), fbm(p * 1.3 + 7.7, 5)); return fbm(p + 1.7 * w, 7); }
vec3 paint(vec2 uv, vec2 q, float px){
  // clouds get flatter and closer together towards the horizon
  float y = uv.y, near = .3 + 1.5 * smoothstep(.0, .78, y);
  vec2 p = vec2(q.x * (1.3 + near * .6), y * (1.6 + near * 1.6)) * 1.7 + 2.;
  float d = pile(p), up = pile(p - vec2(.05, .16)), side = pile(p + vec2(.14, .02));
  float lit = sat(.5 + (d - up) * 3.4 + (d - side) * 1.6);
  vec3 c = mix(vec3(.085,.1,.16), vec3(.5,.56,.7), lit * smoothstep(.22, .72, d));
  c *= .5 + .75 * smoothstep(.2, .7, d);
  c = mix(c, c * vec3(.5,.55,.7), smoothstep(.1, .55, y) * .55);
  // a strip of cold light under the cloud base, and rain hanging in it
  float gap = smoothstep(.62, .84, y + .06 * (fbm(vec2(q.x * 3., 1.), 4) - .5));
  float rain = .9 + .2 * vn(vec2(q.x * 60. + y * 15., y * 3.));
  c = mix(c, mix(vec3(.17,.22,.32), vec3(.36,.42,.52), smoothstep(.74, .92, y)) * rain, gap * .8);
  return c;
}`;

/** A sky with soft, lit clouds. S: the sky from top to bottom. L, D: the clouds in light and in shade. K: sun x, sun y, how cloudy, how strong. */
export const SKY = `
uniform vec3 S[4];
uniform vec3 L;
uniform vec3 D;
uniform vec4 K;
float puff(vec2 p){
  vec2 w = vec2(fbm(p * .9 + 3., 4), fbm(p * .9 + 9.4, 4));
  float f = fbm(p + .9 * w, 7), b = 1. - abs(fbm(p * 2.2 + 1.2 * w, 5) * 2. - 1.);
  return f * .78 + b * .22;
}
vec3 paint(vec2 uv, vec2 q, float px){
  float t = uv.y * 3.;
  vec3 c = t < 1. ? mix(S[0], S[1], t) : t < 2. ? mix(S[1], S[2], t - 1.) : mix(S[2], S[3], t - 2.);
  vec2 sun = (K.xy - .5) * R * px;
  float sd = length(q - sun);
  c = mix(c, L, .55 * exp(-sd * 3.4) + .3 * exp(-sd * 11.));
  // drifts out and back by a little, so the loop has no jump
  vec2 drift = vec2(.05 * sin(T), .008 * cos(T));
  for (int i = 0; i < 2; i++){
    float n = float(i), z = i == 0 ? 3.1 : 1.9;
    vec2 p = vec2(q.x * z, q.y * z * 2.1) + vec2(n * 11.3 + 1.7, n * 5.1) + drift * (1. + n);
    float d = puff(p), cut = K.z + (i == 0 ? .02 : .0) + .1 * abs(uv.y - (i == 0 ? .7 : .34));
    float a = smoothstep(cut, cut + .13, d);
    if (a <= 0.) continue;
    vec2 to = normalize(sun * vec2(1., 1.) + vec2(0., -.35));
    float thick = puff(p + to * .17) - cut;
    float light = sat(1.02 - thick * 4.6) * .8 + .2 * sat((d - cut) * 5.);
    vec3 k = mix(D, L, light);
    k = mix(k, L, .5 * exp(-sd * 4.));
    c = mix(c, k, a * K.w * (i == 0 ? .75 : 1.));
  }
  return c;
}`;

/** A giant planet's surface, on a square that just holds it: bands of cloud torn into swirls. */
export const PLANET = `
vec3 band(float y, float n){
  vec3 a = vec3(.93,.83,.68), b = vec3(.74,.49,.33), d = vec3(.5,.28,.2), e = vec3(.98,.93,.84);
  float s = .5 + .5 * sin(y * 15. + 1.4 * sin(y * 6.3) + n * 1.9), v = .5 + .5 * sin(y * 37. + n * 3.);
  vec3 c = mix(b, a, smoothstep(.2, .75, s));
  c = mix(c, d, smoothstep(.3, .05, s) * .8);
  return mix(c, e, v * .22);
}
vec3 paint(vec2 uv, vec2 q, float px){
  vec2 p = q * 2.;
  float r2 = dot(p, p);
  if (r2 > 1.04) return vec3(0);
  float z = sqrt(max(1. - r2, 0.));
  // where on the globe we are, turned a little and tilted
  vec2 t = vec2(.96 * p.x + .28 * p.y, -.28 * p.x + .96 * p.y);
  float lon = atan(t.x, z + 1e-3) + .16 * sin(T), lat = asin(clamp(t.y, -1., 1.));
  vec2 s = vec2(lon * 1.3, lat * 6.);
  float w = fbm(s * vec2(1.4, 1.) + 3., 5) - .5, w2 = fbm(s * vec2(3.2, 3.) + 4. * w + 9., 5) - .5;
  float y = lat + .05 * w + .032 * w2;
  // a storm, with the bands bending round it
  vec2 o = vec2(lon + .3, (lat - .36) * 1.9);
  float sr = length(o), eye = exp(-sr * sr * 30.);
  y += eye * .16 * sin(atan(o.y, o.x) * 2. + sr * 24.);
  vec3 c = band(y, w2 * 2.4 + w);
  c = mix(c, vec3(.8,.36,.24), eye * .85);
  c *= .9 + .34 * (fbm(s * vec2(6., 9.) + 7. * w, 4) - .3);
  // sunlight from the upper left, a soft night side, and thin air glowing at the rim
  float sun = dot(vec3(p, z), normalize(vec3(-.62, -.5, .6)));
  c *= .02 + 1.12 * smoothstep(-.16, .85, sun);
  c += vec3(1.,.72,.46) * pow(1. - z, 3.) * .75 * smoothstep(-.2, .7, sun);
  return c;
}`;
