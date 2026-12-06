/* ==========================================================================
   Η · Contact — "The crank", in 3D (drawn in glyphs by mech3d.js).

   A crank handle (gold arm, marble knob) on a pinion that meshes a larger
   spoked wheel. On the wheel's arbor sits a ratchet wheel; a pawl rests in its
   teeth. A small counting dial to one side shows how far the letter has come.
   The letter drives it:
     · every keystroke advances the crank one pinion tooth (spring, ~150 ms;
       feedback inside one frame: Doherty threshold, design-laws ux-laws.md).
       The pawl rides the ratchet's ramps as it turns, as a real one would;
     · a field that passes validation lifts the pawl and drops it back with a
       short bounce (follow-through, motion.md §6) while it flashes cream, and
       the dial moves one notch (goal-gradient, ux-laws.md);
     · only when the form's real success path fires (`letter:sent`, dispatched
       by contact.astro after the mailto handoff or a Web3Forms success) does
       the crank make one full turn and the dial read "sent" (peak-end).
   Idle it is still: no ambient motion while someone is writing (motion.md §0).
   Reduced motion: every change snaps to its end state; the colour flash stays
   (it carries meaning, motion.md §14).

   Gears after Freeth et al., "Decoding the ancient Greek astronomical
   calculator known as the Antikythera Mechanism", Nature 444, 2006
   (triangular teeth). A wheel of N_c teeth driven by one of N_p turns at
   ω_c = −ω_p · N_p / N_c; pitch radius r = m·N/2 (mech3d.meshAngle).
   ========================================================================== */
import { createMechanism, meshAngle, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const M = 0.17;                         // module: teeth large enough to read as glyphs
const N_WHEEL = 24, N_PINION = 10, N_RATCHET = 12;
const MESH_AT = 1.35;                   // line of centres wheel → pinion: the crank stands above the wheel (tall column)
const R_WHEEL = (M * N_WHEEL) / 2, R_PINION = (M * N_PINION) / 2;
const PINION = [(R_WHEEL + R_PINION) * Math.cos(MESH_AT), (R_WHEEL + R_PINION) * Math.sin(MESH_AT)];
const ARM = 1.35;                       // crank arm, pinion arbor → knob
const RATCHET_R = 1.3, RATCHET_ROOT = 1.03;  // big saw teeth: the ratchet has to read in glyphs over the spokes
const PAWL_TIP_AT = 2.35;               // where the pawl's tip meets the ratchet (angle on the ratchet)
const PAWL_PIVOT = [-2.05, 1.75];        // the pawl's pivot post
const DIAL = [1.85, -2.4], DIAL_R = 0.62;
const DIAL_SWEEP = [Math.PI * 1.25, -Math.PI * 0.25]; // pointer travel, over the top, clockwise
const FIELDS = 4;
const Z_FRONT = 0.34;                   // plane of the ratchet, pawl and dial (in front of the train)
const TILT = [-0.32, 0.32, 0.02];       // 3/4 view, the same on every page (one physical model, motion.md §11)

/* Critically damped-ish spring (ζ ≈ 0.85): interruptible by construction (motion.md §13). */
function spring(s, dt, k, zeta = 0.85) {
  const c = 2 * zeta * Math.sqrt(k);
  s.v += (k * (s.to - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
}
const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

/** Camera distance that fits world-space points in a W×H view, looking at the centre of their box. */
function fitCamera(camera, W, H, points, margin) {
  const lo = points[0].clone(), hi = points[0].clone();
  points.forEach((p) => { lo.min(p); hi.max(p); });
  const c = lo.add(hi).multiplyScalar(0.5);
  const tanV = Math.tan((camera.fov * Math.PI) / 360), aspect = W / H;
  let d = 0;
  for (const p of points) {
    const x = Math.abs(p.x - c.x), y = Math.abs(p.y - c.y), z = p.z - c.z;
    d = Math.max(d, z + x / (tanV * aspect), z + y / tanV);
  }
  camera.position.set(c.x, c.y, c.z + d * margin);
  camera.lookAt(c);
  camera.updateMatrixWorld();
}

/** Ratchet outline: saw teeth (a steep face and a ramp), so it only turns one way. */
function ratchetShape(THREE) {
  const s = new THREE.Shape();
  for (let i = 0; i < N_RATCHET; i++) {
    const a0 = (i / N_RATCHET) * TAU, a1 = ((i + 0.92) / N_RATCHET) * TAU;
    if (i === 0) s.moveTo(Math.cos(a0) * RATCHET_ROOT, Math.sin(a0) * RATCHET_ROOT);
    else s.lineTo(Math.cos(a0) * RATCHET_ROOT, Math.sin(a0) * RATCHET_ROOT);
    s.lineTo(Math.cos(a0) * RATCHET_R, Math.sin(a0) * RATCHET_R);       // the face the pawl holds
    s.lineTo(Math.cos(a1) * RATCHET_ROOT, Math.sin(a1) * RATCHET_ROOT); // the ramp
  }
  s.closePath();
  const bore = new THREE.Path(); bore.absarc(0, 0, 0.12, 0, TAU, true); s.holes.push(bore);
  return s;
}

/** The shared metals, made less mirror-like so their faces take the key light and read as dense glyphs
    (a full mirror shows only the dark room on a flat face, which the ASCII pass draws as faint dashes);
    plus a soft fill from the viewer's side. The loupe still shows lit metal. */
function legible(THREE, scene, shared) {
  const m = {};
  for (const [k, v] of Object.entries(shared)) m[k] = v.clone();
  m.gold.metalness = 0.6; m.gold.roughness = 0.42;
  m.bronze.metalness = 0.55; m.bronze.roughness = 0.5;
  const fill = new THREE.DirectionalLight(0xffe2b8, 1.1); fill.position.set(1.5, 1, 8); scene.add(fill);
  return m;
}

export function mountCrank(host, form) {
  const crank = { x: 0, v: 0, to: 0 };    // crank (pinion) angle offset, radians
  const pawl = { x: 0, v: 0, to: 0 };     // pawl lift about its pivot, radians
  const dial = { x: 0, v: 0, to: 0 };     // dial progress 0..1 (1 = sent)
  let turn = null;                        // the full turn on send: { t0 }
  let sent = false, flashUntil = 0;
  const valid = new Set();
  const parts = {};
  const fitPoints = [];

  const mech = createMechanism(host, ({ THREE, scene, group, gear, materials: shared }) => {
    group.rotation.set(...TILT);
    const materials = legible(THREE, scene, shared);
    const arbor = (x, y, z, len, r = M * 0.5) => {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), materials.marble);
      a.rotation.x = Math.PI / 2; a.position.set(x, y, z); group.add(a); return a;
    };
    // the train
    parts.wheel = gear({ n: N_WHEEL, module: M, spokes: 4, material: materials.gold });
    parts.pinion = gear({ n: N_PINION, module: M, spokes: 0, material: materials.bronze });
    parts.pinion.position.set(PINION[0], PINION[1], 0);
    group.add(parts.wheel, parts.pinion);
    arbor(0, 0, 0.05, 0.9); arbor(PINION[0], PINION[1], 0.2, 0.8);

    // the crank: boss on the pinion's arbor, gold arm, marble knob standing toward the viewer
    parts.crank = new THREE.Group(); parts.crank.position.set(PINION[0], PINION[1], 0.5); group.add(parts.crank);
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 24), materials.gold);
    boss.rotation.x = Math.PI / 2; parts.crank.add(boss);
    const armGeo = new THREE.BoxGeometry(ARM, 0.24, 0.1); armGeo.translate(ARM / 2, 0, 0);
    parts.crank.add(new THREE.Mesh(armGeo, materials.gold));
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 20), materials.gold);
    eye.rotation.x = Math.PI / 2; eye.position.x = ARM; parts.crank.add(eye);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.6, 24), materials.marble);
    handle.rotation.x = Math.PI / 2; handle.position.set(ARM, 0, 0.34); parts.crank.add(handle);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), materials.marble);
    cap.position.set(ARM, 0, 0.66); parts.crank.add(cap);

    // ratchet on the wheel's arbor, in front of the wheel
    const rGeo = new THREE.ExtrudeGeometry(ratchetShape(THREE), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 1, curveSegments: 16 });
    rGeo.translate(0, 0, -0.06);
    parts.ratchet = new THREE.Mesh(rGeo, materials.bronze); parts.ratchet.position.z = Z_FRONT; group.add(parts.ratchet);

    // pawl: a lever from its pivot post to a hooked tip that rests on the ratchet
    const tip = [Math.cos(PAWL_TIP_AT) * (RATCHET_R - 0.02), Math.sin(PAWL_TIP_AT) * (RATCHET_R - 0.02)];
    const dx = tip[0] - PAWL_PIVOT[0], dy = tip[1] - PAWL_PIVOT[1], len = Math.hypot(dx, dy);
    parts.pawlRest = Math.atan2(dy, dx);
    parts.pawl = new THREE.Group(); parts.pawl.position.set(PAWL_PIVOT[0], PAWL_PIVOT[1], Z_FRONT); group.add(parts.pawl);
    const lever = new THREE.Shape();
    lever.moveTo(0, -0.15); lever.lineTo(len - 0.3, -0.11); lever.lineTo(len, -0.02); lever.lineTo(len - 0.26, 0.13); lever.lineTo(0, 0.15);
    lever.absarc(0, 0, 0.15, Math.PI / 2, -Math.PI / 2, false);
    const lGeo = new THREE.ExtrudeGeometry(lever, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 });
    lGeo.translate(0, 0, -0.05);
    parts.lever = new THREE.Mesh(lGeo, materials.gold); parts.pawl.add(parts.lever);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 16), materials.marble);
    post.rotation.x = Math.PI / 2; post.position.set(PAWL_PIVOT[0], PAWL_PIVOT[1], 0); group.add(post);

    // counting dial: dark face, gold bezel, five notches (four fields, then "sent"), marble pointer
    const dg = new THREE.Group(); dg.position.set(DIAL[0], DIAL[1], Z_FRONT - 0.1); group.add(dg);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(DIAL_R, DIAL_R, 0.06, 64), materials.dark);
    face.rotation.x = Math.PI / 2; dg.add(face);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(DIAL_R, 0.045, 10, 96), materials.gold);
    bezel.position.z = 0.04; dg.add(bezel);
    parts.notches = [];
    for (let i = 0; i <= FIELDS; i++) {
      const a = DIAL_SWEEP[0] + ((DIAL_SWEEP[1] - DIAL_SWEEP[0]) * (i + 1)) / (FIELDS + 1);
      const big = i === FIELDS;
      const nm = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.2 : 0.15, big ? 0.09 : 0.065, 0.06), materials.bronze);
      nm.position.set(Math.cos(a) * (DIAL_R - 0.17), Math.sin(a) * (DIAL_R - 0.17), 0.06); nm.rotation.z = a;
      dg.add(nm); parts.notches.push(nm);
    }
    const pg = new THREE.BoxGeometry(DIAL_R - 0.2, 0.055, 0.04); pg.translate((DIAL_R - 0.2) / 2, 0, 0);
    parts.pointer = new THREE.Mesh(pg, materials.marble); parts.pointer.position.z = 0.1; dg.add(parts.pointer);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 16), materials.gold);
    hub.rotation.x = Math.PI / 2; hub.position.z = 0.1; dg.add(hub);
    parts.materials = materials;

    // frame: the wheel, everywhere the knob can reach, the pawl post, the dial and its reading
    const ext = [
      [-R_WHEEL - 0.4, -R_WHEEL - 0.4], [R_WHEEL + 0.4, R_WHEEL + 0.4],
      [PINION[0] + ARM + 0.25, PINION[1] + ARM + 0.25], [PINION[0] - ARM - 0.2, PINION[1] + ARM + 0.25],
      [PAWL_PIVOT[0] - 0.25, PAWL_PIVOT[1] + 0.25], [DIAL[0] + DIAL_R + 0.15, DIAL[1] - DIAL_R - 0.5],
    ];
    group.updateMatrixWorld(true);
    for (const [x, y] of ext) for (const z of [-0.3, 0.7]) fitPoints.push(new THREE.Vector3(x, y, z).applyMatrix4(group.matrixWorld));
  }, {
    cell: [5.5, 8], cols: 96,
    // phones: the column is square-ish, so the camera backs off by aspect (fitCamera)
    onResize: ({ W, H, camera }) => fitCamera(camera, W, H, fitPoints, W < 480 ? 1.02 : 1.06),
  });
  if (!mech) return null;
  const { THREE } = mech;

  // the dial's reading, in the mono register under the dial (projected DOM text)
  const read = document.createElement("span");
  read.className = "crank-read";
  host.appendChild(read);
  const readAt = new THREE.Vector3(DIAL[0], DIAL[1] - DIAL_R - 0.32, Z_FRONT);
  const v = new THREE.Vector3();
  let readText = "";

  const pStep = TAU / N_PINION;
  mech.onFrame((t, dt) => {
    const now = performance.now() / 1000;
    if (REDUCE) { crank.x = crank.to; pawl.x = pawl.to; dial.x = dial.to; crank.v = pawl.v = dial.v = 0; }
    else {
      // timing encodes weight (motion.md §1): tooth steps ~150 ms, the pawl's bounce snappier, the dial heavier (~300 ms)
      spring(crank, dt, 520); spring(pawl, dt, 900, 0.45); spring(dial, dt, 160, 0.8);
    }
    let extra = 0;
    if (turn) {
      // one full turn: ease in-out over 1.2 s (a rare authored moment earns the long band, motion.md §1)
      const u = Math.min(1, (now - turn.t0) / 0.75);   // one quick full turn: the send is the peak, not a wait
      extra = TAU * easeInOut(u);
      if (u >= 1) { crank.x += TAU; crank.to += TAU; extra = 0; turn = null; sent = true; dial.to = 1; }
    }
    const phiP = crank.x + extra;
    const phiW = meshAngle(N_PINION, N_WHEEL, phiP, MESH_AT + Math.PI);
    parts.pinion.rotation.z = phiP;
    parts.crank.rotation.z = phiP + 0.6;
    parts.wheel.rotation.z = phiW;
    parts.ratchet.rotation.z = phiW;
    // the pawl rides each ramp and drops off its crest: the passive click of a ratchet
    let ph = ((-phiW * N_RATCHET) / TAU) % 1; if (ph < 0) ph += 1;
    parts.pawl.rotation.z = parts.pawlRest + 0.07 * ph + Math.max(-0.05, pawl.x);
    const mats = parts.materials;
    parts.lever.material = now < flashUntil ? mats.marble : mats.gold;
    parts.pointer.rotation.z = DIAL_SWEEP[0] + (DIAL_SWEEP[1] - DIAL_SWEEP[0]) * Math.min(1, Math.max(0, dial.x));
    parts.notches.forEach((nm, i) => { nm.material = sent || i < valid.size ? mats.marble : mats.bronze; });
    const text = sent ? "sent" : `${valid.size}/${FIELDS}`;
    if (text !== readText) { readText = text; read.textContent = text; read.classList.toggle("is-sent", sent); }
    mech.group.updateMatrixWorld(true);
    v.copy(readAt).applyMatrix4(mech.group.matrixWorld);
    const [x, y] = mech.project(v);
    read.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
  });

  if (form) {
    // a keystroke advances the crank one tooth: forward only, as a ratchet would
    form.addEventListener("input", (e) => {
      if (!e.target.matches || e.target.matches(".hp")) return;
      crank.to += pStep;
    });
    form.addEventListener("letter:field", (e) => {
      const { name, ok } = e.detail || {};
      if (!name) return;
      if (ok && !valid.has(name)) {
        valid.add(name);
        // the pawl lifts and drops back into the teeth: one click (follow-through: a short bounce, ζ 0.45)
        if (!REDUCE) pawl.v = 3.4;
        flashUntil = performance.now() / 1000 + 0.26;
        dial.to = Math.min(valid.size, FIELDS) / (FIELDS + 1);
      } else if (!ok && valid.has(name)) {
        valid.delete(name);
        dial.to = valid.size / (FIELDS + 1);
      }
    });
    form.addEventListener("letter:sent", () => {
      if (REDUCE) { sent = true; dial.to = 1; crank.to += TAU; return; }
      if (turn) return;
      // settle pending tooth steps, then turn once from here
      crank.x = crank.to; crank.v = 0;
      turn = { t0: performance.now() / 1000 };
    });
  }
  return mech;
}

const host = document.querySelector("[data-crank]");
if (host) mountCrank(host, document.getElementById("contact-form"));
