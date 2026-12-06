/* ==========================================================================
   Thanks — "Home", in 3D (drawn in glyphs by mech3d.js).

   One gold spoked wheel waits; a bronze pinion drops in from above (gravity:
   accelerating, ease-in), lands in mesh with one short bounce
   (follow-through, motion.md §6), and the pair turns one tooth together
   (ease-out): the click of something set in place. Then it is still
   (peak-end: one authored moment, no loop). Reduced motion: the settled frame.

   Gears after Freeth et al., Nature 444, 2006 (triangular teeth); meshing
   wheels turn at ω_c = −ω_p · N_p / N_c, pitch radius r = m·N/2.
   ========================================================================== */
import { createMechanism, meshAngle, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const M = 0.24;
const N_WHEEL = 14, N_PINION = 9, MESH_AT = 0.62;   // line of centres wheel → pinion: up and to the right
const R_WHEEL = (M * N_WHEEL) / 2, R_PINION = (M * N_PINION) / 2;
const PINION = [(R_WHEEL + R_PINION) * Math.cos(MESH_AT), (R_WHEEL + R_PINION) * Math.sin(MESH_AT)];
const DELAY = 0.7;          // after the heading has landed (staging, motion.md §4)
const FALL = 0.52;          // gravity: ease-in, accelerating into the mesh
const BOUNCE = 0.34;        // follow-through after landing
const CLICK = 0.32;         // the one-tooth turn that seats it (ease-out)
const FALL_H = 4.2;         // from above the frame's top edge
const TILT = [-0.32, 0.32, 0.02];      // 3/4 view, the same on every page (one physical model, motion.md §11)

const easeOut = (u) => 1 - Math.pow(1 - u, 3);
/** Pinion drop (0 = seated, 1 = a full fall above), its spin, and the click (0..1), at time t. */
function state(t) {
  const u = t - DELAY;
  if (u <= 0) return { drop: 1, spin: 0.9, click: 0 };
  if (u < FALL) { const p = u / FALL; return { drop: 1 - p * p, spin: 0.9 * (1 - p), click: 0 }; }
  const b = u - FALL;
  if (b < BOUNCE) {
    // one damped hop: up ~5 % of the fall, then down to rest
    return { drop: 0.05 * Math.exp(-7 * b) * Math.abs(Math.sin((Math.PI * b) / (BOUNCE / 2))) * (b < BOUNCE / 2 ? 1 : 0), spin: 0, click: 0 };
  }
  return { drop: 0, spin: 0, click: easeOut(Math.min(1, (b - BOUNCE) / CLICK)) };
}

/** Camera distance that fits world-space points in a W×H view, looking at the centre of their box. */
function fitCamera(camera, W, H, points, margin) {
  const lo = points[0].clone(), hi = points[0].clone();
  points.forEach((p) => { lo.min(p); hi.max(p); });
  const c = lo.add(hi).multiplyScalar(0.5);
  const tanV = Math.tan((camera.fov * Math.PI) / 360), aspect = W / H;
  let d = 0;
  for (const p of points) d = Math.max(d, p.z - c.z + Math.abs(p.x - c.x) / (tanV * aspect), p.z - c.z + Math.abs(p.y - c.y) / tanV);
  camera.position.set(c.x, c.y, c.z + d * margin);
  camera.lookAt(c);
  camera.updateMatrixWorld();
}

/** Shared metals made less mirror-like so flat faces take the key light and read as dense glyphs (see mech-contact.js). */
function legible(THREE, scene, shared) {
  const m = {};
  for (const [k, v] of Object.entries(shared)) m[k] = v.clone();
  m.gold.metalness = 0.6; m.gold.roughness = 0.42;
  m.bronze.metalness = 0.55; m.bronze.roughness = 0.5;
  const fill = new THREE.DirectionalLight(0xffe2b8, 1.1); fill.position.set(1.5, 1, 8); scene.add(fill);
  return m;
}

function mountHome(host) {
  const parts = {};
  const fitPoints = [];
  const mech = createMechanism(host, ({ THREE, scene, group, gear, materials: shared }) => {
    const materials = legible(THREE, scene, shared);
    group.rotation.set(...TILT);
    parts.wheel = gear({ n: N_WHEEL, module: M, spokes: 4, material: materials.gold });
    parts.pinion = gear({ n: N_PINION, module: M, spokes: 0, material: materials.bronze });
    group.add(parts.wheel, parts.pinion);
    const arbor = () => { const a = new THREE.Mesh(new THREE.CylinderGeometry(M * 0.5, M * 0.5, 0.95, 20), materials.marble); a.rotation.x = Math.PI / 2; return a; };
    const wa = arbor(); wa.position.z = -0.1; group.add(wa);
    parts.pinionArbor = arbor(); group.add(parts.pinionArbor);
    group.updateMatrixWorld(true);
    const x0 = -R_WHEEL - M, x1 = PINION[0] + R_PINION + M, y0 = -R_WHEEL - M, y1 = PINION[1] + R_PINION + M;
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) for (const z of [-0.3, 0.5]) fitPoints.push(new THREE.Vector3(x, y, z).applyMatrix4(group.matrixWorld));
  }, {
    cell: [5.5, 8], cols: 96,
    // phones: the frame is short and wide, so the camera backs off by aspect (fitCamera)
    onResize: ({ W, H, camera }) => fitCamera(camera, W, H, fitPoints, 1.04),
  });
  if (!mech) return null;

  mech.onFrame((t) => {
    const s = REDUCE ? { drop: 0, spin: 0, click: 1 } : state(t);
    const phiW = -Math.PI / 2 - s.click * (TAU / N_WHEEL);
    parts.wheel.rotation.z = phiW;
    const y = PINION[1] + s.drop * FALL_H;
    parts.pinion.position.set(PINION[0], y, 0);
    parts.pinionArbor.position.set(PINION[0], y, 0.05);
    parts.pinion.rotation.z = meshAngle(N_WHEEL, N_PINION, phiW, MESH_AT) + s.spin;
  });
  return mech;
}

const host = document.querySelector("[data-home-gear]");
if (host) mountHome(host);
