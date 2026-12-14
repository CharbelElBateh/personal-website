/* ==========================================================================
   cosmos — the kit every plate is built from: glowing particle clouds,
   banded planets, rings, orbits, hot discs. Everything is drawn through
   mech3d's coloured glyph pass, so light lives in colour: unlit, additive
   materials for anything that shines, standard materials for what is lit.
   ========================================================================== */
import * as THREE from "three";
import { hash, TAU } from "./specimen.js";

export const C = (h) => new THREE.Color(h);

/** Additive particle cloud. positions/colours are flat arrays (xyz, rgb). */
export function cloud(positions, colours, size = 0.06, opacity = 1) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  const mat = new THREE.PointsMaterial({ size, vertexColors: true, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return pts;
}

/** Unlit glowing material (for stars, discs, beams). */
export function glow(colour, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color: colour, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
}

/** Horizontal bands for a gas giant: stops = [[t, "#hex"], …]; turbulence wobbles the band edges. */
export function bandTexture(stops, { seed = 1, turbulence = 0.03, storms = 2 } = {}) {
  const W = 512, H = 256, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), img = g.createImageData(W, H), c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let t = y / H + Math.sin((x / W) * TAU * 3 + y * 0.09 + seed) * turbulence + Math.sin((x / W) * TAU * 7 + seed * 3) * turbulence * 0.4;
    t = Math.min(0.999, Math.max(0, t));
    let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [t0, h0] = stops[i], [t1, h1] = stops[i + 1];
    a.set(h0); b.set(h1); c.copy(a).lerp(b, Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
    c.multiplyScalar(0.9 + 0.2 * hash(Math.floor(x / 6) + Math.floor(y / 3) * 97 + seed));
    const k = (y * W + x) * 4; img.data[k] = c.r * 255; img.data[k + 1] = c.g * 255; img.data[k + 2] = c.b * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let s = 0; s < storms; s++) {                                   // great-red-spot style ovals
    const x = hash(seed * 7 + s) * W, y = (0.3 + hash(seed * 3 + s) * 0.4) * H;
    const gr = g.createRadialGradient(x, y, 2, x, y, 26); gr.addColorStop(0, "rgba(255,120,70,0.9)"); gr.addColorStop(1, "rgba(255,120,70,0)");
    g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1.9, 1); g.translate(-x, -y); g.beginPath(); g.arc(x, y, 26, 0, TAU); g.fill(); g.restore();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  return tex;
}
export function planet(radius, map, { emissive = 0.12, roughness = 0.85 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ map, roughness, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: emissive });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat);
}

/** A flat annulus in the XZ plane, coloured by radius through `fn(t, angle) → Color`. */
export function annulus(inner, outer, fn, { radial = 24, around = 256 } = {}) {
  const geo = new THREE.RingGeometry(inner, outer, around, radial);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z), t = (r - inner) / (outer - inner), ang = Math.atan2(z, x);
    fn(c, t, ang, r); col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

/** A thin circle (an orbit) in the XZ plane. */
export function orbit(r, colour = "#6f7aa8", tube = 0.012) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 220), glow(colour));
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Hot-body colour for t in 0 (white-hot) … 1 (dull red, fading). */
const HEAT = [[0, "#fffaf0"], [0.18, "#ffe39a"], [0.4, "#ffab3d"], [0.65, "#ff5a1f"], [0.85, "#a3200e"], [1, "#1a0300"]].map(([t, h]) => [t, C(h)]);   // parsed once: plates call heat() per particle, per frame
export function heat(c, t) {
  let i = 0; while (i < HEAT.length - 2 && t > HEAT[i + 1][0]) i++;
  const [t0, c0] = HEAT[i], [t1, c1] = HEAT[i + 1];
  return c.copy(c0).lerp(c1, Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
}

/** Points scattered in a soft blob (gaussian-ish), for nebulae and comae. */
export function blob(n, sx, sy, sz, colourFn, seed = 1) {
  const p = [], c = [], col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = hash(i * 3.1 + seed), v = hash(i * 7.7 + seed), w = hash(i * 1.3 + seed), q = hash(i * 9.9 + seed);
    const r = Math.pow(u, 0.6), th = v * TAU, ph = Math.acos(2 * w - 1);
    const x = r * Math.sin(ph) * Math.cos(th) * sx, y = r * Math.cos(ph) * sy, z = r * Math.sin(ph) * Math.sin(th) * sz;
    p.push(x, y, z); colourFn(col, r, q, i); c.push(col.r, col.g, col.b);
  }
  return { p, c };
}
export { hash, TAU };
