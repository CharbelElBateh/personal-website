/* ==========================================================================
   Plate Α (home) — a black hole, drawn in coloured glyphs by mech3d.
   The picture is ray-traced: for every texel a light ray is followed backward
   from the eye through Schwarzschild spacetime until it falls through the
   horizon, leaves, or crosses the accretion disc. That alone produces the
   black shadow, the photon ring at its edge, the far side of the disc lensed
   up over the top and under the bottom, and the near side crossing in front,
   as in the renders made for Interstellar (James, von Tunzelmann, Franklin &
   Thorne, Class. Quantum Grav. 32 (2015) 065001). The disc is hot at the inner
   edge, turns differentially (inner gas faster) and is Doppler-beamed: the
   side coming toward us is brighter and bluer. The trace runs in a small
   off-screen target (about two texels per glyph cell) that a quad filling the
   mech3d view shows. Scrolling the head tips the view toward above
   (scroll.js → setCrank).
   The visitor turns the whole system like an object in the hand: a drag is a
   trackball (rolling ball in the middle, a twist about the line of sight near
   the rim), accumulated as a quaternion with inertia, and every frame is traced
   again from the new side, so the disc opens, closes, rolls and can be brought
   face-on (where its images close into rings) or over to its underside. The
   outer disc is warped a few degrees out of the inner disc's plane, so even a
   turn about the axis changes the outline. Behind it all a sparse star field
   is looked up along the same bent rays: stars slide as the view turns and
   smear into arcs near the Einstein ring (b ≈ √(2·r_s·D) ≈ 11 r_s).
   A tap or click throws a clump of hot plasma into the disc, which the Kepler
   shear draws out into an arc. A phone held flat eases to the view down the
   axis; tilting it turns the system.
   Kept as mountEngine/engine3d.js: boot.js mounts it on .engine[data-engine].
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, rawRes, onGlyphsResize, lagging } from "./mech3d.js";
import { approach } from "./specimen.js";

// lengths in Schwarzschild radii (r_s = 1): horizon 1, photon sphere 1.5, ISCO 3
const R_IN = 3, R_OUT = 8.8, CAM_D = 60;                    // CAM_D: distance of the eye
const INCL0 = 0.2, ROLL = -0.22, INCL_SCROLL = 0.4, INCL_FLAT = 1.4;   // home pose: tipped toward the eye, rolled; scroll range; phone-flat view (rad)
const SPAN = 1.08;                                          // disc diameter over the head's shorter side
const TURN = 2.3, COAST = 2.2, HOLD_S = 2.6, HOME_RATE = 0.7;   // rad per ball radius dragged; inertia decay (1/s); wait, then ease home (1/s)
const SKY_K = 0.1, SKY_DRIFT = 0.0016;                      // the sky turns at a tenth of the object's rate (at the full rate the narrow field would streak past); idle drift (rad/s)
const BURSTS = 3, BURST_S = 7;                              // plasma clumps alive at once; their lifetime (s)

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const TRACE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uStarR;                // uStarR: angular radius of a star about one glyph cell wide
  uniform vec2 uHalf;                         // half-extent of the picture at the hole, in r_s
  uniform mat3 uRot, uSky;                    // eye frame → hole frame (disc normal = y); eye frame → sky frame
  uniform vec4 uBurst[BURSTS];                // per clump: azimuth at birth, age (s), strength, radius
  const float RIN = ${R_IN.toFixed(2)}, ROUT = ${R_OUT.toFixed(2)};
  const float D = ${CAM_D.toFixed(1)}, R0 = 30., TAU = 6.28318530718;
  const float WARP = 0.15;                    // slope of the outer disc out of the inner disc's plane
  const float SKY_N = 64., STAR_DENS = 0.2; // sky grid (cells per unit of the octahedral map, which spans −1…1); share of cells holding a star
  const float SPEED = 7.0, FLOW_T = 9.0;      // disc clock; length of one shear cycle (s)
  const float BEAM = 0.45;                    // Doppler strength (1 = physical); softened so the receding side stays readable

  float h1(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
  // value noise, periodic in x with period per
  float pnoise(vec2 p, float per) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float x0 = mod(i.x, per), x1 = mod(i.x + 1., per);
    return mix(mix(h2(vec2(x0, i.y)), h2(vec2(x1, i.y)), f.x), mix(h2(vec2(x0, i.y + 1.)), h2(vec2(x1, i.y + 1.)), f.x), f.y);
  }
  float streaks(float a, float r) {
    float u = a / TAU;
    return 0.46 * pnoise(vec2(u * 5., r * 0.8), 5.) + 0.32 * pnoise(vec2(u * 13., r * 1.9 + 7.3), 13.) + 0.22 * pnoise(vec2(u * 31., r * 4.3 + 3.1), 31.);
  }
  // black-body-like ramp over the shifted temperature tt (≈1 at the inner edge, unshifted)
  vec3 heat(float tt) {
    vec3 c = mix(vec3(0.62, 0.035, 0.01), vec3(1.0, 0.17, 0.03), smoothstep(0.3, 0.5, tt));
    c = mix(c, vec3(1.0, 0.46, 0.08), smoothstep(0.48, 0.7, tt));
    c = mix(c, vec3(1.0, 0.80, 0.42), smoothstep(0.68, 0.95, tt));
    c = mix(c, vec3(1.0, 0.96, 0.88), smoothstep(0.92, 1.12, tt));
    c = mix(c, vec3(0.80, 0.90, 1.0), smoothstep(1.1, 1.36, tt));
    return c;
  }
  // emission (rgb) and opacity (a) of the disc where a ray crosses it at hp, travelling along vd
  vec4 disc(vec3 hp, float r, vec3 vd) {
    float phi = atan(hp.z, hp.x);
    float om = sqrt(0.5 / (r * r * r)) * SPEED;                 // Kepler: ω = √(M/r³), M = r_s/2
    // differential rotation without unbounded winding: two copies of the pattern, each sheared for
    // FLOW_T seconds and cross-faded half a cycle apart
    float dens = 0.;
    for (int k = 0; k < 2; k++) {
      float ph = fract(uTime / FLOW_T + 0.5 * float(k)), w = 1. - abs(2. * ph - 1.);
      dens += w * streaks(phi + om * (ph - 0.5) * FLOW_T + 1.7 * float(k), r);
    }
    float bands = 0.6 * vnoise1(r * 2.9) + 0.4 * vnoise1(r * 7.7 + 4.);     // concentric lanes
    dens = smoothstep(0.2, 0.74, dens * (0.62 + 0.85 * bands));
    // tapped-in clumps: each radius carries its part round at its own Kepler rate, so a clump shears into a trailing arc
    float hot = 0.;
    for (int k = 0; k < BURSTS; k++) {
      vec4 b = uBurst[k];
      if (b.z > 0.) {
        float da = mod(phi - b.x + om * b.y + 3.14159265, TAU) - 3.14159265, dr = (r - b.w) / (0.55 + 0.1 * b.y);
        hot += b.z * exp(-dr * dr) * exp(-da * da / (0.16 + 0.03 * b.y));
      }
    }
    float x = (r - RIN) / (ROUT - RIN);
    float edge = smoothstep(RIN * 0.93, RIN * 1.06, r) * (1. - smoothstep(0.62, 1.0, x));
    // orbital speed seen by a static observer, v = √(M/(r − 2M)); Doppler factor δ = √(1−v²)/(1 − v·n);
    // with the gravitational redshift √(1 − r_s/r) the frequency shift is g = δ·√(1 − 1/r)
    // (James et al. 2015, sec. 4.3 and fig. 15: shifts change both brightness and colour temperature)
    float v = sqrt(0.5 / (r - 1.));
    vec3 tang = vec3(hp.z, 0., -hp.x) / r;
    float g = sqrt(1. - v * v) / (1. - v * dot(tang, -vd)) * sqrt(1. - 1. / r);
    float gE = pow(g, BEAM);
    float tt = pow(RIN / r, 0.75) * gE * (1. + 0.3 * hot);        // thin-disc profile T ∝ r^−3/4, shifted by g; clumps run hotter
    float I = 1.5 * pow(tt, 1.1) * gE * (0.3 + 1.3 * dens + 2.4 * hot);
    return vec4(heat(tt) * I, edge * min(1., 0.4 + 0.58 * dens + 0.6 * hot));
  }
  // height of the disc's surface over the plane y = 0: flat inside, tilted about the z axis further out
  float warp(vec3 q) { return WARP * smoothstep(RIN, ROUT, length(q.xz)) * q.x; }
  // the star (if any) seen along direction d: one per cell of an octahedral map of the sky
  vec3 stars(vec3 d) {
    vec3 n = d / (abs(d.x) + abs(d.y) + abs(d.z));
    vec2 e = n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
    vec2 c = floor(e * SKY_N);
    float h = h2(c + 0.5);
    if (h > STAR_DENS) return vec3(0.);
    vec2 s = (c + 0.14 + 0.72 * vec2(h2(c + 11.3), h2(c + 27.9))) / SKY_N;
    vec3 sd = vec3(s, 1. - abs(s.x) - abs(s.y));
    if (sd.z < 0.) sd.xy = (1. - abs(sd.yx)) * vec2(sd.x >= 0. ? 1. : -1., sd.y >= 0. ? 1. : -1.);
    float k = h / STAR_DENS, big = pow(h2(c + 3.7), 4.);          // a few stars are large and bright
    float rad = uStarR * (1. + 1.4 * big), q = length(d - normalize(sd));
    float tw = 0.72 + 0.28 * sin(uTime * (0.6 + 2. * h2(c + 2.3)) + TAU * k);
    vec3 sc = k < 0.5 ? vec3(0.93, 0.91, 0.86) : k < 0.7 ? vec3(1.0, 0.82, 0.55) : k < 0.88 ? vec3(0.55, 0.85, 1.0) : vec3(1.0, 0.6, 0.72);
    return sc * (1.3 + 1.6 * big) * tw * smoothstep(rad, rad * 0.55, q);
  }
  void main() {
    vec2 p = (vUv * 2. - 1.) * uHalf;
    vec3 cam = uRot * vec3(0., 0., D);
    vec3 dir = uRot * normalize(vec3(p / D, -1.));
    // space is nearly flat far out: start the integration on a sphere of radius R0
    float bq = dot(cam, dir), dq = bq * bq - (D * D - R0 * R0);
    vec3 x = cam + dir * (-bq - sqrt(max(dq, 0.))), v = dir;
    vec3 hv = cross(x, v); float hh = dot(hv, hv);
    vec3 col = vec3(0.); float T = 1., rmin = 1e3, captured = 0., order = 0., f = x.y - warp(x);
    for (int i = 0; i < STEPS; i++) {
      float r2 = dot(x, x), r = sqrt(r2);
      if (r < 1.0) { captured = 1.; break; }
      if (r > R0 + 1. && dot(x, v) > 0.) break;
      rmin = min(rmin, r);
      // null geodesics of Schwarzschild as a force law in flat space: ẍ = −(3/2) h² x / r⁵, h = |x × ẋ|
      float dl = clamp(0.07 * (r - 0.4), 0.035, 2.5);
      v += -1.5 * hh * x / (r2 * r2 * r) * dl;
      vec3 xn = x + v * dl; float fn = xn.y - warp(xn);
      if (f * fn < 0.) {                                            // crossed the disc's surface
        vec3 hp = mix(x, xn, f / (f - fn)); float hr = length(hp.xz);
        if (hr > RIN * 0.9 && hr < ROUT) {
          vec4 e = disc(hp, hr, normalize(v));
          e.rgb *= 1. + 0.9 * min(order, 2.);                       // higher-order images pile up into the photon ring
          col += T * e.rgb * e.a; T *= 1. - e.a; order += 1.;
        }
      }
      x = xn; f = fn;
      if (T < 0.02) break;
    }
    if (captured < 0.5) {
      // light that skimmed the photon sphere (r = 1.5) before escaping: a thin warm ring at the shadow's edge
      col += T * vec3(1.0, 0.82, 0.58) * 3.4 * exp(-(rmin - 1.5) * 5.5);
      // the sky behind, along the direction the ray leaves in (v · uRot = the direction in the eye's frame)
      col += T * stars(uSky * (normalize(v) * uRot));
    }
    float m = max(col.r, max(col.g, col.b));
    float a = smoothstep(0.004, 0.07, m);
    gl_FragColor = vec4(col * a, a);                                // premultiplied, as mech3d's glyph pass expects
  }
`;

export function mountEngine(host) {
  let crank = 0, tilt = 0, quad;
  const phone = innerWidth < 600;
  const Q = THREE.Quaternion, V3 = THREE.Vector3;
  const AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1), IDENT = new Q();
  const qHome = new Q().setFromAxisAngle(AZ, ROLL).multiply(new Q().setFromAxisAngle(AX, INCL0));
  const qFlat = new Q().setFromAxisAngle(AX, INCL_FLAT);
  /* orientation of the hole's system in the eye's frame (x right, y up, z toward the eye):
       scroll · phone tilt · user (the trackball's accumulated turn) · home.
     W, H: head size; ppr: css px per r_s; ball: trackball radius (px); flat: 1 while a phone lies face-up */
  const view = { user: new Q(), sky: new Q(), spin: new V3(), idle: 99, W: 1, H: 1, ppr: 1, ball: 1, flat: 0, flatTo: 0, tiltY: 0, tiltP: 0, tiltYTo: 0, tiltPTo: 0 };
  const qT = new Q(), qS = new Q(), qA = new Q(), qB = new Q(), m4 = new THREE.Matrix4(), rv = new V3(), ax = new V3();
  const bursts = Array.from({ length: BURSTS }, () => ({ age: BURST_S, v: new THREE.Vector4(0, 0, 0, 4) }));
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const uniforms = { uTime: { value: 0 }, uStarR: { value: 0.001 }, uHalf: { value: new THREE.Vector2(10, 10) }, uRot: { value: new THREE.Matrix3() }, uSky: { value: new THREE.Matrix3() }, uBurst: { value: bursts.map((b) => b.v) } };
  const traceMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: TRACE, uniforms, defines: { STEPS: phone ? 120 : 170, BURSTS }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const traceScene = new THREE.Scene(); traceScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), traceMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let rtW = 256, rtH = 256, quality = 1, slow = 0;
  const sizeRt = () => {
    // with the glyphs off the trace is what the visitor sees: draw it finer, and the stars as points
    const fine = rawRes(1.6), w = Math.round(rtW * quality * fine), h = Math.round(rtH * quality * fine); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    // a star is about one glyph cell wide (mech3d's cell width, as an angle), and never under 1.3 texels
    uniforms.uStarR.value = Math.max(fine > 1 ? 1.5 : (view.W < 600 ? 3.6 : 4.4) * 0.8, (1.3 * view.W) / w) / view.ppr / CAM_D;
  };
  onGlyphsResize(() => { quality = 1; slow = 0; sizeRt(); });   // a step-down earned by the finer plain render must not outlive it

  const mech = createMechanism(host, ({ group, scene }) => {
    scene.environmentIntensity = 0;
    scene.children.forEach((o) => { if (o.isLight) o.intensity = 0; });          // the picture carries its own light
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tMap, vUv); }",
      uniforms: { tMap: { value: rt.texture } }, blending: THREE.NoBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    group.add(quad);
  }, {
    warm: [[traceScene, ortho, rt]],                                   // its trace shader compiles before the first frame, off the main thread
    stars: false,                              // the sky is traced here, through the lens
    onSpin: () => {},                          // the trackball below turns the traced system; the quad itself never turns
    onResize: ({ W, H, camera }) => {
      // the picture fills the head: the quad covers the camera's whole view and the trace gets the head's shape.
      // The hole sits in the middle; the disc is SPAN of the shorter side across (it may run behind the text, which has a scrim)
      const d = 10, hh = d * Math.tan((camera.fov * Math.PI) / 360);
      camera.clearViewOffset(); camera.position.set(0, 0, d); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
      quad.scale.set(hh * camera.aspect * 1.004, hh * 1.004, 1);
      view.W = W; view.H = H; view.ball = (SPAN * Math.min(W, H)) / 2; view.ppr = view.ball / R_OUT;
      uniforms.uHalf.value.set(W / 2 / view.ppr, H / 2 / view.ppr);
      // about two texels per glyph cell is all the glyph pass can show
      const s = Math.min(W < 600 ? 0.66 : 0.52, 740 / Math.max(W, H));
      rtW = Math.max(96, W * s); rtH = Math.max(96, H * s);
      sizeRt();
    },
  });
  if (!mech) { rt.dispose(); traceMat.dispose(); return null; }

  /** Turn the system by the rotation vector w (rad, eye frame); the sky follows at SKY_K of it. */
  function turn(w) {
    const a = w.length(); if (a < 1e-7) return;
    ax.copy(w).multiplyScalar(1 / a);
    view.user.premultiply(qA.setFromAxisAngle(ax, a)).normalize();
    view.sky.premultiply(qA.setFromAxisAngle(ax, a * SKY_K)).normalize();
  }

  mech.onFrame((t, dt) => {
    // drop the trace resolution if frames run long (weak GPUs); never below about one texel per cell
    if (!REDUCE && quality > 0.5) { slow = lagging(dt) ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { quality = Math.max(0.5, quality * 0.8); slow = 0; sizeRt(); } }
    tilt = approach(tilt, crank, dt, 5);
    uniforms.uTime.value = 40 + t;
    if (!REDUCE) {
      if (!drag || !drag.moved) {
        // released: coast on the last angular velocity, then, left alone for a while, ease back to the home pose
        if (view.spin.lengthSq() > 1e-5) { turn(rv.copy(view.spin).multiplyScalar(dt)); view.spin.multiplyScalar(Math.exp(-dt * COAST)); }
        view.idle += dt;
        if (view.idle > HOLD_S) view.user.slerp(IDENT, 1 - Math.exp(-dt * HOME_RATE));
      }
      view.sky.premultiply(qA.setFromAxisAngle(AY, SKY_DRIFT * dt));
      view.tiltY = approach(view.tiltY, view.tiltYTo, dt, 6); view.tiltP = approach(view.tiltP, view.tiltPTo, dt, 6);
    }
    // scroll tips the view toward looking down on the disc (with a slow breath); a tilted phone turns it too
    const tip = tilt * INCL_SCROLL + 0.012 * Math.sin(t * 0.21);
    qB.setFromAxisAngle(AX, tip + view.tiltP).premultiply(qA.setFromAxisAngle(AY, view.tiltY));
    qT.copy(qB).multiply(view.user).multiply(qHome);
    view.flat = approach(view.flat, view.flatTo, dt, 2.2);
    const e = view.flat * view.flat * (3 - 2 * view.flat);
    if (e > 0) qT.slerp(qFlat, e);
    uniforms.uRot.value.setFromMatrix4(m4.makeRotationFromQuaternion(qA.copy(qT).invert()));
    qS.copy(IDENT).slerp(qB, SKY_K).multiply(view.sky);
    uniforms.uSky.value.setFromMatrix4(m4.makeRotationFromQuaternion(qS.invert()));
    for (const b of bursts) {
      if (b.age >= BURST_S) { b.v.z = 0; continue; }
      b.age += dt; b.v.y = b.age;
      b.v.z = Math.min(1, b.age / 0.3) * Math.exp(-b.age / 2.4) * Math.min(1, (BURST_S - b.age) / 1.5);   // flash up, cool, fade out
    }
    const r = mech.renderer, prev = r.getRenderTarget();
    r.setRenderTarget(rt); r.render(traceScene, ortho); r.setRenderTarget(prev);
  });

  /* a tap (or a click without a drag) throws plasma in where it lands: the straight line of sight through that
     point is cut with the disc's plane (the bending of light and the warp are ignored; near edge-on the depth is limited). */
  const o3 = new V3(), d3 = new V3();
  function burstAt(px, py) {
    const m = uniforms.uRot.value;
    o3.set((px - view.W / 2) / view.ppr, (view.H / 2 - py) / view.ppr, 0).applyMatrix3(m);
    d3.set(0, 0, -1).applyMatrix3(m);
    const dy = Math.sign(d3.y || -1) * Math.max(0.3, Math.abs(d3.y));
    o3.addScaledVector(d3, -o3.y / dy);
    const b = bursts.reduce((a, c) => (c.age > a.age ? c : a));                                       // reuse the oldest
    b.age = 0; b.v.set(Math.atan2(o3.z, o3.x), 0, 0, Math.max(3.7, Math.min(6.4, Math.hypot(o3.x, o3.z))));
  }
  /* the trackball. In the middle the ball rolls under the pointer (axis ⟂ the drag, in the picture plane); toward
     and past the rim the drag's part along the rim twists the system about the line of sight instead. On touch only
     the sideways part of a swipe counts, so vertical swipes still scroll the page (mech3d sets touch-action: pan-y). */
  let drag = null;
  const onDown = (e) => {
    drag = e.target.closest && e.target.closest("a, button, input, textarea, label, .spec-label") ? null
      : { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), t0: performance.now(), id: e.pointerId, moved: false };
  };
  const onMove = (e) => {
    const d = drag; if (!d || REDUCE || e.pointerId !== d.id) return;
    if (!d.moved) { if (Math.abs(e.clientX - d.x0) + Math.abs(e.clientY - d.y0) <= 4) return; d.moved = true; d.x = e.clientX; d.y = e.clientY; }
    const dx = e.clientX - d.x, dy = e.pointerType === "touch" ? 0 : e.clientY - d.y, now = performance.now(), dts = Math.max(8, now - d.t) / 1000;
    const r = host.getBoundingClientRect(), px = e.clientX - r.left - view.W / 2, py = e.clientY - r.top - view.H / 2, pl = Math.hypot(px, py) || 1;
    let w = Math.max(0, Math.min(1, (pl / view.ball - 0.75) / 0.5)); w = w * w * (3 - 2 * w);
    const g = (TURN / view.ball) * (1 - w);
    rv.set(dy * g, dx * g, (w * (dx * py - dy * px)) / (pl * pl));
    turn(rv);
    view.spin.lerp(rv.multiplyScalar(1 / dts), 0.5).clampLength(0, 7);
    view.idle = 0; d.x = e.clientX; d.y = e.clientY; d.t = now;
  };
  const onUp = (e) => {
    const d = drag; if (!d || e.pointerId !== d.id) return;
    drag = null;
    if (d.moved) { if (e.type === "pointercancel" || performance.now() - d.t > 90) view.spin.set(0, 0, 0); return; }   // held still before letting go: no coasting
    if (REDUCE || e.type === "pointercancel" || performance.now() - d.t0 > 450) return;
    const r = host.getBoundingClientRect(); burstAt(e.clientX - r.left, e.clientY - r.top);
  };
  host.addEventListener("pointerdown", onDown);
  addEventListener("pointermove", onMove, { passive: true }); addEventListener("pointerup", onUp); addEventListener("pointercancel", onUp);
  // phone: tilting it turns the system (touch has no vertical drag, so the tilt is what tips the disc); lying flat
  // (screen up, within about 12° of level) it looks straight down the axis. mech3d asks iOS for the permission
  const onOrient = (e) => {
    if (e.beta == null || e.gamma == null) return;
    const off = Math.max(Math.abs(e.beta), Math.abs(e.gamma));
    view.flatTo = Math.max(0, Math.min(1, (24 - off) / 12));
    view.tiltYTo = Math.max(-1, Math.min(1, e.gamma / 35)) * 0.6;
    view.tiltPTo = Math.max(-1, Math.min(1, (e.beta - 45) / 35)) * 0.6;
  };
  const tiltable = matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window && !REDUCE;
  if (tiltable) addEventListener("deviceorientation", onOrient, { passive: true });

  return {
    setCrank(v) { crank = v; },
    dispose: () => {
      removeEventListener("pointermove", onMove); removeEventListener("pointerup", onUp); removeEventListener("pointercancel", onUp);
      if (tiltable) removeEventListener("deviceorientation", onOrient);
      mech.dispose(); rt.dispose(); traceMat.dispose();
    },
  };
}
