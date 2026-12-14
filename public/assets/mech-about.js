/* ==========================================================================
   Plate Β (about) — a ringed gas giant, drawn in coloured glyphs by mech3d.
   The picture is ray-traced: every texel sends a ray from the eye at an oblate
   planet (Saturn's flattening, polar radius 0.902), its ring plane and its
   moons, and each surface is lit by one distant sun fixed to the planet, so
   turning the plate walks the eye round from the day side to the night side.

   What the trace gives, with lengths in equatorial radii:
   - rings laid out as Saturn's: D 1.11, C 1.24, B 1.53, the Cassini division
     1.95 to 2.03, A to 2.27 with the Encke and Keeler gaps, and the narrow F
     ring at 2.33; each radius has an optical depth τ;
   - ring brightness from single scattering in a plane layer (Chandrasekhar,
     Radiative Transfer, 1950, ch. 9): the lit face reflects
     μ0/(μ0+μ)·(1 − e^(−τ(1/μ0+1/μ))) and the far face transmits
     μ0/(μ0−μ)·(e^(−τ/μ0) − e^(−τ/μ)), so from below the dense B ring goes dark
     and the thin C ring and Cassini division shine;
   - a phase function of two parts: large icy bodies that scatter back, and
     dust that scatters forward (Henyey-Greenstein), so the F ring and the thin
     rings flare when the sun is behind the planet;
   - the planet's shadow across the rings, the rings' shadow on the planet
     (sunlight thinned by e^(−τ/μ0)), ring-shine on the night side, and moon
     shadows on the cloud tops;
   - an atmosphere of belts and zones sheared by zonal jets, a white storm with
     a wake, ovals, the north polar hexagon, limb darkening, a reddened
     terminator and a thin haze that glows along the limb.

   Seen edge-on the rings are drawn as a slab one glyph thick, so they never
   vanish. The trace runs in a small off-screen target
 (a few texels per glyph cell)
   shown by a quad that fills the panel. Drag, swipe or tilt orbits the eye
   (opts.onSpin). A tap or click swings a cratered moon past the eye.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, lagging } from "./mech3d.js";

const host = document.querySelector(".ip-plate") || document.querySelector(".ip");

const R_RING = 2.34;                 // outer edge of what is fitted to the panel (the F ring)
const DIST = 18;                     // eye distance, in planet radii
const SUN_ELEV = 0.46;               // sun's height above the ring plane (rad); Saturn's largest is 0.466
const NM = 4;                        // three moons on orbits, and the one that swings past
const FLY_S = 5.2;                   // length of a swing-past (s)

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const TRACE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform mat3 uRot;                 // planet frame → eye frame
  uniform vec3 uSun;                 // toward the sun, planet frame
  uniform vec2 uView;                // half-extent of the view at the planet, in radii
  uniform float uTime, uGain;
  uniform vec4 uMoon[${NM}];         // centre (planet frame), radius
  const float DIST = ${DIST.toFixed(1)}, OB = 0.902, PI = 3.14159265, TAU = 6.2831853;
  const float SPIN = 0.045, FLOW_T = 14.0, JET = 0.05;   // body rotation (rad/s); shear cycle (s); jet strength
  const float HATM = 0.03, HRING = 0.026;

                              // scale height of the limb haze
  const vec3 SQ = vec3(1., 1. / OB, 1.);                  // squashes the spheroid to a unit sphere

  float h1(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
  float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
  float n3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = 0.5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.03 + vec3(7.1, 3.3, 5.7); a *= 0.5; } return s / 0.9375; }
  float gauss(float x) { return exp(-x * x); }
  float band(float r, float a, float b, float w) { return smoothstep(a - w, a + w, r) * (1. - smoothstep(b - w, b + w, r)); }
  // Henyey-Greenstein, scaled so an isotropic scatterer gives 1
  float hg(float c, float g) { float g2 = g * g; return (1. - g2) / pow(max(1. + g2 - 2. * g * c, 1e-4), 1.5); }

  /* ---- rings: optical depth at radius r; w is the radial footprint of the sample (detail finer than w is averaged out) */
  float ringTau(float r, float w) {
    float e = max(w, 0.004);
    float f1 = 1. - smoothstep(0.25, 0.9, w * 40.), f2 = 1. - smoothstep(0.25, 0.9, w * 110.), f3 = 1. - smoothstep(0.25, 0.9, w * 260.);
    float fine = 0.45 * mix(0.5, n1(r * 40. + 2.), f1) + 0.33 * mix(0.5, n1(r * 110. + 9.), f2) + 0.22 * mix(0.5, n1(r * 260.), f3);
    float tau = 0.02 * band(r, 1.11, 1.235, e);                                                              // D
    tau += band(r, 1.239, 1.527, e) * (0.07 + 0.2 * smoothstep(0.5, 0.8, mix(0.5, n1(r * 46.), f1)) + 0.08 * smoothstep(1.40, 1.527, r));   // C, with its plateaus
    tau += band(r, 1.527, 1.951, e) * (1.0 + 2.4 * smoothstep(1.55, 1.70, r)) * (0.45 + 1.1 * fine);         // B

    tau += band(r, 1.951, 2.027, e) * (0.05 + 0.1 * mix(0.5, n1(r * 150.), f2));                              // Cassini division
    float gaps = (1. - 0.95 * band(r, 2.203, 2.223, e * 0.6)) * (1. - 0.8 * band(r, 2.250, 2.257, e * 0.5)); // Encke, Keeler (drawn wide enough to read)
    tau += band(r, 2.027, 2.269, e) * (0.62 - 0.9 * (r - 2.027) + 0.35 * (fine - 0.5) + 0.25 * exp(-(r - 2.03) * 40.)) * gaps;   // A
    float fr = (r - 2.335) / max(0.013, e); tau += 0.3 * exp(-fr * fr);                                       // F
    return max(tau, 0.);
  }
  /* ---- sunlight reaching P past the planet: 1 in the open, 0 in the umbra; the edge is soft and reddened by the air */
  vec3 planetShadow(vec3 P) {
    vec3 o = P * SQ, d = normalize(uSun * SQ); float tc = -dot(o, d);
    if (tc < 0.) return vec3(1.);
    float w = 0.012 + 0.016 * tc, s = smoothstep(1. - w, 1. + 1.5 * w, length(o + d * tc));
    return pow(vec3(s), vec3(1., 1.7, 2.6));
  }
  float moonShadow(vec3 P) {
    float s = 1.;
    for (int i = 0; i < ${NM}; i++) {
      vec3 c = uMoon[i].xyz - P; float R = uMoon[i].w, tc = dot(c, uSun);
      if (R > 0. && tc > 0.) s *= smoothstep(R * 0.7, R * 1.25, length(c - uSun * tc));
    }
    return s;
  }
  /* ---- light leaving the rings at P toward the eye (rgb), and how much of what lies behind they hide (a) */
  vec4 ringShade(vec3 P, float r, vec3 V, float w) {
    float tau = ringTau(r, w);
    if (tau < 1e-4) return vec4(0.);
    float mu = max(abs(V.y), 0.03), mu0 = max(abs(uSun.y), 0.03);
    float cosA = dot(V, uSun), al = acos(clamp(cosA, -1., 1.));
    float pBack = (8. / (3. * PI)) * (sin(al) + (PI - al) * cosA) * (1. + 0.45 * exp(-al * 6.));   // a Lambert sphere, with an opposition surge
    float fRing = gauss((r - 2.335) / 0.03);
    float dust = max(mix(0.3, 0.035, smoothstep(0.06, 0.9, tau)), 0.85 * fRing);
    float ph = (1. - dust) * pBack + dust * (min(hg(-cosA, 0.8), 30.) + 0.6 * hg(-cosA, 0.45));
    float S;
    if (V.y * uSun.y > 0.) S = mu0 / (mu0 + mu) * (1. - exp(-tau * (1. / mu0 + 1. / mu))) * (1. + 0.6 * (1. - exp(-tau)));   // lit face (the last factor: light scattered more than once)
    else { float dm = mu0 - mu; S = abs(dm) < 0.015 ? tau / mu0 * exp(-tau / mu0) : mu0 / dm * (exp(-tau / mu0) - exp(-tau / mu)); S = 2.6 * S + 0.045 * (1. - exp(-tau)); }   // far face; lifted, with a floor for light scattered many times through the thick rings
    vec3 alb = mix(vec3(0.50, 0.46, 0.42), vec3(1.0, 0.82, 0.58), smoothstep(0.05, 1.2, tau)) * mix(vec3(1., 0.88, 0.72), vec3(1.), smoothstep(1.5, 2.15, r));
    float f1 = 1. - smoothstep(0.25, 0.9, w * 23.), f2 = 1. - smoothstep(0.25, 0.9, w * 61.);
    alb *= 0.7 + 0.6 * (0.6 * mix(0.5, n1(r * 23. + 5.), f1) + 0.4 * mix(0.5, n1(r * 61.), f2));   // ringlets differ in brightness as well as in depth
    // spokes: smudges of dust lifted off the B ring, turning with the planet; dark in back-scattered light, bright in forward
    float az = atan(P.z, P.x) - uTime * 0.11;
    float sp = smoothstep(0.45, 0.95, sin(az * 5. + 1.) * sin(az * 13. + r * 9.)) * band(r, 1.64, 1.9, 0.05);
    float op = 1. - exp(-tau / mu);
    vec3 sun = planetShadow(P) * moonShadow(P);
    vec3 col = alb * (0.25 * ph * S * 1.35 * (1. + sp * (cosA > 0. ? -0.3 : 0.6)) * sun + 0.004 * op);
    return vec4(col, op);
  }

  /* ---- cloud tops: colour at q, a unit vector in the planet frame */
  vec3 atmos(vec3 q) {
    float lat = asin(clamp(q.y, -1., 1.));
    // zonal winds: a broad fast jet on the equator, alternating jets toward the poles
    float u = 9. * exp(-lat * lat * 8.) + 2.2 * cos(lat * 13.) * (1. - smoothstep(0.3, 1.45, abs(lat)));
    // shear without unbounded winding: two copies of the pattern, each sheared for FLOW_T seconds, cross-faded half a cycle apart
    float turb = 0., streak = 0.;
    for (int k = 0; k < 2; k++) {
      float ph = fract(uTime / FLOW_T + 0.5 * float(k)), wgt = 1. - abs(2. * ph - 1.);
      float a = uTime * SPIN + u * (ph - 0.5) * FLOW_T * JET + 2.3 * float(k), c = cos(a), s = sin(a);
      vec3 p = vec3(c * q.x + s * q.z, q.y, -s * q.x + c * q.z);
      turb += wgt * fbm(p * vec3(3., 9., 3.));
      streak += wgt * fbm(p * vec3(7., 30., 7.) + 11.);
    }
    float la = lat + 0.07 * (turb - 0.5);
    float b = 0.5 * n1(la * 5.5 + 4.) + 0.32 * n1(la * 13. + 1.) + 0.18 * n1(la * 29. + 7.);
    b = clamp((b - 0.5) * 2.6 + 0.5 + 0.25 * (streak - 0.5), 0., 1.);
    vec3 col = mix(vec3(0.50, 0.21, 0.06), vec3(0.85, 0.50, 0.18), smoothstep(0.12, 0.45, b));          // belts
    col = mix(col, vec3(1.0, 0.80, 0.46), smoothstep(0.42, 0.8, b));                                      // zones
    col = mix(col, vec3(1.0, 0.80, 0.48) * (0.9 + 0.2 * streak), 0.4 * exp(-la * la * 26.));             // the bright equatorial zone
    col = mix(col, vec3(0.50, 0.63, 0.80) * (0.55 + 0.6 * b), 0.62 * smoothstep(0.5, 1.2, la));           // the north runs blue-grey
    col = mix(col, vec3(0.86, 0.52, 0.30) * (0.6 + 0.5 * b), 0.35 * (1. - smoothstep(-1.3, -0.6, la)));          // the far south warmer
    col *= 0.78 + 0.44 * streak;

    // storms ride with the body
    float a0 = uTime * SPIN, c0 = cos(a0), s0 = sin(a0);
    vec3 qb = vec3(c0 * q.x + s0 * q.z, q.y, -s0 * q.x + c0 * q.z);
    float lon = atan(qb.z, qb.x);
    // a great white storm in the northern mid-latitudes, its head leading a long turbulent wake
    float dl = mod(lon - 2.0 + PI, TAU) - PI, dy = la - 0.62;
    float head = exp(-(dl * dl / 0.012 + dy * dy / 0.005));
    float wake = smoothstep(-0.05, 0.12, dl) * (1. - smoothstep(0.9, 2.3, dl)) * exp(-dy * dy / 0.004) * smoothstep(0.3, 0.7, fbm(qb * vec3(11., 26., 11.) + 3.));
    col = mix(col, vec3(1.0, 0.97, 0.9), clamp(0.9 * head + 0.6 * wake, 0., 1.));
    // ovals: a red one in the north tropics, a dark one with a pale collar in the south
    vec2 e1 = vec2((mod(lon + 0.4 + PI, TAU) - PI) * cos(0.3) / 0.16, (la - 0.30) / 0.07); float d1 = length(e1);
    col = mix(col, vec3(0.80, 0.22, 0.07), 0.85 * (1. - smoothstep(0.55, 1., d1))); col *= 1. + 0.3 * gauss((d1 - 1.15) / 0.2);
    vec2 e2 = vec2((mod(lon - 4.3 + PI, TAU) - PI) * cos(0.8) / 0.13, (la + 0.80) / 0.06); float d2 = length(e2);
    col = mix(col, vec3(0.25, 0.13, 0.07), 0.8 * (1. - smoothstep(0.5, 1., d2))); col *= 1. + 0.4 * gauss((d2 - 1.2) / 0.2);

    // the north polar hexagon: a six-sided jet round a dark, blue pole with a bright-walled eye
    float rho = PI * 0.5 - lat, th = lon + uTime * 0.01;
    float x = rho / (0.27 * 0.866 / cos(mod(th, PI / 3.) - PI / 6.));
    vec3 pole = vec3(0.20, 0.33, 0.46) * (0.75 + 0.35 * sin(x * 16.) * 0.5 + 0.3 * streak);
    col = mix(col, pole, (1. - smoothstep(0.9, 1.06, x)));
    col += vec3(0.75, 0.62, 0.36) * gauss((x - 1.) / 0.09) * 0.75;
    col = mix(col, vec3(0.05, 0.09, 0.14), (1. - smoothstep(0.035, 0.075, rho))); col += vec3(0.5, 0.55, 0.6) * gauss((rho - 0.085) / 0.02) * 0.5;
    return col;
  }
  vec3 planet(vec3 P, vec3 V) {
    vec3 N = normalize(P * SQ * SQ), L = uSun;
    float mu0 = dot(N, L), mu = max(dot(N, V), 0.), cosA = dot(V, L);
    vec3 alb = atmos(normalize(P * SQ));
    float day = pow(clamp((mu0 + 0.06) / 1.06, 0., 1.), 0.8);
    float limb = mix(0.55, 1., pow(mu, 0.6));                                              // limb darkening
    vec3 tint = mix(vec3(1.0, 0.5, 0.24), vec3(1.), smoothstep(-0.06, 0.32, mu0));          // long paths through the air redden the terminator
    float sh = 1.;
    if (P.y * L.y < 0.) {                                                                   // the rings stand between this point and the sun
      vec3 q = P + L * (-P.y / L.y);
      sh = exp(-ringTau(length(q.xz), 0.012) / max(abs(L.y), 0.03));
    }
    sh *= moonShadow(P);
    vec3 col = alb * tint * day * limb * sh * 1.9;
    // ring-shine: the lit face of the rings is a lamp for the night on its own side of the ring plane
    float night = 1. - smoothstep(-0.15, 0.2, mu0);
    col += alb * vec3(1.0, 0.86, 0.66) * night * (0.13 * smoothstep(-0.05, 0.6, N.y * sign(L.y)) + 0.035) * limb;
    // haze: a thin bright skin at the limb, strongest where the sun shines through it toward the eye
    float rim = pow(1. - mu, 5.), lit = smoothstep(-0.22, 0.2, mu0);
    col += vec3(0.72, 0.80, 1.0) * rim * lit * sh * (0.25 + 0.35 * min(hg(-cosA, 0.6), 10.));
    return col;
  }

  /* ---- moons */
  float craters(vec3 p) {
    vec3 i = floor(p), f = fract(p); float c = 0.;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z)), id = i + g;
      vec3 o = vec3(h3(id), h3(id + 7.3), h3(id + 13.9));
      float d = length(g + o - f) / (0.16 + 0.3 * h3(id + 3.1));
      c += 0.55 * smoothstep(0.72, 1., d) * (1. - smoothstep(1., 1.3, d)) - 0.4 * (1. - smoothstep(0., 0.85, d));   // bright rim, dark floor
    }
    return c;
  }
  vec3 moon(int i, vec3 n, vec3 P, vec3 V) {
    float mu0 = dot(n, uSun), mu = max(dot(n, V), 0.);
    vec3 sun = planetShadow(P);
    if (i == 0) {                                                                           // a hazy orange moon: soft terminator, a blue skin of high haze
      vec3 alb = vec3(1.0, 0.60, 0.20) * (0.9 + 0.2 * n1(n.y * 7. + 2.));
      float day = pow(clamp((mu0 + 0.25) / 1.25, 0., 1.), 1.1);
      return (alb * day * mix(0.6, 1., mu) * 1.5 + vec3(0.45, 0.6, 1.0) * pow(1. - mu, 3.) * smoothstep(-0.4, 0.3, mu0) * 0.7) * sun;
    }
    float day = pow(max(mu0, 0.), 0.75);
    if (i == 1) return vec3(0.96, 0.98, 1.0) * (0.85 + 0.25 * n3(n * 5.)) * day * 1.7 * sun;     // a small world of clean ice
    if (i == 2) return vec3(0.66, 0.63, 0.60) * clamp(0.8 + 0.5 * fbm(n * 3.) + 0.5 * craters(n * 2.6), 0.2, 1.6) * day * 1.5 * sun;
    // the one that swings past: old ice, cratered at two scales, a darker hemisphere crossed by bright fractures
    float cr = craters(n * 3.2) + 0.5 * craters(n * 7.5 + 5.);
    float frac_ = (1. - smoothstep(0., 0.035, abs(fbm(n * 2.2 + 9.) - 0.5))) * smoothstep(0.1, 0.6, n3(n * 1.3 + 4.));
    vec3 alb = mix(vec3(0.50, 0.44, 0.38), vec3(0.92, 0.90, 0.86), smoothstep(0.35, 0.65, fbm(n * 1.6 + 2.)));
    alb = alb * clamp(0.85 + 0.6 * cr, 0.25, 1.7) + vec3(0.5, 0.52, 0.55) * frac_;
    return alb * day * mix(0.7, 1., mu) * 1.2 * sun * moonShadow(P + n * 0.02);
  }

  void main() {
    vec2 p = vUv * 2. - 1.;
    vec3 ro = vec3(0., 0., DIST) * uRot, rd = normalize(vec3(p * uView, -DIST)) * uRot;   // v * M = Mᵀ v: eye frame → planet frame
    vec3 V = -rd;
    // ring plane
    float tR = -ro.y / rd.y; vec3 PR = ro + rd * tR; float r = length(PR.xz);
    float wr = clamp(fwidth(r), 0., 0.2);
    // the planet: a spheroid, intersected as a unit sphere in squashed space
    vec3 o = ro * SQ, d = rd * SQ; float A = dot(d, d), B = dot(o, d), C = dot(o, o) - 1., disc = B * B - A * C;
    float tP = disc > 0. ? (-B - sqrt(disc)) / A : -1.;
    float tO = 1e9; int mi = -1;
    if (tP > 0.) tO = tP;
    for (int i = 0; i < ${NM}; i++) {
      float R = uMoon[i].w; if (R <= 0.) continue;
      vec3 oc = ro - uMoon[i].xyz; float b = dot(oc, rd), c = dot(oc, oc) - R * R, h = b * b - c;
      if (h > 0.) { float t = -b - sqrt(h); if (t > 0. && t < tO) { tO = t; mi = i; } }
    }
    vec3 cO = vec3(0.); float solid = 0.;
    if (mi >= 0) { vec3 P = ro + rd * tO; cO = moon(mi, (P - uMoon[mi].xyz) / uMoon[mi].w, P, V); solid = 1.; }
    else if (tP > 0.) { cO = planet(ro + rd * tP, V); solid = 1.; }

    // the haze seen past the limb, where the ray clears the planet
    vec3 glow = vec3(0.); float tG = -B / A;
    if (tP < 0. && tG > 0. && tG < tO) {
      vec3 pc = o + d * tG; float bb = length(pc);
      vec3 Nl = normalize(pc * SQ); float mu0 = dot(Nl, uSun);
      float sh = 1.;
      if (Nl.y * uSun.y < 0.) { vec3 q = Nl + uSun * (-Nl.y / uSun.y); sh = exp(-ringTau(length(q.xz), 0.012) / max(abs(uSun.y), 0.03)); }
      glow = mix(vec3(1.0, 0.62, 0.36), vec3(0.72, 0.80, 1.0), smoothstep(-0.1, 0.25, mu0))
           * exp(-(bb - 1.) / HATM) * smoothstep(-0.26, 0.12, mu0) * sh * (0.35 + 0.5 * min(hg(dot(rd, uSun), 0.6), 10.));
    }
    vec3 col = vec3(0.); float T = 1.;
    if (tR > 0. && tR < tO && r > 1.09 && r < 2.42) {
      vec4 rc = ringShade(PR, r, V, wr);
      if (tG < tR) { col += glow + rc.rgb; T = 1. - rc.a; }
      else { col += rc.rgb; T = 1. - rc.a; col += T * glow; }
    } else {
      col += glow;
      // seen edge-on the rings have no area, but they are a slab some tens of metres thick, drawn here as thick as a glyph:
      // a ray that misses the plane inside the rings may still cross the slab's outer wall
      float aw = dot(rd.xz, rd.xz), bw = dot(ro.xz, rd.xz), hw = bw * bw - aw * (dot(ro.xz, ro.xz) - 2.269 * 2.269);
      if (hw > 0.) {
        float sq = sqrt(hw), t1 = (-bw - sq) / aw, t2 = (-bw + sq) / aw;
        float y1 = abs(ro.y + rd.y * t1), y2 = abs(ro.y + rd.y * t2), tw = y1 < HRING ? t1 : t2;   // the near wall if the ray meets it
        if (!(tR > t1 && tR < t2) && tw > 0. && tw < tO) {
          float k = 1. - smoothstep(0.5 * HRING, HRING, y1 < HRING ? y1 : y2), cA = dot(V, uSun);
          col += vec3(0.95, 0.80, 0.58) * k * (0.12 + 0.5 * max(cA, 0.) + 0.08 * min(hg(-cA, 0.7), 8.)) * planetShadow(ro + rd * tw);
          T = 1. - k;
        }
      }
    }
    col += T * cO;
    col = max(mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 1.35), 0.) * uGain;
    float cover = 1. - T * (1. - solid);
    float m = max(col.r, max(col.g, col.b));
    // dark but solid ground keeps a trace of alpha: too little to draw a glyph, enough that mech3d puts no star there
    float a = max(smoothstep(0.004, 0.06, m), cover * 0.055);
    gl_FragColor = vec4(col * a, a);                                   // premultiplied, as mech3d's glyph pass expects
  }
`;

if (host) {
  const phone = innerWidth < 600;
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const moons = Array.from({ length: NM }, () => new THREE.Vector4(0, 0, 0, 0));
  const uniforms = { uRot: { value: new THREE.Matrix3() }, uSun: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uGain: { value: 1 }, uMoon: { value: moons } };
  const traceMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: TRACE, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const traceScene = new THREE.Scene(); traceScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), traceMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /* pose: the pole leans toward the eye (we look down on the lit face of the rings) and rolls to one side */
  let tiltX = 0.3, roll = 0.3, pxPerR = 100, vw = 1, vh = 1, quality = 1, slow = 0, dirty = 3;
  let yaw = 0, pitch = 0;
  const base = new THREE.Matrix4(), m4 = new THREE.Matrix4(), tmp = new THREE.Matrix4(), toPlanet = new THREE.Matrix3();
  const sizeRt = () => {
    const k = (phone ? 0.8 : 0.7) * quality, w = Math.max(8, Math.round(vw * k)), h = Math.max(8, Math.round(vh * k));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    dirty = 3;
  };
  let camAz = 0;
  const setPose = () => {
    base.makeRotationX(tiltX).multiply(tmp.makeRotationZ(roll));
    // the sun: from the upper left and a little toward the eye in the resting pose, then fixed to the planet at SUN_ELEV above the rings
    const inv = new THREE.Matrix3().setFromMatrix4(base).transpose();
    const s = new THREE.Vector3(-0.52, 0.3, 0.8).normalize().applyMatrix3(inv);
    const k = Math.cos(SUN_ELEV) / Math.hypot(s.x, s.z);
    uniforms.uSun.value.set(s.x * k, Math.sin(SUN_ELEV), s.z * k);
    const c = new THREE.Vector3(0, 0, 1).applyMatrix3(inv); camAz = Math.atan2(c.z, c.x);   // where the eye stands, as an angle round the rings
  };

  /* the swing-past: a moon crosses between the eye and the planet, in the eye's frame, so it passes in front from any angle */
  const fly = { on: false, t: 0, dir: 1, y: -0.3 };
  const launch = () => { if (fly.on || REDUCE) return; fly.on = true; fly.t = 0; fly.dir = -fly.dir; fly.y = -0.55 + 0.5 * Math.random(); };
  const v = new THREE.Vector3();

  const mech = createMechanism(host, ({ group, scene }) => {
    scene.environmentIntensity = 0;
    scene.children.forEach((o) => { if (o.isLight) o.intensity = 0; });          // the picture carries its own light
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: "uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tMap, vUv); }",
      uniforms: { tMap: { value: rt.texture } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    }));
    quad.frustumCulled = false;
    group.add(quad);
  }, {
    warm: [[traceScene, ortho, rt]],                                   // its trace shader compiles before the first frame, off the main thread
    stars: true,
    onSpin: (y, p) => { yaw = y; pitch = p; },
    onResize: ({ W, H }) => {
      vw = W; vh = H;
      const wide = W > 700 && W / H > 1.15;
      // wide head: centred, the ring system about three-fifths of the width; small or tall panel: the planet over half the width, the rings running off the sides
      roll = wide ? 0.3 : 0.52;
      pxPerR = (wide ? Math.min(0.6 * W, 1.02 * H) : 1.22 * Math.min(W, H)) / (2 * R_RING);
      setPose(); sizeRt();
    },
  });

  if (!mech) { rt.dispose(); traceMat.dispose(); }
  else {
    // a tap or click that is not a drag swings the moon past
    let down = null;
    host.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    host.addEventListener("pointerup", (e) => {
      if (!down) return;
      const still = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && performance.now() - down.t < 500;
      down = null;
      if (still && !(e.target.closest && e.target.closest("a, button, input, textarea, label"))) launch();
    });

    const ORBITS = [                                        // radius of the orbit, size, where it starts (rad, from the eye's side)
      { a: 3.95, R: 0.092, at: 0.62 }, { a: 2.74, R: 0.05, at: -2.35 }, { a: 3.25, R: 0.06, at: 2.6 },
    ];
    let intro = REDUCE ? 1 : 0, shown = false, idle = 0;
    mech.onFrame((t, dt) => {
      if (!REDUCE && quality > 0.55) { slow = lagging(dt) ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { quality = Math.max(0.55, quality * 0.8); slow = 0; sizeRt(); } }
      // arrival: the planet draws nearer and brightens as the glyph front climbs the panel
      const g = host.dataset.grow;
      if (intro < 1 && (g === "on" || g === "done" || g === undefined)) intro = Math.min(1, intro + dt / 2.6);
      const e = 1 - (1 - intro) ** 3, s = pxPerR * (0.8 + 0.2 * e);
      uniforms.uView.value.set(vw / 2 / s, vh / 2 / s);
      uniforms.uGain.value = e;
      uniforms.uTime.value = 20 + t;

      m4.makeRotationX(pitch + 0.01 * Math.sin(t * 0.23)).multiply(tmp.makeRotationY(yaw)).multiply(base);
      uniforms.uRot.value.setFromMatrix4(m4);
      toPlanet.copy(uniforms.uRot.value).transpose();

      ORBITS.forEach((o, i) => {
        const ang = camAz + o.at + t * 0.5 * o.a ** -1.5;   // Kepler: ω ∝ a^(−3/2)
        moons[i].set(Math.cos(ang) * o.a, 0.03 * o.a * Math.sin(ang + i), Math.sin(ang) * o.a, o.R);
      });
      // the first pass comes by itself, once the plate has been looked at for a while; later ones on a tap
      if (!REDUCE && intro >= 1 && !shown) { idle += dt; if (idle > 6) { shown = true; launch(); } }
      if (fly.on) {
        fly.t += dt; shown = true;

        const k = Math.min(1, fly.t / FLY_S), q = k * k * (3 - 2 * k), near = Math.sin(Math.PI * q);
        const x0 = uniforms.uView.value.x + 1.2;
        v.set(fly.dir * x0 * (1 - 2 * q), fly.y - 0.25 * near, 1.5 + 8.5 * near).applyMatrix3(toPlanet);
        moons[NM - 1].set(v.x, v.y, v.z, 0.2);
        if (k >= 1) { fly.on = false; moons[NM - 1].w = 0; }
      }
      if (REDUCE) { if (dirty <= 0) return; dirty--; }
      const r = mech.renderer, prev = r.getRenderTarget();
      r.setRenderTarget(rt); r.render(traceScene, ortho); r.setRenderTarget(prev);
    });
  }
}
