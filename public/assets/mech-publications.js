/* ==========================================================================
   Plate Δ (papers) — a constellation inside an emission nebula, one star per
   paper, drawn in coloured glyphs by mech3d.
   The picture is a volume render: for every texel a ray is marched through a
   3D medium of glowing gas and dark dust, emitting and absorbing as it goes
   (front-to-back emission-absorption, Kajiya & Von Herzen, SIGGRAPH 1984).
     · gas is filamentary fbm; it glows rose where hydrogen recombines (Hα),
       teal near the hot stars where oxygen is doubly ionised ([O III]), and
       violet where the two mix, like a narrow-band Hubble plate;
     · dust lanes and three pillars absorb the light behind them; the pillars
       point at the brightest star and their skins glow where its light
       evaporates them (Hester et al., AJ 111 (1996) 2349, the Eagle Nebula);
     · every star lights the gas round it by 1/r² and each hot star has blown
       a cavity (a Strömgren sphere) whose wall shines;
     · stars behind dust are dimmed and reddened (interstellar extinction).
   A preprint is a hot blue-white star with diffraction spikes; a paper in
   preparation is a faint amber protostar still in its cocoon. Thin dashed
   lines join them in bib order, as on a constellation chart.
   Dragging, swiping or tilting orbits the camera round the volume (onSpin),
   so it is a real 3D cloud from every side. Hovering a row, a key entry or a
   star flares that star; tapping a star pins the flare, opens its full label
   and sends a light echo out through the gas.
   Reads [data-pubdial-data], derived from the bib.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, lagging } from "./mech3d.js";
import { fitTo, pinLabels, linkRows, approach } from "./specimen.js";

const root = document.querySelector("[data-pubdial]");
const host = root && root.querySelector(".pd-dial");
const papers = (() => { try { return JSON.parse(root.querySelector("[data-pubdial-data]").textContent); } catch (e) { return []; } })();

const MAX_STARS = 14;                     // paper stars the shader lights; later ones would need a second plate
const CAM_D = 7;                          // camera distance from the nebula's centre, in nebula units (core radius ≈ 1)
const YAW0 = -0.22, PITCH0 = 0.1;         // resting view

// deterministic random numbers: the same nebula on every visit
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A 32³ lattice of random RGBA bytes; sampled with smoothed trilinear filtering it is four independent value-noise fields. */
function noiseTexture(seed) {
  const n = 32, data = new Uint8Array(n * n * n * 4), rnd = mulberry32(seed);
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(rnd() * 256);
  const tex = new THREE.Data3DTexture(data, n, n, n);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1; tex.needsUpdate = true;
  return tex;
}

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const MARCH = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  varying vec2 vUv;
  uniform sampler3D tNoise;
  uniform vec2 uHalf;                    // half-extent of the picture on the focal plane (nebula units)
  uniform vec3 uCam, uRight, uUp, uFwd;
  uniform float uTime, uIgnite, uLines;
  uniform vec4 uStar[NS];                // xyz position, w radiance
  uniform vec4 uKind[NS];                // rgb colour, w = 1 for a hot (ionising) star
  uniform vec4 uScr[NS];                 // xy on the focal plane, z depth along the view, w flare (1 = resting)
  uniform vec4 uField[NF];               // cluster stars: xy on the focal plane, z depth, w brightness
  uniform vec3 uPa[3], uPb[3];           // pillars: base and tip
  uniform vec4 uEcho;                    // light echo: xyz origin, w radius
  uniform vec3 uEchoCol;
  const float D = ${CAM_D.toFixed(1)};
  const vec3 ENV = vec3(0.6, 0.88, 0.74);                    // the cloud is an ellipsoid, widest across
  const float EB = 1.7;
  const vec3 ROSE = vec3(1.0, 0.13, 0.36), VIOLET = vec3(0.46, 0.22, 1.0), TEAL = vec3(0.06, 0.86, 0.74), EMBER = vec3(0.75, 0.07, 0.05);

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // value noise ×4 from the lattice; the smoothstep on the fraction removes trilinear creases
  vec4 N(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(tNoise, (i + f + 0.5) / 32., 0.); }   // explicit LOD: implicit derivatives inside a loop fail on Direct3D
  float seg(vec3 p, vec3 a, vec3 b, out float h) { vec3 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }

  // transmittance in front of depth z, from the four values the march recorded along the ray
  float tat(float z, float t0, float span, vec4 tq, float hit) {
    float fz = clamp((z - t0) / span, 0., 0.9999) * 4.;
    float ta = fz < 1. ? 1. : fz < 2. ? tq.x : fz < 3. ? tq.y : tq.z, tb = fz < 1. ? tq.x : fz < 2. ? tq.y : fz < 3. ? tq.z : tq.w;
    return hit > 0. ? mix(ta, tb, fract(fz)) : 1.;
  }
  void main() {
    vec2 pp = (vUv * 2. - 1.) * uHalf;
    vec3 ro = uCam, rd = normalize(uFwd * D + uRight * pp.x + uUp * pp.y);
    // march only inside the cloud's bounding ellipsoid
    vec3 eo = ro * ENV, ed = rd * ENV;
    float qa = dot(ed, ed), qb = dot(eo, ed), qc = dot(eo, eo) - EB * EB, disc = qb * qb - qa * qc;
    vec3 col = vec3(0.); float T = 1., t0 = 0., t1 = 0.; vec4 tq = vec4(1.);
    if (disc > 0.) {
      float sq = sqrt(disc); t0 = (-qb - sq) / qa; t1 = (-qb + sq) / qa;
      float dt = (t1 - t0) / float(STEPS), t = t0 + dt * h2(gl_FragCoord.xy);
      for (int i = 0; i < STEPS; i++) {
        vec3 p = ro + rd * t; t += dt;
        float e = length(p * ENV);
        // the medium: warped fbm, four fields at once (r gas, g dust, b ridges, a hue), stretched to fill 0..1
        vec3 q = p * 1.15 + vec3(uTime * 0.010, 3.7, uTime * 0.006);
        vec4 w = clamp((N(q * 0.6 + 11.3) - 0.5) * 2.2 + 0.5, 0., 1.);
        q += (w.xyz - 0.5) * 1.1;
        float env = 1. - smoothstep(0.2, 1.45, e * (0.85 + 0.45 * w.r));              // a ragged edge, not an ellipse
        vec4 f = 0.54 * N(q) + 0.29 * N(q * 2.07 + 5.1) + 0.17 * N(q * 4.3 + 9.7 + vec3(0., uTime * 0.02, 0.));
        f = clamp((f - 0.5) * 3.0 + 0.5, 0., 1.);
        float ridge = 1. - abs(2. * f.b - 1.);
        float gas = smoothstep(0.46, 0.74, f.r * (0.5 + 0.7 * env)) * smoothstep(0., 0.2, env) * (0.06 + 0.94 * ridge * ridge * ridge) * 2.7;
        float lane = 1. - abs(2. * w.g - 1.);
        float dust = smoothstep(0.05, 0.6, env) * pow(lane, 8.) * smoothstep(0.4, 0.64, w.a + 0.3 * f.g) * 3.2;

        // the molecular cloud: three pillars rising from a bank below, eroded by noise
        float md = 1e3, ph = 0., h;
        float d0 = seg(p, uPa[0], uPb[0], h) - mix(0.2, 0.07, h); if (d0 < md) { md = d0; ph = h; }
        d0 = seg(p, uPa[1], uPb[1], h) - mix(0.17, 0.06, h); if (d0 < md) { md = d0; ph = h; }
        d0 = seg(p, uPa[2], uPb[2], h) - mix(0.15, 0.05, h); if (d0 < md) { md = d0; ph = h; }
        md += (f.g - 0.5) * 0.1 + (f.b - 0.5) * 0.04;
        float clearing = smoothstep(0.0, 0.26, md);                                   // the pillars stand in a cavity the star has swept
        float bank = p.y + 1.2 + (w.a - 0.5) * 0.5 + (f.g - 0.5) * 0.25;
        if (bank < md) { md = bank; ph = 0.5; }
        float solid = smoothstep(0.05, -0.03, md) * smoothstep(EB, EB - 0.25, e);
        float skin = exp(-md * md / 0.003) * step(-0.05, md) * smoothstep(EB, EB - 0.3, e);   // the evaporating surface

        // starlight: 1/r² from every star; hot stars ionise and have blown cavities
        vec3 lit = vec3(0.); float ion = 0., cav = 1.;
        for (int k = 0; k < NS; k++) {
          vec3 dv = p - uStar[k].xyz; float r2 = dot(dv, dv), L = uStar[k].w;
          lit += uKind[k].rgb * L / (r2 + 0.06);
          ion += uKind[k].w * L / (r2 + 0.08);
          cav *= 1. - uKind[k].w * (1. - smoothstep(0.01, 0.07, r2 * (0.5 + f.r)));
        }
        gas *= cav * clearing; dust *= cav * clearing;
        float x = smoothstep(0.35, 3.6, ion);
        vec3 em = mix(ROSE, VIOLET, smoothstep(0.42, 0.6, f.a + 0.25 * x));
        em = mix(em, TEAL, clamp(x * 1.05 + (w.a - 0.5) * 0.5, 0., 1.) * 0.92);
        em = mix(em, EMBER, smoothstep(0.75, 1.3, e) * 0.7);
        vec3 E = (gas + 0.1 * env * env * cav) * em * (0.6 + 0.09 * min(ion, 6.)) * (0.35 + 0.65 * uIgnite);
        E += (gas * 0.5 + dust * 0.35) * min(lit, vec3(7.)) * 0.016;                                  // reflection: dust scatters the starlight
        E += skin * (0.12 + 0.88 * ph * ph) * (mix(vec3(1.0, 0.5, 0.28), TEAL, 0.35 * x) * (0.5 + 0.45 * min(ion, 6.)) + lit * 0.08) * 6. * uIgnite;
        float sh = (length(p - uEcho.xyz) - uEcho.w) / 0.085;
        E += (gas + dust * 0.4 + skin * 0.6 + 0.04 * env) * uEchoCol * exp(-sh * sh) * 4.;   // a light echo passing through
        float sigma = dust * 8. + solid * 46. + gas * 0.3;
        float a = 1. - exp(-sigma * dt);
        col += T * E * dt * 1.7 * (1. - 0.5 * a);
        T *= 1. - a;
        tq = mix(vec4(T), tq, step(vec4(0.2501, 0.5001, 0.7501, 1.0001), vec4((float(i) + 1.) / float(STEPS))));
        if (T < 0.015) break;
      }
    }
    col /= 1. + 0.9 * max(col.r, max(col.g, col.b));                               // a shoulder that keeps the gas's hue under the stars
    float span = max(t1 - t0, 1e-3);

    // the constellation figure: thin dashed lines between consecutive stars, dimmed by the dust
    vec3 fig = vec3(0.);
    for (int k = 0; k < NS - 1; k++) {
      vec2 a = uScr[k].xy, b = uScr[k + 1].xy, ba = b - a; float len = length(ba);
      float hh = clamp(dot(pp - a, ba) / (len * len), 0., 1.), dl = length(pp - a - ba * hh);
      float s = hh * len, gap = smoothstep(0.1, 0.17, s) * smoothstep(0.1, 0.17, len - s);
      fig += vec3(0.5, 0.62, 0.95) * exp(-dl * dl / 0.0006) * gap * step(0.4, fract(s / 0.11)) * 0.55;
    }
    col += fig * uLines * (0.35 + 0.65 * T) * uIgnite;

    // the cluster: small stars inside the cloud, dimmed and reddened by the dust in front of them
    for (int k = 0; k < NF; k++) {
      vec2 dv = pp - uField[k].xy; float tk = tat(uField[k].z, t0, span, tq, disc);
      float hk = fract(float(k) * 0.618 + 0.13);
      vec3 sc = hk < 0.45 ? vec3(0.78, 0.86, 1.0) : hk < 0.75 ? vec3(1.0, 0.95, 0.82) : vec3(1.0, 0.72, 0.45);
      col += sc * vec3(pow(tk, 0.6), tk, pow(tk, 1.6)) * uField[k].w * exp(-dot(dv, dv) / 0.00034) * 2.2 * uIgnite;
    }

    // the papers: core, halo and diffraction spikes (a cross from the secondary-mirror vanes, as on Hubble)
    for (int k = 0; k < NS; k++) {
      vec2 dv = pp - uScr[k].xy; float tk = 0.38 + 0.62 * tat(uScr[k].z, t0, span, tq, disc);   // a paper is never lost behind the dust
      float hot = uKind[k].w, fl = uScr[k].w, L = uStar[k].w, sz = (0.62 + 0.38 * hot) * (0.75 + 0.25 * fl);
      float r2 = dot(dv, dv);
      float core = exp(-r2 / (0.0058 * sz * sz));
      float halo = 1. / pow(1. + r2 / (0.009 * sz * sz), 1.4);
      float len = (0.1 + 0.2 * hot) * fl;
      vec2 ad = abs(dv), dg = abs(vec2(dv.x + dv.y, dv.x - dv.y)) * 0.7071;
      float sp = exp(-ad.y * ad.y / 0.0005) * exp(-ad.x / len) + exp(-ad.x * ad.x / 0.0003) * exp(-ad.y / len);
      sp += 0.45 * hot * (exp(-dg.y * dg.y / 0.0004) * exp(-dg.x / (len * 0.42)) + exp(-dg.x * dg.x / 0.0004) * exp(-dg.y / (len * 0.42)));
      vec3 ext = vec3(pow(tk, 0.55), tk, pow(tk, 1.7));                               // extinction reddens
      col += ext * L * (uKind[k].rgb * (halo * 0.75 + sp * (0.5 + 0.9 * hot)) + vec3(1.0, 0.98, 0.95) * core * 3.2);
    }

    float m = max(col.r, max(col.g, col.b));
    float a = smoothstep(0.006, 0.075, m);
    // dark dust keeps a trace of alpha: too little to draw a glyph, enough that mech3d puts no sky star in front of it
    a = max(a, (1. - T) * 0.055);
    gl_FragColor = vec4(col * a, a);                                                  // premultiplied, as mech3d's glyph pass expects
  }
`;

if (host && papers.length) {
  const N = Math.min(papers.length, MAX_STARS);
  const phone = innerWidth < 600;
  const NF = phone ? 10 : 22;
  const rnd = mulberry32(20260713);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // the stars: an arc through the cloud in bib order, staggered in depth so the figure holds from every side
  const stars = papers.slice(0, N).map((p, i) => {
    const u = N === 1 ? 0.5 : i / (N - 1), pre = p.status === "preprint";
    const pos = V3(-0.92 + u * 1.9, Math.sin(u * Math.PI * 1.35 + 0.35) * 0.42 + 0.14 + (rnd() - 0.5) * 0.18, Math.cos(u * Math.PI * 2.1 + 0.6) * 0.42);
    return {
      id: p.id, pos, pre, flare: 1, lum: 0, phase: rnd() * 6.283,
      base: pre ? 1 : 0.42,
      colour: pre ? [0.66, 0.79, 1.0] : [1.0, 0.66, 0.34],                 // B-type blue-white · K-type amber
      label: { k: p.label.replace("·", " · "), v: pre ? "Preprint" : "In preparation" },
      scr: new THREE.Vector4(), px: [0, 0], slot: 0, dy: null,
    };
  });
  const hotStars = stars.filter((s) => s.pre);
  const lead = (hotStars.length ? hotStars : stars).reduce((a, b) => (Math.abs(b.pos.x) < Math.abs(a.pos.x) ? b : a)).pos;                  // the pillars point at the first hot star
  const pillars = [[-0.5, -1.6, 0.3, 0.7], [0.22, -1.65, -0.12, 0.58], [0.9, -1.6, 0.25, 0.45]].map(([x, y, z, reach]) => {
    const a = V3(lead.x + x, y, lead.z * 0.4 + z);
    return { a, b: a.clone().lerp(lead, reach) };
  });
  const field = Array.from({ length: NF }, (_, i) => {
    const near = i % 3 === 0 ? stars[Math.floor(rnd() * N)].pos : V3(0, 0, 0), s = i % 3 === 0 ? 0.42 : 1;
    return { pos: V3(near.x + (rnd() - 0.5) * 2.6 * s, near.y + (rnd() - 0.5) * 1.6 * s, near.z + (rnd() - 0.5) * 1.8 * s), b: 0.35 + rnd() * 0.65, scr: new THREE.Vector4() };
  });

  const uniforms = {
    tNoise: { value: noiseTexture(1987) }, uHalf: { value: new THREE.Vector2(1, 1) },
    uCam: { value: V3(0, 0, CAM_D) }, uRight: { value: V3(1, 0, 0) }, uUp: { value: V3(0, 1, 0) }, uFwd: { value: V3(0, 0, -1) },
    uTime: { value: 0 }, uIgnite: { value: 1 }, uLines: { value: 1 },
    uStar: { value: stars.map((s) => new THREE.Vector4(s.pos.x, s.pos.y, s.pos.z, s.base)) },
    uKind: { value: stars.map((s) => new THREE.Vector4(...s.colour, s.pre ? 1 : 0)) },
    uScr: { value: stars.map((s) => s.scr) }, uField: { value: field.map((f) => f.scr) },
    uPa: { value: pillars.map((p) => p.a) }, uPb: { value: pillars.map((p) => p.b) },
    uEcho: { value: new THREE.Vector4(0, 0, 0, -9) }, uEchoCol: { value: V3(0, 0, 0) },
  };
  const marchMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MARCH, uniforms, defines: { STEPS: phone ? 28 : 42, NS: N, NF }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const marchScene = new THREE.Scene(); marchScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), marchMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tMap, vUv); }",
    uniforms: { tMap: { value: rt.texture } }, blending: THREE.NoBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  }));
  quad.frustumCulled = false;

  const fitPts = [];
  let baseW = 256, baseH = 256, quality = 1, slow = 0, dirty = true;
  let unitsPerPx = 0.01, hostW = 1, hostH = 1, spinYaw = 0, spinPitch = 0;
  const sizeRt = () => { const w = Math.max(64, Math.round(baseW * quality)), h = Math.max(64, Math.round(baseH * quality)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); dirty = true; };

  const mech = createMechanism(host, ({ group, scene }) => {
    scene.environmentIntensity = 0;
    scene.children.forEach((o) => { if (o.isLight) o.intensity = 0; });     // the picture carries its own light
    // a stand-in part, so mech3d plays its glyph-front reveal while the picture itself stays put (it is added below)
    const seed = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial()); seed.visible = false; group.add(seed);
  }, {
    warm: [[marchScene, ortho, rt]],                                   // its trace shader compiles before the first frame, off the main thread
    stars: true,
    onSpin: (yaw, pitch) => { if (yaw !== spinYaw || pitch !== spinPitch) dirty = true; spinYaw = yaw; spinPitch = pitch; },
    onResize: ({ W, H, camera }) => {
      // a circle about the bright core is what fitTo frames: two-thirds of the height on a wide head, the full width on a phone
      const wide = W > 700 && W / H > 1.15, r = wide ? 1.12 : 1.95;
      fitPts.length = 0;
      for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; fitPts.push(V3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
      const d = fitTo(camera, fitPts, W, H, { dir: V3(0, 0, 1), margin: 0.86 });
      // the picture covers the whole panel, so wisps and spikes are never cut by an edge
      const hy = d * Math.tan((camera.fov * Math.PI) / 360) * 1.01, hx = hy * (W / H);
      quad.scale.set(hx, hy, 1); uniforms.uHalf.value.set(hx, hy);
      unitsPerPx = (2 * hy) / (1.01 * H); hostW = W; hostH = H;
      // about 1.6 texels per glyph cell across: the glyph pass cannot show more
      const cellPx = innerWidth < 600 ? 3.6 : 4.4;
      baseW = Math.min(640, Math.round((W / cellPx) * 1.6)); baseH = Math.max(64, Math.round(baseW * (H / W)));
      sizeRt();
    },
  });

  if (!mech) { rt.dispose(); marchMat.dispose(); }
  else {
    mech.group.add(quad);
    const coarse = matchMedia("(pointer: coarse)").matches;

    /* ---- which star is lit: a hovered row or key entry, a hovered star, or a tapped (pinned) star */
    const rowLit = linkRows(() => { dirty = true; });
    let hoverId = null, pinnedId = null, shownId = null, mirrored = null;
    const echo = { star: null, age: 9 };
    const mirror = (id) => {                                                // a star lit from the plate lights its row and key entry too
      if (id === mirrored) return; mirrored = id;
      document.querySelectorAll(".listing-item").forEach((el) => el.classList.toggle("is-mech-lit", id != null && el.id === id));
      document.querySelectorAll(".pd-entry[data-id]").forEach((el) => el.classList.toggle("is-lit", id != null && el.dataset.id === id));
    };
    const starAt = (x, y, reach) => {
      let best = null, bd = reach * reach;
      for (const s of stars) { const dx = s.px[0] - x, dy = s.px[1] - y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = s; } }
      return best;
    };
    let down = null;
    host.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    host.addEventListener("pointerup", (e) => {
      const d = down; down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600) return;   // a drag or a long press, not a tap
      if (e.target.closest && e.target.closest("a, button")) return;
      const r = host.getBoundingClientRect(), s = starAt(e.clientX - r.left, e.clientY - r.top, coarse ? 46 : 34);
      pinnedId = s && s.id !== pinnedId ? s.id : null;
      dirty = true;
    });

    /* ---- labels: under their star, moved to the next free place when two would overlap */
    const els = [];
    const layout = (dt) => {
      const placed = [];
      const order = stars.map((s, i) => i).sort((a, b) => (stars[b].id === shownId) - (stars[a].id === shownId) || a - b);
      for (const i of order) {
        const s = stars[i], el = els[i]; if (!el) continue;
        const w = el.offsetWidth + 8, h = el.offsetHeight + 2, gap = (s.pre ? 24 : 15) * (0.8 + 0.2 * s.flare) + h / 2;
        const free = (cy) => {
          for (const q of placed) if (Math.abs(q.x - s.px[0]) < (q.w + w) / 2 && Math.abs(q.y - cy) < (q.h + h) / 2) return false;
          if (s.id !== shownId) for (const o of stars) if (o !== s && Math.abs(o.px[0] - s.px[0]) < w / 2 + 10 && Math.abs(o.px[1] - cy) < h / 2 + 10) return false;
          return cy > 14 && cy < hostH - 14;
        };
        // below, above, then further out; the place a label already has wins while it stays free
        const slots = [gap, -gap, gap + h, -gap - h, gap + 2 * h, -gap - 2 * h];
        let pick = slots[s.slot];
        if (!free(s.px[1] + pick)) { const k = slots.findIndex((o) => free(s.px[1] + o)); s.slot = k < 0 ? 0 : k; pick = slots[s.slot]; }
        s.dy = s.dy == null || REDUCE ? pick : approach(s.dy, pick, dt, 10);
        placed.push({ x: s.px[0], y: s.px[1] + pick, w, h });
      }
    };

    const rot = new THREE.Matrix4(), eul = new THREE.Euler(), tmp = V3(0, 0, 0);
    let ignite = REDUCE ? 1 : 0;
    mech.onFrame((t, dt) => {
      // drop the march resolution if frames run long (weak GPUs)
      if (!REDUCE && quality > 0.5) { slow = lagging(dt) ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { quality = Math.max(0.5, quality * 0.8); slow = 0; sizeRt(); } }

      // orbit: the visitor's spin plus a slow sway; the camera circles the volume, the picture plane stays put
      const yaw = YAW0 + spinYaw + (REDUCE ? 0 : Math.sin(t * 0.11) * 0.16), pitch = PITCH0 + spinPitch + (REDUCE ? 0 : Math.sin(t * 0.083 + 1) * 0.035);
      rot.makeRotationFromEuler(eul.set(pitch, yaw, 0, "XYZ")).transpose();   // world → nebula
      const right = uniforms.uRight.value.set(1, 0, 0).applyMatrix4(rot), up = uniforms.uUp.value.set(0, 1, 0).applyMatrix4(rot), fwd = uniforms.uFwd.value.set(0, 0, -1).applyMatrix4(rot);
      const cam = uniforms.uCam.value.copy(fwd).multiplyScalar(-CAM_D);
      const proj = (p, out) => { tmp.copy(p).sub(cam); const z = tmp.dot(fwd), k = CAM_D / z; out.x = tmp.dot(right) * k; out.y = tmp.dot(up) * k; out.z = z; };

      // hover a star with a mouse; lit = row > hovered star > pinned star
      const ptr = mech.pointer;
      const hov = ptr && !coarse ? starAt(ptr[0], ptr[1], 30) : null;
      hoverId = hov ? hov.id : null;
      const fromRow = rowLit(), fromStar = hoverId || pinnedId, id = fromRow || fromStar;
      if (!fromRow) mirror(fromStar); else mirrored = fromRow;
      if (id !== shownId) {
        shownId = id; dirty = true;
        const s = stars.find((o) => o.id === id);
        if (s && !REDUCE) { echo.star = s; echo.age = 0; }
        els.forEach((el, i) => {
          const on = stars[i].id === id;
          el.style.transition = "opacity 220ms ease"; el.style.opacity = id && !on ? "0.6" : "1";
          const sub = el.querySelector("span"); if (sub) sub.style.display = on ? "inline" : "";   // phones hide the second line until its star is lit
          el.style.zIndex = on ? "2" : "";
          if (coarse) el.style.pointerEvents = on ? "auto" : "none";
        });
      }

      // the reveal: the stars come on one after another and the gas they excite brightens with them
      if (ignite < 1) { const g = host.dataset.grow; if (g !== "wait") ignite = Math.min(1, ignite + dt / 2.6); }
      uniforms.uIgnite.value = ignite * ignite * (3 - 2 * ignite);
      stars.forEach((s, i) => {
        const on = id === s.id;
        const target = id ? (on ? 1.9 : 0.72) : 1;
        s.flare = REDUCE ? target : approach(s.flare, target, dt, 8);
        const lit = Math.min(1, Math.max(0, ignite * (1.6 + 0.5 * N) - 0.5 * i - 0.3));
        const tw = REDUCE ? 1 : 1 + 0.07 * Math.sin(t * 2.3 + s.phase) + 0.04 * Math.sin(t * 5.1 + s.phase * 2);
        uniforms.uStar.value[i].w = s.base * s.flare * tw * lit * lit;
        proj(s.pos, s.scr); s.scr.w = s.flare;
        s.px[0] = hostW / 2 + s.scr.x / unitsPerPx; s.px[1] = hostH / 2 - s.scr.y / unitsPerPx;
      });
      field.forEach((f, i) => { proj(f.pos, f.scr); f.scr.w = f.b * (REDUCE ? 1 : 0.8 + 0.2 * Math.sin(t * (1.3 + i * 0.37) + i)); });
      // light echo: a shell of light leaving the star at a steady speed, fading as it spreads
      if (echo.star && echo.age < 2.2) {
        echo.age += dt;
        const k = echo.age / 2.2, c = echo.star.colour, amp = (1 - k) * (1 - k) * (echo.star.pre ? 1 : 0.75);
        uniforms.uEcho.value.set(echo.star.pos.x, echo.star.pos.y, echo.star.pos.z, 0.08 + echo.age * 0.72);
        uniforms.uEchoCol.value.set(c[0] * amp, c[1] * amp, c[2] * amp);
      } else uniforms.uEchoCol.value.set(0, 0, 0);
      uniforms.uTime.value = t;
      layout(dt);

      if (!REDUCE || dirty) {                                               // reduced motion: one still frame, redrawn only when something changes
        const r = mech.renderer, prev = r.getRenderTarget();
        r.setRenderTarget(rt); r.render(marchScene, ortho); r.setRenderTarget(prev);
        dirty = false;
      }
    });

    els.push(...pinLabels(host, mech, stars.map((s) => ({
      k: s.label.k, v: s.label.v, href: `#${s.id}`,
      at: (out) => out.set(s.scr.x, s.scr.y - (s.dy ?? 30) * unitsPerPx, 0).applyMatrix4(mech.group.matrixWorld),
    }))));
    els.forEach((el) => { el.style.background = "rgba(3, 3, 6, 0.6)"; el.style.borderRadius = "2px"; });   // a dark plate: the gas behind is bright
    // touch screens retarget a tap to the nearest link, so a label only becomes a link once its star is lit:
    // tap a star to flare it and open its label, tap the label to open the paper
    if (coarse) els.forEach((el) => { el.style.pointerEvents = "none"; });
    // labels wait for the reveal, then fade in
    if (!REDUCE) {
      const layer = host.querySelector(".spec-labels");
      if (layer) { layer.style.opacity = "0"; layer.style.transition = "opacity 700ms ease"; mech.onFrame(() => { if (ignite > 0.55 && layer.style.opacity === "0") layer.style.opacity = "1"; }); }
    }
  }
}
