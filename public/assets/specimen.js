/* ==========================================================================
   specimen — the natural-history kit every plate is built from.
   Procedural lilies (petals recurve and carry freckles, stamens, a pistil),
   buds, stems and leaves; a camera fit; projected DOM labels; and the
   row <-> part hover link. Everything is drawn by mech3d's glyph pass, so
   colour lives in vertex colours and a little emissive keeps petals legible
   as dense glyphs in shade.
   ========================================================================== */
import * as THREE from "three";

export const TAU = Math.PI * 2;
const C = (h) => new THREE.Color(h);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* palettes taken from real lilies and garden flowers (base → tip, freckle) */
export const BLOOMS = [
  { base: "#fff6e8", tip: "#ffffff", freck: "#c2185b", name: "white" },
  { base: "#ffd54a", tip: "#ff7a1a", freck: "#7a2e00", name: "tiger" },
  { base: "#ffe3f0", tip: "#ff4f9a", freck: "#8e0f4c", name: "stargazer" },
  { base: "#fff3b0", tip: "#ffcf2e", freck: "#a35c00", name: "yellow" },
  { base: "#f7d6ff", tip: "#b44dff", freck: "#4a0a7a", name: "violet" },
  { base: "#ffd9c4", tip: "#ff5a3c", freck: "#7d1a08", name: "coral" },
];
export const GREEN = { stem: "#3f9b4a", leaf: "#58b85a", dark: "#2a6b33" };

/* ---------------------------------------------------------------- materials */
export function vmat({ emissive = 0x000000, emissiveIntensity = 0.22, roughness = 0.55, metalness = 0 } = {}) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness, metalness, emissive, emissiveIntensity });
}
export function smat(color, { emissive, emissiveIntensity = 0.18, roughness = 0.55, metalness = 0 } = {}) {
  return new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness, metalness, emissive: emissive ?? color, emissiveIntensity });
}
function paint(geo, fn) {
  const pos = geo.attributes.position, uv = geo.attributes.uv, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { fn(c, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, i); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

/* ---------------------------------------------------------------- petal */
/** A lily petal along +y: pointed, widest a third up, cupped across, recurved back at the tip. */
export function petalGeometry({ length = 1, width = 0.3, curl = 0.55, cup = 0.5, segW = 8, segL = 20 } = {}) {
  const geo = new THREE.PlaneGeometry(1, 1, segW, segL), pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i) * 2 - 1, v = uv.getY(i);
    const w = width * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.85) * (0.15 + 0.85 * Math.min(1, v * 6));
    const x = u * w;
    // the petal tilts outward along local +z: its edges cup inward (−z) and its tip throws back outward (+z)
    const z = -cup * u * u * w + curl * Math.pow(v, 2.4) * length;
    pos.setXYZ(i, x, v * length, z);
  }
  geo.computeVertexNormals();
  return geo;
}
function petalColours(geo, bloom, seed) {
  const base = C(bloom.base), tip = C(bloom.tip), freck = C(bloom.freck), mid = base.clone().lerp(tip, 0.5);
  return paint(geo, (c, u, v, i) => {
    const t = Math.pow(v, 0.8);
    c.copy(base).lerp(tip, t);
    if (Math.abs(u - 0.5) < 0.12) c.lerp(mid, 0.35);                                        // the midline
    if (v > 0.08 && v < 0.55 && Math.abs(u - 0.5) < 0.3 && hash(i * 1.7 + seed) < 0.12) c.copy(freck);   // freckles
  });
}

/* ---------------------------------------------------------------- flower */
/** A lily: two whorls of three petals, six stamens, a pistil. setOpen(0..1) splays it from bud to flat. */
export function lily({ bloom = BLOOMS[0], size = 1, seed = 1 } = {}) {
  const group = new THREE.Group(), petals = [];
  const outer = petalColours(petalGeometry({ length: size, width: 0.3 * size, curl: 0.5 }), bloom, seed);
  const inner = petalColours(petalGeometry({ length: size * 0.94, width: 0.36 * size, curl: 0.42 }), bloom, seed + 9);
  const mat = vmat({ emissive: C(bloom.tip), emissiveIntensity: 0.16 });
  // irregular on purpose: each petal turns, leans and scales a little differently, so a bloom never
  // reads as a regular six-pointed figure from any side
  for (let k = 0; k < 6; k++) {
    const pivot = new THREE.Group(); pivot.rotation.y = (k / 6) * TAU + (hash(seed * 7 + k) - 0.5) * 0.5;
    const p = new THREE.Mesh(k % 2 ? inner : outer, mat);
    const sc = 0.82 + hash(seed * 3 + k) * 0.3; p.scale.set(sc, sc * (0.9 + hash(seed + k * 5) * 0.2), sc);
    pivot.add(p); group.add(pivot); petals.push({ mesh: p, inner: k % 2 === 1, lean: (hash(seed * 11 + k) - 0.5) * 0.35 });
  }
  // stamens: filaments curving out of the throat, rust anthers
  const fil = smat("#d8e8a0", { emissiveIntensity: 0.25 }), anth = smat("#b5481c", { emissiveIntensity: 0.3 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.5, r = 0.32 * size, h = 0.78 * size;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(Math.cos(a) * r * 0.2, h * 0.7, Math.sin(a) * r * 0.2), new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.012 * size, 5), fil));
    const an = new THREE.Mesh(new THREE.SphereGeometry(0.045 * size, 8, 6), anth); an.scale.set(1, 0.5, 2.2);
    an.position.copy(curve.getPoint(1)); an.rotation.y = -a; group.add(an);
  }
  const pistil = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * size, 0.024 * size, 0.85 * size, 6), smat("#e9f5c8", { emissiveIntensity: 0.3 }));
  pistil.position.y = 0.42 * size; group.add(pistil);
  function setOpen(o) {
    // a trumpet that opens and recurves; never splayed flat
    for (const { mesh, inner: isIn, lean } of petals) mesh.rotation.x = lerp(0.12, (isIn ? 0.78 : 0.92) + lean, o);
  }
  setOpen(1);
  return { group, setOpen, petals, mat };
}

/** A closed bud: a long ellipsoid, green at the base flushing to the bloom's colour. */
export function bud({ bloom = BLOOMS[0], size = 1 } = {}) {
  const geo = new THREE.SphereGeometry(0.16 * size, 14, 12); geo.scale(1, 3.1, 1); geo.translate(0, 0.46 * size, 0);
  const g = C(GREEN.leaf), tip = C(bloom.tip).lerp(C(bloom.base), 0.3);
  paint(geo, (c, u, v) => c.copy(g).lerp(tip, Math.pow(v, 1.4)));
  return new THREE.Mesh(geo, vmat({ emissive: C(bloom.tip), emissiveIntensity: 0.12 }));
}

/* ---------------------------------------------------------------- stems and leaves */
export function stem(points, radius = 0.03, colour = GREEN.stem) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, radius, 7), smat(colour, { emissiveIntensity: 0.16 }));
  mesh.userData.curve = curve;
  return mesh;
}
export function leaf({ length = 0.9, width = 0.16, curl = 0.25 } = {}) {
  const geo = petalGeometry({ length, width, curl, cup: 0.9 });
  const d = C(GREEN.dark), l = C(GREEN.leaf);
  paint(geo, (c, u, v) => c.copy(d).lerp(l, 0.35 + 0.65 * v).lerp(C("#b5e88a"), Math.abs(u - 0.5) < 0.06 ? 0.5 : 0));
  return new THREE.Mesh(geo, vmat({ emissive: C(GREEN.leaf), emissiveIntensity: 0.12 }));
}
/** Place an object at a point on a stem, its +y along the stem's tangent there. */
export function onStem(obj, stemMesh, t) {
  const c = stemMesh.userData.curve, p = c.getPoint(t), tan = c.getTangent(t);
  obj.position.copy(p); obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize());
  return obj;
}

/* ---------------------------------------------------------------- camera fit */
/** Aim from `dir` at the points' centre and dolly until they fill `margin` of the frame. */
export function fitTo(camera, points, W, H, { dir = new THREE.Vector3(0, 0, 1), margin = 0.86, box = null } = {}) {
  // on a wide full-bleed head the object sits in the middle at about two-thirds of the height, leaving the sides for the text
  if (W > 700 && W / H > 1.15) margin *= 0.66;
  const c = new THREE.Vector3(); points.forEach((p) => c.add(p)); c.multiplyScalar(1 / Math.max(1, points.length));
  const q = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  let d = 10;
  for (let it = 0; it < 7; it++) {
    camera.position.copy(c).addScaledVector(dir, d); camera.lookAt(c); camera.updateMatrixWorld();
    let lx = Infinity, hx = -Infinity, ly = Infinity, hy = -Infinity;
    for (const p of points) { q.copy(p).project(camera); lx = Math.min(lx, q.x); hx = Math.max(hx, q.x); ly = Math.min(ly, q.y); hy = Math.max(hy, q.y); }
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    c.addScaledVector(right, ((lx + hx) / 2) * d * tanV * camera.aspect * 0.9).addScaledVector(up, ((ly + hy) / 2) * d * tanV * 0.9);
    d *= Math.max((hx - lx) / 2 / margin, (hy - ly) / 2 / margin);
  }
  camera.position.copy(c).addScaledVector(dir, d); camera.lookAt(c); camera.updateMatrixWorld();
  if (box) { // shift the framed subject into a sub-box of the panel
    camera.setViewOffset(W, H, (W / 2) - (box.l + box.r) / 2, (H / 2) - (box.t + box.b) / 2, W, H);
  } else camera.clearViewOffset();
  return d;
}
/** Sample world-space points from every mesh under `root` (for fitTo). */
export function samplePoints(root, per = 60) {
  root.updateMatrixWorld(true);
  const out = [], v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / per));
    for (let i = 0; i < pos.count; i += step) out.push(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone());
  });
  return out;
}

/* ---------------------------------------------------------------- labels */
/** DOM labels pinned to world points; mech.project() places them each frame. */
export function pinLabels(host, mech, items) {
  const layer = document.createElement("div"); layer.className = "spec-labels"; layer.setAttribute("aria-hidden", "true");
  host.append(layer);
  const els = items.map((it) => {
    const el = document.createElement(it.href ? "a" : "span");
    el.className = "spec-label"; if (it.href) { el.href = it.href; el.tabIndex = -1; }
    el.innerHTML = `<b>${it.k}</b>${it.v ? `<span>${it.v}</span>` : ""}`;
    if (it.side) el.dataset.side = it.side;
    layer.append(el); return el;
  });
  const v = new THREE.Vector3(), PAD = 10;
  mech.onFrame(() => {
    const W = host.clientWidth, H = host.clientHeight;
    items.forEach((it, i) => {
      it.at(v); let [x, y] = mech.project(v);
      // keep the whole label inside the plate: clamp by its own width for the side it hangs from
      const w = els[i].offsetWidth, side = it.side;
      const lo = side === "l" ? w + PAD : side === "r" ? PAD : w / 2 + PAD;
      const hi = side === "l" ? W - PAD : side === "r" ? W - w - PAD : W - w / 2 - PAD;
      x = Math.min(Math.max(x, lo), Math.max(lo, hi)); y = Math.min(Math.max(y, 16), H - 16);
      els[i].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    });
  });
  return els;
}

/* ---------------------------------------------------------------- rows <-> parts */
/** Hovering or focusing a row (or a key entry) lights the part with that id; returns the live id getter. */
export function linkRows(onLight) {
  let lit = null;
  const set = (id) => {
    if (id === lit) return; lit = id;
    document.querySelectorAll(".listing-item").forEach((el) => el.classList.toggle("is-mech-lit", el.id === id));
    document.querySelectorAll(".pd-entry[data-id]").forEach((el) => el.classList.toggle("is-lit", el.dataset.id === id));
    onLight(id);
  };
  document.querySelectorAll(".listing-row[data-id], .pd-entry[data-id]").forEach((el) => {
    el.addEventListener("pointerenter", () => set(el.dataset.id));
    el.addEventListener("focus", () => set(el.dataset.id));
    el.addEventListener("pointerleave", () => set(null));
    el.addEventListener("blur", () => set(null));
  });
  return () => lit;
}

/** Ease a number toward a target each frame (exponential, frame-rate independent). */
export const approach = (cur, to, dt, rate = 8) => cur + (to - cur) * (1 - Math.exp(-dt * rate));
export { lerp, hash };
