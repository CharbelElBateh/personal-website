/* ==========================================================================
   Plate Ζ (look at this) — a great comet, drawn in coloured glyphs by mech3d.

   The picture is a volume render: for every texel a ray is marched through the
   comet's light, in the comet's own frame (Sun on −x, orbit in the xy plane),
   so the visitor's turn orbits a real 3D object and every angle is a true view.

   · Nucleus: a bilobed, tumbling rock (a contact binary, like 67P), lit by the
     Sun, sphere-traced.
   · Jets: vents fixed on the turning nucleus throw dust and gas outward at a
     constant speed, so each jet winds into a spiral of shells (Hale-Bopp, 1997);
     radiation pressure then sweeps the dust back (the fountain model).
   · Coma: three nested layers, each an exact column of a 1/r² outflow: a warm
     dust core, the green C2 coma, a wide blue halo.
   · Dust tail: Finson & Probstein, "A theory of dust comets. I. Model and
     equations", Astrophys. J. 154 (1968) 327. A grain with radiation-pressure
     ratio β released τ ago sits at u = β τ² down-Sun and w = c β τ³ behind the
     orbit, so (β, τ) = (u/τ², w/(c u)) in closed form. Lines of equal age
     (synchrones) are straight rays from the head, lines of equal β (syndynes)
     curve; the tail is the fan between the oldest synchrone and the largest β.
     A varying dust production written on the age axis gives the striae
     (synchronic bands, comet McNaught 2007), which sweep across the fan as
     they age. The tail is a thin sheet in the orbit plane, integrated exactly
     across each march step, so it is right face-on and edge-on.
   · Ion tail: a narrow CO+ column blown straight down-Sun (2° of aberration),
     with a bright core, helical streamers, knots and kinks carried along by
     the solar wind, and disconnection events that cut it and let it regrow.
   · Anti-tail: old heavy grains along the orbit, a short spike toward the Sun.

   Interaction: turning the comet (drag, swipe, phone tilt) makes the tails lag
   and whip like a windsock, the ion tail fast and the dust slow. A tap or click
   (or a shake of an Android phone) sets off an outburst: a shell blows through
   the coma, the jets flare, a bright new stria is born in the dust tail and
   the ion tail disconnects.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, lagging } from "./mech3d.js";

const host = document.querySelector("[data-cabinet]");

const f = (x) => Number(x).toFixed(4);
const v3 = (a) => `vec3(${a.map(f).join(", ")})`;
const unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };

// comet frame: lengths in arbitrary units (the visible tails are about 7 long)
const ION_AXIS = [Math.cos(0.035), Math.sin(0.035), 0];        // 2° aberration: the tail lags the orbital motion
const SPIN_AXIS = unit([0.35, 0.8, 0.48]), SPIN_W = 0.85;      // nucleus rotation (rad/s)
const JETS = [unit([-0.75, 0.55, 0.36]), unit([-0.3, -0.85, 0.42]), unit([0.2, 0.3, -0.93])];
const CW = 1.1, TSPAN = 46;                                   // lag constant c; seconds for a stria to cross the fan
const BOUND_C = [3.2, 2.0, 0], BOUND_R = 6.4;
const DIST = 34;                                               // eye distance (a long lens: comets are far)

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const TRACE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uAspect, uH, uIntro, uDE;
  uniform vec2 uBurst;                       // seconds since the last two outbursts
  uniform mat3 uCam;                         // world → comet rotation
  uniform vec3 uPivot, uYawAxis, uWagI, uWagD;
  const float D = ${f(DIST)}, TAU = 6.28318530718;
  const vec3 IA = ${v3(ION_AXIS)}, AXIS = ${v3(SPIN_AXIS)};
  const vec3 J1 = ${v3(JETS[0])}, J2 = ${v3(JETS[1])}, J3 = ${v3(JETS[2])};
  const vec3 BC = ${v3(BOUND_C)};
  const float BR = ${f(BOUND_R)}, W = ${f(SPIN_W)}, CW = ${f(CW)}, TSPAN = ${f(TSPAN)};
  const float VJ = 0.105;                    // jet outflow speed
  const float GP = 0.30;                     // radiation-pressure drift of coma dust (∝ r², r = v·t)
  const float VW = 1.15, VD = 0.8;           // ion-tail pattern speed; disconnection front speed
  const float LBMAX = 4.3, LBMIN = -1.3;     // ln β range of the grains

  float h1(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
  float vn2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y);
  }
  // Rodrigues: p turned by angle a about unit axis k
  vec3 rot(vec3 p, vec3 k, float a) { float c = cos(a), s = sin(a); return p * c + cross(k, p) * s + k * dot(k, p) * (1. - c); }
  float erfa(float x) { float x2 = x * x; return sign(x) * sqrt(1. - exp(-x2 * (1.2732 + 0.147 * x2) / (1. + 0.147 * x2))); }
  // how far a part at distance d from the head still lags the visitor's turn (three delayed copies of the yaw)
  float wag(float d, vec3 w) {
    return d < 2.5 ? w.x * d / 2.5 : d < 5. ? mix(w.x, w.y, (d - 2.5) / 2.5) : mix(w.y, w.z, min(1., (d - 5.) / 2.5));
  }

  /* ---- nucleus: two lobes joined by a neck, in the body frame */
  vec3 body(vec3 p) { return rot(p, AXIS, -W * uTime); }
  float sdN(vec3 p) {
    p /= 1.35;
    float a = length((p - vec3(-0.085, 0., 0.)) * vec3(1., 1.12, 1.05)) - 0.175;
    float b = length((p - vec3(0.155, 0.04, 0.012)) * vec3(1., 1.18, 1.1)) - 0.125;
    float h = clamp(0.5 + 0.5 * (b - a) / 0.06, 0., 1.);
    float d = mix(b, a, h) - 0.06 * h * (1. - h);
    return 1.35 * (d + 0.014 * sin(p.x * 31.) * sin(p.y * 37. + 1.) * sin(p.z * 29. + 2.) + 0.006 * sin(p.x * 71. + p.y * 53.) * sin(p.z * 67.));
  }

  /* ---- jets: at p, the dust seen was emitted r/VJ ago, when the nucleus was turned that much less */
  vec3 jets(vec3 p, float r, float flare) {
    vec3 q = p - vec3(GP * r * r, 0., 0.);                    // take out the radiation-pressure drift
    float rq = length(q); vec3 n = q / max(rq, 1e-4);
    vec3 b = rot(n, AXIS, -W * (uTime - rq / VJ));
    float day = smoothstep(-0.45, 0.3, -n.x);                   // vents work in sunlight
    float fall = exp(-rq / 1.1) / (rq * rq + 0.08);
    float j1 = exp((dot(b, J1) - 1.) * 24.), j2 = exp((dot(b, J2) - 1.) * 30.), j3 = exp((dot(b, J3) - 1.) * 22.);
    return (vec3(1.0, 0.93, 0.80) * (j1 + 0.75 * j2) + vec3(0.45, 1.0, 0.85) * 0.8 * j3) * day * fall * (1.4 + 1.2 * flare);
  }
  // an outburst: a shell of dust blown off the nucleus, swept back as it grows
  vec3 shell(vec3 p, float r, float age) {
    if (age > 14.) return vec3(0.);
    vec3 q = p - vec3(GP * 0.8 * r * r, 0., 0.);
    float rq = length(q), rb = 0.2 + 0.42 * pow(age, 0.8), wd = 0.07 + 0.13 * rb, x = (rq - rb) / wd;
    return vec3(1.0, 0.95, 0.86) * exp(-x * x) * exp(-age / 3.8) * (0.7 - 0.3 * q.x / max(rq, 1e-3)) * 0.55 / (0.25 + rb * rb);
  }

  /* ---- dust tail: surface brightness of the sheet at (u, w) in the orbit plane */
  float band(float x, float c, float wd) { float d = (x - c) / wd; return exp(-d * d); }
  vec3 sheet(vec2 q, float rho) {
    vec3 c = vec3(0.);
    float u = q.x, w = q.y;
    if (u > 0.02 && w > 0.) {
      float tau = w / (CW * u);                                 // age (synchrone), 0…1
      if (tau < 1.15) {
        float lb = log(u / (tau * tau));                        // ln β (syndyne)
        float nb = smoothstep(LBMAX, LBMAX - 1.3, lb) * smoothstep(LBMIN - 0.6, LBMIN + 1.0, lb);
        float age = smoothstep(1.06, 0.66, tau) * smoothstep(0.0, 0.1, tau);
        // production history: striae are born at the head and turn across the fan as they age;
        // real striae are a little off the synchrones and broken, so the age axis is jogged along β
        float tw = tau + 0.03 * (vn1(lb * 2.3 + 1.7) - 0.5);
        float te = uTime / TSPAN - tw;
        float b = 0.46 * vn1(te * 19.) + 0.34 * vn1(te * 43. + 3.1) + 0.2 * vn1(te * 91. + 7.7);
        float str = mix(1., 0.3 + 2.1 * smoothstep(0.3, 0.7, b), smoothstep(0.4, 2.2, rho));
        float fib = 0.8 + 0.4 * vn1(lb * 6. + te * 3.);         // fibres along the syndynes
        str += 2.6 * band(tw, uBurst.x / TSPAN, 0.022) * exp(-uBurst.x / 30.) + 2.0 * band(tw, uBurst.y / TSPAN, 0.022) * exp(-uBurst.y / 30.);
        float base = 2.4 / (0.9 + pow(rho, 0.9)) * smoothstep(0.45, 2.2, rho) * smoothstep(8.2, 5.6, rho);
        vec3 tint = mix(vec3(1.0, 0.94, 0.80), vec3(1.0, 0.68, 0.34), smoothstep(0.12, 0.9, tau));
        tint = mix(tint, vec3(0.80, 0.26, 0.12), smoothstep(3.2, 7.6, rho));
        c += tint * base * nb * age * str * fib;
      }
    }
    // anti-tail: a narrow spike of old, heavy grains, toward the Sun and a little ahead
    vec2 at = vec2(-0.9703, -0.2419);
    float l = dot(q, at);
    if (l > 0.) {
      float pp = dot(q, vec2(-at.y, at.x)), wd = 0.06 + 0.035 * l;
      c += vec3(1.0, 0.86, 0.60) * 0.2 * exp(-pp * pp / (wd * wd)) * exp(-l / 0.9) * smoothstep(0.2, 0.8, l);
    }
    return c;
  }
  // the sheet has a gaussian thickness σ(ρ): integrate it exactly across the step p → p + rd·dl
  vec3 dustStep(vec3 p, vec3 rd, float dl) {
    float z0 = p.z, dz = rd.z * dl, z1 = z0 + dz;
    if (z0 * z1 > 0. && min(abs(z0), abs(z1)) > 1.7) return vec3(0.);
    float k = clamp(-z0 / (abs(dz) > 1e-5 ? dz : 1e-5), 0., 1.);  // the point of the step nearest the plane
    vec3 q = p + rd * dl * k;
    float rho = length(q.xy), sg = 0.035 + 0.04 * rho, wgt;
    if (abs(dz) < 0.25 * sg) { float zm = z0 + 0.5 * dz; wgt = dl * exp(-zm * zm / (2. * sg * sg)); }
    else wgt = sg * 1.2533 / abs(rd.z) * abs(erfa(z1 / (sg * 1.4142)) - erfa(z0 / (sg * 1.4142)));
    if (wgt < 1e-4) return vec3(0.);
    return sheet(q.xy, rho) * wgt / (sg * 2.5066);
  }

  /* ---- ion tail */
  vec3 ion(vec3 p) {
    float s = dot(p, IA);
    if (s < -0.3 || s > 8.0) return vec3(0.);
    vec3 perp = p - IA * s;
    vec2 c = vec2(perp.z, dot(perp, vec3(-IA.y, IA.x, 0.)));
    float R = 0.06 + 0.022 * s;
    if (dot(c, c) > 30. * R * R + 0.4) return vec3(0.);
    // a disconnection event: a cut runs down the tail; the severed part drifts off, more tangled
    float sd = VD * uDE, cut = smoothstep(sd - 0.6, sd - 0.4, s) - smoothstep(sd - 0.1, sd + 0.1, s);
    float loose = smoothstep(sd - 0.1, sd + 0.3, s) * step(uDE, 12.);
    // kinks: the axis wanders, more with distance, and the pattern rides the wind
    float ph = s * 0.85 - uTime * VW * 0.85, amp = (0.015 + 0.03 * s) * (1. + 0.4 * loose);
    vec2 off = (vec2(vn1(ph), vn1(ph + 17.3)) - 0.5) * 2. * amp + (vec2(vn1(ph * 2.9 + 5.), vn1(ph * 2.9 + 41.)) - 0.5) * (0.015 + 0.028 * s);
    c -= off;
    float rr = dot(c, c) / (R * R), core = exp(-rr * 1.5);
    // streamers: three rays wound round the core, folding in toward the axis near the head
    float ang = atan(c.y, c.x), tw = ang * 3. + s * 0.9 - uTime * 0.35 + 3. * vn1(s * 0.6 - uTime * 0.5);
    float rays = pow(0.5 + 0.5 * sin(tw), 3.) * exp(-rr / 2.6) * smoothstep(0.3, 2.5, rr) * 0.4;
    float knots = 0.5 + 1.1 * smoothstep(0.3, 0.78, vn1(s * 1.5 - uTime * VW * 1.5 + 9.));
    float fine = 0.75 + 0.5 * vn2(vec2(s * 4. - uTime * VW * 4., ang * 1.5));   // wind turbulence
    float dens = (core * knots + rays) * fine * (1. - 0.85 * cut) * (1. + 0.8 * band(s, sd + 0.25, 0.3) * step(uDE, 12.));
    dens *= smoothstep(-0.25, 0.55, s) * exp(-s / 6.5) * smoothstep(8.0, 5.8, s);
    vec3 tint = mix(vec3(0.50, 0.86, 1.0), vec3(0.14, 0.34, 1.0), smoothstep(0., 3.6, s));
    tint = mix(tint, vec3(0.42, 0.24, 1.0), smoothstep(3.6, 7.6, s));
    return tint * dens * 8.5;
  }

  // squared impact parameter of the ray about c: a spherical outflow seen in projection depends on nothing else
  float impact2(vec3 ro, vec3 rd, vec3 c) {
    vec3 d = ro - c; d -= rd * dot(d, rd);
    d.x *= d.x > 0. ? 0.62 : 1.3;                               // blunt toward the Sun, drawn out down-Sun
    return dot(d, d);
  }

  void main() {
    vec2 px = vUv * 2. - 1.;
    vec3 ro = uPivot + uCam * vec3(0., 0., D);
    vec3 rd = uCam * normalize(vec3(px.x * uH * uAspect, px.y * uH, -D));
    vec3 col = vec3(0.), dust = vec3(0.);
    float solid = 0., flare = exp(-uBurst.x / 5.);
    vec3 oc = ro - BC; float bq = dot(oc, rd), dq = bq * bq - (dot(oc, oc) - BR * BR);
    if (dq > 0.) {
      float sq = sqrt(dq), t0 = max(0., -bq - sq), t1 = -bq + sq;
      // the nucleus, if the ray passes close: sphere-trace it and stop the march at its surface
      float tn = -dot(ro, rd); vec3 pc = ro + rd * tn;
      if (dot(pc, pc) < 0.3) {
        float tt = tn - 0.56;
        for (int i = 0; i < 30; i++) {
          float d = sdN(body(ro + rd * tt));
          if (d < 0.004) { solid = 1.; break; }
          tt += d * 0.85;
          if (tt > tn + 0.56) break;
        }
        if (solid > 0.5) {
          t1 = tt;
          vec3 pb = body(ro + rd * tt); vec2 e = vec2(0.005, 0.);
          vec3 nb = normalize(vec3(sdN(pb + e.xyy) - sdN(pb - e.xyy), sdN(pb + e.yxy) - sdN(pb - e.yxy), sdN(pb + e.yyx) - sdN(pb - e.yyx)));
          vec3 n = rot(nb, AXIS, W * uTime), nd = normalize(pb);
          float lam = max(dot(n, vec3(-0.94, 0.14, 0.31)), 0.);
          float tex = 0.8 + 0.4 * vn2(pb.xy * 14. + pb.z * 9.);
          col += vec3(0.95, 0.84, 0.70) * (0.02 + 1.7 * lam) * tex + vec3(0.03, 0.09, 0.07) * (0.5 + 0.5 * n.z);
          // the vents glow where the jets leave
          col += vec3(1.0, 0.9, 0.7) * (smoothstep(0.9, 0.99, dot(nd, J1)) + smoothstep(0.92, 0.99, dot(nd, J2))) * (0.35 + flare) * step(0., lam - 0.02);
        }
      }
      float reach = uIntro * 9.5 + 0.4;                           // on arrival the tails run out from the head
      float t = t0 + h2(gl_FragCoord.xy) * 0.12;
      for (int i = 0; i < STEPS; i++) {
        if (t >= t1) break;
        vec3 p = ro + rd * t; float r = length(p);
        float dl = min(clamp(0.21 * r, 0.035, STEP), t1 - t + 1e-3);
        vec3 pm = p + rd * dl * 0.5; float rm = length(pm);
        float show = uIntro < 1. ? smoothstep(reach, reach - 0.9, rm) : 1.;
        vec3 e = ion(rot(pm, uYawAxis, wag(rm, uWagI))) * dl;
        float wd = wag(r, uWagD);
        dust += dustStep(rot(p, uYawAxis, wd), rot(rd, uYawAxis, wd), dl) * show;
        if (rm < 2.6) e += (jets(pm, rm, flare) + shell(pm, rm, uBurst.x) + shell(pm, rm, uBurst.y)) * dl;
        col += e * show;
        t += dl;
      }
    }
    // seen edge-on the sheet piles up along the whole tail: a soft shoulder keeps its colour and its bands
    col += dust / (1. + 0.55 * max(dust.r, max(dust.g, dust.b)));
    // the coma, three nested layers; a ray that ends on the nucleus sees only the near half
    float half_ = 1. - 0.72 * solid, grow = 0.35 + 0.65 * uIntro;
    // each a column ∝ 1/√(b² + a²) of a 1/r² outflow, cut off where its molecules are destroyed by sunlight
    float d0 = impact2(ro, rd, vec3(0.02, 0., 0.)), d1 = impact2(ro, rd, vec3(0.14, 0., 0.)), d2 = impact2(ro, rd, vec3(0.42, 0.03, 0.));
    col += half_ * grow * (vec3(1.0, 0.93, 0.80) * 0.16 / sqrt(d0 + 0.012) * exp(-d0 / 0.10) * (1. + 1.5 * flare)
                         + vec3(0.05, 1.0, 0.36) * 0.38 / sqrt(d1 + 0.06) * exp(-d1 / 0.7)
                         + vec3(0.07, 0.24, 1.0) * 0.46 / sqrt(d2 + 0.35) * exp(-d2 / 1.7) * (1. - 0.8 * exp(-d2 / 0.5)));
    float m = max(col.r, max(col.g, col.b));
    float a = max(smoothstep(0.02, 0.11, m), solid);
    gl_FragColor = vec4(col * a, a);                              // premultiplied, as mech3d's glyph pass expects
  }
`;

if (host) {
  const phone = innerWidth < 600;
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const uniforms = {
    uTime: { value: 40 }, uAspect: { value: 1 }, uH: { value: 5 }, uIntro: { value: REDUCE ? 1 : 0 }, uDE: { value: 6.6 },
    uBurst: { value: new THREE.Vector2(999, 999) }, uCam: { value: new THREE.Matrix3() },
    uPivot: { value: new THREE.Vector3() }, uYawAxis: { value: new THREE.Vector3(0, 1, 0) },
    uWagI: { value: new THREE.Vector3() }, uWagD: { value: new THREE.Vector3() },
  };
  const traceMat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: TRACE, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    defines: { STEPS: phone ? 72 : 96, STEP: phone ? "0.25" : "0.19" },
  });
  const traceScene = new THREE.Scene(); traceScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), traceMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // the trace needs only a few texels per glyph cell (mech3d reads four taps a cell)
  let baseW = 8, baseH = 8, quality = 1, slow = 0, dirty = true;
  const sizeRt = () => { const w = Math.max(8, Math.round(baseW * quality)), h = Math.max(8, Math.round(baseH * quality)); if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); dirty = true; } };

  // pose: the comet frame turned so the tails rise across the plate, the sheet tipped for depth
  const base = new THREE.Matrix4(), baseInv = new THREE.Matrix4(), spinM = new THREE.Matrix4(), camM = new THREE.Matrix4(), eul = new THREE.Euler();
  const OUTLINE = [];                                             // points on the comet's visible outline (comet frame)
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; OUTLINE.push(new THREE.Vector3(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0), new THREE.Vector3(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8)); }
  for (let s = 1; s <= 7.6; s += 0.6) OUTLINE.push(new THREE.Vector3(ION_AXIS[0] * s, ION_AXIS[1] * s - 0.25, 0));
  for (let k = 0; k <= 8; k++) { const tau = 0.45 + 0.5 * (k / 8), ang = Math.atan(CW * tau), rho = 6.2; OUTLINE.push(new THREE.Vector3(Math.cos(ang) * rho, Math.sin(ang) * rho, 0)); }
  OUTLINE.push(new THREE.Vector3(-1.8, -0.4, 0), new THREE.Vector3(0.3, -1.5, 0));
  const q = new THREE.Vector3();
  function fit(W, H) {
    const aspect = W / H, wide = W > 700 && aspect > 1.15;
    const roll = wide ? 0.3 : aspect > 0.9 ? 0.4 : 0.98;         // tall plates: the tails climb
    base.makeRotationFromEuler(eul.set(-0.5, wide ? 0.3 : 0.2, roll, "XYZ"));
    baseInv.copy(base).invert();
    let lx = Infinity, hx = -Infinity, ly = Infinity, hy = -Infinity;
    for (const p of OUTLINE) { q.copy(p).applyMatrix4(base); lx = Math.min(lx, q.x); hx = Math.max(hx, q.x); ly = Math.min(ly, q.y); hy = Math.max(hy, q.y); }
    // a wide full-bleed head: centred at about two-thirds of the height, the sides left for the text
    const fy = wide ? 0.78 : 0.86, fx = wide ? 0.66 : 0.92;
    uniforms.uH.value = Math.max((hy - ly) / 2 / fy, (hx - lx) / 2 / (fx * aspect));
    uniforms.uAspect.value = aspect;
    uniforms.uPivot.value.set((lx + hx) / 2, (ly + hy) / 2, 0).applyMatrix4(baseInv);
    uniforms.uYawAxis.value.set(0, 1, 0).applyMatrix4(baseInv);
  }

  let yaw = 0, pitch = 0;
  const mech = createMechanism(host, ({ group, scene }) => {
    scene.environmentIntensity = 0;
    scene.children.forEach((o) => { if (o.isLight) o.intensity = 0; });          // the picture carries its own light
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: "uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tMap, vUv); }",
      uniforms: { tMap: { value: rt.texture } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    }));
    quad.frustumCulled = false;                                   // it fills the plate whatever the camera does
    group.add(quad);
  }, {
    warm: [[traceScene, ortho, rt]],                                   // its trace shader compiles before the first frame, off the main thread
    stars: true,
    onSpin: (y, p) => { yaw = y; pitch = p; },
    onResize: ({ W, H }) => {
      fit(W, H);
      const dpr = Math.min(devicePixelRatio || 1, 1.75), cw = Math.max(6, Math.round((innerWidth < 600 ? 3.6 : 4.4) * dpr));
      const tpc = innerWidth < 600 ? 2.5 : 3;                                            // texels per glyph cell
      baseW = Math.min(1400, (W * dpr / cw) * tpc); baseH = Math.min(1100, (H * dpr / Math.round(cw * 1.75)) * tpc);
      sizeRt(); dirty = true;
    },
  });

  if (!mech) { rt.dispose(); traceMat.dispose(); }
  else {
    // the tails follow a turn late: delayed copies of the yaw, the ion tail quick, the dust slow
    const lagI = [0, 0, 0], lagD = [0, 0, 0], RI = [5.5, 2.6, 1.5], RD = [2.4, 1.2, 0.7];
    const clampW = (x) => Math.max(-0.75, Math.min(0.75, x));
    let burst = [999, 999], de = 6.6, nextDE = 16, introT = 0;
    const outburst = () => {
      if (REDUCE || burst[0] < 2.5) return;
      burst = [0, burst[0]];
      if (de > 9) de = -0.6;                                      // the ion tail lets go a moment later
    };
    // a tap or click that is not a drag
    let down = null;
    host.addEventListener("pointerdown", (e) => { down = e.target.closest && e.target.closest("a, button, input, textarea, label") ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; });
    addEventListener("pointerup", (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7 && performance.now() - down.t < 450) outburst();
      down = null;
    });
    // phones that give motion without asking (Android): a shake sets it off too
    if (!REDUCE && matchMedia("(pointer: coarse)").matches && "DeviceMotionEvent" in window && typeof DeviceMotionEvent.requestPermission !== "function") {
      let last = null;
      addEventListener("devicemotion", (e) => {
        const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
        if (last && Math.abs(a.x - last[0]) + Math.abs(a.y - last[1]) + Math.abs(a.z - last[2]) > 26) outburst();
        last = [a.x, a.y, a.z];
      }, { passive: true });
    }

    mech.onFrame((t, dt) => {
      if (REDUCE) {
        if (!dirty) return;                                       // one still frame, redrawn only on resize
      } else {
        // fewer texels if frames run long (weak GPUs); never below about one texel per cell
        if (quality > 0.45) { slow = lagging(dt) ? slow + 1 : Math.max(0, slow - 2); if (slow > 40) { quality = Math.max(0.45, quality * 0.8); slow = 0; sizeRt(); } }
        if (host.dataset.grow !== "wait") introT += dt;
        const k = Math.min(1, introT / 3.4); uniforms.uIntro.value = 1 - (1 - k) ** 3;
        burst[0] += dt; burst[1] += dt; de += dt;
        if (t > nextDE) { if (de > 14) de = 0; nextDE = t + 30 + 14 * Math.random(); }
      }
      const y = yaw + (REDUCE ? 0 : 0.14 * Math.sin(t * 0.17)), p = pitch + (REDUCE ? 0 : 0.05 * Math.sin(t * 0.11 + 1));   // it never sits quite still
      for (let i = 0; i < 3; i++) {
        lagI[i] = REDUCE ? y : lagI[i] + ((i ? lagI[i - 1] : y) - lagI[i]) * (1 - Math.exp(-dt * RI[i]));
        lagD[i] = REDUCE ? y : lagD[i] + ((i ? lagD[i - 1] : y) - lagD[i]) * (1 - Math.exp(-dt * RD[i]));
      }
      uniforms.uWagI.value.set(clampW(y - lagI[0]), clampW(y - lagI[1]), clampW(y - lagI[2]));
      uniforms.uWagD.value.set(clampW(y - lagD[0]) * 0.7, clampW(y - lagD[1]) * 0.7, clampW(y - lagD[2]) * 0.7);
      // world = Rx(pitch)·Ry(yaw)·base·(p − pivot); the shader wants the inverse rotation
      spinM.makeRotationFromEuler(eul.set(p, y, 0, "XYZ"));
      camM.multiplyMatrices(spinM, base).transpose();
      uniforms.uCam.value.setFromMatrix4(camM);
      uniforms.uTime.value = 40 + t;
      uniforms.uBurst.value.set(burst[0], burst[1]);
      uniforms.uDE.value = de;
      const r = mech.renderer, prev = r.getRenderTarget();
      r.setRenderTarget(rt); r.render(traceScene, ortho); r.setRenderTarget(prev);
      dirty = false;
    });
    host.classList.add("is-live");
  }
}
