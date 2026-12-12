/* ==========================================================================
   mech3d — the site's mechanisms as lit 3D models drawn in ASCII.

   A three.js scene (bronze-gold gears, arbors, plates, rings) lit like the old
   reliquary — warm key, gold rim, room reflections — rendered to a target, then
   redrawn as glyphs by a fragment shader: glyph density from the lit luminance
   (light → @, shade → .), directional glyphs | / - \ on strong edges (edge pass
   after Acerola's ASCII shader), ink from the metal's own colour lifted from
   burnished gold to cream. A loupe under the pointer shows the lit metal.

   Gear teeth are triangular, as on the surviving fragments (Freeth et al.,
   Nature 444, 2006); meshing wheels turn at ω_c = −ω_p · N_p / N_c.

   API
     createMechanism(host, build, opts) → { scene, camera, group, three: THREE,
        setPointer, dispose, onFrame(fn), project(v3) → [x, y] }
       build({ THREE, scene, group, gear, materials, camera }) adds objects.
     gear({ n, module, thickness, spokes, material }) → THREE.Mesh (axis = z)
     meshAngle(parent, child, phiParent, at) → child angle so teeth interleave
   ========================================================================== */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------- materials */
// Glyphs take their part's own colour, so the parts are cut from coloured stock: polished brass,
// verdigris (the green the surviving bronze fragments wear), blued steel, copper, a ruby jewel.
export function makeMaterials() {
  return {
    gold: new THREE.MeshStandardMaterial({ color: 0xd9b062, metalness: 0.9, roughness: 0.34 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x38b294, metalness: 0.55, roughness: 0.5 }),   // verdigris
    dark: new THREE.MeshStandardMaterial({ color: 0x1d3270, metalness: 0.65, roughness: 0.5 }),     // blued steel, deep
    marble: new THREE.MeshStandardMaterial({ color: 0xf2ecdc, metalness: 0.0, roughness: 0.55 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xe0683a, metalness: 0.8, roughness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x4f82e0, metalness: 0.75, roughness: 0.38 }),   // blued steel, bright
    ruby: new THREE.MeshStandardMaterial({ color: 0xe8254f, metalness: 0.0, roughness: 0.25, emissive: 0x4a0014 }),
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
const RAMP = " .:-=+*#%@";
const EDGES = "|/-\\";
const GLYPHS = RAMP + EDGES;
function glyphAtlas() {
  const W = 48, H = 96, c = document.createElement("canvas");
  c.width = W * GLYPHS.length; c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const draw = () => {
    const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `500 ${H * 0.78}px "JetBrains Mono", ui-monospace, monospace`;
    [...GLYPHS].forEach((ch, i) => g.fillText(ch, (i + 0.5) * W, H * 0.54));
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts) document.fonts.load(`500 40px "JetBrains Mono"`).then(draw, () => {});
  return tex;
}
const FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tScene, tGlyphs;
  uniform vec2 uRes, uCell;
  uniform vec3 uPointer;
  uniform float uLens, uTime, uGrow, uGlow, uStars;
  varying vec2 vUv;
  const float NR = ${RAMP.length.toFixed(1)}, NA = ${GLYPHS.length.toFixed(1)};
  const vec3 GOLD = vec3(0.79, 0.66, 0.43);
  vec4 cellC(vec2 cell) {
    vec2 c = (cell + 0.5) * uCell / uRes, o = 0.25 * uCell / uRes;
    return 0.25 * (texture2D(tScene, c - o) + texture2D(tScene, c + o) + texture2D(tScene, c + vec2(o.x, -o.y)) + texture2D(tScene, c + vec2(-o.x, o.y)));
  }
  float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float toneOf(float L) { return clamp(pow(L / (1.0 + L), 0.8) * 1.5, 0.0, 0.999); }   // Reinhard L/(1+L), lifted
  // ink: the part's own hue, a little more saturated; brightness from the tone; hot highlights run to white
  vec3 inkOf(vec3 c, float tone) {
    vec3 hue = c / max(max(c.r, max(c.g, c.b)), 1e-3);
    hue = max(mix(vec3(lum(hue)), hue, 1.5), 0.0);
    return mix(hue * (0.3 + 1.05 * tone), vec3(1.1), smoothstep(0.9, 1.0, tone) * 0.25);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float glyphMask(float idx, vec2 lc) { return texture2D(tGlyphs, vec2((idx + lc.x) / NA, lc.y)).r; }
  void main() {
    vec2 px = vUv * uRes, cell = floor(px / uCell), lc = fract(px / uCell);

    // 3 × 3 cells: luminance for the edge pass, ink for the glow every glyph casts on the ground round it
    float Ls[9]; vec4 cc = vec4(0.); vec3 glow = vec3(0.); float near = 0.;
    for (int j = 0; j < 9; j++) {
      vec2 o = vec2(float(j - (j / 3) * 3) - 1., float(j / 3) - 1.);
      vec4 c = cellC(cell + o);
      float L = lum(c.rgb), tn = toneOf(L);
      Ls[j] = L; near = max(near, c.a);
      if (j == 4) cc = c;
      vec2 d = (o + 0.5 - lc) * vec2(1., 2.);                             // to that cell's centre, in cell widths (cells are 1 × 2)
      glow += inkOf(c.rgb, tn) * c.a * tn * tn * exp(-dot(d, d) / 0.7);
    }
    float L = Ls[4], tone = toneOf(L);
    float gx = (Ls[8] + 2. * Ls[5] + Ls[2]) - (Ls[6] + 2. * Ls[3] + Ls[0]), gy = (Ls[6] + 2. * Ls[7] + Ls[8]) - (Ls[0] + 2. * Ls[1] + Ls[2]);
    float idx = floor(tone * NR);
    if (length(vec2(gx, gy)) > 1.4 * (0.25 + L) && cc.a > 0.4) {
      float e = mod(degrees(atan(gy, gx)) + 90., 180.);
      idx = NR + (e < 22.5 || e >= 157.5 ? 2. : e < 67.5 ? 1. : e < 112.5 ? 0. : 3.);
    }

    // grow-in: glyphs are drawn up the panel behind a ragged front; the newest row burns bright
    float y = (cell.y + 0.5) * uCell.y / uRes.y + hash(vec2(cell.x, 7.)) * 0.05 + hash(cell) * 0.025;
    float front = uGrow * 1.2 - 0.1;
    float shown = step(y, front);
    float hot = shown * (1. - smoothstep(0.0, 0.08, front - y)) * step(uGrow, 0.999);

    vec3 col = inkOf(cc.rgb, tone) * (1. + 1.6 * hot) * glyphMask(idx, lc) * clamp(cc.a * 1.6, 0.0, 1.0);
    col = (col + glow * uGlow) * shown;
    // decode: just ahead of the front the part is already there as scrambled glyphs, cycling until the front fixes them
    float ahead = front + 0.14 - y;
    if (shown < 0.5 && ahead > 0. && cc.a > 0.05) {
      float rIdx = 1. + floor(hash(cell + floor(uTime * 16.)) * (NR - 1.));
      col += inkOf(cc.rgb, 0.4) * (0.25 + 0.5 * ahead / 0.14) * glyphMask(rIdx, lc) * clamp(cc.a * 1.6, 0.0, 1.0);
    }

    // stars on the empty ground: each row drifts at its own slow rate, one cell at a time; they twinkle
    float row = cell.y, rate = 0.12 + 0.3 * hash(vec2(row, 1.7));
    vec2 sc = vec2(cell.x + floor(uTime * rate + 50. * hash(vec2(row, 9.1))), row);
    float hs = hash(sc + 0.37);
    if (uStars > 0. && hs > 0.986 && near < 0.03) {
      float k = hash(sc + 5.1), tw = 0.55 + 0.45 * sin(uTime * (0.7 + 2.2 * hash(sc + 2.3)) + 6.2832 * k);
      vec3 sCol = k < 0.45 ? vec3(0.85, 0.9, 1.0) : k < 0.7 ? vec3(1.0, 0.84, 0.55) : k < 0.88 ? vec3(0.45, 0.9, 1.0) : vec3(1.0, 0.55, 0.7);
      float sIdx = hs > 0.997 ? 6. : hs > 0.992 ? 5. : 1.;                // *  +  .
      vec2 sd = (lc - 0.5) * vec2(1., 2.);
      float edge = smoothstep(0.0, 0.1, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)));
      col += sCol * tw * (glyphMask(sIdx, lc) * 0.8 + 0.22 * exp(-dot(sd, sd) * 2.)) * edge * uStars * min(1., uGrow * 2.5);
    }

    vec4 outc = vec4(col, 1.);
    // loupe: the lit metal itself, ringed in gold
    float d = distance(px, uPointer.xy);
    float lens = uPointer.z * smoothstep(uLens, uLens * 0.6, d);
    float ring = uPointer.z * smoothstep(1.5, 0.0, abs(d - uLens * 0.8)) * 0.6;
    outc.rgb = mix(outc.rgb, texture2D(tScene, vUv).rgb, lens * shown);
    outc.rgb += GOLD * ring;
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
  const key = new THREE.DirectionalLight(0xffe6c0, 3.4); key.position.set(-4, 6, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fb4ff, 2.2); rim.position.set(5, -2, -6); scene.add(rim);   // cool rim against the warm key
  scene.add(new THREE.AmbientLight(0x232a44, 0.6));
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 30, 1, 0.1, 200);
  const group = new THREE.Group(); scene.add(group);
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
      uTime: { value: 0 }, uGrow: { value: growth ? 0 : 1 }, uGlow: { value: opts.glow ?? 0.2 }, uStars: { value: opts.stars === false ? 0 : 1 } },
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
    const minCell = Math.min(opts.cell?.[0] ?? 6.5, innerWidth < 600 ? 4.4 : Infinity);
    const cw = Math.round(Math.max(minCell, Math.min(opts.cell?.[1] ?? 9, W / (opts.cols ?? 120))) * dpr);
    mat.uniforms.uCell.value.set(cw, cw * 2);
    mat.uniforms.uLens.value = Math.min(size.x, size.y) * 0.2;
    if (opts.onResize) opts.onResize({ W, H, camera });
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  let pointer = null, lensOn = 0;
  const onMove = (e) => {
    const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    pointer = x >= 0 && y >= 0 && x <= r.width && y <= r.height && !REDUCE ? [x, y] : null;
  };
  addEventListener("pointermove", onMove, { passive: true });
  host.addEventListener("pointerleave", () => { pointer = null; });

  let visible = true, raf = 0, last = performance.now(), t = 0, disposed = false;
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
    THREE, scene, camera, group, renderer,
    onFrame(fn) { frameFns.push(fn); },
    /** Project a world point to host pixels. */
    project(v) { v3.copy(v).project(camera); return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H]; },
    get pointer() { return pointer; },
    dispose() { disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); seenIo.disconnect(); removeEventListener("pointermove", onMove); target.dispose(); glyphs.dispose(); renderer.dispose(); canvas.remove(); },
  };
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    t += REDUCE ? 0 : dt;
    if (growth && growT < GROW_S) {
      if (!growing && seen && preloaded()) { growing = true; host.dataset.grow = "on"; }
      if (growing) growT = Math.min(GROW_S, growT + dt);
      growth.set(growT);
      mat.uniforms.uGrow.value = Math.min(1, growT / FRONT_S);
      if (growT >= GROW_S) host.dataset.grow = "done";
    }
    mat.uniforms.uTime.value = t;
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
  const start = () => { last = performance.now(); raf = requestAnimationFrame(frame); };
  if (renderer.compileAsync) renderer.compileAsync(scene, camera).then(start, start); else start();
  return api;
}
