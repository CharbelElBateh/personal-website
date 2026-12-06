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
  uniform float uLens;
  varying vec2 vUv;
  const float NR = ${RAMP.length.toFixed(1)}, NA = ${GLYPHS.length.toFixed(1)};
  const vec3 GOLD = vec3(0.79, 0.66, 0.43), CREAM = vec3(0.91, 0.886, 0.82), DEEP = vec3(0.37, 0.29, 0.17);
  vec4 cellC(vec2 cell) {
    vec2 c = (cell + 0.5) * uCell / uRes, o = 0.25 * uCell / uRes;
    return 0.25 * (texture2D(tScene, c - o) + texture2D(tScene, c + o) + texture2D(tScene, c + vec2(o.x, -o.y)) + texture2D(tScene, c + vec2(-o.x, o.y)));
  }
  float lum(vec4 c) { return dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); }
  void main() {
    vec2 px = vUv * uRes, cell = floor(px / uCell);
    vec4 cc = cellC(cell);
    float L = lum(cc);
    float tl = lum(cellC(cell + vec2(-1., 1.))), t = lum(cellC(cell + vec2(0., 1.))), tr = lum(cellC(cell + vec2(1., 1.)));
    float l = lum(cellC(cell + vec2(-1., 0.))), r = lum(cellC(cell + vec2(1., 0.)));
    float bl = lum(cellC(cell + vec2(-1., -1.))), b = lum(cellC(cell + vec2(0., -1.))), br = lum(cellC(cell + vec2(1., -1.)));
    float gx = (tr + 2. * r + br) - (tl + 2. * l + bl), gy = (tl + 2. * t + tr) - (bl + 2. * b + br);
    float mag = length(vec2(gx, gy));
    float tone = clamp(pow(L / (1.0 + L), 0.8) * 1.5, 0.0, 0.999);        // Reinhard L/(1+L), lifted
    float idx = floor(tone * NR);
    if (mag > 1.4 * (0.25 + L) && cc.a > 0.4) {
      float e = mod(degrees(atan(gy, gx)) + 90., 180.);
      idx = NR + (e < 22.5 || e >= 157.5 ? 2. : e < 67.5 ? 1. : e < 112.5 ? 0. : 3.);
    }
    vec2 lc = fract(px / uCell);
    float mask = texture2D(tGlyphs, vec2((idx + lc.x) / NA, lc.y)).r;
    // ink: deep burnished gold in shade, gold in light, cream in highlights, tinted by the metal itself
    vec3 hue = cc.a > 0.01 ? cc.rgb / max(max(cc.r, max(cc.g, cc.b)), 1e-3) : GOLD;
    vec3 ramp = tone < 0.55 ? mix(DEEP, GOLD, tone / 0.55) : mix(GOLD, CREAM * 1.12, (tone - 0.55) / 0.45);
    vec3 ink = mix(ramp, ramp * hue * 1.15, 0.35);
    vec4 glyph = vec4(ink * mask, mask * clamp(cc.a * 1.6, 0.0, 1.0));
    // loupe: the lit metal itself, ringed in gold
    float d = distance(px, uPointer.xy);
    float lens = uPointer.z * smoothstep(uLens, uLens * 0.6, d);
    float ring = uPointer.z * smoothstep(1.5, 0.0, abs(d - uLens * 0.8)) * 0.6;
    vec4 outc = mix(glyph, texture2D(tScene, vUv), lens);
    outc.rgb += GOLD * ring; outc.a = max(outc.a, ring);
    gl_FragColor = outc;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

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
  const rim = new THREE.DirectionalLight(0xc9a96e, 2.2); rim.position.set(5, -2, -6); scene.add(rim);
  scene.add(new THREE.AmbientLight(0x3a2f1c, 0.6));
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 30, 1, 0.1, 200);
  const group = new THREE.Group(); scene.add(group);
  const materials = makeMaterials();
  const frameFns = [];
  build({ THREE, scene, group, gear, materials, camera, meshAngle });

  // ascii pass
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const glyphs = glyphAtlas();
  const mat = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { tScene: { value: target.texture }, tGlyphs: { value: glyphs }, uRes: { value: new THREE.Vector2() }, uCell: { value: new THREE.Vector2(8, 16) }, uPointer: { value: new THREE.Vector3() }, uLens: { value: 120 } },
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
  const v3 = new THREE.Vector3();
  const api = {
    THREE, scene, camera, group, renderer,
    onFrame(fn) { frameFns.push(fn); },
    /** Project a world point to host pixels. */
    project(v) { v3.copy(v).project(camera); return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H]; },
    get pointer() { return pointer; },
    dispose() { disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", onMove); target.dispose(); glyphs.dispose(); renderer.dispose(); canvas.remove(); },
  };
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    t += REDUCE ? 0 : dt;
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
