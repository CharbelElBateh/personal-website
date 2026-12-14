/* ==========================================================================
   Plate Γ (work) — a star system, one world per role.
   The newest role orbits closest to the star, the oldest farthest out, and a
   world's radius grows with the months the role was held. Orbital speed
   follows Kepler's third law (ω ∝ r^−3/2), so the present roles move fastest.

   Everything is shaded here, in the glyph pass's linear colour:
   - the star: a photosphere of boiling granules (animated Worley cells), spots
     in two activity belts, faculae toward the limb, and linear limb darkening
     I(μ)/I(1) = 1 − u(1 − μ) with u larger at short wavelengths, so the limb
     reddens; a streamered corona falling off as a power of radius; H-alpha
     prominence loops standing on the limb;
   - the worlds: an ocean planet with clouds, ice caps, a sun glint and city
     lights on its night side, banded giants with storms, a ringed giant whose
     rings and globe shadow each other, a lava world that glows in the dark, a
     desert world; each lit from the star's true direction, with a terminator,
     a reddened twilight band and a limb of scattered light;
   - comet-tail trails behind each world, a debris belt, and a comet whose
     tail points away from the star.

   Labels (organisation · years) ride with each world, hang away from the star
   and push each other apart. Hovering a row lights its world. Tap or click a
   world (or its label; the labels are the keyboard's way in) to fly to it:
   once the eye has settled, the role's label is set beside the world (code,
   title, organisation, dates, summary, a link to the full entry) and follows
   it. Tap again, tap space or press Esc to return, and the text fades; pick
   another world and it is replaced after the next flight. work.html#visit-<id>
   opens on that world. Tap the star for a flare whose shock front lights each
   atmosphere as it passes.
   Reads id, title, org, date, summary, location and code from #mech-work-data
   (content/work.yaml).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { fitTo, pinLabels, linkRows, approach } from "./specimen.js";
import { cloud, hash, TAU } from "./cosmos.js";

const host = document.querySelector("[data-mech-work]");
const roles = (() => { try { return JSON.parse(document.getElementById("mech-work-data").textContent); } catch (e) { return []; } })();
function years(date) {
  const ys = String(date).match(/\d{4}/g) || [], now = /present|now/i.test(date);
  const a = ys[0] ?? "", b = now ? "NOW" : ys[ys.length - 1] ?? a;
  return a === b ? a : `${a}–${b}`;
}
/** Months held, summed over the date's spans ("Sep 2025 — Dec 2025 · Sep 2026 — Present"). */
function months(date) {
  const ym = (s) => { const y = String(s).match(/\d{4}/); if (!y) return null; const m = String(s).match(/[A-Za-z]{3}/); return +y[0] * 12 + (m ? Math.max(0, "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[0].toLowerCase()) / 3) : 0); };
  const today = new Date(), nowYm = today.getFullYear() * 12 + today.getMonth();
  let total = 0;
  for (const span of String(date).split("·")) {
    const [from, to] = span.split(/[—–]| - /), a = ym(from), b = /present|now/i.test(to ?? "") ? nowYm : ym(to ?? from) ?? a;
    if (a != null) total += Math.max(1, b - a + 1);
  }
  return total || 6;
}
/** Long names ride the plate as initials ("Lebanese American University" → "LAU"); the rows keep the full name. */
const short = (org) => (String(org).length > 16 ? String(org).split(/\s+/).map((w) => w[0]).join("").toUpperCase() : org);

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
// the head stacks (copy above, plate below) on phones and portrait tablets: the same query as catalogue.css
const STACKED = matchMedia("(max-width: 900px), (max-width: 1080px) and (orientation: portrait)");
const LOW = innerWidth < 600 || matchMedia("(pointer: coarse)").matches;   // phones: fewer noise octaves, fewer points
const STAR_R = 1.9, CORONA = 3.4;                                           // corona quad half-size, in star radii
const PHASE = [0.45, 2.9, 5.4, 1.8, 3.75, 6.03, 0.95, 4.9];                       // where each world starts: spread out, clear of the page's text
const TERRA = 0, GAS = 1, LAVA = 2, DESERT = 3;
// one kind of world per role, cycled: [type, four surface colours, atmosphere, options]
const WORLDS = [
  { type: TERRA, c: ["#061d52", "#1a66b0", "#2f8a45", "#c2a56c"], atm: "#62aaff", atmK: 1, moons: 1 },
  { type: GAS, c: ["#e6f6ff", "#86c8f7", "#3d7fd8", "#1b3c8c"], atm: "#9fd8ff", atmK: 0.9, bands: 5, ring: { in: 1.35, out: 1.75, c: ["#cfe9ff", "#6fa4e0"], tilt: 0.5 } },
  { type: GAS, c: ["#ffe6ee", "#ff9dbb", "#e0508a", "#86286a"], atm: "#ff9ac8", atmK: 0.9, bands: 7, moons: 1 },
  { type: GAS, c: ["#f8e9c6", "#e9c58e", "#d6975a", "#a3643a"], atm: "#ffdf9c", atmK: 0.8, bands: 9, ring: { in: 1.3, out: 2.3, c: ["#f4e2bd", "#b98d5c"], tilt: 0.42 }, moons: 2 },
  { type: GAS, c: ["#f1e6ff", "#b79aff", "#8556dc", "#3a1f88"], atm: "#bfa0ff", atmK: 0.9, bands: 6, moons: 1 },
  { type: LAVA, c: ["#1c0e0c", "#4a2218", "#ff5a14", "#ffd978"], atm: "#ff6a2a", atmK: 0.45 },
  { type: GAS, c: ["#dcfaf6", "#8ce6da", "#2db3a6", "#14787e"], atm: "#8ff5e6", atmK: 1, bands: 3, ring: { in: 1.5, out: 1.9, c: ["#c8fff6", "#4fb8b0"], tilt: 1.25 } },
  { type: DESERT, c: ["#7a2a14", "#c2603a", "#e6a878", "#f4ece4"], atm: "#ffb080", atmK: 0.4, moons: 2 },
];

/* ------------------------------------------------------------------ shaders */
const NOISE = /* glsl */ `
  float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float vn(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float a = 0.5, s = 0., n = 0.;
    for (int i = 0; i < OCT; i++) { s += a * vn(p); n += a; p = p * 2.03 + vec3(17.1, 3.7, 9.2); a *= 0.5; }
    return s / n;
  }
  // distance to the nearest feature point; the points circle slowly in their cells, so the cells boil in place
  float worley(vec3 p, float t) {
    vec3 i = floor(p), f = fract(p); float d = 1.;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z)), o = 0.5 + 0.4 * sin(t + 6.2831 * h33(i + g)), r = g + o - f;
      d = min(d, dot(r, r));
    }
    return sqrt(d);
  }
`;
const BODY_VERT = /* glsl */ `
  varying vec3 vObj, vN, vW; varying vec2 vUv;
  void main() {
    vObj = position; vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const STAR_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime, uFlare;
  varying vec3 vObj, vN, vW;
  ${NOISE}
  void main() {
    vec3 V = normalize(cameraPosition - vW), p = normalize(vObj);
    float mu = clamp(dot(normalize(vN), V), 0., 1.);
    float g1 = 1. - worley(p * 6.5, uTime * 0.8), g2 = OCT > 3 ? 1. - worley(p * 14. + 4., uTime * 1.2) : g1;   // phones: one layer of cells
    float gran = 0.65 * g1 * g1 + 0.35 * g2 * g2;                      // bright cell centres, dark lanes between
    float big = fbm(p * 1.7 + vec3(0., uTime * 0.02, 0.));
    float act = fbm(p * 2.4 + 9. + uTime * 0.012), belt = smoothstep(0.75, 0.3, abs(p.y)) * smoothstep(0.02, 0.2, abs(p.y));
    float pen = smoothstep(0.585, 0.635, act) * belt, umbra = smoothstep(0.635, 0.69, act) * belt;
    float I = (0.5 + 0.85 * gran) * (0.78 + 0.44 * big);
    I *= (1. - 0.4 * pen) * (1. - 0.72 * umbra);
    I += smoothstep(0.5, 0.64, fbm(p * 5. + 2.)) * (1. - mu) * (1. - pen) * 0.55;   // faculae show toward the limb
    // linear limb darkening, I(mu)/I(1) = 1 - u (1 - mu); u_red < u_green < u_blue, so the limb goes orange-red
    vec3 ld = 1. - vec3(0.5, 0.78, 0.96) * (1. - mu);
    gl_FragColor = vec4(vec3(1.9, 1.34, 0.72) * I * ld * (1. + 0.8 * uFlare), 1.);
  }
`;
const CORONA_VERT = /* glsl */ `
  uniform float uSize; varying vec2 vUv;
  void main() {
    vUv = position.xy;
    vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
    mv.xy += position.xy * uSize * length(modelMatrix[0].xyz);          // always faces the eye
    gl_Position = projectionMatrix * mv;
  }
`;
const CORONA_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime, uFlare, uYaw;
  varying vec2 vUv;
  const float EXT = ${CORONA.toFixed(2)};
  ${NOISE}
  void main() {
    float l = length(vUv), r = l * EXT; if (l > 1.) discard;
    float cy = cos(uYaw), sy = sin(uYaw);
    vec2 d = mat2(cy, -sy, sy, cy) * (vUv / max(l, 1e-4));
    float rr = max(r, 1.);
    float n = fbm(vec3(d * 1.5, rr * 0.42 - uTime * 0.06));              // broad streamers, drifting outward
    float rays = vn(vec3(d * 5.5, rr * 0.22 - uTime * 0.035 + 7.)), fine = vn(vec3(d * 13., 3. + uTime * 0.05));
    float st = 0.12 + 0.8 * n * n + 1.8 * rays * rays * rays + 0.35 * fine * fine;
    float I = (0.05 * pow(rr, -6.) + 0.075 * st * pow(rr, -2.6)) * (1. + 5. * uFlare) + 0.12 * exp(-(rr - 1.) * 14.);   // power-law corona + a thin chromosphere
    I *= smoothstep(EXT, EXT * 0.5, r);
    vec3 c = mix(vec3(1.8, 1.3, 0.72), vec3(1.6, 0.52, 0.12), smoothstep(1., 2., rr));
    c = mix(c, vec3(1.0, 0.16, 0.24), smoothstep(1.7, 3.0, rr));
    float a = clamp(pow(I, 0.35), 0., 1.);                        // wider than the light, so the outskirts dim as well as thin
    gl_FragColor = vec4(c * I, a);
  }
`;
const PROM_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime, uSeed, uFlare;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    float flow = vn(vec3(vUv.x * 7. - uTime * 0.7, uSeed, 0.));
    float I = (0.5 + 0.9 * flow) * (0.75 + 0.25 * sin(uTime * 0.45 + uSeed * 5.)) * (1. + uFlare);
    vec3 c = mix(vec3(1.7, 0.5, 0.2), vec3(1.6, 0.22, 0.42), 0.5 + 0.5 * sin(vUv.x * 6.2831));   // H-alpha pink over orange
    gl_FragColor = vec4(c * I, 0.9);
  }
`;
const PLANET_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uC0, uC1, uC2, uC3, uAtm, uStar, uCenter, uRingN;
  uniform float uSeed, uTime, uLit, uRingIn, uRingOut, uBands, uAtmK;
  varying vec3 vObj, vN, vW;
  ${NOISE}
  vec3 pal(float v) { v = clamp(v, 0., 1.) * 3.; return v < 1. ? mix(uC0, uC1, v) : v < 2. ? mix(uC1, uC2, v - 1.) : mix(uC2, uC3, v - 2.); }
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uStar - vW);
    vec3 p = normalize(vObj), q = p + uSeed * 7.3;
    float ndl = dot(N, L), ndv = max(dot(N, V), 0.);
    vec3 alb, emit = vec3(0.); float spec = 0.;
    #if TYPE == 0
      float h = fbm(q * 2.1) + 0.1 * fbm(q * 8.) - 0.05;
      float land = smoothstep(0.5, 0.53, h);
      alb = mix(mix(uC0, uC1, smoothstep(0.3, 0.5, h)), mix(uC2, uC3, smoothstep(0.53, 0.7, h)), land);
      float cap = smoothstep(0.76, 0.86, abs(p.y) + 0.12 * (h - 0.5));
      alb = mix(alb, vec3(0.9, 0.95, 1.), cap);
      float cl = smoothstep(0.5, 0.7, fbm(q * 3.1 + vec3(uTime * 0.03, 0., uTime * 0.02)));
      alb = mix(alb, vec3(1.), cl * 0.9);
      spec = (1. - land) * (1. - cl) * (1. - cap);
      float city = step(0.6, vn(q * 26.)) * smoothstep(0.45, 0.65, vn(q * 6. + 3.)) * land * (1. - cap) * (1. - 0.7 * cl);
      emit = vec3(1.5, 0.95, 0.35) * city * smoothstep(0.02, -0.22, ndl);      // cities, on the night side only
    #elif TYPE == 1
      float w = fbm(q * vec3(2.4, 7., 2.4)) - 0.5;
      float lat = p.y * uBands + w * 1.3;
      float v = mix(vn(vec3(0.3, lat * 1.6, uSeed * 3.)), 0.5 + 0.5 * sin(lat * 3.14159), 0.4);
      alb = pal(v) * (0.82 + 0.36 * fbm(q * vec3(4., 15., 4.)));
      vec3 sc = normalize(vec3(cos(uSeed * 2.), -0.38, sin(uSeed * 2.)));
      float storm = smoothstep(0.36, 0.1, length((p - sc) * vec3(1., 2.3, 1.)));     // a long-lived oval storm
      alb = mix(alb, uC3 * 1.2 + vec3(0.3, 0.06, 0.), storm * 0.8);
      alb *= 1. - 0.3 * smoothstep(0.7, 1., abs(p.y));
    #elif TYPE == 2
      float rg = 1. - abs(2. * fbm(q * 2.6) - 1.);
      float crack = smoothstep(0.8, 0.97, rg) + 0.5 * smoothstep(0.86, 1., 1. - abs(2. * vn(q * 8.) - 1.)) * smoothstep(0.55, 0.9, rg);
      float sea = smoothstep(0.6, 0.68, fbm(q * 1.4 + 5.));
      alb = mix(uC0, uC1, fbm(q * 5.)) * (1. - 0.6 * sea);
      float hot = clamp(crack + sea * (0.55 + 0.45 * vn(q * 11. + uTime * 0.25)), 0., 1.) * (0.85 + 0.15 * sin(uTime * 1.3 + rg * 9.));
      emit = mix(uC2, uC3, hot * hot) * hot * 1.7;                            // molten rock shines by itself
    #else
      float h = fbm(q * 2.3) + 0.2 * fbm(q * 9.) - 0.1;
      alb = mix(mix(uC0, uC1, smoothstep(0.3, 0.52, h)), uC2, smoothstep(0.5, 0.75, h));
      alb *= 0.72 + 0.28 * smoothstep(0.38, 0.52, vn(q * 5.));
      alb = mix(alb, uC3, smoothstep(0.78, 0.88, abs(p.y) + 0.12 * (h - 0.5)));
    #endif
    // sunlight: Lambert, wrapped a little past the terminator where there is air to scatter it
    float lam = max(ndl, 0.), tw = smoothstep(-0.22, 0.3, ndl);
    float dif = mix(lam, smoothstep(-0.16, 0.6, ndl), 0.55 * uAtmK);
    // the rings' shadow on the globe: follow the sun ray to the ring plane
    float sh = 1., dn = dot(L, uRingN);
    if (uRingOut > 0. && abs(dn) > 1e-3) {
      vec3 P = vW - uCenter; float t = -dot(P, uRingN) / dn;
      if (t > 0.) { float rr = length(P + L * t); sh = 1. - 0.6 * smoothstep(uRingIn, uRingIn * 1.06, rr) * smoothstep(uRingOut, uRingOut * 0.96, rr); }
    }
    vec3 sun = vec3(2.2, 2.0, 1.75);
    vec3 col = alb * sun * dif * sh * 1.15;
    col *= mix(vec3(1.), vec3(1.3, 0.66, 0.4), uAtmK * smoothstep(0.38, 0.02, ndl) * smoothstep(-0.2, 0.04, ndl));   // sunset band
    col += sun * spec * pow(max(dot(reflect(-L, N), V), 0.), 28.) * 1.1 * step(0., ndl);                              // glint on open water
    col += alb * (0.26 + 0.5 * ndv) + uAtm * 0.03;   // a little fill from the eye's side, so                                                                                  // the night side stays a disc
    float fres = pow(1. - ndv, 2.2);
    col += uAtm * fres * (0.1 + 1.15 * tw) * uAtmK;
    col += emit;
    col += (uAtm * 0.9 + 0.25) * fres * uLit * 1.3 + alb * uLit * 0.22;
    gl_FragColor = vec4(col, 1.);
  }
`;
// the air seen past the limb: a shell drawn from inside-out, brightest where it meets the globe
const ATM_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uAtm, uStar; uniform float uLimb, uLit, uAtmK;
  varying vec3 vN, vW;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uStar - vW);
    float nv = dot(N, V), I = pow(clamp(abs(nv) / uLimb, 0., 1.), 2.4);
    vec3 nl = normalize(N - V * nv);                                   // outward, at the limb
    float lit = smoothstep(-0.05, 0.7, dot(nl, L)) * uAtmK + 0.06 + uLit * 0.9;
    float a = clamp(pow(I * lit, 0.7) * 0.85, 0., 1.);
    gl_FragColor = vec4(uAtm * 1.1 * I * lit, a);
  }
`;
const RING_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uC0, uC1, uStar, uCenter; uniform float uR, uIn, uOut, uSeed, uLit;
  varying vec3 vObj, vW;
  ${NOISE}
  void main() {
    float t = (length(vObj.xz) - uIn) / (uOut - uIn);
    float d = (0.5 + 0.5 * vn(vec3(t * 9., uSeed, 0.))) * (0.7 + 0.3 * vn(vec3(t * 31., uSeed, 2.)));
    d *= smoothstep(0., 0.05, t) * smoothstep(1., 0.93, t);
    d *= 1. - 0.9 * smoothstep(0.05, 0.02, abs(t - 0.62));               // a division, as Cassini's in Saturn's rings
    d *= mix(0.4, 1., smoothstep(0., 0.3, t));
    // the globe's shadow across the rings: does the sun ray from here pass through the planet?
    vec3 L = normalize(uStar - vW), dc = uCenter - vW; float along = dot(dc, L);
    float sh = along > 0. ? smoothstep(uR * 0.9, uR * 1.1, length(dc - L * along)) : 1.;
    vec3 c = mix(uC0, uC1, vn(vec3(t * 6., uSeed + 4., 0.))) * (0.08 + 0.8 * sh) * (1. + 0.7 * uLit);
    float a = clamp(d * 0.85, 0., 1.);
    gl_FragColor = vec4(c * a, a);
  }
`;
const TRAIL_VERT = /* glsl */ `
  uniform float uA; varying float vD;
  void main() {
    vD = mod(uA - atan(position.y, position.x), 6.28318530718);           // angle behind the world
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * 0.03 * exp(-vD * 2.2), 1.);
  }
`;
const TRAIL_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uCol; uniform float uLit; varying float vD;
  void main() {
    float k = exp(-vD * 1.7);
    vec3 c = mix(vec3(0.2, 0.27, 0.6), uCol * 1.5, clamp(k * 1.3 + uLit, 0., 1.)) * (0.35 + 0.9 * k + 0.6 * uLit);
    float a = clamp(0.2 + 0.8 * k + 0.5 * uLit, 0., 1.);
    gl_FragColor = vec4(c * a, a);
  }
`;
const FLARE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uRad, uFade; varying vec3 vObj;
  ${NOISE}
  void main() {
    float r = length(vObj.xz), g = exp(-pow((r - uRad) / 0.3, 2.)) + 0.35 * exp(-pow((r - uRad + 0.7) / 0.6, 2.));
    float I = g * uFade * (0.6 + 0.6 * vn(vec3(normalize(vObj.xz) * 5., uRad * 0.6)));
    gl_FragColor = vec4(mix(vec3(1.7, 0.5, 0.18), vec3(1.5, 1.2, 0.8), g * uFade) * I, clamp(I, 0., 1.));
  }
`;
const OCT = LOW ? 3 : 5;
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true };
const over = { transparent: true, depthWrite: false, blending: THREE.NormalBlending, premultipliedAlpha: true };
const shader = (vertexShader, fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...extra, defines: { OCT, ...(extra.defines || {}) } });
const col = (h) => ({ value: new THREE.Color(h) });

if (host && roles.length) {
  const N = roles.length, worlds = [], moons = [];
  const U = { uTime: { value: 0 }, uStar: { value: new THREE.Vector3() }, uFlare: { value: 0 }, uYaw: { value: 0 } };   // shared by every material
  const ROLL = -0.12;
  let sys, starBody, flareRing, flareU, belt, comet, Rfit = 1, tilt = 0.52, elevation = 0.52;
  const fitPts = [], base = { target: new THREE.Vector3(), dist: 10 };
  // the visited world's label: which world its text is for, whether it is showing, its measured size and damped place
  const visit = { w: null, on: false, offAt: 0, pw: 300, ph: 190, x: 0, y: 0, snap: true, dirty: true, below: false };

  const mech = createMechanism(host, ({ group, scene }) => {
    sys = group;
    scene.environmentIntensity = 0; scene.children.forEach((o) => { if (o.isLight) o.intensity = 0; });   // the shaders carry their own light

    /* the star */
    const star = new THREE.Group(); group.add(star);
    starBody = new THREE.Mesh(new THREE.SphereGeometry(STAR_R, 64, 44), shader(BODY_VERT, STAR_FRAG, { uTime: U.uTime, uFlare: U.uFlare }));
    star.add(starBody);
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader(CORONA_VERT, CORONA_FRAG, { uTime: U.uTime, uFlare: U.uFlare, uYaw: U.uYaw, uSize: { value: STAR_R * CORONA } }, additive));
    corona.frustumCulled = false; corona.renderOrder = 1; star.add(corona);
    const up = new THREE.Vector3(0, 1, 0), dirV = new THREE.Vector3();
    for (let k = 0; k < 6; k++) {                                     // prominences: arcs of gas held up by the field, feet on the surface
      const hgt = STAR_R * (0.2 + 0.26 * hash(k * 3.3 + 1)), lon = (k / 6) * TAU + hash(k + 7) * 0.7, lat = (hash(k * 5.1 + 2) - 0.5) * 1.5;
      const loop = new THREE.Mesh(new THREE.TorusGeometry(hgt, STAR_R * 0.05, 6, 28, Math.PI), shader(BODY_VERT, PROM_FRAG, { uTime: U.uTime, uFlare: U.uFlare, uSeed: { value: k * 1.7 } }, additive));
      dirV.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      loop.position.copy(dirV).multiplyScalar(STAR_R * 0.97);
      loop.quaternion.setFromUnitVectors(up, dirV).multiply(new THREE.Quaternion().setFromAxisAngle(up, hash(k * 9.7) * TAU));
      loop.scale.set(1, 1.25 + 0.5 * hash(k + 3), 1);
      starBody.add(loop);
    }

    /* the worlds: roles are newest first, so i = 0 is innermost */
    let R = STAR_R + 0.9;
    const specs = roles.map((r, i) => {
      const kind = WORLDS[i % WORLDS.length], rad = Math.min(0.78, 0.42 + 0.09 * Math.sqrt(months(r.date)));
      return { r, i, kind, rad, reach: rad * (kind.ring ? 1.25 : 1) };
    });
    specs.forEach(({ r, i, kind, rad, reach }, k) => {
      R += (k ? specs[k - 1].reach + 0.06 : 0) + reach;
      const holder = new THREE.Group(), axis = new THREE.Group(); holder.add(axis);
      axis.rotation.set(kind.ring ? kind.ring.tilt : 0.15 + 0.4 * hash(i * 3 + 1), 0, (hash(i * 7 + 2) - 0.5) * 0.5);
      const pu = {
        uC0: col(kind.c[0]), uC1: col(kind.c[1]), uC2: col(kind.c[2]), uC3: col(kind.c[3]), uAtm: col(kind.atm), uAtmK: { value: kind.atmK },
        uStar: U.uStar, uTime: U.uTime, uCenter: { value: new THREE.Vector3() }, uRingN: { value: new THREE.Vector3(0, 1, 0) }, uRingIn: { value: 0 }, uRingOut: { value: 0 },
        uSeed: { value: i + 1 }, uBands: { value: kind.bands ?? 5 }, uLit: { value: 0 },
      };
      const body = new THREE.Mesh(new THREE.SphereGeometry(rad, LOW ? 36 : 56, LOW ? 24 : 36), shader(BODY_VERT, PLANET_FRAG, pu, { defines: { TYPE: kind.type } }));
      axis.add(body);
      const SHELL = 1.2;
      const air = new THREE.Mesh(new THREE.SphereGeometry(rad * SHELL, 40, 28), shader(BODY_VERT, ATM_FRAG, { uAtm: pu.uAtm, uStar: U.uStar, uLit: pu.uLit, uAtmK: pu.uAtmK, uLimb: { value: Math.sqrt(1 - 1 / (SHELL * SHELL)) } }, { ...additive, side: THREE.BackSide }));
      holder.add(air);
      let ring = null;
      if (kind.ring) {
        const geo = new THREE.RingGeometry(rad * kind.ring.in, rad * kind.ring.out, 120, 1); geo.rotateX(-Math.PI / 2);
        ring = new THREE.Mesh(geo, shader(BODY_VERT, RING_FRAG, { uC0: col(kind.ring.c[0]), uC1: col(kind.ring.c[1]), uStar: U.uStar, uCenter: pu.uCenter, uR: { value: rad }, uIn: { value: rad * kind.ring.in }, uOut: { value: rad * kind.ring.out }, uSeed: { value: i + 0.5 }, uLit: pu.uLit }, { ...over, side: THREE.DoubleSide }));
        axis.add(ring);
      }
      for (let m = 0; m < (kind.moons || 0); m++) {
        const mr = rad * (0.2 + 0.08 * hash(i * 11 + m)), mu = { ...pu, uC0: col("#5a5560"), uC1: col("#8d8790"), uC2: col("#c9c3c0"), uC3: col("#e9e6e2"), uAtm: col("#9aa0b0"), uAtmK: { value: 0.15 }, uCenter: { value: new THREE.Vector3() }, uRingOut: { value: 0 }, uSeed: { value: i * 3 + m + 20 }, uLit: { value: 0 } };
        const moon = new THREE.Mesh(new THREE.SphereGeometry(mr, 20, 14), shader(BODY_VERT, PLANET_FRAG, mu, { defines: { TYPE: DESERT } }));
        axis.add(moon);
        moons.push({ moon, d: rad * (kind.ring ? kind.ring.out + 0.5 + m * 0.6 : 1.9 + m * 0.75), a: hash(i * 13 + m * 5) * TAU, w: 0.9 / (1 + m * 0.7) });
      }
      const trail = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 6, 256), shader(TRAIL_VERT, TRAIL_FRAG, { uA: { value: 0 }, uCol: col(kind.type === LAVA ? kind.c[2] : kind.c[1]), uLit: { value: 0 } }, over));
      trail.rotation.x = Math.PI / 2;
      group.add(trail); group.add(holder);
      worlds.push({
        id: r.id, title: r.title, org: r.org, date: r.date, summary: r.summary || "", place: r.location || "", code: r.code || "", vis: 1, bx0: 0, bx1: 0, by: 0, bh: 0, R, rad, kind, holder, axis, body, ring, trail, pu, a: PHASE[i] ?? 0.5 + i * 2.38, w: 0, spin: 0.25 + 0.3 * hash(i + 4), s: 1, lit: 0,
        k: short(r.org), v: years(r.date), cw: new THREE.Vector3(), tside: "r", scale: 1, sx: 0, sy: 0, pr: 10, ndcz: 0, side: "r", oy: 0, fade: 1, lx: 0, ly: 0, shown: false,
      });
    });
    worlds.forEach((w) => w.holder.position.set(Math.cos(w.a) * w.R, 0, Math.sin(w.a) * w.R));   // in place before the grow-in measures each part
    const R0 = worlds[0].R, Rmax = worlds[N - 1].R;
    worlds.forEach((w) => { w.w = 0.14 * Math.pow(R0 / w.R, 1.5); });     // Kepler's third law: ω ∝ r^(−3/2); the innermost year is 45 s
    Rfit = Rmax + worlds[N - 1].rad * 1.3;

    /* the flare's shock front, in the orbital plane */
    flareU = { uRad: { value: 0 }, uFade: { value: 0 } };
    const fg = new THREE.RingGeometry(STAR_R, Rmax + 3, 96, 1); fg.rotateX(-Math.PI / 2);
    flareRing = new THREE.Mesh(fg, shader(BODY_VERT, FLARE_FRAG, flareU, { ...additive, side: THREE.DoubleSide }));
    flareRing.visible = false; group.add(flareRing);

    /* a debris belt beyond the last world */
    const bp = [], bc = [], c = new THREE.Color(), nb = LOW ? 900 : 2600;
    for (let k = 0; k < nb; k++) {
      const a = hash(k * 1.7 + 3) * TAU, rr = Rmax + 1.2 + 1.3 * Math.pow(hash(k * 3.3 + 1), 0.8), y = (hash(k * 5.9 + 2) - 0.5) * 0.35;
      bp.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
      c.set(hash(k * 7.1) < 0.6 ? "#7f93c8" : hash(k * 2.9) < 0.5 ? "#c9b08a" : "#b7e2ee").multiplyScalar(0.35 + 0.65 * hash(k * 9.3));
      bc.push(c.r, c.g, c.b);
    }
    belt = cloud(bp, bc, 0.11, 1); group.add(belt);

    /* a comet on a long, tilted ellipse; its tail is rebuilt every frame, pointing away from the star */
    const nc = LOW ? 140 : 240, cp = new Float32Array(nc * 3), cc = [];
    for (let k = 0; k < nc; k++) { const s = k / nc; c.set("#eaffff").lerp(new THREE.Color("#2f7bff"), Math.min(1, s * 1.4)).multiplyScalar((1 - s) ** 1.5 * (k < 14 ? 2.2 : 1)); cc.push(c.r, c.g, c.b); }
    comet = cloud(cp, cc, 0.16, 1); comet.rotation.set(0.42, 0.9, 0.15); group.add(comet);
    comet.userData = { a: Rmax * 0.78, e: 0.74, jit: Array.from({ length: nc }, (_, k) => new THREE.Vector3(hash(k * 2.1) - 0.5, hash(k * 3.7) - 0.5, hash(k * 5.3) - 0.5)) };
  }, {
    // drag, swipe and tilt turn the system about its own pole and change how far above the plane the eye sits
    onSpin: (yaw, pitch) => {
      if (!sys) return;
      elevation = Math.max(-0.3, Math.min(1.45, tilt + pitch));
      sys.rotation.set(elevation, yaw, 0); U.uYaw.value = yaw;
    },
    onResize: ({ W, H, camera }) => {
      visit.dirty = true;
      tilt = W / H < 1.25 ? 0.92 : 0.52;                              // tall panels look down on the system so it fills them
      fitPts.length = 0;
      const e = new THREE.Euler(tilt, 0, 0), z = new THREE.Vector3(0, 0, 1);
      for (let k = 0; k < 48; k++) { const a = (k / 48) * TAU; fitPts.push(new THREE.Vector3(Math.cos(a) * Rfit, 0, Math.sin(a) * Rfit).applyEuler(e).applyAxisAngle(z, ROLL)); }
      fitPts.push(new THREE.Vector3(0, STAR_R * 2, 0), new THREE.Vector3(0, -STAR_R * 2, 0));
      base.dist = fitTo(camera, fitPts, W, H, { dir: z, margin: W < 620 ? 1.0 : 1.04 });
      base.target.copy(camera.position); base.target.z -= base.dist;
    },
  });

  if (mech) {
    mech.spin.rotation.z = ROLL;
    const cam = mech.camera, v = new THREE.Vector3(), v2 = new THREE.Vector3(), q = new THREE.Quaternion();
    const starW = new THREE.Vector3(), right = new THREE.Vector3(), camT = new THREE.Vector3(), camV = new THREE.Vector3(), goalT = new THREE.Vector3();
    let focus = null, foc = 0, camD = 10, camDv = 0, goalD = 10, camSet = false, hoverId = null, flareAge = 99, nextFlare = 14, first = true, starS = [0, 0, 40], cometM = 0.5;
    const rowLit = linkRows(() => {});

    /* tap or click: a world → fly to it; the star → a flare; anything else → back to the whole system */
    const pick = (e) => {
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = Infinity;
      for (const w of worlds) { const d = Math.hypot(x - w.sx, y - w.sy); if (d < Math.max(w.pr * 1.25, 24) && d < bd) { bd = d; best = w; } }
      return best || (Math.hypot(x - starS[0], y - starS[1]) < starS[2] ? "star" : null);
    };
    const isUi = (el) => el && el.closest && el.closest("a, button, input, textarea, label, .spec-label, .visit");
    let down = null, kb = null, focusAt = 0, pending = null;
    /** Visit a world (fly to it; its label follows once the eye settles), or null to return to the whole system. */
    const setFocus = (w) => {
      if (w === focus) return;
      const prev = focus; focus = w; focusAt = performance.now();
      if (w) {
        // the text goes on the world's right, unless the star would sit under it there: then on its left (decided once per visit)
        const W = host.clientWidth, H = host.clientHeight; w.tside = "r";
        // (the star as it will be seen from the visiting eye: its offset and size shrink with its depth behind the world; 1.6: its bright inner corona)
        const c = compose(w, W, H), d = (w.rad * (H / 2)) / (c.rpx * Math.tan((cam.fov * Math.PI) / 360)), k = (c.rpx / w.rad) * (d / Math.max(0.2 * d, d + w.cw.z - starW.z));
        const dx = (starW.x - w.cw.x) * k, dy = (starW.y - w.cw.y) * k, sr = STAR_R * 1.6 * k;
        if (!c.below && dx > 0 && dx - sr < c.reach + c.gap + c.pw && Math.abs(dy) < sr + Math.max(visit.ph, 230) / 2 + 40) w.tside = "l";
      }
      els.forEach((el, i) => el.setAttribute("aria-pressed", String(worlds[i] === w)));
      // leaving by keyboard from inside the label: hand the focus back to the world's own label
      if (!w && prev && panel.contains(document.activeElement)) els[worlds.indexOf(prev)].focus({ preventScroll: true });
      if (w) history.replaceState(null, "", `#visit-${w.id}`);
      else if (/^#visit-/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
    };
    {
      // a one-line hint, gone after the first tap or a few seconds
      const hint = document.createElement("p");
      hint.className = "visit-hint"; hint.setAttribute("aria-hidden", "true");
      hint.textContent = (matchMedia("(pointer: coarse)").matches ? "Tap a world to visit it" : "Click a world to visit it") + (REDUCE ? "" : matchMedia("(pointer: coarse)").matches ? " · tap the star" : " · click the star");
      hint.style.cssText = "position:absolute;z-index:2;left:50%;top:clamp(14px,3vh,28px);transform:translateX(-50%);margin:0;white-space:nowrap;pointer-events:none;font:400 0.6875rem/1 var(--f-mono,monospace);letter-spacing:0.14em;text-transform:uppercase;color:var(--fg-dim,#9a968c);text-shadow:0 0 6px #000;opacity:0;transition:opacity 600ms ease";
      host.append(hint);
      const hideHint = () => { hint.style.opacity = "0"; };
      setTimeout(() => { if (!focus) hint.style.opacity = "0.85"; }, 4200); setTimeout(hideHint, 14000);
      host.addEventListener("pointerdown", hideHint, { once: true });
      host.addEventListener("pointerdown", (e) => { down = isUi(e.target) ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; });
      host.addEventListener("pointerup", (e) => {
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || performance.now() - down.t > 600) { down = null; return; }
        down = null;
        const hit = pick(e);
        if (hit === "star") { if (!REDUCE) flareAge = 0; }               // reduced motion: time stands still, so a flare would never fade
        else setFocus(hit && hit !== focus ? hit : null);
      });
      host.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        const hit = isUi(e.target) ? null : pick(e), id = hit && hit !== "star" ? hit.id : null;
        host.style.cursor = hit && !(REDUCE && hit === "star") ? "pointer" : "";
        if (id !== hoverId) { hoverId = id; if (!rowLit()) document.querySelectorAll(".listing-item").forEach((el) => el.classList.toggle("is-mech-lit", el.id === id)); }
      }, { passive: true });
      host.addEventListener("pointerleave", () => { hoverId = null; host.style.cursor = ""; });
      // Esc returns to the system, unless a dialog is open (then Esc belongs to the dialog); capture, so this is read before the dialog closes
      addEventListener("keydown", (e) => { if (e.key === "Escape" && focus && !document.querySelector(".modal-backdrop.open")) setFocus(null); }, true);
    }

    /* where the visited world and its label sit in the plate, as a pair: side by side in the room right of the page's copy,
       or (narrow plates) the world above and the text under it. Returns the world's centre and on-screen radius, in px. */
    const lay = { below: false, left: false, cx: 0, cy: 0, rpx: 60, reach: 60, gap: 32, pw: 300, drop: 0, L: 0, pad: 24 };
    const compose = (w, W, H) => {
      const copy = !STACKED.matches, pad = W < 640 ? 20 : 28, hasRing = !!w.kind.ring;
      const wide = hasRing ? w.kind.ring.out * 0.95 : 1;                     // half-width in body radii, rings included
      let rpx = (0.3 * Math.min(1, W / H) * (H / 2)) / (hasRing ? 1.5 : 1);  // the globe's radius on screen
      const L = copy ? 0.37 * W : pad, R = W - pad, pw = clamp(0.23 * W, 240, 340), gap = clamp(0.028 * W, 24, 48) + (w.kind.moons ? rpx * 0.22 : 0);
      const total = 2 * rpx * wide + gap + pw;
      lay.L = copy ? 0.36 * W : pad; lay.pad = pad; lay.gap = gap; lay.pw = pw; lay.reach = rpx * wide;
      lay.below = W < 640 || R - L < total; lay.left = !lay.below && w.tside === "l";
      if (!lay.below) { const slack = (R - L - total) / 2; lay.cx = lay.left ? R - slack - rpx * wide : L + slack + rpx * wide; lay.cy = H * 0.5; }
      else {
        const tall = hasRing ? 1.25 : 1.1, gapV = 12;                        // half-height in body radii, with a little air
        rpx = Math.max(30, Math.min(rpx, (H - 2 * pad - gapV - visit.ph) / 2 / tall));
        const block = 2 * rpx * tall + gapV + visit.ph;
        lay.cx = W / 2; lay.cy = Math.max(pad, (H - block) / 2) + rpx * tall; lay.drop = rpx * tall + gapV;
      }
      lay.rpx = rpx;
      return lay;
    };

    // this runs before pinLabels' own frame hook, so the labels are placed with this frame's camera
    mech.onFrame((t, dtReal) => {
      const dt = REDUCE ? 0 : dtReal, id = rowLit() || hoverId;
      const W = host.clientWidth, H = host.clientHeight;
      if (pending && !first && host.dataset.grow !== "wait" && host.dataset.grow !== "on") { setFocus(pending); pending = null; }   // a #visit-<id> link, once the system has grown in
      foc = REDUCE ? (focus ? 1 : 0) : approach(foc, focus ? 1 : 0, dtReal, 3.4);
      const slow = 1 - 0.8 * foc;                                      // time runs slow near a world you are visiting
      U.uTime.value = REDUCE ? 6.5 : t;                               // the still frame: a moment in, not t = 0 (shader noise at 0 is degenerate on Direct3D)
      /* flare */
      if (!REDUCE) { flareAge += dt; nextFlare -= dt; if (nextFlare < 0) { flareAge = 0; nextFlare = 26 + 18 * hash(t); } }
      const front = STAR_R + flareAge * 3.4, alive = flareAge < 5;
      U.uFlare.value = alive ? Math.exp(-flareAge * 1.6) : 0;
      flareRing.visible = alive; flareU.uRad.value = front; flareU.uFade.value = alive ? Math.min(1, flareAge * 4) * Math.exp(-flareAge * 0.75) : 0;
      starBody.rotation.y += dt * 0.05;
      belt.rotation.y += dt * 0.012;
      /* worlds */
      for (const w of worlds) {
        w.a += dt * w.w * slow;
        w.holder.position.set(Math.cos(w.a) * w.R, 0, Math.sin(w.a) * w.R);
        w.body.rotation.y += dt * w.spin;
        if (w.ring) w.ring.rotation.y += dt * 0.05;
        const on = id === w.id || focus === w, hit = alive ? Math.exp(-(((w.R - front) / 0.7) ** 2)) * flareU.uFade.value * 1.2 : 0;
        w.lit = approach(w.lit, on ? 1 : 0, dtReal, 9);
        w.pu.uLit.value = Math.max(w.lit * 0.85, hit);
        w.s = approach(w.s, on && !focus ? 1.45 : id && !focus ? 0.9 : 1, dtReal, 9); w.holder.scale.setScalar(w.s);
        w.trail.material.uniforms.uA.value = w.a; w.trail.material.uniforms.uLit.value = w.lit * (1 - foc) * 0.85;
      }
      for (const m of moons) { m.a += dt * m.w * slow; m.moon.position.set(Math.cos(m.a) * m.d, 0, Math.sin(m.a) * m.d); m.moon.rotation.y = -m.a; }
      /* comet: Kepler's equation M = E − e sin E, solved by Newton's method */
      {
        const { a, e, jit } = comet.userData, M = (cometM += dt * 0.07 * slow); let E = M;
        for (let k = 0; k < 5; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
        const x = a * (Math.cos(E) - e), z = a * Math.sqrt(1 - e * e) * Math.sin(E), r = Math.hypot(x, z), len = Math.min(5, Math.max(0.8, 16 / r));
        const pos = comet.geometry.attributes.position, n = pos.count;
        for (let k = 0; k < n; k++) { const s = Math.pow(k / n, 1.25), j = jit[k], sp = 0.07 + s * 0.45; pos.setXYZ(k, x + (x / r) * s * len + j.x * sp, j.y * sp, z + (z / r) * s * len + j.z * sp); }
        pos.needsUpdate = true;
      }
      mech.spin.updateMatrixWorld(true);
      starW.setFromMatrixPosition(sys.matrixWorld); U.uStar.value.copy(starW);
      for (const w of worlds) {
        w.cw.setFromMatrixPosition(w.holder.matrixWorld); w.pu.uCenter.value.copy(w.cw);
        w.scale = v.setFromMatrixColumn(w.holder.matrixWorld, 0).length();
        if (w.ring) {
          w.pu.uRingN.value.set(0, 1, 0).applyQuaternion(w.axis.getWorldQuaternion(q));
          w.pu.uRingIn.value = w.rad * w.kind.ring.in * w.scale; w.pu.uRingOut.value = w.rad * w.kind.ring.out * w.scale;
          w.ring.material.uniforms.uR.value = w.rad * w.scale;
        }
      }
      /* camera: the fitted pose, or a close pass that follows the chosen world. One eye, always on a critically damped
         spring (aim and distance): system → world, world → world and a change of mind mid-flight are all the same
         continuous move, with no jump in place or speed. A far world is reached in an arc: the eye draws back by
         as much as the distance still to cover, and closes in as it arrives. */
      goalT.copy(base.target); goalD = base.dist;
      if (focus) {
        // the world is framed where compose() wants it, so it and its label read as a pair, clear of the page's copy
        const c = compose(focus, W, H), tanV = Math.tan((cam.fov * Math.PI) / 360), d = (focus.rad * (H / 2)) / (c.rpx * tanV);
        goalT.copy(focus.cw);
        goalT.x -= ((c.cx / W) * 2 - 1) * d * tanV * cam.aspect; goalT.y -= (1 - (c.cy / H) * 2) * d * tanV;
        goalD = d;
      }
      if (!camSet || REDUCE) { camT.copy(goalT); camV.set(0, 0, 0); camD = goalD; camDv = 0; camSet = true; }
      else {
        // x'' = −ω²(x − g) − 2ω x', stepped exactly, so it is steady at any frame rate
        const far = focus ? Math.min(Math.max(goalD, base.dist), Math.max(goalD, 0.7 * camT.distanceTo(goalT))) : goalD;
        const wT = focus ? 5.2 : 4.2, eT = Math.exp(-wT * dtReal), wD = focus ? 4.6 : 4.2, eD = Math.exp(-wD * dtReal);
        v.subVectors(camT, goalT); v2.copy(camV).addScaledVector(v, wT).multiplyScalar(dtReal);
        camT.copy(goalT).add(v.add(v2).multiplyScalar(eT)); camV.addScaledVector(v2, -wT).multiplyScalar(eT);
        const dd = camD - far, td = (camDv + wD * dd) * dtReal;
        camD = far + (dd + td) * eD; camDv = (camDv - wD * td) * eD;
      }
      cam.position.set(camT.x, camT.y, camT.z + camD); cam.lookAt(camT); cam.updateMatrixWorld();

      /* labels: beside each world, on the side away from the star, pushed apart where they would overlap */
      right.setFromMatrixColumn(cam.matrixWorld, 0);
      const ss = mech.project(starW), se = mech.project(v.copy(starW).addScaledVector(right, STAR_R));
      starS = [ss[0], ss[1], Math.abs(se[0] - ss[0])];
      const boxes = [];
      worlds.forEach((w, i) => {
        v.copy(w.cw).project(cam); w.ndcz = v.z;
        w.sx = (v.x * 0.5 + 0.5) * W; w.sy = (-v.y * 0.5 + 0.5) * H;
        w.pr = Math.abs(mech.project(v2.copy(w.cw).addScaledVector(right, w.rad * w.scale * (w.ring ? w.kind.ring.out * 0.95 : 1)))[0] - w.sx);
        const el = els[i], lw = el.offsetWidth, lh = el.offsetHeight || 28, off = w.pr * (focus === w ? 1.12 : 1) + 5;
        // away from the star, unless that would run off the plate or (wide heads) under the page's copy on the left
        let want = w.sx >= ss[0] ? "r" : "l";
        if (want === "l" && w.sx - off - lw < (STACKED.matches ? 6 : 0.31 * W)) want = "r"; else if (want === "r" && w.sx + off + lw > W - 6) want = "l";
        const paired = focus === w && !lay.below;                        // the visited world's text is on one side: its own tag (seen only under keyboard focus) takes the other
        if (paired) want = lay.left ? "r" : "l";
        if (want !== w.side && (first || paired || Math.abs(w.sx - ss[0]) > 16)) { w.side = want; items[i].side = want; el.dataset.side = want; w.fade = first ? 1 : 0; }
        w.fade = approach(w.fade, 1, dtReal, 7);
        w.lx = w.sx + (w.side === "r" ? 1 : -1) * off;
        w.shown = w.scale > 0.6 * w.s && v.z < 1 && w.sx > -10 && w.sx < W + 10 && w.sy > 8 && w.sy < H - 8;
        w.bx0 = w.side === "r" ? w.lx : w.lx - lw; w.bx1 = w.bx0 + lw; w.bh = lh;
        if (w.shown) boxes.push({ w, x0: w.bx0, x1: w.bx1, y: w.sy, h: lh });
      });
      for (let pass = 0; pass < 6; pass++) for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
        const A = boxes[a], B = boxes[b];
        if (A.x0 > B.x1 + 8 || B.x0 > A.x1 + 8) continue;
        const need = (A.h + B.h) / 2 + 2, dy = A.y - B.y;
        if (Math.abs(dy) >= need) continue;
        const push = (need - Math.abs(dy)) / 2, sgn = dy > 0 || (dy === 0 && a > b) ? 1 : -1;
        A.y += sgn * push; B.y -= sgn * push;
      }
      for (const B of boxes) B.w.oy = first ? B.y - B.w.sy : approach(B.w.oy, B.y - B.w.sy, dtReal, 10);
      /* the visited world's label: filled once the last one has faded, shown once the flight has settled, then it rides with the world */
      const now = performance.now();
      if (visit.w !== focus) {
        if (visit.on) { visit.on = false; visit.offAt = now; panel.classList.remove("is-on"); }
        if (!visit.w || REDUCE || now - visit.offAt > 220) {
          visit.w = focus; visit.dirty = true;
          if (focus) fill(focus); else panel.classList.add("is-idle");
        }
      }
      const vw = visit.w;
      host.classList.toggle("is-visiting", !!focus);
      if (vw) {
        const c = vw === focus ? lay : compose(vw, W, H);
        if (visit.dirty) {                                                // the only layout read: after new text or a resize
          panel.classList.toggle("is-below", c.below); panel.classList.toggle("is-left", c.left);
          visit.pw = panel.offsetWidth; visit.ph = panel.offsetHeight; visit.dirty = false; visit.snap = true; visit.below = c.below;
          host.classList.toggle("is-visit-below", c.below);
        }
        const settled = REDUCE || (now - focusAt > 350 && foc > 0.9 && Math.abs(camD - goalD) < 0.06 * goalD && Math.hypot(vw.sx - c.cx, vw.sy - c.cy) < 0.04 * Math.min(W, H) + 6);
        if (vw === focus && !visit.on && settled) { visit.on = true; visit.snap = true; panel.classList.add("is-on"); }
        let tx = c.below ? vw.sx - visit.pw / 2 : c.left ? vw.sx - vw.pr - c.gap - visit.pw : vw.sx + vw.pr + c.gap, ty = c.below ? vw.sy + c.drop : vw.sy - visit.ph / 2;
        tx = clamp(tx, c.below ? c.pad : c.L, Math.max(c.pad, W - visit.pw - c.pad));
        ty = clamp(ty, c.pad, Math.max(c.pad, H - visit.ph - (c.below ? 10 : 52)));   // wide heads: clear of the plate's caption
        visit.x = visit.snap ? tx : approach(visit.x, tx, dtReal, 12); visit.y = visit.snap ? ty : approach(visit.y, ty, dtReal, 12); visit.snap = false;
        panel.style.transform = `translate3d(${visit.x.toFixed(1)}px, ${visit.y.toFixed(1)}px, 0)`;
      } else host.classList.remove("is-visit-below");
      worlds.forEach((w, i) => {
        w.ly = w.sy + w.oy; w.by = w.ly;
        // while visiting: the visited world's tag gives way to its text, tags under the text step aside, the rest dim
        const under = vw && w.bx1 > visit.x - 12 && w.bx0 < visit.x + visit.pw + 12 && w.by + w.bh / 2 > visit.y - 8 && w.by - w.bh / 2 < visit.y + visit.ph + 8;
        w.vis = approach(w.vis, focus ? (focus === w || under ? 0 : 0.5) : id && id !== w.id ? 0.6 : 1, dtReal, first || REDUCE ? 1e3 : 10);
        const el = els[i], op = kb === w ? 1 : !w.shown ? 0 : w.fade * w.vis;
        el.style.opacity = op.toFixed(2); el.style.pointerEvents = op < 0.2 ? "none" : "";
      });
      first = false;
    });

    const items = worlds.map((w) => ({
      k: w.k, v: w.v, href: `#${w.id}`, side: "r",
      at: (out) => out.set((w.lx / host.clientWidth) * 2 - 1, 1 - (w.ly / host.clientHeight) * 2, w.ndcz).unproject(cam),
    }));
    const els = pinLabels(host, mech, items);

    /* the labels are also the keyboard's (and a screen reader's) way to a world: each is a button that visits it */
    const layer = els[0].parentNode; layer.removeAttribute("aria-hidden");
    els.forEach((el, i) => {
      const w = worlds[i];
      el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-pressed", "false");
      el.setAttribute("aria-label", `Visit ${w.org}: ${w.title}, ${w.date}`);
      el.addEventListener("click", (e) => { e.preventDefault(); setFocus(focus === w ? null : w); });
      el.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); el.click(); } });
      el.addEventListener("focus", () => { if (el.matches(":focus-visible")) kb = w; });
      el.addEventListener("blur", () => { if (kb === w) kb = null; });
    });

    /* the visited world's label: real text beside the world, announced politely; no card, no scrim */
    const panel = document.createElement("div");
    panel.className = "visit is-idle"; panel.setAttribute("aria-live", "polite"); panel.setAttribute("aria-atomic", "true");
    panel.innerHTML = `<p class="visit-code"></p><h2 class="visit-title"></h2><p class="visit-org"></p><p class="visit-date"></p><p class="visit-sum"></p>`
      + `<p class="visit-go"><a class="visit-full" href="#">Full entry<svg width="16" height="10" viewBox="0 0 16 10" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M1 5h14M11 1l4 4-4 4"/></svg></a><button class="visit-back" type="button">Zoom out</button></p>`;
    [...panel.children].forEach((el, i) => el.style.setProperty("--i", i));
    const part = (c) => panel.querySelector(`.visit-${c}`), full = part("full");
    layer.append(panel);
    function fill(w) {
      const at = els[worlds.indexOf(w)];
      if (panel.previousSibling !== at) at.after(panel);                 // tab order: the world's label, then its text's links
      part("code").textContent = w.code; part("title").textContent = w.title; part("org").textContent = w.org;
      // each span of the dates (and the place) is one unbroken piece, so a narrow label breaks between spans, not inside one
      part("date").replaceChildren(...`${w.date}${w.place ? ` · ${w.place}` : ""}`.split(" · ").flatMap((t, k) => { const sp = document.createElement("span"); sp.textContent = t; return k ? [" · ", sp] : [sp]; }));
      part("sum").textContent = w.summary; part("sum").hidden = !w.summary;
      full.href = `#${w.id}`; full.setAttribute("aria-label", `Full entry: ${w.title}, ${w.org}`);
      panel.classList.remove("is-idle");
    }
    panel.addEventListener("pointerdown", (e) => e.stopPropagation());   // reading or selecting the text neither turns the system nor leaves the world
    full.addEventListener("click", (e) => {
      if (!focus || typeof window.openModal !== "function") return;     // without the dialog script the link still jumps to the row
      e.preventDefault(); const id = focus.id; window.openModal(`modal-${id}`, full);
    });
    part("back").addEventListener("click", () => setFocus(null));

    /* work.html#visit-<id> opens on that world */
    const fromHash = () => { const m = location.hash.match(/^#visit-(.+)$/), w = m && worlds.find((x) => x.id === m[1]); if (w) pending = w; };
    fromHash(); addEventListener("hashchange", fromHash);
  }
}
