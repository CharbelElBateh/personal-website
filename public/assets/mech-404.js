/* ==========================================================================
   404 — "The missing tooth", in 3D (drawn in glyphs by mech3d.js).

   A gold spoked wheel that has lost one tooth, centred and close to the
   camera (about 45% of the frame's width), so the gap at its top is the first
   thing read; a bronze pinion drives it from the right. The wheel is carried
   a quarter turn until the gap reaches the mesh; then nothing holds it, it
   slips back five teeth, overshoots and catches (exaggeration, motion.md §9:
   one exaggerated beat, kept short), and the pinion tries again. Three tries,
   then it rests, gap at the top: the list of pages is the way on, not the
   animation (motion.md §0: motion must not compete with the primary path).
   The lost tooth, a small gold wedge, lies on the plate below. The camera sits
   a little right of and above the wheel, so its rim and teeth show their
   thickness. Reduced motion: the rest pose, gap at the top.

   Gears after Freeth et al., Nature 444, 2006 (triangular teeth); meshing
   wheels turn at ω_c = −ω_p · N_p / N_c, pitch radius r = m·N/2.
   Served at any depth: the page is `rooted` (<base> at the site root), so this
   module and its "./mech3d.js" import resolve from /assets/ either way.
   ========================================================================== */
import { createMechanism, meshAngle, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const M = 0.2;                         // teeth: fine enough that the rim reads as a regular serration, so one break in it pops (Gestalt: a break in a pattern)
// The wheel sits centred, close to the camera; the pinion drives it from the right. The wheel
// turns clockwise, so its gap waits at the top (in silhouette against the black, the first thing
// read), is carried down to the mesh, slips back up to the top, and the pinion tries again.
const N_DRIVE = 8, N_WHEEL = 20;
const CONTACT = 0;                     // where the pinion meets the wheel, seen from the wheel's centre (3 o'clock)
const STEP = 5;                        // teeth per try: the gap starts a quarter turn (12 o'clock) before the mesh
const MESH_AT = CONTACT + Math.PI;     // line of centres pinion → wheel
const R_DRIVE = (M * N_DRIVE) / 2, R_WHEEL = (M * N_WHEEL) / 2, R_TIP = R_WHEEL + M;
const WHEEL = [(R_DRIVE + R_WHEEL) * Math.cos(MESH_AT), (R_DRIVE + R_WHEEL) * Math.sin(MESH_AT)];
const FLOOR_Y = WHEEL[1] - R_TIP - 0.28;
const DELAY = 0.9;                     // let the heading land first (staging, motion.md §4)
const DRIVE = 1.7, CYCLE = 3.3, TRIES = 3;
const SLIP_W = 17, SLIP_Z = 0.34;      // the slip: underdamped, ~30 % overshoot, settles in ~0.5 s
const STILL_T = 0;                     // reduced motion: the rest pose, gap at the top
const YAW = 12 * DEG, PITCH = 10 * DEG; // camera bearing: a little right of and above, so the rim's thickness shows
const WHEEL_SHARE = 0.45;              // the wheel's tip diameter, as a share of the frame's width

const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
/** Unit step response of an underdamped spring: 0 → 1 with overshoot. */
function slip(tau) {
  if (tau <= 0) return 0;
  const wd = SLIP_W * Math.sqrt(1 - SLIP_Z * SLIP_Z);
  return 1 - Math.exp(-SLIP_Z * SLIP_W * tau) * (Math.cos(wd * tau) + (SLIP_Z / Math.sqrt(1 - SLIP_Z * SLIP_Z)) * Math.sin(wd * tau));
}
/** Pinion advance u (in its teeth) and slips taken, at time t. */
function state(t) {
  const tt = Math.max(0, t - DELAY);
  const c = Math.min(TRIES - 1, Math.floor(tt / CYCLE));
  const local = tt - c * CYCLE;
  return { u: STEP * c + STEP * easeInOut(Math.min(1, local / DRIVE)), slips: c + slip(local - DRIVE) };
}

/**
 * A wheel outline: N teeth on pitch radius r = m·N/2, triangular but blunted at the tip (a sharp
 * star of teeth reads as foliage in glyphs; a flat land reads as a tooth), a narrow rim and big
 * spoke windows (so the wheel reads as a wheel, not a disc), a bore. Tooth `missing` is broken
 * off at the root.
 */
function wheelShape(THREE, n, m, spokes, missing = -1) {
  const r = (m * n) / 2, rTip = r + m, rRoot = r - 1.2 * m, land = 0.12;   // tip land, in pitches
  const s = new THREE.Shape();
  const at = (a, rr) => [Math.cos(a) * rr, Math.sin(a) * rr];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 0.5 - land) / n) * TAU, a2 = ((i + 0.5 + land) / n) * TAU;
    const [x, y] = at(a0, rRoot);
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    const rt = i === missing ? rRoot + (rTip - rRoot) * 0.12 : rTip;       // broken off at the root
    s.lineTo(...at(a1, rt)); s.lineTo(...at(a2, rt));
  }
  s.closePath();
  const rimIn = rRoot - 1.15 * m, hub = Math.max(1.4 * m, r * 0.22), w = 0.42 * m;
  for (let k = 0; k < spokes && rimIn > hub + m; k++) {
    const a0 = (k / spokes) * TAU, a1 = ((k + 1) / spokes) * TAU;
    const dOut = Math.asin(Math.min(0.9, w / rimIn)), dIn = Math.asin(Math.min(0.9, w / hub));
    const h = new THREE.Path();
    h.absarc(0, 0, rimIn, a0 + dOut, a1 - dOut, false);
    h.lineTo(Math.cos(a1 - dIn) * hub, Math.sin(a1 - dIn) * hub);
    h.absarc(0, 0, hub, a1 - dIn, a0 + dIn, true);
    h.closePath();
    s.holes.push(h);
  }
  const bore = new THREE.Path(); bore.absarc(0, 0, 0.6 * m, 0, TAU, true); s.holes.push(bore);
  return s;
}
/** Extruded and bevelled like mech3d's gear(), thickness centred on z = 0. */
function wheelMesh(THREE, shape, depth, m, material) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: m * 0.18, bevelSize: m * 0.12, bevelSegments: 2, curveSegments: 28 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, material);
}

/** Camera on the YAW/PITCH bearing, aimed at the wheel's centre, near enough that the wheel spans WHEEL_SHARE of the width (less if the frame is short). */
function fitView(THREE, camera, W, H) {
  const tanV = Math.tan((camera.fov * Math.PI) / 360), aspect = W / H;
  const d = Math.max(R_TIP / (WHEEL_SHARE * tanV * aspect), R_TIP / (0.86 * tanV));
  const aim = new THREE.Vector3(WHEEL[0], WHEEL[1] + 0.12, 0);
  camera.position.set(aim.x + d * Math.sin(YAW) * Math.cos(PITCH), aim.y + d * Math.sin(PITCH), d * Math.cos(YAW) * Math.cos(PITCH));
  camera.lookAt(aim);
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

function mount404(host) {
  const pD = TAU / N_DRIVE, pW = TAU / N_WHEEL;
  const phi0 = -Math.PI / 2;
  // lose the tooth that sits at the mesh when the first drive ends: the gap arrives just then
  const phiEnd = meshAngle(N_DRIVE, N_WHEEL, phi0 + STEP * pD, MESH_AT);
  const missing = ((Math.floor((((MESH_AT + Math.PI - phiEnd) * N_WHEEL) / TAU) % N_WHEEL)) + N_WHEEL) % N_WHEEL;
  const parts = {};
  let T;

  const mech = createMechanism(host, ({ THREE, scene, group, materials: shared }) => {
    const materials = legible(THREE, scene, shared);
    // the wheel is the subject: an even, bright gold face (dense glyphs) against which the gap and the
    // spoke windows read as clean black; the pinion stays a darker bronze, secondary
    materials.gold.roughness = 0.5; materials.gold.emissive = new THREE.Color(0x4a3412);
    const depth = M * 1.6;
    parts.drive = wheelMesh(THREE, wheelShape(THREE, N_DRIVE, M, 0), depth, M, materials.bronze);
    parts.wheel = wheelMesh(THREE, wheelShape(THREE, N_WHEEL, M, 4, missing), depth, M, materials.gold);
    parts.wheel.position.set(WHEEL[0], WHEEL[1], 0);
    group.add(parts.drive, parts.wheel);
    for (const [x, y] of [[0, 0], WHEEL]) {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(M * 0.5, M * 0.5, 0.95, 20), materials.marble);
      a.rotation.x = Math.PI / 2; a.position.set(x, y, -0.1); group.add(a);
    }
    // the plate it all stands on, and the lost tooth lying on it, tipped on its side
    const floor = new THREE.Mesh(new THREE.BoxGeometry(R_TIP * 2 + 2.4, 0.08, 1.6), materials.dark);
    floor.position.set(WHEEL[0], FLOOR_Y - 0.04, 0.2); group.add(floor);
    const r = R_WHEEL, rTip = r + M, rRoot = r - 1.2 * M, half = Math.PI / N_WHEEL;
    const tooth = new THREE.Shape();
    tooth.moveTo(-Math.sin(half) * rRoot, 0); tooth.lineTo(0, rTip - rRoot); tooth.lineTo(Math.sin(half) * rRoot, 0); tooth.closePath();
    const tGeo = new THREE.ExtrudeGeometry(tooth, { depth, bevelEnabled: true, bevelThickness: M * 0.18, bevelSize: M * 0.1, bevelSegments: 2 });
    // fallen over onto one flank, its triangular face to the viewer so the profile reads
    const b = Math.sin(half) * rRoot, h = rTip - rRoot;
    tGeo.rotateZ(-Math.atan2(h, -b));
    tGeo.computeBoundingBox();
    const bb = tGeo.boundingBox;
    tGeo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -depth / 2);
    parts.tooth = new THREE.Mesh(tGeo, materials.gold);
    parts.tooth.position.set(WHEEL[0] - R_WHEEL * 0.55, FLOOR_Y + 0.01, 0.55);
    parts.tooth.rotation.y = -0.35;
    group.add(parts.tooth);

    T = THREE;
  }, {
    cell: [4.6, 6.5], cols: 170, fov: 34,
    onResize: ({ W, H, camera }) => fitView(T, camera, W, H),
  });
  if (!mech) return null;

  mech.onFrame((t) => {
    const s = state(REDUCE ? STILL_T : t);
    const phiD = phi0 + s.u * pD;
    parts.drive.rotation.z = phiD;
    // the wheel follows the mesh, minus whatever it has slipped back (whole teeth keep the mesh true)
    parts.wheel.rotation.z = meshAngle(N_DRIVE, N_WHEEL, phiD, MESH_AT) + s.slips * STEP * pW;
  });
  return mech;
}

const host = document.querySelector("[data-missing-tooth]");
if (host) mount404(host);
