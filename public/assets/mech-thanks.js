/* ==========================================================================
   Thanks plate — a core-collapse supernova and the remnant it leaves.
   The picture is a volume render: for every texel a ray is marched through
   the ejecta, summing emission and absorbing a little, so near filaments hide
   far ones and the whole thing turns as a solid object (drag, swipe or tilt
   orbits the camera; opts.onSpin). One timeline, played once in view:
     the progenitor (a blue supergiant, as Sanduleak −69 202 was) → its core
     gives way → a blinding flash → a blast wave races out → the ejecta follow
     in homologous expansion (every parcel keeps its place, r ∝ scale), their
     outer face broken into Rayleigh–Taylor fingers, cooling from white-hot to
     line emission: H-alpha red outside, [O III] teal inside, [S II] orange
     knots, blue synchrotron haze round the pulsar (the Crab) → light echoes
     sweep fixed dust sheets (apparent radius ∝ √t, as round SN 1987A) → the
     blast reaches the equatorial ring and its hot spots light one by one
     (SN 1987A's "string of pearls") → a slowly breathing nebula.
   The march runs in a small off-screen target (a few texels per glyph cell)
   shown on a quad in the mech3d scene. Tap or click the plate to set it off
   again. Reduced motion: the settled nebula, one still frame.
   Still at a chosen age for checking: /thanks?sn=1.2 (seconds after the flash).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, rawRes, onGlyphsResize, lagging } from "./mech3d.js";
import { fitTo } from "./specimen.js";

const host = document.querySelector("[data-home-gear]");

// lengths in units of the settled nebula's radius
const VIEW = 1.8;                 // half-width of the quad
const RING = 1.13;                // equatorial ring radius
const PRE_S = 1.7;                // the progenitor is on view this long before it goes
const SETTLED = 40;               // age (s) shown under reduced motion
const PITCH0 = 0.46, YAW_RATE = 0.045;

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const MARCH = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  varying vec2 vUv;
  uniform sampler3D tNoise;
  uniform float uAge, uTime, uYaw, uPitch, uFade;
  const float VIEW = ${VIEW.toFixed(3)}, RING = ${RING.toFixed(3)}, D = 9., TAU = 6.28318530718;
  const vec3 H_ALPHA = vec3(1.0, 0.13, 0.17), O_III = vec3(0.06, 0.86, 0.70), S_II = vec3(1.0, 0.50, 0.10);
  const vec3 SYNC = vec3(0.22, 0.45, 1.0), HOT = vec3(1.0, 0.86, 0.62);

  float h1(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // four independent value noises in one fetch (a 32³ random lattice, smooth-interpolated, tiling).
  // textureLod: on Direct3D an implicit-derivative lookup inside a loop can draw nothing
  vec4 nz(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return textureLod(tNoise, (i + f + 0.5) / 32., 0.); }
  // a thin sheet where the noise passes through one level
  float sheet(float n, float k) { float x = (n - 0.5) * k; return exp(-x * x); }

  // emission e and opacity k of the ejecta at q, in the settled nebula's own coordinates
  void ejecta(vec3 q, float heat, out vec3 e, out float k) {
    q *= vec3(1.0, 1.16, 1.07);                                   // not a ball: a little flattened, as the Crab is
    float r0 = length(q);
    vec4 n1 = nz(q * 1.5 + vec3(3.1, 7.7, 1.3));
    vec3 qw = q + (n1.xyz - 0.5) * 0.2;                          // turbulence bends everything
    float r = length(qw); vec3 d = qw / max(r, 1e-4);
    vec4 n2 = nz(d * 8.5 + 9.);                                   // by direction only: where the fingers stand
    vec4 n4 = nz(d * 4.6 + r * 0.7 + 4.);                         // fine in angle, long in radius: fibres along the flow
    vec4 n3 = nz(qw * 2.7 + 17.);                                 // the filament web
    // the contact surface: dense ejecta pushed into thin gas is Rayleigh–Taylor unstable and grows fingers
    float rs = 0.80 + 0.19 * pow(smoothstep(0.2, 0.9, n2.x), 1.5) + 0.06 * (n4.x - 0.5);
    float rel = r / rs;
    float inside = 1. - smoothstep(rs - 0.05, rs + 0.02, r);
    float shell = smoothstep(0.5, 0.74, rel) * inside, core = smoothstep(0.1, 0.28, r) * (1. - smoothstep(0.5, 0.74, rel));
    // a level set of one noise is a sheet; where two sheets cross is a filament
    float web = sheet(n3.x, 30.) * sheet(n3.y, 30.), web2 = sheet(n3.z, 30.) * sheet(n3.w, 30.);
    float fibre = sheet(n4.y, 29.) * sheet(n4.z, 29.);
    float rim = exp(-pow((r - rs + 0.045) / 0.05, 2.));           // gas piles up at the finger caps
    float dens = shell * (2.6 * web + 2.4 * fibre) * (1. + 1.6 * rim) + core * 2.2 * web2 + 0.012 * rim * inside;
    // stratified ejecta: hydrogen envelope outside (H-alpha), oxygen-rich core inside ([O III]), sulphur knots
    vec3 c = mix(O_III, H_ALPHA, smoothstep(0.5, 0.92, rel + (n1.w - 0.5) * 0.55));
    c = mix(c, S_II, 0.75 * smoothstep(0.58, 0.85, n2.y));
    c = mix(c, vec3(0.62, 0.42, 1.0), 0.5 * smoothstep(0.7, 0.9, n2.z) * (1. - smoothstep(0.5, 0.8, rel)));
    float breathe = 0.82 + 0.3 * sin(uTime * 0.55 + n1.w * 15.);  // patches brighten and dim in turn
    e = mix(c * breathe, HOT * 1.6, heat) * dens * (27. + 10. * heat);
    // the pulsar wind nebula: smooth blue synchrotron light filling the inside
    e += SYNC * 1.0 * exp(-r0 * r0 / 0.13) * (0.45 + n1.w) * (1. - heat);
    k = dens * 6. + 0.75 * inside;                                 // and dust, formed in the cooling ejecta, dims the far side
  }

  void main() {
    vec2 p = vUv * 2. - 1., P = p * VIEW;
    float rp = length(P), vig = 1. - smoothstep(0.8, 1.0, length(p));
    float a = uAge;
    // camera on a sphere round the star
    float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch);
    vec3 fwd = vec3(-sy * cp, -sp, -cy * cp), right = vec3(cy, 0., -sy), up = cross(right, fwd);
    vec3 ro = -fwd * D, rd = normalize(fwd * D + right * P.x + up * P.y);
    float bq = dot(ro, rd);
    vec3 near = ro - rd * bq;                                      // the ray's closest point to the centre
    float imp = length(near);
    vec3 col = vec3(0.); float T = 1.;

    if (a < 0.) {
      // the progenitor: a blue supergiant, shimmering; in its last third of a second the core gives way
      float pre = -a, sg = 0.075 * (1. + 0.07 * sin(uTime * 3.1)) * (0.25 + 0.75 * smoothstep(0.0, 0.34, pre));
      float lum = 0.55 + 0.45 * smoothstep(0.0, 0.3, pre);
      col = vec3(0.62, 0.78, 1.0) * lum * (3.2 * exp(-rp * rp / (sg * sg)) + 0.3 * exp(-rp * rp / (sg * sg * 10.)));
    } else {
      // homologous expansion: fast, then coasting to rest, then a slow creep
      float s = max(1e-3, (1. - exp(-a / 2.2)) * (1. + 0.035 * (1. - exp(-a / 30.))));
      float heat = exp(-a / 1.6);
      float Rb = s * 1.06, hq = bq * bq - (dot(ro, ro) - Rb * Rb);
      if (hq > 0.) {
        hq = sqrt(hq);
        float dt = 2. * hq / float(STEPS), t = -bq - hq + dt * h2(gl_FragCoord.xy), dq = dt / s;
        for (int i = 0; i < STEPS; i++) {
          vec3 e; float k;
          ejecta((ro + rd * t) / s, heat, e, k);
          col += T * e * dq; T *= exp(-k * dq);
          t += dt;
          if (T < 0.03) break;
        }
      }
      // the neutron star: a hard point and a small halo, pulsing faintly
      float star = (1. - heat) * (0.9 + 0.1 * sin(uTime * 7.));
      col += vec3(0.85, 0.93, 1.0) * star * (0.35 + 0.65 * T) * (3.4 * exp(-rp * rp / 0.0022) + 0.55 * exp(-rp * rp / 0.014));

      // the blast wave: a thin shell, so it shows as a limb-brightened circle running ahead of the ejecta
      float Rw = 1.75 * (1. - exp(-a / 1.7)), x = imp / max(Rw, 1e-3);
      if (x < 1.06) {
        float wr = 0.55 + 0.9 * nz(normalize(near + 1e-4) * 4.5 + 2.).x;
        float A = 1.7 * exp(-a * 0.6) * (1. - smoothstep(0.95, 1.5, Rw));
        col += vec3(0.58, 0.76, 1.0) * A * (0.05 * x * x * step(x, 1.) + wr * exp(-pow((x - 0.965) / 0.028, 2.)));
      }

      // the equatorial ring, shed by the star long before: lit faintly by the flash, then struck by the blast,
      // its knots flaring one after another
      if (abs(imp - RING * 0.5) < RING * 0.5 + 0.2) {
        float aHit = -1.7 * log(1. - RING / 1.75);
        for (int i = 0; i < 40; i++) {
          float fi = float(i), ang = (fi + 0.4 * h1(fi * 3.7)) / 40. * TAU;
          vec3 b = RING * (1. + 0.03 * (h1(fi) - 0.5)) * vec3(cos(ang), 0.05 * sin(ang * 2. + 1.), sin(ang));
          b = vec3(b.x, b.y * 0.96 - b.z * 0.26, b.z * 0.96 + b.y * 0.26);   // tipped a little out of the equator
          vec3 w = b - ro; float along = dot(w, rd); vec3 off = w - rd * along; float d2 = dot(off, off);
          float lit = 0.16 * (1. - exp(-a * 2.5)) + (0.3 + 0.9 * h1(fi * 9.1)) * smoothstep(0., 0.7, a - aHit - 2.6 * h1(fi * 5.3));
          lit *= 0.85 + 0.15 * sin(uTime * (0.6 + h1(fi * 2.2)) + fi);
          float behind = step(-bq, along) * step(imp, 1.0);                  // behind the nebula: dimmed by it
          col += mix(vec3(1.0, 0.24, 0.20), vec3(1.0, 0.60, 0.26), smoothstep(0.5, 1.2, lit)) * lit * mix(1., T, behind)
               * (1.7 * exp(-d2 / 0.0016) + 0.1 * exp(-d2 / 0.007));
        }
      }

      // light echoes: the flash crossing sheets of dust far off. The dust's pattern is fixed; the lit ring
      // sweeps over it, its apparent radius growing as √t, faster than the gas ever moves
      float dust = nz(vec3(P * 1.5, 2.5)).x, dust2 = nz(vec3(P * 2.3 + 5., 7.5)).y;
      float e1 = 0.9 * sqrt(a), e2 = 0.55 * sqrt(max(a - 0.25, 0.));
      col += vec3(0.72, 0.84, 1.0) * 0.8 * smoothstep(0.42, 0.8, dust) * exp(-pow((rp - e1) / (0.03 + 0.012 * e1), 2.)) * smoothstep(0.1, 0.4, e1) * (1. - smoothstep(1.0, 1.42, e1));
      col += vec3(0.86, 0.80, 1.0) * 0.6 * smoothstep(0.4, 0.78, dust2) * exp(-pow((rp - e2) / (0.028 + 0.012 * e2), 2.)) * smoothstep(0.15, 0.5, e2) * (1. - smoothstep(1.12, 1.42, e2));

      // the flash: for a moment the star outshines everything; diffraction spikes as through a telescope
      float F = exp(-a * 5.) * (1. - exp(-a * 45.));
      float fb = min(0.7, 0.26 + 0.8 * a);
      vec2 sp2 = abs(mat2(0.7071, -0.7071, 0.7071, 0.7071) * P);
      float spikes = exp(-min(sp2.x, sp2.y) * 42.) * exp(-max(sp2.x, sp2.y) * 2.4);
      col += vec3(1.0, 0.97, 0.92) * F * (24. / pow(1. + rp * rp / (fb * fb), 2.2) + 5. * spikes) + SYNC * F * 1.2 * exp(-rp / 0.45);
    }

    col *= vig * uFade;
    float m = max(col.r, max(col.g, col.b));
    float al = smoothstep(0.04, 0.18, m);
    gl_FragColor = vec4(col * al, al);                              // premultiplied, as mech3d's glyph pass expects
  }
`;

/** A tiling 32³ lattice of random bytes (four channels), from a fixed seed so every visit sees the same nebula. */
function noiseTexture(seed = 1987) {
  const N = 32, data = new Uint8Array(N * N * N * 4);
  let s = seed >>> 0;
  for (let i = 0; i < data.length; i++) {                           // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    data[i] = ((x ^ (x >>> 14)) >>> 0) & 255;
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

if (host) {
  const phone = innerWidth < 600;
  const still = parseFloat(new URLSearchParams(location.search).get("sn") ?? "");      // ?sn=<age>: a still, for checking
  const frozen = REDUCE || Number.isFinite(still);
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const noise = noiseTexture();
  const uniforms = { tNoise: { value: noise }, uAge: { value: -PRE_S }, uTime: { value: 0 }, uYaw: { value: 0 }, uPitch: { value: PITCH0 }, uFade: { value: 1 } };
  const marchMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MARCH, uniforms, defines: { STEPS: phone ? 36 : 64 }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const marchScene = new THREE.Scene(); marchScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), marchMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let base = 256, quality = 1, slow = 0, stillFrames = 0;
  const sizeRt = () => { const n = Math.round(base * quality * rawRes(1.5)); if (rt.width !== n) rt.setSize(n, n); stillFrames = 0; };   // finer with the glyphs off
  onGlyphsResize(() => { quality = 1; slow = 0; sizeRt(); });   // a step-down earned by the finer plain render must not outlive it
  const fitPts = [];
  let yaw = 0, pitch = 0;

  const mech = createMechanism(host, ({ group, scene }) => {
    scene.environmentIntensity = 0;
    scene.children.forEach((o) => { if (o.isLight) o.intensity = 0; });            // the picture carries its own light
    group.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tMap, vUv); }",
      uniforms: { tMap: { value: rt.texture } }, blending: THREE.NoBlending, depthWrite: false, side: THREE.DoubleSide,
    })));
    const k = (RING + 0.1) / VIEW;
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; fitPts.push(new THREE.Vector3(Math.cos(a) * k, Math.sin(a) * k, 0)); }
  }, {
    warm: [[marchScene, ortho, rt]],                                   // its trace shader compiles before the first frame, off the main thread
    grow: false,                                                     // the explosion is the entrance
    onSpin: (y, p) => { yaw = y; pitch = p; },                       // orbit the camera inside the march
    onResize: ({ W, H, camera }) => {
      fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0, 1), margin: 0.98 });
      // a few texels per glyph cell is all the glyph pass can show
      base = Math.min(W < 600 ? 320 : 480, Math.max(224, Math.round(Math.min(W, H) * 0.7)));
      sizeRt();
    },
  });

  if (!mech) { rt.dispose(); noise.dispose(); marchMat.dispose(); }
  else {
    let age = Number.isFinite(still) ? still : REDUCE ? SETTLED : -PRE_S;
    let started = frozen, fade = 1, replay = 0, clock = 0;
    const preloaded = () => !document.querySelector(".preloader:not(.done)") || window.__preloaded;

    // tap or click (not a drag, not a link): the nebula winks out, the star is back, and it goes again
    let down = null;
    const isUi = (el) => el && el.closest && el.closest("a, button, input, textarea, label, .spec-label");
    host.addEventListener("pointerdown", (e) => { down = isUi(e.target) ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; });
    host.addEventListener("pointerup", (e) => {
      const d = down; down = null;
      if (!d || frozen || replay > 0 || age < 1.2) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 450) return;
      replay = 0.45;
      if (e.pointerType === "touch" && navigator.vibrate) { try { navigator.vibrate([8, 1290, 70]); } catch (err) { /* ignore */ } }   // a thump at the flash
    });

    mech.onFrame((t, dt) => {
      if (frozen) { if (stillFrames > 3) return; stillFrames++; }     // one still: march it a few times (fonts, resize), then rest
      else {
        clock += dt;
        if (!started && preloaded()) started = true;
        if (replay > 0) {
          replay -= dt; fade = Math.max(0, replay / 0.45);
          if (replay <= 0) { age = -0.85; fade = 1; }
        } else if (started) age += dt;
        // drop the march resolution if frames run long (weak GPUs); never below about one texel per cell
        if (quality > 0.5) { slow = lagging(dt) ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { quality = Math.max(0.5, quality * 0.8); slow = 0; sizeRt(); } }
      }
      uniforms.uAge.value = age; uniforms.uFade.value = fade;
      uniforms.uTime.value = frozen ? 0 : clock;
      uniforms.uYaw.value = 0.5 + (frozen ? 0 : clock * YAW_RATE) - yaw;
      uniforms.uPitch.value = Math.max(-1.35, Math.min(1.35, PITCH0 + pitch));
      const r = mech.renderer, prev = r.getRenderTarget();
      r.setRenderTarget(rt); r.render(marchScene, ortho); r.setRenderTarget(prev);
    });
  }
}
