/* ==========================================================================
   Plate Ε (projects) — a barred grand-design spiral galaxy, one giant
   star-forming complex per project.
   The picture is volume-rendered: for every texel a ray is marched through
   the galaxy and light is emitted and absorbed along it (emission–absorption
   radiative transfer, dI = j·ds − κ·I·ds). The medium is built from the
   parts of a real spiral:
     · an old, yellow bulge (a flattened modified-Hubble spheroid) and a bar;
     · an exponential stellar disc, Σ ∝ e^(−r/h), thick and warm;
     · a two-armed logarithmic density wave, r = r_b·e^(θ·tan p), springing
       from the bar's ends: young blue stars in a thin layer on the crest;
     · dust lanes on the inner (concave) edge of each arm, where gas meets the
       wave: they absorb, more in blue than in red, so they redden what lies
       behind and cut a dark lane across the bulge when the disc is edge-on;
     · pink HII regions just downstream of the dust;
     · a faint halo, with globular clusters as single stars.
   The wave turns rigidly at the pattern speed Ω_p; the stars and gas follow a
   flat rotation curve, Ω(r) = v₀/√(r² + r_c²), so inside corotation they
   overtake the arms (Lin & Shu, Astrophys. J. 140 (1964) 646).
   Each project is a bright cluster with its nebula on an arm, centre outwards
   in file order, numbered; hovering its row flares the cluster. Tap or click
   the plate (or a cluster's label: the labels are the keyboard's way in) to
   fly to the nearest cluster; a tap on another cluster moves on, any other tap
   (or Esc) comes back. The eye is a critically damped spring on its look point
   and its distance, so a change of mind at any moment bends the same move
   instead of restarting it; between two clusters it draws back a little, so
   the move reads as one arc. Once the eye has settled the project's label is
   set beside the cluster (code, title, status, summary, a link to the full
   entry), as on the Work plate.
   The march runs in a small off-screen target (a few texels per glyph cell)
   through the same camera mech3d draws with, so drag, swipe and tilt turn it.
   Reads id, code, title, org, date, summary and placeholder from #mech-projects-data.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, rawRes, onGlyphsResize, lagging } from "./mech3d.js";
import { fitTo, linkRows, approach } from "./specimen.js";
import { hash, TAU } from "./cosmos.js";

const host = document.querySelector("[data-mech-projects]");
const items = (() => { try { return JSON.parse(document.getElementById("mech-projects-data").textContent); } catch (e) { return []; } })();

// lengths in disc scale lengths: bar half-length R_BAR, disc edge R_DISC; arms of pitch angle atan(TAN_P)
const R_BAR = 0.85, R_DISC = 4.7, TAN_P = 0.27, R_BOUND = 5.3, H_BOUND = 2.1;
const OMEGA_P = 0.03, R_CORE2 = 0.5, V0 = OMEGA_P * Math.sqrt(9 + R_CORE2);   // corotation at r = 3
const TILT_X = 0.5, TILT_Z = 0.3, PHASE0 = 2.2;
const MAX_CL = 12;
const ZOOM = 0.5;                  // a visited cluster is seen from this share of the overview distance
const OMEGA = 5.2;                 // natural frequency of the eye's spring (1/s); it settles in about a second
const PULL = 0.6;                  // draw back this much per unit still to travel sideways (the arc between two clusters)
const IDLE_S = 40;                 // with no input for this long (and the pointer away from the plate) the eye returns

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const MARCH = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tN;            // tiling noise: r clouds, g filaments (ridged), b sparse spots, a grain
  uniform mat4 uM;                 // clip space → galaxy space
  uniform vec3 uCam, uRight, uUp;  // camera position and screen axes, galaxy space
  uniform vec4 uCl[NC];            // clusters: xyz in galaxy space, w = how lit (0 … 1)
  uniform float uTime;
  const float RB = ${R_BAR.toFixed(3)}, RD = ${R_DISC.toFixed(3)}, TANP = ${TAN_P.toFixed(3)};
  const float RBND = ${R_BOUND.toFixed(3)}, HBND = ${H_BOUND.toFixed(3)};
  const float OMP = ${OMEGA_P.toFixed(4)}, V0 = ${V0.toFixed(5)}, RC2 = ${R_CORE2.toFixed(3)};
  const float FLOW_T = 26.0;       // length of one shear cycle (s)
  const vec3 OLD = vec3(1.0, 0.62, 0.24), OLD_DISC = vec3(1.0, 0.70, 0.36), YOUNG = vec3(0.24, 0.52, 1.0);
  const vec3 HII = vec3(1.0, 0.16, 0.40), HALO = vec3(0.62, 0.72, 1.0), DUST = vec3(0.62, 0.95, 1.38);

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  // emission j (rgb) and absorption κ (rgb) of the galaxy at p
  void medium(vec3 p, out vec3 em, out vec3 sg) {
    float r2 = dot(p.xz, p.xz), r = sqrt(r2), y2 = p.y * p.y;
    float bulge = 3.6 / pow(1. + (r2 + y2 * 2.1) / 0.040, 1.8);
    float bar = 0.75 * exp(-(p.x * p.x / 0.50 + p.z * p.z / 0.036 + y2 / 0.03));
    float hb = max(0., 1. - (r2 + y2 * (RBND * RBND) / (HBND * HBND)) / (RBND * RBND));   // nothing at the bounding surface
    float halo = 0.010 / pow(1. + (r2 + y2 * 1.5) / 1.5, 1.45) * hb * hb;
    em = OLD * (bulge + bar) + HALO * halo;
    sg = vec3(0.);
    if (y2 > 0.42 || r > RD) return;

    // the material's own clock: two copies of the noise, each sheared by the differential rotation
    // for FLOW_T seconds and cross-faded half a cycle apart (no unbounded winding)
    float om = V0 / sqrt(r2 + RC2) - OMP;
    vec4 nA = vec4(0.), nB = vec4(0.); float ww = 0.;
    for (int k = 0; k < 2; k++) {
      float ph = fract(uTime / FLOW_T + 0.5 * float(k)), w = 1. - abs(2. * ph - 1.);
      float an = om * (ph - 0.5) * FLOW_T, c = cos(an), s = sin(an);
      vec2 q = vec2(c * p.x - s * p.z, s * p.x + c * p.z) + 3.7 * float(k);
      nA += w * (textureLod(tN, q * 0.105, 0.) - 0.5);            // explicit LOD: no derivatives inside the loop
      nB += w * (textureLod(tN, q * 0.47 + 0.41, 0.) - 0.5);
      ww += w * w;
    }
    ww = inversesqrt(ww);                                  // keep the contrast through the cross-fade
    nA = clamp(nA * ww + 0.5, 0., 1.); nB = clamp(nB * ww + 0.5, 0., 1.);

    float gThick = exp(-y2 / 0.050), gThin = exp(-y2 / 0.0065), gDust = exp(-y2 / 0.0046);
    float edge = 1. - smoothstep(2.9, RD, r + (nA.r - 0.5) * 1.5 + (nB.r - 0.5) * 0.5);   // a ragged rim
    float on = smoothstep(0.5, 1.0, r);                    // the arms start at the bar's ends
    // logarithmic two-armed wave; clouds bend it a little so no arm is a clean curve
    float psi = 2. * (atan(p.z, p.x) - log(max(r, 0.3) / RB) / TANP) + (nA.r - 0.5) * 1.7;
    float a = 0.5 + 0.5 * cos(psi);
    float spur = 0.5 + 0.5 * cos(2. * psi + 2.4 + (nA.g - 0.5) * 3.);    // weak feathers between the arms, outer disc
    float crest = pow(a, 4.5 + 1.7 * r) + 0.22 * smoothstep(1.8, 3.0, r) * pow(spur, 4.);

    float disc = exp(-r / 1.25) * edge;
    em += OLD_DISC * disc * gThick * (0.34 + 0.55 * on * pow(a, 1.6)) * 0.25;
    float clump = (0.10 + 5.0 * nB.r * nB.r * nA.g) * (0.5 + 1.0 * nB.a);
    em += YOUNG * exp(-r / 1.7) * edge * gThin * on * crest * clump * 9.5;
    // HII regions: sparse knots a little downstream of the dust lane
    float aH = 0.5 + 0.5 * cos(psi + 0.30);
    em += HII * smoothstep(0.5, 0.85, nB.b) * (pow(aH, 3.0 + r) + 0.012) * exp(-y2 / 0.0024) * on * edge * exp(-r / 3.4) * 22.;
    // a ring of star formation where the bar ends (the inner ring of a barred spiral)
    float ring = exp(-(r - RB * 1.04) * (r - RB * 1.04) / 0.012) * gThin * (0.3 + 1.1 * nB.r);
    em += mix(YOUNG, HII, 0.3 * nB.b) * ring * 0.85;

    // dust: on the concave edge of each arm, torn into filaments, plus a thin layer everywhere
    float aD = 0.5 + 0.5 * cos(psi + 0.95);
    float dEnv = smoothstep(0.22, 0.7, r) * (1. - smoothstep(3.7, 4.5, r)) * exp(-r / 3.6);
    float dust = gDust * dEnv * (pow(aD, 5.0 + 1.5 * r) * (0.25 + 3.2 * nB.g * nB.g) + 0.05 + 0.30 * nB.g * nB.g * nA.g + 0.35 * smoothstep(1.8, 3.0, r) * pow(spur, 5.) * nB.g);
    sg = DUST * dust * 36.;
  }

  void main() {
    vec2 ndc = vUv * 2. - 1.;
    vec4 f = uM * vec4(ndc, 1., 1.);
    vec3 ro = uCam, rd = normalize(f.xyz / f.w - ro);
    // the galaxy lives inside an oblate ellipsoid; march only between the ray's two crossings
    vec3 sc = vec3(1., RBND / HBND, 1.), o2 = ro * sc, d2 = rd * sc;
    float qa = dot(d2, d2), qb = dot(o2, d2), qc = dot(o2, o2) - RBND * RBND, disc = qb * qb - qa * qc;
    vec3 col = vec3(0.), T = vec3(1.);
    if (disc > 0.) {
      float sq = sqrt(disc), t0 = max((-qb - sq) / qa, 0.), t1 = (-qb + sq) / qa;
      float jit = h2(gl_FragCoord.xy);
      float t = t0;
      for (int i = 0; i < STEPS; i++) {
        if (t >= t1) break;
        vec3 p = ro + rd * t;
        // short steps near the mid-plane and the centre, long ones in the halo; never so short the far side is missed
        float dl = 0.034 + 0.30 * abs(p.y) + 0.0055 * dot(p.xz, p.xz);
        dl = max(dl, (t1 - t) / float(STEPS - i));
        p += rd * dl * jit;
        vec3 em, sg; medium(p, em, sg);
        vec3 att = exp(-sg * dl);
        col += T * em * dl * (sg.g > 1e-4 ? (1. - att.g) / (sg.g * dl) : 1.);
        T *= att;
        t += dl;
        if (T.g < 0.015) break;
      }
    }
    col *= 11.0;                                            // exposure
    col /= 1. + 0.8 * dot(col, vec3(0.2126, 0.7152, 0.0722));   // a shoulder, so the core keeps its colour
    // the projects: a hot young cluster in its nebula ([O III] teal inside, Hα pink outside), cross-shaped glare when lit
    vec3 seen = mix(vec3(1.), T, 0.4);
    for (int i = 0; i < NC; i++) {
      vec3 d = uCl[i].xyz - ro; float tc = dot(d, rd);
      if (tc <= 0.) continue;
      vec3 pp = d - rd * tc; float dd = dot(pp, pp), lit = uCl[i].w;
      if (dd > 2.2) continue;
      float s = 0.05 * (1. + 0.45 * lit), fi = float(i);
      float core = exp(-dd / (2. * s * s)) * (2.2 + 1.6 * lit);
      float dx = dot(pp, uRight), dy = dot(pp, uUp), len = 0.11 + 0.13 * lit;
      float glare = (exp(-abs(dx) / len) * exp(-dy * dy / 0.0050) + exp(-abs(dy) / len) * exp(-dx * dx / 0.0020)) * (0.3 + 0.35 * lit);
      float wob = 0.75 + 0.5 * h2(floor(vec2(atan(dy, dx) * 2.2 + fi * 3.1, fi)));       // ragged, not a disc
      float inner = exp(-dd / (0.028 * (1. + 0.9 * lit))) * (1.0 + 0.8 * lit);
      float outer = exp(-dd / (0.10 * (1. + 0.7 * lit) * wob)) * (0.6 + 0.6 * lit);
      float pulse = 1. + 0.09 * sin(uTime * 1.6 + fi * 2.1);
      col += seen * pulse * (vec3(0.84, 0.93, 1.0) * (core + glare) + vec3(0.25, 0.95, 0.85) * inner + vec3(1.0, 0.22, 0.48) * outer);
    }
    col = max(mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 1.6), 0.);
    float m = max(col.r, max(col.g, col.b));
    float a = smoothstep(0.004, 0.055, m);
    // dust in front of nothing still covers its cell: a dark lane is a dim glyph, not a hole with a star in it
    a = max(a, 0.85 * (1. - T.g) * smoothstep(0.0, 0.02, m));
    gl_FragColor = vec4(col * a, a);                       // premultiplied, as mech3d's glyph pass expects
  }
`;

/** A 256² tiling noise: r = soft clouds, g = ridged filaments, b = sparse round spots, a = grain. */
function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  const h = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const vn = (x, y, P, s) => {
    const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ix % P, x1 = (ix + 1) % P, y0 = iy % P, y1 = (iy + 1) % P;
    const a = h(x0, y0, s), b = h(x1, y0, s), c = h(x0, y1, s), d = h(x1, y1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const fbm = (u, v, P, s, ridged) => {
    let sum = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < 4; o++) { let n = vn(u * P, v * P, P, s + o * 17); if (ridged) n = 1 - Math.abs(2 * n - 1); sum += amp * n; tot += amp; P *= 2; amp *= 0.5; }
    return sum / tot;
  };
  const spots = new Float32Array(N * N);
  for (let k = 0; k < 90; k++) {
    const cx = hash(k * 3.1 + 1) * N, cy = hash(k * 7.3 + 2) * N, rad = 4.5 + 5.5 * hash(k * 1.9 + 3), amp = 0.55 + 0.45 * hash(k * 5.7 + 4), R = Math.ceil(rad * 2.6);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = ((Math.floor(cx) + dx) % N + N) % N, y = ((Math.floor(cy) + dy) % N + N) % N;
      spots[y * N + x] = Math.max(spots[y * N + x], amp * Math.exp(-(dx * dx + dy * dy) / (rad * rad)));
    }
  }
  const st = (v, k) => Math.min(1, Math.max(0, (v - 0.5) * k + 0.5));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    data[i] = 255 * st(fbm(u, v, 4, 1, false), 2.3);
    data[i + 1] = 255 * st(fbm(u, v, 6, 5, true), 2.0);
    data[i + 2] = 255 * spots[y * N + x];
    data[i + 3] = 255 * Math.pow(vn(u * 96, v * 96, 96, 9), 2);
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

/** Stars as points: colour adds to what is behind, coverage is the larger of the two (so a star never dims a bright cell). */
function stars(positions, colours, size) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    size, vertexColors: true, sizeAttenuation: true, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
  }));
  pts.frustumCulled = false;
  return pts;
}

if (host && items.length) {
  const phone = innerWidth < 600, n = Math.min(items.length, MAX_CL);
  const clusters = [], fitPts = [];
  let gal, tilt, d0 = 10, W = 1, H = 1, dirty = 3, snapEye = true;
  // the visited cluster's label: which cluster its text is for, whether it is showing, its measured size and damped place
  const visit = { c: null, on: false, offAt: 0, pw: 300, ph: 200, x: 0, y: 0, snap: true, dirty: true };
  const look0 = new THREE.Vector3(), DIR = new THREE.Vector3(0, 0, 1);

  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const noise = noiseTexture();
  const uniforms = {
    tN: { value: noise }, uM: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() },
    uCl: { value: Array.from({ length: n }, () => new THREE.Vector4()) }, uTime: { value: 0 },
  };
  const marchMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MARCH, uniforms, defines: { STEPS: phone ? 44 : 64, NC: n }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const marchScene = new THREE.Scene(); marchScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), marchMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let baseW = 64, baseH = 64, quality = 1, slow = 0;
  const sizeRt = () => { const q = quality * rawRes(1.5), w = Math.max(8, Math.round(baseW * q)), h = Math.max(8, Math.round(baseH * q)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); dirty = 3; };   // finer with the glyphs off
  onGlyphsResize(() => { quality = 1; slow = 0; sizeRt(); });   // a step-down earned by the finer plain render must not outlive it

  const mech = createMechanism(host, ({ group, scene }) => {
    scene.environmentIntensity = 0;
    scene.children.forEach((o) => { if (o.isLight) o.intensity = 0; });          // the picture carries its own light
    // the marched picture, shown over the whole panel
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: "uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tMap, vUv); }",
      uniforms: { tMap: { value: rt.texture } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    }));
    screen.frustumCulled = false; screen.renderOrder = -1; scene.add(screen);

    tilt = new THREE.Group(); tilt.rotation.set(TILT_X, 0, TILT_Z); group.add(tilt);
    gal = new THREE.Group(); tilt.add(gal);

    // globular clusters and halo giants: single old stars in a round swarm about the galaxy
    const p = [], c = [], col = new THREE.Color();
    const N_HALO = phone ? 150 : 260;
    for (let i = 0; i < N_HALO; i++) {
      const r = 0.7 + 4.6 * Math.pow(hash(i * 1.7 + 0.3), 1.8), th = hash(i * 3.3 + 0.7) * TAU, cz = 2 * hash(i * 5.9 + 0.1) - 1, sz = Math.sqrt(1 - cz * cz);
      const y = r * cz * 0.8;
      if (Math.abs(y) < 0.2) continue;                                             // none inside the dust layer
      p.push(r * sz * Math.cos(th), y, r * sz * Math.sin(th));
      const k = hash(i * 9.1); col.set(k < 0.6 ? "#ffd9a0" : k < 0.85 ? "#fff1dc" : "#b9d2ff").multiplyScalar(0.16 + 0.5 * Math.pow(hash(i * 2.3), 3));
      c.push(col.r, col.g, col.b);
    }
    gal.add(stars(p, c, 0.05));

    // project clusters along the arms, centre outwards, alternating arms
    items.slice(0, n).forEach((it, i) => {
      const r = n > 1 ? 1.3 + (i / (n - 1)) * 2.05 : 2.2, th = Math.log(r / R_BAR) / TAN_P + (i % 2) * Math.PI;
      const pos = new THREE.Vector3(Math.cos(th) * r, 0.06, Math.sin(th) * r);
      const sp = [], sc = [];
      for (let k = 0; k < 46; k++) {                                               // its brightest members, resolved
        const u = hash(k * 3.1 + i * 13), v = hash(k * 7.7 + i * 5), w = hash(k * 1.3 + i * 29), rr = 0.03 + 0.2 * Math.pow(u, 1.6), ph = Math.acos(2 * w - 1);
        sp.push(rr * Math.sin(ph) * Math.cos(v * TAU), rr * Math.cos(ph) * 0.6, rr * Math.sin(ph) * Math.sin(v * TAU));
        col.set(hash(k * 4.4 + i) < 0.8 ? "#cfe3ff" : "#ffc9a0").multiplyScalar(0.35 + 0.55 * hash(k * 6.1 + i)); sc.push(col.r, col.g, col.b);
      }
      const pts = stars(sp, sc, 0.045); pts.position.copy(pos); gal.add(pts);
      const [name, ...rest] = String(it.title).split(/\s+[—–-]\s+/), tag = rest.join(" — ");
      clusters.push({
        id: it.id, pts, pos, lit: 0, vis: 1, world: new THREE.Vector3(), wv: new THREE.Vector3(), seen: false, x: 0, y: 0, ly: 0, side: "r",
        k: String(i + 1).padStart(2, "0"), code: it.code || String(i + 1).padStart(2, "0"), title: name, full: String(it.title),
        tag: tag ? tag[0].toUpperCase() + tag.slice(1) : "", org: it.org || "", date: it.date || "", summary: it.summary || "", placeholder: !!it.placeholder,
      });
    });

    const R_FIT = phone ? 3.8 : 2.25;                                              // the bright disc fills the frame; the faint rim may run off it
    for (let k = 0; k < 36; k++) { const a = (k / 36) * TAU, cs = Math.cos(a) * R_FIT, sn = Math.sin(a) * R_FIT; fitPts.push(new THREE.Vector3(cs, sn, 0), new THREE.Vector3(cs, 0, sn), new THREE.Vector3(0, cs, sn)); }
  }, {
    warm: [[marchScene, ortho, rt]],                                   // its trace shader compiles before the first frame, off the main thread
    onResize: ({ W: w, H: h, camera }) => {
      W = w; H = h;
      d0 = fitTo(camera, fitPts, w, h, { dir: DIR, margin: 0.92 });
      look0.copy(camera.position).addScaledVector(DIR, -d0);
      // a few texels per glyph cell is all the glyph pass can show: 2 across, 3 down each cell (cells are 4.4 × 7.7 css px; 3.6 × 6.3 on phones)
      const cw = innerWidth < 600 ? 3.6 : 4.4;
      baseW = (w / cw) * 2; baseH = (h / (cw * 1.75)) * 3;
      const over = Math.sqrt((baseW * baseH) / 230000); if (over > 1) { baseW /= over; baseH /= over; }
      sizeRt();
      snapEye = true; visit.dirty = true;                                          // a resize re-frames at once, and the label is measured again
    },
  });

  if (!mech) { rt.dispose(); marchMat.dispose(); noise.dispose(); }
  else {
    const { camera } = mech;
    const STACKED = matchMedia("(max-width: 900px), (max-width: 1080px) and (orientation: portrait)");   // as catalogue.css: the plate under the copy
    const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
    /* ---- labels: number and title beside each cluster, on the side away from the centre, pushed apart when they meet.
       They are also the keyboard's (and a screen reader's) way to a cluster: each is a button that visits it. */
    const layer = document.createElement("div"); layer.className = "spec-labels"; layer.style.transition = "opacity 600ms ease"; host.append(layer);
    let overId = null, kb = null;
    for (const c of clusters) {
      const el = document.createElement("a"); el.className = "spec-label"; el.href = `#${c.id}`; el.dataset.side = "r";
      el.setAttribute("role", "button"); el.setAttribute("aria-pressed", "false"); el.setAttribute("aria-label", `Visit ${c.code}: ${c.full}`);
      const b = document.createElement("b"); b.textContent = c.k;
      const s = document.createElement("span"); s.textContent = c.title; s.style.transition = "color 160ms ease";
      el.append(b, s); el.style.transition = "opacity 240ms ease"; layer.append(el);
      el.addEventListener("pointerenter", () => { overId = c.id; }); el.addEventListener("pointerleave", () => { if (overId === c.id) overId = null; });
      el.addEventListener("click", (e) => { e.preventDefault(); setFocus(focus === c ? null : c); });
      el.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); el.click(); } });
      el.addEventListener("focus", () => { if (el.matches(":focus-visible")) kb = c; });
      el.addEventListener("blur", () => { if (kb === c) kb = null; });
      c.el = el; c.span = s; c.w = 0; c.h = 0; c.op = "";
    }
    const measure = () => { for (const c of clusters) { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; } };
    measure(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); visit.dirty = true; }, () => {});

    /* ---- the visited cluster's label: real text beside the cluster, announced politely; no card, no scrim */
    const panel = document.createElement("div");
    panel.className = "visit is-idle"; panel.setAttribute("aria-live", "polite"); panel.setAttribute("aria-atomic", "true");
    panel.innerHTML = `<p class="visit-code"></p><h2 class="visit-title"></h2><p class="visit-org"></p><p class="visit-date"></p><p class="visit-sum"></p>`
      + `<p class="visit-go"><a class="visit-full" href="#">Full entry<svg width="16" height="10" viewBox="0 0 16 10" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M1 5h14M11 1l4 4-4 4"/></svg></a><button class="visit-back" type="button">Zoom out</button></p>`;
    [...panel.children].forEach((el, i) => el.style.setProperty("--i", i));
    const part = (k) => panel.querySelector(`.visit-${k}`), full = part("full");
    layer.append(panel);
    const fill = (c) => {
      if (panel.previousSibling !== c.el) c.el.after(panel);                       // tab order: the cluster's label, then its text's links
      part("code").textContent = c.code; part("title").textContent = c.title;
      part("org").textContent = c.tag; part("org").hidden = !c.tag;
      // status and year, each an unbroken piece; a placeholder project says so here too, as its row does
      const bits = c.org.split(" · ").filter(Boolean); if (c.date && !bits.includes(c.date)) bits.push(c.date);
      const spans = bits.map((t) => { const sp = document.createElement("span"); sp.textContent = t; return sp; });
      if (c.placeholder) { const ph = document.createElement("span"); ph.className = "visit-ph"; ph.textContent = "Placeholder"; spans.push(ph); }
      part("date").replaceChildren(...spans.flatMap((sp, k) => (k ? [" · ", sp] : [sp])));
      part("sum").textContent = c.summary; part("sum").hidden = !c.summary;
      full.href = `#${c.id}`; full.setAttribute("aria-label", `Full entry: ${c.full}`);
      panel.classList.remove("is-idle");
    };
    panel.addEventListener("pointerdown", (e) => e.stopPropagation());             // reading or selecting the text neither turns the galaxy nor leaves the cluster
    full.addEventListener("click", (e) => {
      if (!focus || typeof window.openModal !== "function") return;               // without the dialog script the link still jumps to the row
      e.preventDefault(); window.openModal(`modal-${focus.id}`, full);
    });
    part("back").addEventListener("click", () => setFocus(null));

    /* ---- rows, pointer and taps */
    const rowLit = linkRows(() => { dirty = 3; });
    let plateLit = null;
    const markRow = (id) => {                                                      // a cluster lit from the plate lights its row too
      if (id === plateLit) return; plateLit = id;
      if (rowLit()) return;
      document.querySelectorAll(".listing-item").forEach((el) => el.classList.toggle("is-mech-lit", el.id === id));
    };
    const nearest = (x, y) => { let best = null, bd = Infinity; for (const c of clusters) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } } return [best, bd]; };
    let focus = null, focusAt = 0, down = null, pending = null, lastInput = performance.now();
    /** Visit a cluster (fly to it; its label follows once the eye settles), or null to return to the whole galaxy. */
    function setFocus(c) {
      if (c === focus) return;
      const prev = focus; focus = c; focusAt = lastInput = performance.now(); dirty = 3;
      clusters.forEach((k) => k.el.setAttribute("aria-pressed", String(k === c)));
      // leaving by keyboard from inside the label: hand the focus back to the cluster's own label
      if (!c && prev && panel.contains(document.activeElement)) prev.el.focus({ preventScroll: true });
      if (c) history.replaceState(null, "", `#visit-${c.id}`);
      else if (/^#visit-/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
    }
    const isUi = (el) => el && el.closest && el.closest("a, button, input, textarea, label, .spec-label, .visit");
    host.addEventListener("pointerdown", (e) => { down = isUi(e.target) ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
    host.addEventListener("pointerup", (e) => {
      const d = down; down = null;
      if (!d || d.id !== e.pointerId || e.timeStamp - d.t > 500 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
      const r = host.getBoundingClientRect(), [c, dist] = nearest(e.clientX - r.left, e.clientY - r.top);
      if (!c) return;
      // a tap flies to the nearest cluster; when already there, a tap on another cluster moves on and any other tap comes back
      setFocus(!focus ? c : c !== focus && dist < 90 ? c : null);
    });
    // Esc returns to the galaxy, unless a dialog is open (then Esc belongs to the dialog); capture, so this is read before the dialog closes
    addEventListener("keydown", (e) => { if (e.key === "Escape" && focus && !document.querySelector(".modal-backdrop.open")) setFocus(null); }, true);
    // the eye comes back by itself only when nobody is there: no input for a while (see the frame), or the plate scrolled away
    const touch = () => { lastInput = performance.now(); };
    ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"].forEach((type) => addEventListener(type, touch, { passive: true, capture: true }));
    addEventListener("scroll", touch, { passive: true });
    new IntersectionObserver(([en]) => { if (!en.isIntersecting && focus && !host.contains(document.activeElement)) { setFocus(null); snapEye = true; } }).observe(host);
    /* projects.html#visit-<id> opens on that cluster */
    const fromHash = () => { const m = location.hash.match(/^#visit-(.+)$/), c = m && clusters.find((x) => x.id === m[1]); if (c) pending = c; };
    fromHash(); addEventListener("hashchange", fromHash);

    /* where the visited cluster and its label sit in the plate, as a pair: side by side in the room right of the page's copy,
       or (narrow plates) the cluster above and the text under it. cx, cy: the cluster's place; reach: the radius kept clear about it (px). */
    const lay = { below: false, cx: 0, cy: 0, reach: 60, gap: 32, drop: 0, L: 0, pad: 24, d: 5, ppu: 100 };
    const compose = () => {
      const copy = !STACKED.matches, pad = W < 640 ? 20 : 28;
      lay.d = d0 * ZOOM; lay.ppu = (H / 2) / (Math.tan((camera.fov * Math.PI) / 360) * lay.d);   // px per unit at the cluster, once there
      const L = copy ? 0.37 * W : pad, R = W - pad, pw = clamp(0.23 * W, 240, 340);
      let reach = clamp(0.42 * lay.ppu, 40, 0.17 * Math.min(W, H));
      lay.gap = clamp(0.022 * W, 20, 40); lay.pad = pad; lay.L = copy ? 0.36 * W : pad;
      const total = 2 * reach + lay.gap + pw;
      lay.below = W < 640 || R - L < total;
      if (!lay.below) { lay.cx = L + (R - L - total) / 2 + reach; lay.cy = H * 0.5; }
      else {
        const gapV = 8;
        reach = clamp((H - 2 * pad - gapV - visit.ph) / 2, 34, reach);
        lay.cx = W / 2; lay.cy = Math.max(pad, (H - (2 * reach + gapV + visit.ph)) / 2) + reach; lay.drop = reach + gapV;
      }
      lay.reach = reach;
      return lay;
    };

    /* the eye: a look point and a distance along DIR, each on a critically damped spring (exact step, so any frame rate gives
       the same path). Position and velocity carry over whenever the goal changes: a new cluster, a third one mid-flight, or home. */
    const eye = { p: new THREE.Vector3(), v: new THREE.Vector3(), d: 10, dv: 0 };
    const goal = new THREE.Vector3(), gv = new THREE.Vector3(), rel = new THREE.Vector3(), relV = new THREE.Vector3(), lastCam = new THREE.Vector3(), ZERO = new THREE.Vector3();
    const inv = new THREE.Matrix4(), mat = new THREE.Matrix4(), v = new THREE.Vector3(), centre = new THREE.Vector3();
    let traced = false, zoomK = 0;
    host._eye = eye;                                                               // the eye's state, for the capture scripts that check its path
    mech.onFrame((t, dt) => {
      const now = performance.now();
      // drop the march resolution if frames run long (weak GPUs)
      if (!REDUCE && quality > 0.55 && traced) { slow = lagging(dt, 1 / 36) ? slow + 1 : Math.max(0, slow - 2); if (slow > 40) { quality = Math.max(0.55, quality * 0.82); slow = 0; sizeRt(); } }
      gal.rotation.y = PHASE0 + t * OMEGA_P;                                       // the wave turns rigidly; the shader moves the stars and gas through it
      tilt.rotation.x = TILT_X + 0.03 * Math.sin(t * 0.17);
      mech.scene.updateMatrixWorld(true);
      // where each cluster is, and how fast it is carried (the galaxy turns; a drag spins it)
      for (const c of clusters) {
        v.copy(c.pos).applyMatrix4(gal.matrixWorld);
        if (c.seen && dt > 1e-4) c.wv.copy(v).sub(c.world).multiplyScalar(1 / dt); else c.wv.set(0, 0, 0);
        c.world.copy(v); c.seen = true;
      }

      if (pending && host.dataset.grow !== "wait" && host.dataset.grow !== "on") { setFocus(pending); pending = null; }   // a #visit-<id> link, once the galaxy has grown in
      // nobody there: no input for a while, the pointer not over the plate, the keyboard not in it, no dialog open
      if (focus && now - Math.max(lastInput, focusAt) > IDLE_S * 1000) {
        if (host.matches(":hover") || host.contains(document.activeElement) || document.querySelector(".modal-backdrop.open")) lastInput = now;
        else setFocus(null);
      }

      // which cluster is lit: a hovered row, a hovered label, the pointer near one, or the one visited
      const ptr = mech.pointer; let near = null;
      if (ptr && !focus) { const [c, d] = nearest(ptr[0], ptr[1]); if (c && d < 30) near = c.id; }
      const fromPlate = overId ?? near ?? (focus ? focus.id : null);
      markRow(fromPlate);
      const lit = rowLit() ?? fromPlate;

      /* fly. The goal is the whole galaxy, or the visited cluster held where compose() wants it (so it and its text read as a
         pair, clear of the page's copy). The spring is stepped in the goal's own moving frame, so a cluster carried by the
         galaxy's turn is held without lag, and the eye's velocity in the world is kept when the goal changes. */
      compose();
      let dGoal = d0;
      if (focus) {
        goal.copy(focus.world); goal.x -= (lay.cx - W / 2) / lay.ppu; goal.y += (lay.cy - H / 2) / lay.ppu; gv.copy(focus.wv);
        // still far to the side: stay drawn back, and close in as the cluster comes to its place (one arc, not a slide)
        dGoal = Math.min(d0, lay.d + PULL * Math.hypot(eye.p.x - goal.x, eye.p.y - goal.y));
      } else { goal.copy(look0); gv.copy(ZERO); }
      if (snapEye || REDUCE) { eye.p.copy(goal); eye.v.copy(gv); eye.d = focus ? lay.d : d0; eye.dv = 0; snapEye = false; }
      else if (dt > 0) {
        const k = Math.exp(-OMEGA * dt);
        rel.copy(eye.p).sub(goal).addScaledVector(gv, dt); relV.copy(eye.v).sub(gv);          // x and x′ relative to the goal, a frame ago
        v.copy(relV).addScaledVector(rel, OMEGA).multiplyScalar(dt);                           // x(t) = (x + (x′ + ωx)t)·e^(−ωt)
        eye.p.copy(goal).addScaledVector(rel.add(v), k); eye.v.copy(relV.addScaledVector(v, -OMEGA).multiplyScalar(k)).add(gv);
        const x = eye.d - dGoal, s = (eye.dv + OMEGA * x) * dt;
        eye.d = dGoal + (x + s) * k; eye.dv = (eye.dv - OMEGA * s) * k;
      }
      camera.position.copy(eye.p).addScaledVector(DIR, eye.d);
      camera.updateMatrixWorld();
      zoomK = clamp((d0 - eye.d) / Math.max(1e-6, d0 - lay.d), 0, 1);
      let moving = camera.position.distanceToSquared(lastCam) > 1e-10; lastCam.copy(camera.position);

      // the same camera, in the galaxy's own frame
      inv.copy(gal.matrixWorld).invert();
      uniforms.uM.value.copy(inv).multiply(mat.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse));
      uniforms.uCam.value.copy(camera.position).applyMatrix4(inv);
      uniforms.uRight.value.set(1, 0, 0).applyQuaternion(camera.quaternion).transformDirection(inv);
      uniforms.uUp.value.set(0, 1, 0).applyQuaternion(camera.quaternion).transformDirection(inv);
      uniforms.uTime.value = 20 + t;
      clusters.forEach((c, i) => {
        const l0 = c.lit; c.lit = approach(c.lit, lit === c.id ? 1 : 0, dt, 9);
        if (Math.abs(c.lit - l0) > 1e-4) moving = true;
        uniforms.uCl.value[i].set(c.pos.x, c.pos.y, c.pos.z, c.lit);
        c.pts.scale.setScalar(1 + 0.9 * c.lit);
      });
      // with reduced motion the picture is still: march it again only when something changed
      if (!REDUCE || moving || dirty > 0) {
        const r = mech.renderer, prev = r.getRenderTarget();
        r.setRenderTarget(rt); r.render(marchScene, ortho); r.setRenderTarget(prev);
        traced = true; if (dirty > 0) dirty--;
      }

      // labels (they wait for the grow-in to begin)
      layer.style.opacity = host.dataset.grow === "wait" ? "0" : "1";
      if (!clusters[0].w) measure();
      const [cx] = mech.project(centre.set(0, 0, 0).applyMatrix4(gal.matrixWorld));
      const pxPerUnit = (H / 2) / (Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.1, eye.d));
      for (const c of clusters) {
        const [x, y] = mech.project(c.world);
        c.x = x; c.y = y;
        // hang on the side away from the galaxy's centre; switch only once well across, so it never flickers
        // (the visited cluster's text is on its right: its own tag, seen only under keyboard focus, takes the left)
        if (focus === c && !lay.below ? c.side === "r" : c.side === "r" ? x < cx - 26 : x > cx + 26) { c.side = c.side === "r" ? "l" : "r"; c.el.dataset.side = c.side; }
        const off = Math.max(9, pxPerUnit * 0.13 * (1 + 0.6 * c.lit));
        c.ax = c.side === "r" ? x + off : x - off; c.ty = y;
        const lo = c.side === "l" ? c.w + 8 : 8, hi = c.side === "l" ? W - 8 : W - c.w - 8;
        c.ax = Math.min(Math.max(c.ax, lo), Math.max(lo, hi));
        c.x0 = c.side === "r" ? c.ax : c.ax - c.w; c.x1 = c.x0 + c.w;
      }
      const order = [...clusters].sort((p, q) => p.y - q.y);
      for (let pass = 0; pass < 4; pass++) for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
        const p = order[i], q = order[j];
        if (p.x1 + 6 < q.x0 || q.x1 + 6 < p.x0) continue;
        const need = (p.h + q.h) / 2 + 3 - (q.ty - p.ty);
        if (need > 0) { p.ty -= need / 2; q.ty += need / 2; }
      }

      /* the visited cluster's label: filled once the last one has faded, shown once the eye has settled, then it rides with the cluster */
      if (visit.c !== focus) {
        if (visit.on) { visit.on = false; visit.offAt = now; panel.classList.remove("is-on"); }
        if (!visit.c || REDUCE || now - visit.offAt > 220) {
          visit.c = focus; visit.dirty = true;
          if (focus) fill(focus); else panel.classList.add("is-idle");
        }
      }
      const vc = visit.c;
      host.classList.toggle("is-visiting", !!focus);
      if (vc) {
        if (visit.dirty) {                                                         // the only layout read: after new text or a resize
          panel.classList.toggle("is-below", lay.below);
          visit.pw = panel.offsetWidth; visit.ph = panel.offsetHeight; visit.dirty = false; visit.snap = true;
          compose();
        }
        const off = Math.hypot(vc.x - lay.cx, vc.y - lay.cy);
        const settled = REDUCE || (now - focusAt > 350 && off < 0.03 * Math.min(W, H) + 6 && Math.abs(eye.d - lay.d) < 0.06 * lay.d);
        if (vc === focus && !visit.on && settled) { visit.on = true; visit.snap = true; panel.classList.add("is-on"); }
        let tx = lay.below ? vc.x - visit.pw / 2 : vc.x + lay.reach + lay.gap, ty = lay.below ? vc.y + lay.drop : vc.y - visit.ph / 2;
        tx = clamp(tx, lay.below ? lay.pad : lay.L, Math.max(lay.pad, W - visit.pw - lay.pad));
        ty = clamp(ty, lay.pad, Math.max(lay.pad, H - visit.ph - (lay.below ? 10 : lay.pad)));
        visit.x = visit.snap ? tx : approach(visit.x, tx, dt, 12); visit.y = visit.snap ? ty : approach(visit.y, ty, dt, 12); visit.snap = false;
        panel.style.transform = `translate3d(${visit.x.toFixed(1)}px, ${visit.y.toFixed(1)}px, 0)`;
      }

      for (const c of clusters) {
        c.ty = Math.min(Math.max(c.ty, 14), H - 14);
        c.ly = c.ly && !REDUCE ? approach(c.ly, c.ty - c.y, dt, 10) : c.ty - c.y || 1e-6;
        c.el.style.transform = `translate3d(${c.ax.toFixed(1)}px, ${(c.y + c.ly).toFixed(1)}px, 0)`;
        // while visiting: the visited cluster's tag gives way to its text, tags under the text step aside, the rest dim
        const ly = c.y + c.ly, under = vc && c.x1 > visit.x - 12 && c.x0 < visit.x + visit.pw + 12 && ly + c.h / 2 > visit.y - 8 && ly - c.h / 2 < visit.y + visit.ph + 8;
        const op = kb === c ? "1" : focus === c || (focus && under) ? "0" : focus && zoomK > 0.3 ? "0.45" : "1";
        if (op !== c.op) { c.op = op; c.el.style.opacity = op; c.el.style.pointerEvents = op === "0" ? "none" : ""; }
        c.span.style.color = lit === c.id ? "var(--fg)" : "";
      }
    });
  }
}
