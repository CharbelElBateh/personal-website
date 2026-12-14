/* ==========================================================================
   mech3d — the site's mechanisms as lit 3D models drawn in ASCII.

   A three.js scene (bronze-gold gears, arbors, plates, rings) lit like the old
   reliquary — warm key, gold rim, room reflections — rendered to a target, then
   redrawn as glyphs by a fragment shader: glyph density from the lit luminance
   (light → @, shade → .), directional glyphs | / - \ on strong edges (edge pass
   after Acerola's ASCII shader), ink in bone from
   shade to bone highlight. A loupe under the pointer shows the lit metal.
   Every glyph casts a soft glow; bone stars drift on the empty ground; on first
   view the parts grow in from the bottom up behind a decoding glyph front.

   The visitor can switch the glyphs off (prefs.js: window.sitePrefs.glyphs, the
   "glyphs:change" event). The pass then shows the scene itself; the change
   spreads cell by cell from the key that was pressed, each cell flickering
   through a scrambled glyph as it turns. With the glyphs off the loupe shows
   the glyph drawing instead, and the stars are points.

   Gear teeth are triangular, as on the surviving fragments (Freeth et al.,
   Nature 444, 2006); meshing wheels turn at ω_c = −ω_p · N_p / N_c.

   API
     createMechanism(host, build, opts) → { scene, camera, group, three: THREE,
        setPointer, dispose, onFrame(fn), project(v3) → [x, y] }
       build({ THREE, scene, group, gear, materials, camera }) adds objects.
       The returned object also has `glyphs` (boolean, the live state).
     glyphsOn() → boolean: the visitor's choice (true = glyphs)
     rawRes(k) → 1 under the glyphs, k with the plain render on: a self-traced plate's extra resolution
     onGlyphsResize(fn): fn runs when such a plate should re-size its picture for the new state
     lagging(dt, limit?) → true when a frame ran long on its own account (never while the plate is
       deliberately drawn at a low rate): what a plate's adaptive quality should count
     opts.warm: [[scene, camera, renderTarget], …] extra passes (a plate's own trace) whose shaders
       are compiled with the scene's before the first frame
     gear({ n, module, thickness, spokes, material }) → THREE.Mesh (axis = z)
     meshAngle(parent, child, phiParent, at) → child angle so teeth interleave
   ========================================================================== */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2;
/** The visitor's choice, kept by prefs.js: true = plates drawn as glyphs, false = the plain render. */
export const glyphsOn = () => (window.sitePrefs ? window.sitePrefs.glyphs !== false : document.documentElement.dataset.glyphs !== "off");
const SWITCH_S = 0.85;                    // glyphs ↔ render, start to finish
/** How much finer a self-traced plate should draw its own picture: 1 under the glyphs (a few texels a cell is all
    they show), `k` while the plain render is on screen. */
export const rawRes = (k) => (glyphsOn() ? 1 : k);
/** Calls fn when a plate should re-size its own picture for the glyph state: at once when the plain render
    comes on, and only after the switch has played when the glyphs come back (so the picture stays fine while it shows). */
export function onGlyphsResize(fn) {
  let timer = 0;
  addEventListener("glyphs:change", (e) => { clearTimeout(timer); if (e.detail && e.detail.on && !REDUCE) timer = setTimeout(fn, SWITCH_S * 1000 + 60); else fn(); });
}

/* A pinned plate (catalogue.css, .entry--pinned) stays on screen under the reading sections, dimmed by the
   scrim. Once the scrim is nearly full (--hs → 1, set in shared.js) and nobody is touching it, it is drawn at
   CALM_FPS instead of every frame. Plates must not take those long frames for a slow machine. */
const CALM_FPS = 20;
let calmFrame = false;
export const lagging = (dt, limit = 1 / 38) => !calmFrame && dt > limit;

/* ------------------------------------------------------------- materials */
export function makeMaterials() {
  return {
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a96e, metalness: 0.92, roughness: 0.34 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x8c6a3c, metalness: 0.85, roughness: 0.48 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2419, metalness: 0.6, roughness: 0.6 }),
    marble: new THREE.MeshStandardMaterial({ color: 0xe8e2d1, metalness: 0.0, roughness: 0.55 }),
  };
}

/* ------------------------------------------------------------------ gear */
/** Outline with N triangular teeth on pitch radius r = module·N/2, spokes as holes, a bore. */
function gearShape(n, module, spokes) {
  const r = (module * n) / 2, rTip = r + module, rRoot = r - 1.2 * module;
  const s = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 0.5) / n) * TAU;
    if (i === 0) s.moveTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
    else s.lineTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
    s.lineTo(Math.cos(a1) * rTip, Math.sin(a1) * rTip);
  }
  s.closePath();
  const rimIn = r - 3 * module, hub = Math.max(2.1 * module, r * 0.2), w = 1.0 * module;
  if (spokes && rimIn > hub + module) {
    for (let k = 0; k < spokes; k++) {
      const a0 = (k / spokes) * TAU, a1 = ((k + 1) / spokes) * TAU;
      const dOut = Math.asin(Math.min(0.9, w / rimIn)), dIn = Math.asin(Math.min(0.9, w / hub));
      const h = new THREE.Path();
      h.absarc(0, 0, rimIn, a0 + dOut, a1 - dOut, false);
      h.lineTo(Math.cos(a1 - dIn) * hub, Math.sin(a1 - dIn) * hub);
      h.absarc(0, 0, hub, a1 - dIn, a0 + dIn, true);
      h.closePath();
      s.holes.push(h);
    }
  }
  const bore = new THREE.Path(); bore.absarc(0, 0, 0.6 * module, 0, TAU, true); s.holes.push(bore);
  return s;
}
export function gear({ n, module = 0.1, thickness, spokes = 0, material }) {
  const geo = new THREE.ExtrudeGeometry(gearShape(n, module, spokes), {
    depth: thickness ?? module * 1.6, bevelEnabled: true, bevelThickness: module * 0.18, bevelSize: module * 0.14, bevelSegments: 2, curveSegments: 28,
  });
  // centre the thickness only: a bounding-box centre is off-axis for odd tooth counts and makes the wheel wobble
  const depth = thickness ?? module * 1.6;
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.gear = { n, module, r: (module * n) / 2 };
  return mesh;
}
/** Angle for a child wheel meshing its parent along the line of centres at angle `at`. */
export function meshAngle(np, nc, phiParent, at) {
  const pp = ((at - phiParent) * np) / TAU;
  return at + Math.PI - Math.PI / nc + (TAU * pp) / nc;
}

/* ------------------------------------------------------------ ascii pass */
// A dense ramp: every cell an object covers draws a solid glyph from the upper half; the colour,
// not the line work, carries the picture (a photo made of text). The first seven stay as before
// (" .:-=+*") because the stars index them.
const RAMP = " .:-=+*xoaO#%&8@";
const GLYPHS = RAMP;
const CELL_ASPECT = 1.75;                 // cell height / width
function glyphAtlas() {
  const W = 48, H = Math.round(48 * CELL_ASPECT), c = document.createElement("canvas");
  c.width = W * GLYPHS.length; c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const draw = () => {
    const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `600 ${H * 0.86}px "JetBrains Mono", ui-monospace, monospace`;
    [...GLYPHS].forEach((ch, i) => g.fillText(ch, (i + 0.5) * W, H * 0.55));
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts) document.fonts.load(`600 40px "JetBrains Mono"`).then(draw, () => {});
  return tex;
}
const FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tScene, tGlyphs;
  uniform vec2 uRes, uCell;
  uniform vec3 uPointer;
  uniform float uLens, uTime, uGrow, uGlow, uStars, uColour;
  uniform vec3 uOrigin;                    // xy: where the glyph switch spreads from (px), z: distance to the farthest corner
  uniform float uMix, uRaw;                // progress of the current switch (0 → 1, eased), and what it leads to (1 = plain render)
  varying vec2 vUv;
  const float NR = ${RAMP.length.toFixed(1)}, NA = ${GLYPHS.length.toFixed(1)}, ASPECT = ${CELL_ASPECT.toFixed(2)};
  // bone ramp for uColour = 0: shade, mid, highlight
  const vec3 GOLD = vec3(0.66, 0.64, 0.59), CREAM = vec3(0.93, 0.91, 0.86), DEEP = vec3(0.24, 0.235, 0.22);
  vec4 cellC(vec2 cell) {
    vec2 c = (cell + 0.5) * uCell / uRes, o = 0.25 * uCell / uRes;
    return 0.25 * (texture2D(tScene, c - o) + texture2D(tScene, c + o) + texture2D(tScene, c + vec2(o.x, -o.y)) + texture2D(tScene, c + vec2(-o.x, o.y)));
  }
  float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  // a cell's true colour: un-premultiplied (edges are partly covered), exposed with a soft shoulder, a touch more saturated
  vec3 colourOf(vec4 c) {
    vec3 base = c.a > 0.002 ? c.rgb / c.a : vec3(0.);
    vec3 col = 1.0 - exp(-base * 1.4);
    return max(mix(vec3(lum(col)), col, 1.22), 0.0);
  }
  vec3 boneOf(float t) { return t < 0.55 ? mix(DEEP, GOLD, t / 0.55) : mix(GOLD, CREAM * 1.12, (t - 0.55) / 0.45); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float glyphMask(float idx, vec2 lc) { return texture2D(tGlyphs, vec2((idx + lc.x) / NA, lc.y)).r; }
  void main() {
    vec2 px = vUv * uRes, cell = floor(px / uCell), lc = fract(px / uCell);

    // 3 × 3 cells: this cell's colour, and a soft image of the neighbourhood that glows behind the glyphs
    vec4 cc = vec4(0.); vec3 soft = vec3(0.); float wsum = 0., near = 0.;
    for (int j = 0; j < 9; j++) {
      vec2 o = vec2(float(j - (j / 3) * 3) - 1., float(j / 3) - 1.);
      vec4 c = cellC(cell + o);
      near = max(near, c.a);
      if (j == 4) cc = c;
      vec2 d = (o + 0.5 - lc) * vec2(1., ASPECT);
      float w = exp(-dot(d, d) / 1.1);
      soft += colourOf(c) * smoothstep(0.05, 0.5, c.a) * w; wsum += w;
    }
    soft /= max(wsum, 1e-3);
    float cover = smoothstep(0.06, 0.42, cc.a);
    vec3 col = colourOf(cc);
    float tone = clamp(lum(col) * 1.2, 0.0, 1.0);
    // every covered cell draws a dense glyph; brighter cells a heavier one
    float idx = floor(mix(3., NR - 0.01, pow(tone, 0.85)));
    vec3 ink = mix(boneOf(tone), col * 1.18 + 0.03, uColour);
    vec3 softInk = mix(boneOf(lum(soft) * 1.2) * step(0.001, lum(soft)), soft, uColour);

    // grow-in: glyphs are drawn up the panel behind a ragged front; the newest row burns bright
    float y = (cell.y + 0.5) * uCell.y / uRes.y + hash(vec2(cell.x, 7.)) * 0.05 + hash(cell) * 0.025;
    float front = uGrow * 1.2 - 0.1;
    float shown = step(y, front);
    float hot = shown * (1. - smoothstep(0.0, 0.08, front - y)) * step(uGrow, 0.999);

    vec3 outCol = (ink * (1. + 1.4 * hot) * glyphMask(idx, lc) * cover + softInk * uGlow) * shown;
    // the plain render: the scene as it was drawn (premultiplied, so it sits over the black ground as it is)
    vec3 scenePx = texture2D(tScene, vUv).rgb;
    vec3 rawCol = scenePx * (1. + 0.5 * hot) * shown;
    // decode: just ahead of the front the subject is already there as scrambled glyphs
    float ahead = front + 0.14 - y;
    float rIdx = 7. + floor(hash(cell + floor(uTime * 16.)) * (NR - 7.));
    float scramble = glyphMask(rIdx, lc) * cover;
    if (shown < 0.5 && ahead > 0. && cover > 0.05) {
      vec3 dec = ink * (0.2 + 0.45 * ahead / 0.14) * scramble;
      outCol += dec; rawCol += dec;
    }

    // glyphs ↔ render: the change spreads from uOrigin, ragged by a per-cell hash; a cell cross-fades
    // and flickers through a bright scrambled glyph while it turns
    float ord = clamp(0.72 * distance((cell + 0.5) * uCell, uOrigin.xy) / uOrigin.z + 0.28 * hash(cell + 3.3), 0., 1.);
    float turned = smoothstep(ord * 0.76, ord * 0.76 + 0.24, uMix);
    float rawK = mix(1. - turned, turned, uRaw);
    vec3 flick = ink * scramble * shown * turned * (1. - turned) * 5.;

    // stars on the empty ground: each row drifts at its own slow rate, one cell at a time; they twinkle
    float row = cell.y, rate = 0.12 + 0.3 * hash(vec2(row, 1.7));
    vec2 sc = vec2(cell.x + floor(uTime * rate + 50. * hash(vec2(row, 9.1))), row);
    float hs = hash(sc + 0.37);
    if (uStars > 0. && hs > 0.994 && near < 0.03) {
      float k = hash(sc + 5.1), tw = 0.55 + 0.45 * sin(uTime * (0.7 + 2.2 * hash(sc + 2.3)) + 6.2832 * k);
      vec3 sCol = k < 0.5 ? CREAM : k < 0.7 ? vec3(1.0, 0.82, 0.55) : k < 0.88 ? vec3(0.55, 0.85, 1.0) : vec3(1.0, 0.6, 0.72);
      float sIdx = hs > 0.9985 ? 6. : hs > 0.9965 ? 5. : 1.;                // *  +  .
      vec2 sd = (lc - 0.5) * vec2(1., ASPECT);
      float edge = smoothstep(0.0, 0.1, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)));
      vec3 star = sCol * tw * edge * uStars * min(1., uGrow * 2.5);
      outCol += star * (glyphMask(sIdx, lc) * 0.8 + 0.25 * exp(-dot(sd, sd) * 2.));
      // in the plain render a star is a point, the brighter ones a little larger
      rawCol += star * (0.55 + 0.1 * sIdx) * exp(-dot(sd, sd) * uCell.x * uCell.x / (0.5 + 0.12 * sIdx));
    }

    vec4 outc = vec4(mix(outCol, rawCol, rawK) + flick, 1.);
    // loupe: under the pointer the other drawing shows, ringed: the lit model through the glyphs,
    // or the glyphs through the plain render
    float d = distance(px, uPointer.xy);
    float lens = uPointer.z * smoothstep(uLens, uLens * 0.6, d);
    float ring = uPointer.z * smoothstep(1.5, 0.0, abs(d - uLens * 0.8)) * 0.6;
    outc.rgb = mix(outc.rgb, mix(scenePx, outCol, rawK), lens * shown);
    outc.rgb += CREAM * ring;
    gl_FragColor = outc;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // premultiplied over the page: as opaque as the light it carries, so the black ground shows through
    gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);
  }
`;

/* ------------------------------------------------------------- grow-in */
// Each top-level part swells from nothing at its own centre, rising and turning into place, in
// order from the bottom of the mechanism up; the glyph front climbs the panel alongside it.
const STAGGER_S = 1.9, PART_S = 1.25, GROW_S = STAGGER_S + PART_S + 0.15, FRONT_S = 2.9;
const easeOutCubic = (k) => 1 - (1 - k) ** 3;
const easeOutBack = (k, s = 1.5) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
/** Wraps each top-level part in a pivot group whose matrix plays T(p + rise)·Rz(spin)·S(s)·T(−p). */
function prepareGrowth(group) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3(), size = new THREE.Vector3(), inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const parts = [];
  for (const kid of [...group.children]) {
    if (kid.isLight || kid.isCamera) continue;
    box.setFromObject(kid); if (box.isEmpty()) continue;
    box.getSize(size);
    const p = box.getCenter(new THREE.Vector3()).applyMatrix4(inv);   // centre in group space
    const w = new THREE.Group(); w.matrixAutoUpdate = false;
    const i = group.children.indexOf(kid);
    w.add(kid); group.add(w);
    group.children.splice(group.children.length - 1, 1); group.children.splice(i, 0, w);   // keep draw order
    parts.push({ w, p, h: Math.max(size.x, size.y, size.z), y: p.y });
  }
  if (!parts.length) return null;
  const ys = parts.map((q) => q.y), lo = Math.min(...ys), span = Math.max(1e-3, Math.max(...ys) - lo);
  parts.forEach((q, i) => { q.delay = STAGGER_S * (0.85 * (q.y - lo) / span + 0.15 * ((i * 0.618) % 1)); });
  const m = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  let done = false;
  return {
    set(gt) {
      if (done) return;
      for (const q of parts) {
        const k = Math.min(1, Math.max(0, (gt - q.delay) / PART_S));
        const s = Math.max(1e-4, easeOutBack(k)), e = easeOutCubic(k);
        m.makeTranslation(-q.p.x, -q.p.y, -q.p.z);
        m.premultiply(tmp.makeScale(s, s, s));
        m.premultiply(tmp.makeRotationZ((1 - e) * -0.9));
        m.premultiply(tmp.makeTranslation(q.p.x, q.p.y - (1 - e) * 0.35 * q.h, q.p.z));
        q.w.matrix.copy(m); q.w.matrixWorldNeedsUpdate = true;
      }
      if (gt >= GROW_S) { done = true; parts.forEach((q) => { q.w.matrix.identity(); q.w.matrixWorldNeedsUpdate = true; }); }
    },
  };
}

/* -------------------------------------------------------------- mount */
export function createMechanism(host, build, opts = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "mech3d"; canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  host.prepend(canvas);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" }); }
  catch (e) { canvas.remove(); host.classList.add("mech-fallback"); return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xfff3e4, 3.0); key.position.set(-4, 6, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9cc8ff, 2.0); rim.position.set(5, -2, -6); scene.add(rim);   // cool rim against the warm key
  scene.add(new THREE.AmbientLight(0x2c2a30, 0.7));
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 30, 1, 0.1, 200);
  // spin: an outer group the visitor turns (drag, or tilt a phone); scenes animate `group` inside it
  const spin = new THREE.Group(); scene.add(spin);
  const group = new THREE.Group(); spin.add(group);
  const materials = makeMaterials();
  const frameFns = [];
  build({ THREE, scene, group, gear, materials, camera, meshAngle });
  const growth = opts.grow === false || REDUCE ? null : prepareGrowth(group);

  // ascii pass
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const glyphs = glyphAtlas();
  const mat = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { tScene: { value: target.texture }, tGlyphs: { value: glyphs }, uRes: { value: new THREE.Vector2() }, uCell: { value: new THREE.Vector2(8, 16) }, uPointer: { value: new THREE.Vector3() }, uLens: { value: 120 },
      uTime: { value: 0 }, uGrow: { value: growth ? 0 : 1 }, uGlow: { value: opts.glow ?? 0.2 }, uStars: { value: opts.stars === false ? 0 : 1 }, uColour: { value: opts.colour === false ? 0 : 1 },
      uOrigin: { value: new THREE.Vector3(0, 0, 1) }, uMix: { value: 1 }, uRaw: { value: glyphsOn() ? 0 : 1 } },
  });
  mat.toneMapped = true;
  const screen = new THREE.Scene(); screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new THREE.Vector2();
  let W = 1, H = 1;
  function resize() {
    const r = host.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(size); target.setSize(size.x, size.y);
    mat.uniforms.uRes.value.copy(size);
    const dpr = renderer.getPixelRatio();
    // phones: their screens are dense (dpr ≥ 2), so a smaller cell still draws a crisp glyph and the parts keep their teeth
    // small, dense cells (the reel's look): ~4.2 css px wide on desktop, 3.4 on phones, never under 3 device px
    const cw = Math.max(6, Math.round((innerWidth < 600 ? 3.6 : 4.4) * dpr));   // ≥ 6 device px so each glyph still reads as a character
    mat.uniforms.uCell.value.set(cw, Math.round(cw * CELL_ASPECT));
    mat.uniforms.uLens.value = Math.min(size.x, size.y) * 0.2;
    // small cells on phones: a glow sized for desktop cells smears them into streaks
    mat.uniforms.uGlow.value = opts.glow ?? 0.24;   // the soft colour image behind the glyphs
    if (opts.onResize) opts.onResize({ W, H, camera });
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  /* glyphs ↔ plain render, following the visitor's choice live. The change spreads from where the
     toggle was pressed (or from the middle of the plate); a reversed switch picks up where the last one was. */
  let switchK = 1;
  const onGlyphs = (e) => {
    const raw = e.detail && e.detail.on === false ? 1 : 0, u = mat.uniforms;
    if (raw === u.uRaw.value) return;
    const r = host.getBoundingClientRect(), dpr = renderer.getPixelRatio(), at = e.detail.origin;
    const ox = (at ? at[0] - r.left : r.width / 2) * dpr, oy = (at ? r.height - (at[1] - r.top) : r.height / 2) * dpr;
    u.uOrigin.value.set(ox, oy, Math.max(1, Math.hypot(Math.max(ox, size.x - ox), Math.max(oy, size.y - oy))));
    u.uRaw.value = raw;
    switchK = REDUCE || !visible ? 1 : 1 - switchK;
    u.uMix.value = switchK;
  };
  addEventListener("glyphs:change", onGlyphs);

  let pointer = null, lensOn = 0;
  const onMove = (e) => {
    const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    // only over the plate itself: a fixed plate lies under other sections, and the loupe must not follow the pointer there
    const over = e.target instanceof Node && host.contains(e.target);
    pointer = over && x >= 0 && y >= 0 && x <= r.width && y <= r.height && !REDUCE ? [x, y] : null;
  };
  addEventListener("pointermove", onMove, { passive: true });
  host.addEventListener("pointerleave", () => { pointer = null; });

  /* spinning: drag to turn the object (inertia, then it eases back to its pose); on touch screens a
     sideways swipe spins it and vertical swipes still scroll the page (touch-action: pan-y); tilting a
     phone turns it too (deviceorientation; iOS asks permission on the first tap). A scene can take the
     input itself with opts.onSpin(yaw, pitch) — e.g. a ray-traced plate that orbits its own camera. */
  const sp = { yaw: 0, pitch: 0, vy: 0, vp: 0, drag: null, tiltY: 0, tiltP: 0 };
  const coarse = matchMedia("(pointer: coarse)").matches;
  host.style.touchAction = "pan-y";
  host.classList.add("is-spinnable");
  const isUi = (el) => el && el.closest && el.closest("a, button, input, textarea, label, .spec-label");
  host.addEventListener("pointerdown", (e) => {
    if (isUi(e.target) || REDUCE) return;
    sp.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), moved: false };
    host.classList.add("is-dragging");
  });
  addEventListener("pointermove", (e) => {
    const d = sp.drag; if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y, now = performance.now(), dts = Math.max(8, now - d.t) / 1000;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 4) { d.moved = true; try { host.setPointerCapture(d.id); } catch (err) { /* ignore */ } }
    if (!d.moved) return;
    const ky = 0.0065, kp = e.pointerType === "touch" ? 0 : 0.0045;      // touch: yaw only, so vertical swipes scroll
    sp.yaw += dx * ky; sp.pitch = Math.max(-0.7, Math.min(0.7, sp.pitch + dy * kp));
    sp.vy = (dx * ky) / dts; sp.vp = (dy * kp) / dts;
    d.x = e.clientX; d.y = e.clientY; d.t = now;
  }, { passive: true });
  const endDrag = () => { if (sp.drag) { sp.drag = null; host.classList.remove("is-dragging"); } };
  addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
  if (coarse && "DeviceOrientationEvent" in window && !REDUCE) {
    const onTilt = (e) => {
      if (e.gamma == null) return;
      sp.tiltY = Math.max(-1, Math.min(1, e.gamma / 35)) * 0.55;           // left-right tilt turns it
      sp.tiltP = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 35)) * 0.3;
    };
    const listen = () => addEventListener("deviceorientation", onTilt, { passive: true });
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      host.addEventListener("click", () => { DeviceOrientationEvent.requestPermission().then((s) => { if (s === "granted") listen(); }, () => {}); }, { once: true });
    } else listen();
  }
  function stepSpin(dt) {
    if (!sp.drag) {
      sp.yaw += sp.vy * dt; sp.pitch += sp.vp * dt;
      sp.vy *= Math.exp(-dt * 2.2); sp.vp *= Math.exp(-dt * 2.2);
      if (Math.abs(sp.vy) < 0.02) sp.yaw *= Math.exp(-dt * 0.6);           // then drift back to its pose
      sp.pitch *= Math.exp(-dt * 1.6);
    }
    const yaw = sp.yaw + sp.tiltY, pitch = sp.pitch + sp.tiltP;
    if (opts.onSpin) opts.onSpin(yaw, pitch); else spin.rotation.set(pitch, yaw, 0);
  }

  let visible = true, raf = 0, last = performance.now(), t = 0, disposed = false;
  const pinned = !!host.closest(".entry--pinned"), rootStyle = document.documentElement.style;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: "120px" });
  io.observe(host);
  // the grow-in plays once, when a fifth of the panel is on screen and any preloader has lifted
  let growT = 0, growing = false, seen = false;
  const preloaded = () => !document.querySelector(".preloader:not(.done)") || window.__preloaded;
  const seenIo = new IntersectionObserver(([en]) => { if (en.isIntersecting) { seen = true; seenIo.disconnect(); } }, { threshold: 0.2 });
  if (growth) seenIo.observe(host);
  if (growth) host.dataset.grow = "wait";
  const v3 = new THREE.Vector3();
  const api = {
    THREE, scene, camera, group, spin, renderer,
    onFrame(fn) { frameFns.push(fn); },
    /** Project a world point to host pixels. */
    project(v) { v3.copy(v).project(camera); return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H]; },
    get pointer() { return pointer; },
    /** True while this plate is drawn (or is turning back) into glyphs. */
    get glyphs() { return mat.uniforms.uRaw.value === 0; },
    dispose() { disposed = true; cancelAnimationFrame(raf); removeEventListener("glyphs:change", onGlyphs); ro.disconnect(); io.disconnect(); seenIo.disconnect(); removeEventListener("pointermove", onMove); target.dispose(); glyphs.dispose(); renderer.dispose(); canvas.remove(); },
  };
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) { last = now; return; }
    // under the full scrim, untouched and at rest: a few frames a second are enough
    const calm = pinned && !pointer && !sp.drag && switchK >= 1 && !(growth && growT < GROW_S) && parseFloat(rootStyle.getPropertyValue("--hs")) > 0.97;
    if (calm && now - last < 1000 / CALM_FPS - 4) return;
    calmFrame = calm;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    t += REDUCE ? 0 : dt;
    if (growth && growT < GROW_S) {
      if (!growing && seen && preloaded()) { growing = true; host.dataset.grow = "on"; }
      if (growing) growT = Math.min(GROW_S, growT + dt);
      growth.set(growT);
      mat.uniforms.uGrow.value = Math.min(1, growT / FRONT_S);
      if (growT >= GROW_S) host.dataset.grow = "done";
    }
    mat.uniforms.uTime.value = t;
    if (switchK < 1) { switchK = Math.min(1, switchK + dt / SWITCH_S); mat.uniforms.uMix.value = switchK * switchK * (3 - 2 * switchK); }
    stepSpin(REDUCE ? 0 : dt);
    frameFns.forEach((fn) => fn(t, dt));
    lensOn += ((pointer ? 1 : 0) - lensOn) * (1 - Math.exp(-dt * 8));
    const u = mat.uniforms.uPointer.value, dpr = renderer.getPixelRatio();
    if (pointer) { u.x += (pointer[0] * dpr - u.x) * (1 - Math.exp(-dt * 14)); u.y += ((H - pointer[1]) * dpr - u.y) * (1 - Math.exp(-dt * 14)); }
    u.z = lensOn;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(screen, ortho);
    if (REDUCE && t === 0 && api._drewStill) return;
    api._drewStill = true;
  }
  const start = () => { if (disposed) return; last = performance.now(); raf = requestAnimationFrame(frame); };
  /* Shaders are compiled before the first frame, without holding the page. A program is specific to the kind
     of target it draws into (a float target takes no tone mapping or sRGB encoding), so each pass is compiled
     with its own target bound: the scene into the cell target, the glyph pass to the canvas, and any pass the
     plate draws itself (opts.warm). */
  if (renderer.compileAsync) {
    const passes = [[scene, camera, target], [screen, ortho, null], ...(opts.warm || [])];
    const warm = passes.map(([sc, cam, rt]) => { renderer.setRenderTarget(rt); try { return renderer.compileAsync(sc, cam).catch(() => {}); } catch (e) { return null; } });
    renderer.setRenderTarget(null);
    Promise.all(warm).then(start, start);
  } else start();
  return api;
}
