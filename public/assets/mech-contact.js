/* ==========================================================================
   Plate Η (contact) — a young pulsar in its wind nebula, after the Crab.
   The picture is a volume: for every texel a ray is marched through glowing,
   optically thin gas (synchrotron light adds up along the line of sight), in
   a small off-screen target that a quad in the mech3d scene shows, as the
   black hole does (engine3d.js). The visitor's drag, swipe or tilt orbits the
   camera of that march, so the nebula is a real solid seen from any side.

   What is in the volume, in the star's frame (y = spin axis):
   - the neutron star, a point of blue-white light;
   - an oblique rotator: the magnetic axis leans ALPHA from the spin axis and
     turns with the star. Closed dipole field lines r = L sin²θ wrap it, swept
     back with distance (the pattern is drawn at the retarded phase
     φ − Ω r / c, so it trails as light takes time to cross it);
   - two lighthouse beams out of the magnetic poles, gaussian across and
     falling with distance; with the same light-travel delay each beam is the
     Archimedean spiral a sweeping beam really traces;
   - an equatorial torus beyond the wind's termination shock, with wisps that
     ripple outward and the one-armed spiral of the striped wind (Coroniti,
     ApJ 349, 1990) locked to the beam: one pulse per turn at each radius;
   - polar jets along the spin axis, kinked, with knots running outward;
   - torus and jets are Doppler-boosted: gas flowing at β toward the eye is
     brighter by δ² with δ = 1 / (γ (1 − β·n)), as in the Chandra pictures of
     the Crab (Weisskopf et al., ApJ 536, 2000), where the near side of the
     torus and the approaching jet outshine the far ones;
   - a shell of thermal filaments (red-orange, with teal knots) around a faint
     blue synchrotron haze.

   The letter drives it: every field that passes (`letter:field`) sends a
   shock out through the nebula and spins the star up for good; `letter:sent`
   (see contact.astro) is a giant flare. A tap or a shake of the phone is a
   glitch: a sudden spin-up that relaxes, as real pulsars do. A small readout
   counts the fields that pass.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, rawRes, onGlyphsResize, lagging } from "./mech3d.js";
import { fitTo, approach } from "./specimen.js";

const host = document.querySelector("[data-crank]");
const form = document.getElementById("contact-form");

const VIEW = 3.6, R_MAX = 3.45;            // half-width of the quad and radius of the marched sphere (scene units)
const C_LIGHT = 2.6;                       // scene units per second: sets how far the beams and the wind trail
const ALPHA = 0.87;                        // magnetic inclination (rad)
const OMEGA0 = 0.9, WAVE_SPEED = 2.4;      // idle spin (rad/s); speed of a shock through the nebula

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const MARCH = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform mat3 uInv;                       // world → star frame
  uniform float uTime, uPhase, uOmega, uGain, uFlare;
  uniform vec4 uWave, uWaveA;              // radius and strength of up to four shocks
  const float VIEW = ${VIEW.toFixed(2)}, RMAX = ${R_MAX.toFixed(2)}, CL = ${C_LIGHT.toFixed(2)}, D = 14., TAU = 6.28318530718;
  const float INNER = 1.35;
  const float SA = ${Math.sin(ALPHA).toFixed(4)}, CA = ${Math.cos(ALPHA).toFixed(4)};

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float ridge(float v) { return 1. - abs(2. * v - 1.); }

  // light emitted at p toward the eye (n: unit vector from p to the eye)
  vec3 emit(vec3 P, vec3 n) {
    vec3 p = P / INNER;                                           // the star's own system, drawn INNER times its modelled size
    float r = length(p), rho = length(p.xz), ay = abs(p.y), sy = p.y < 0. ? -1. : 1.;
    vec3 pn = p / max(r, 1e-3), col = vec3(0.);
    float ph = uPhase - uOmega * r / CL;                          // retarded rotation phase
    vec3 m = vec3(SA * cos(ph), CA, SA * sin(ph));                // magnetic axis as this point sees it
    float cm = dot(pn, m);

    // beams: gaussian in angle from the magnetic axis (a bright core in a wide sheath), falling with distance
    float a2 = 2. * (1. - abs(cm));
    float beam = (2.1 * exp(-a2 / 0.011) + 0.16 * exp(-a2 / 0.06)) * smoothstep(0.08, 0.3, r) / (1. + 0.3 * r * r);
    col += mix(vec3(0.05, 0.62, 1.0), vec3(0.6, 1.0, 1.0), exp(-a2 / 0.006)) * beam * uGain;

    // closed dipole field lines, r = L sin²θ about m, on a few shells and meridians
    if (r < 1.25) {
      vec3 e1 = normalize(cross(m, vec3(0., 1., 0.))), e2 = cross(m, e1);
      float s2 = max(1. - cm * cm, 1e-3), L = r / s2;
      float pm = atan(dot(p, e2), dot(p, e1));
      float mer = pow(0.5 + 0.5 * cos(5. * pm), 3.);
      float sh = pow(0.5 + 0.5 * cos(TAU * 1.5 * log2(L)), 3.);
      float mag = (mer * sh * 0.8 + sh * 0.015) * smoothstep(1.2, 1.02, L) * smoothstep(0.1, 0.28, r) / (0.2 + 1.5 * r * r);
      col += mix(vec3(1.0, 0.25, 0.8), vec3(0.45, 0.25, 1.0), smoothstep(0.3, 1.2, r)) * mag * (0.8 + 0.2 * uGain);
    }

    // equatorial torus past the termination shock: wisps running out, the striped wind's spiral
    float hgt = 0.03 + 0.045 * rho;
    float tor = exp(-p.y * p.y / (hgt * hgt)) * smoothstep(0.95, 1.12, rho) * exp(-max(rho - 1.12, 0.) / 1.1) * (1. - smoothstep(2.0, 2.5, rho));
    if (tor > 0.004) {
      float lump = vn(vec3(p.xz * 1.5, uTime * 0.06) + 3.);
      float wisp = pow(0.5 + 0.5 * sin(11. * pow(rho, 0.8) - uTime * 2.0 + 4. * lump), 6.);
      float stripe = 0.5 + 0.5 * cos(atan(p.z, p.x) - ph);
      vec3 vr = vec3(p.x, 0., p.z) / max(rho, 1e-3);
      float dop = 1. / (1.1547 * (1. - 0.5 * dot(vr, n)));        // β = 0.5
      float I = tor * (0.03 + 2.2 * wisp) * (0.5 + 1.0 * stripe * stripe) * dop * dop * (0.6 + 0.8 * lump);
      col += mix(vec3(0.7, 0.9, 1.0), vec3(0.08, 0.25, 1.0), smoothstep(1.05, 2.2, rho)) * I * 0.8;
    }

    // polar jets: narrow, kinked further out, knots moving outward, ending in a plume
    float kph = 2.6 * ay - uTime * 1.3;
    vec2 jc = 0.022 * ay * ay * vec2(cos(kph), sy * sin(kph));
    float jw = 0.045 + 0.04 * ay, jd = length(p.xz - jc);
    float jet = exp(-jd * jd / (jw * jw)) * smoothstep(0.1, 0.4, ay) * (1. - smoothstep(1.5, 2.3, ay)) / (0.55 + 0.5 * ay);
    float plume = 0.3 * exp(-(ay - 1.95) * (ay - 1.95) / 0.07 - jd * jd / 0.12) * (0.5 + vn(p * 2.3 + uTime * 0.1));
    if (jet + plume > 0.003) {
      float knots = 0.5 + 1.0 * pow(0.5 + 0.5 * sin(5.5 * ay - uTime * 3.), 2.);
      float dj = 1. / (1.1198 * (1. - 0.45 * sy * n.y));          // β = 0.45 along the axis
      col += mix(vec3(0.7, 0.75, 1.0), vec3(0.5, 0.2, 1.0), smoothstep(0.2, 1.6, ay)) * (jet * knots * 1.0 + plume) * dj * dj;
    }

    // thermal filaments in a prolate shell, over a faint synchrotron haze
    vec3 q = P * vec3(1., 0.86, 1.); float rq = length(q);
    float rs = rq - 2.8 + 0.45 * vn(P * 0.9 + 90.);                  // a thin, dented shell: sheets of the noise cut it in a web of lines
    float shell = exp(-rs * rs / 0.03);
    if (shell > 0.02) {
      vec3 w = P * 1.05 + 0.7 * vec3(vn(P * 0.8 + 11.), vn(P * 0.8 + 23.), vn(P * 0.8 + 37.)) + uTime * 0.008;
      float f1 = ridge(vn(w)), f2 = ridge(vn(w * 1.13 + 41.)), f3 = ridge(vn(w * 2.6 + 7.));
      float gaps = smoothstep(0.3, 0.62, vn(P * 0.55 + 71.));           // the shell is broken: whole sides are bare
      float fil = (smoothstep(0.82, 0.98, f1) + 0.7 * smoothstep(0.84, 0.98, f2) + 0.5 * smoothstep(0.85, 0.98, f3) * smoothstep(0.5, 0.9, f1)) * (0.05 + gaps);
      float tint = vn(P * 0.75 + 50.);
      vec3 fc = mix(vec3(1.0, 0.3, 0.1), vec3(1.0, 0.22, 0.42), smoothstep(0.3, 0.5, tint));
      fc = mix(fc, vec3(0.15, 0.95, 0.62), smoothstep(0.56, 0.7, tint));
      col += fc * fil * shell * 0.14;
    }
    col += vec3(0.1, 0.2, 0.55) * exp(-rq * rq / 2.4) * 0.018;

    // shocks from the letter: a shell that lights whatever it crosses
    float R = length(P);
    vec4 dw = (vec4(R) - uWave) / 0.17, wv = uWaveA * exp(-dw * dw);
    float ws = wv.x + wv.y + wv.z + wv.w;
    col = col * (1. + 1.5 * min(ws, 1.6)) + vec3(0.3, 0.75, 1.0) * min(ws, 1.6) * 0.035;
    return col * (1. - smoothstep(RMAX * 0.86, RMAX, R));
  }

  void main() {
    vec2 p = vUv * 2. - 1.;
    vec3 ro = uInv * vec3(0., 0., D), rd = uInv * normalize(vec3(p * VIEW, -D));
    float b = dot(ro, rd), bm2 = dot(ro, ro) - b * b, disc = RMAX * RMAX - bm2;
    if (disc <= 0.) { gl_FragColor = vec4(0.); return; }
    float h = sqrt(disc), jit = h2(gl_FragCoord.xy);
    vec3 col = vec3(0.), n = -rd;
    // samples crowd toward the middle of the chord, where the star, jets and field lines are fine
    for (int i = 0; i < STEPS; i++) {
      float s = (float(i) + jit) / float(STEPS) * 2. - 1.;
      float t = -b + h * (0.6 * s + 0.4 * s * s * s);
      col += emit(ro + rd * t, n) * h * (0.6 + 1.2 * s * s) * (2. / float(STEPS));
    }
    // exposure that keeps the hue: the brightest channel is compressed toward 1, so faint gas lifts and nothing bleaches
    float m0 = max(col.r, max(col.g, col.b));
    col *= 1.6 * (1. - exp(-pow(m0, 1.25) * 3.0)) / max(m0, 1e-4);
    // the star: far under a cell, so it is drawn as the glare around a point
    col += vec3(0.8, 0.9, 1.0) * (0.016 / (bm2 + 0.006) + 0.05 * exp(-bm2 / 0.1)) * (1. + 2.5 * uFlare)
         + vec3(0.5, 0.8, 1.0) * uFlare * 0.35 * exp(-bm2 / (0.15 + 0.6 * uFlare));
    // four faint diffraction spikes, as a telescope draws any point this bright
    vec2 sp = abs(p);
    col += vec3(0.75, 0.88, 1.0) * (exp(-sp.y * 38. - sp.x * 6.) + exp(-sp.x * 38. - sp.y * 6.)) * (0.9 + 1.5 * uFlare);
    float mx = max(col.r, max(col.g, col.b)), a = smoothstep(0.06, 0.3, mx);
    gl_FragColor = vec4(col * a, a);                              // premultiplied, as mech3d's glyph pass expects
  }
`;

if (host) {
  const phone = innerWidth < 600, coarse = matchMedia("(pointer: coarse)").matches;
  let quad, fitPts = [], yaw = 0, pitch = 0, portrait = false, dirty = true, fitK = 0.9;
  let speed = OMEGA0, omega = OMEGA0, glitch = 0, phase = 0.35, pulse = 0, flare = 0, slot = 0;
  const waves = [-9, -9, -9, -9], amps = [0, 0, 0, 0];
  const read = document.createElement("span"); read.className = "crank-read"; read.textContent = "0 / 4"; host.append(read);

  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const uniforms = {
    uInv: { value: new THREE.Matrix3() }, uTime: { value: 20 }, uPhase: { value: phase }, uOmega: { value: omega }, uGain: { value: 1 }, uFlare: { value: 0 },
    uWave: { value: new THREE.Vector4(-9, -9, -9, -9) }, uWaveA: { value: new THREE.Vector4() },
  };
  const marchMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MARCH, uniforms, defines: { STEPS: phone ? 44 : 64 }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const marchScene = new THREE.Scene(); marchScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), marchMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let base = 256, quality = 1, slow = 0;
  const sizeRt = () => { const n = Math.round(base * quality * rawRes(1.5)); if (rt.width !== n) { rt.setSize(n, n); dirty = true; } };   // finer with the glyphs off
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
    warm: [[marchScene, ortho, rt]],                                   // its trace shader compiles before the first frame, off the main thread
    onSpin: (y, p) => { if (y !== yaw || p !== pitch) dirty = true; yaw = y; pitch = p; },   // the march orbits its own camera
    onResize: ({ W, H, camera }) => {
      portrait = W < 700 || W / H < 1.15;
      // wide head: the nebula at about two-thirds of the height (fitTo); phone plate: the whole nebula across the width,
      // or, if the plate is tall, larger with the jets up the long side
      const k = W / H < 0.8 ? 0.64 : portrait ? 0.86 : 0.9;
      fitK = k; fitPts = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; fitPts.push(new THREE.Vector3(Math.cos(a) * k, Math.sin(a) * k, 0)); }
      fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0, 1), margin: 0.98 });
      base = Math.min(W < 600 ? 300 : 432, Math.max(208, Math.round(Math.min(W, H) * (portrait ? 0.9 : 0.6))));
      sizeRt(); dirty = true;
    },
  });

  if (!mech) { rt.dispose(); marchMat.dispose(); }
  else {
    const shock = (amp) => { waves[slot] = 0.05; amps[slot] = amp; slot = (slot + 1) % 4; dirty = true; };
    const passed = new Set();
    if (form) {
      form.addEventListener("letter:field", (e) => {
        if (!e.detail || !e.detail.ok || passed.has(e.detail.name)) return;
        passed.add(e.detail.name); read.textContent = `${passed.size} / 4`; pulse = 1; speed += 0.45; shock(1); dirty = true;
      });
      form.addEventListener("letter:sent", () => { read.classList.add("is-sent"); read.textContent = "Sent"; pulse = 2.2; flare = 1; speed += 1.5; shock(1.8); dirty = true; });
    }
    // a glitch: the crust slips, the star spins up at once and relaxes (tap the plate, or shake the phone)
    let lastGlitch = 0;
    const doGlitch = () => {
      const now = performance.now(); if (REDUCE || now - lastGlitch < 450) return;
      lastGlitch = now; glitch = Math.min(3, glitch + 1.6); pulse = Math.max(pulse, 0.6); shock(0.75);
      if (coarse && navigator.vibrate) { try { navigator.vibrate(14); } catch (err) { /* ignore */ } }
    };
    let down = null, motionOn = false;
    host.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
    host.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("a, button, input, textarea, label")) return;
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) doGlitch();
      if (coarse && !motionOn && !REDUCE && "DeviceMotionEvent" in window) {
        motionOn = true;
        const onShake = (ev) => { const a = ev.acceleration; if (a && Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 14) doGlitch(); };
        const listen = () => addEventListener("devicemotion", onShake, { passive: true });
        if (typeof DeviceMotionEvent.requestPermission === "function") DeviceMotionEvent.requestPermission().then((s) => { if (s === "granted") listen(); }, () => {});
        else listen();
      }
    });

    const m4 = new THREE.Matrix4(), tiltM = new THREE.Matrix4(), eul = new THREE.Euler(), below = new THREE.Vector3();
    mech.onFrame((t, dt) => {
      if (!REDUCE) {
        // drop the march resolution if frames run long (weak GPUs); never below about one texel per cell
        if (quality > 0.55) { slow = lagging(dt) ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { quality = Math.max(0.55, quality * 0.8); slow = 0; sizeRt(); } }
        glitch *= Math.exp(-dt * 0.9);
        omega = approach(omega, speed + glitch, dt, 3);
        phase += dt * omega;
        pulse = Math.max(0, pulse - dt * 1.4); flare = Math.max(0, flare - dt * 0.55);
        for (let i = 0; i < 4; i++) if (amps[i] > 0) { waves[i] += dt * WAVE_SPEED; if (waves[i] > R_MAX + 0.6) amps[i] = 0; }
      }
      const charge = passed.size / 4;                                 // what the letter has given the star so far
      uniforms.uTime.value = 20 + t; uniforms.uPhase.value = phase; uniforms.uOmega.value = omega;
      uniforms.uGain.value = 1 + 0.35 * charge + 0.9 * Math.min(1.6, pulse) + (REDUCE && read.classList.contains("is-sent") ? 0.8 : 0);
      uniforms.uFlare.value = REDUCE && read.classList.contains("is-sent") ? 0.5 : flare;
      uniforms.uWave.value.fromArray(waves);
      uniforms.uWaveA.value.set(...amps.map((a, i) => (REDUCE ? 0 : a * Math.min(1, 1.25 - waves[i] / R_MAX))));
      // the star's pose: spin axis leaning a little and tipped toward the eye, so the torus opens into an ellipse;
      // then the visitor's turn, and a slow sway so no side stays hidden
      tiltM.makeRotationFromEuler(eul.set(0.5, 0, portrait ? -0.14 : -0.32, "ZXY"));
      m4.makeRotationFromEuler(eul.set(pitch, yaw + (REDUCE ? 0 : 0.22 * Math.sin(t * 0.13)), 0, "XYZ")).multiply(tiltM);
      uniforms.uInv.value.setFromMatrix4(m4).transpose();
      if (!REDUCE || dirty) {                                         // reduced motion: one still frame, redrawn only when something changes
        const r = mech.renderer, prev = r.getRenderTarget();
        r.setRenderTarget(rt); r.render(marchScene, ortho); r.setRenderTarget(prev); dirty = false;
      }
      // the readout sits just over the nebula, clear of its light (the head runs on below the fold, so not under it)
      const [px, py] = mech.project(below.set(0, fitK * 1.03, 0).applyMatrix4(mech.group.matrixWorld));
      read.style.transform = `translate3d(${px.toFixed(1)}px, ${Math.max(14, py).toFixed(1)}px, 0) translate(-50%, -100%)`;
    });
  }
}
