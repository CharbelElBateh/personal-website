/* ==========================================================================
   Projects (Ε) — "The back dials", in 3D, drawn in ASCII by mech3d.js.

   The mechanism's back face carries the Metonic dial: a five-turn spiral of
   235 month cells whose pointer has a sliding follower riding the groove, so
   the pointer can say which turn it is on (Freeth et al., "Decoding the ancient
   Greek astronomical calculator known as the Antikythera Mechanism", Nature
   444, 2006; Freeth et al., "Calendars with Olympiad display and eclipse
   prediction on the Antikythera Mechanism", Nature 454, 2008).

   Here: a bronze plate with a raised gold groove on the Archimedean spiral
   ρ(θ) = a + bθ, θ ∈ [0, 10π] (a TubeGeometry along it), 235 month studs
   between the turns, a pointer arm on the central arbor and a marble follower
   bead at ρ(θ_p) on the arm. Each project in content/projects.yaml is a station
   on the spiral, in file order from the centre outwards, one per turn.

   Motion (design-laws motion.md): hover or focus a project row and the follower
   travels to its station on a spring (ζ = 0.72 → about 3.8% overshoot, inside
   the 4% follow-through rule, §6), retargetable mid-flight (§13), with a speed
   limit so long trips read as winding, not strobing. Idle travel is slow (§0).
   Reduced motion: the pointer snaps (§14). Laws: Von Restorff (the follower
   bead is the one cream mark; a station turns cream only while the follower is
   on it), Doherty (readout and row highlight change on the next frame, the
   pointer follows), Fitts (labels are 44 px targets and the canvas takes a
   generous radius round each station; the rows stay the main targets).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const TURNS = 5, CELLS = 235;                   // the Metonic spiral: 235 synodic months in 5 turns
const END = TURNS * TAU;
const RP = 2.6;                                 // plate radius
const A0 = 0.44, B0 = (2.22 - A0) / END;        // spiral ρ = a + bθ, from 0.44 to 2.22
const FACE = 0.07;                              // the plate's front face (z)
const TILT = { x: -0.5, y: 0.3 };

const rho = (th) => A0 + B0 * th;
/** Dial angle → plane: θ = 0 at 12 o'clock, clockwise, as the 2D dial and the fragments read. */
const at = (th, r, z, out) => out.set(Math.cos(Math.PI / 2 - th) * r, Math.sin(Math.PI / 2 - th) * r, z);

/** Spiral parameter of station i of n: one per turn, the dial angle stepping round so they spread. */
const stationTheta = (i, n) => (i + 0.15) * TAU * (TURNS / Math.max(n, TURNS)) + i * 0.94;

function readProjects() {
  const el = document.getElementById("mech-projects-data");
  return el ? JSON.parse(el.textContent || "[]") : [];
}
/** The name before the dash ("Oracle — a tiny…" → "Oracle"); the whole title if there is none. */
const shortTitle = (t) => String(t).split(/\s+[—–-]\s+/)[0];
const ord = (i) => String(i + 1).padStart(2, "0");

class Spiral extends THREE.Curve {
  getPoint(t, out = new THREE.Vector3()) { const th = t * END; return at(th, rho(th), FACE + 0.03, out); }
}

/** Fit the camera to group-space points inside a pixel box (dolly, then offset the view). */
function fitCamera(camera, group, points, W, H, box) {
  camera.clearViewOffset();
  const v = new THREE.Vector3();
  let d = 20, bb;
  const measure = () => {
    camera.position.set(0, 0, d); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    bb = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const p of points) {
      v.copy(p).applyMatrix4(group.matrixWorld).project(camera);
      const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
      bb.x0 = Math.min(bb.x0, x); bb.x1 = Math.max(bb.x1, x); bb.y0 = Math.min(bb.y0, y); bb.y1 = Math.max(bb.y1, y);
    }
  };
  for (let k = 0; k < 6; k++) {
    measure();
    d *= Math.max((bb.x1 - bb.x0) / (box.r - box.l), (bb.y1 - bb.y0) / (box.b - box.t));
  }
  measure();
  camera.setViewOffset(W, H, (bb.x0 + bb.x1) / 2 - (box.l + box.r) / 2, (bb.y0 + bb.y1) / 2 - (box.t + box.b) / 2, W, H);
  return d;
}

/* ------------------------------------------------------------ mount */
function boot() {
  const host = document.querySelector("[data-mech-projects]");
  const projects = readProjects();
  if (!host || !projects.length) return;
  const n = projects.length;
  const items = [...document.querySelectorAll(".listing-item")];
  const index = new Map(projects.map((p, i) => [p.id, i]));
  const readout = host.querySelector("[data-mech-readout]");
  const thetas = projects.map((_, i) => stationTheta(i, n));

  // ---- labels: links to each row's deep link (pointer shortcuts; the rows are the accessible targets)
  const layer = document.createElement("div");
  layer.className = "dial-labels"; layer.setAttribute("aria-hidden", "true");
  const labels = projects.map((p, i) => {
    const a = document.createElement("a");
    a.className = "dial-label"; a.href = "#" + p.id; a.tabIndex = -1; a.dataset.i = String(i);
    const b = document.createElement("b"); b.textContent = ord(i);
    const s = document.createElement("span"); s.textContent = shortTitle(p.title);
    a.append(b, s); layer.append(a);
    return { el: a, w: 0, h: 0 };
  });
  host.append(layer);
  const measureLabels = () => labels.forEach((L) => { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; });

  let mats, group, arm, follower, W = 1, H = 1, fitD = 20;
  const studs = [], fitPoints = [];
  const tmp = new THREE.Vector3();
  const mech = createMechanism(host, ({ group: grp, materials }) => {
    mats = materials; group = grp;
    group.rotation.set(TILT.x, TILT.y, 0);
    // the plate: a bronze disc, its field patinated almost black. The glyph pass draws any lit
    // face as a field of fill glyphs, and a field drowns a thin spiral; so the field stays dark
    // and the bronze shows in a raised bezel band round it
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x070b18, metalness: 0.3, roughness: 0.9 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(RP, RP, 0.14, 160), plateMat);
    plate.rotation.x = Math.PI / 2; group.add(plate);
    const band = new THREE.Shape(); band.absarc(0, 0, RP, 0, TAU, false);
    const bandHole = new THREE.Path(); bandHole.absarc(0, 0, RP - 0.26, 0, TAU, true); band.holes.push(bandHole);
    const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(band, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 160 }), materials.bronze);
    bezel.position.z = FACE - 0.01; group.add(bezel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RP - 0.02, 0.06, 12, 200), materials.gold);
    rim.position.z = FACE + 0.05; group.add(rim);
    // the groove: a raised gold ridge along the five-turn spiral
    const groove = new THREE.Mesh(new THREE.TubeGeometry(new Spiral(), 1600, 0.055, 8, false), materials.gold);
    group.add(groove);
    // month studs: one per cell boundary, on the band between turns (235 in five turns)
    const studGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6); studGeo.rotateX(Math.PI / 2);
    const months = new THREE.InstancedMesh(studGeo, materials.bronze, CELLS);
    const m4 = new THREE.Matrix4();
    for (let k = 0; k < CELLS; k++) {
      const th = (k / CELLS) * END;
      at(th, rho(th) + Math.PI * B0, FACE + 0.03, tmp);
      months.setMatrixAt(k, m4.makeTranslation(tmp.x, tmp.y, tmp.z));
    }
    group.add(months);
    // quarter ticks on the bezel
    for (let q = 0; q < 4; q++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.05), materials.marble);
      at((q / 4) * TAU, RP - 0.13, FACE + 0.09, tick.position); tick.rotation.z = Math.PI / 2 - (q / 4) * TAU - Math.PI / 2;
      group.add(tick);
    }
    // stations: a stud on the groove for each project
    const stGeo = new THREE.CylinderGeometry(0.075, 0.09, 0.16, 18); stGeo.rotateX(Math.PI / 2);
    thetas.forEach((th) => {
      const st = new THREE.Mesh(stGeo, materials.gold);
      at(th, rho(th), FACE + 0.1, st.position);
      group.add(st); studs.push(st);
    });
    // pointer: an arm on the central arbor, a sliding follower on it with a pin into the groove
    arm = new THREE.Group(); arm.position.z = FACE + 0.3; group.add(arm);
    // marble, like the home engine's pointer: the arm has to read across five gold turns
    const bar = new THREE.Mesh(new THREE.BoxGeometry(RP - 0.2, 0.1, 0.05), materials.marble);
    bar.position.x = (RP - 0.2) / 2; arm.add(bar);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), materials.marble);
    tip.rotation.z = -Math.PI / 2; tip.position.x = RP - 0.08; arm.add(tip);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.44, 28), materials.marble);
    hub.rotation.x = Math.PI / 2; hub.position.z = FACE + 0.16; group.add(hub);
    follower = new THREE.Group(); arm.add(follower);
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.1), materials.gold);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), materials.marble);
    bead.position.z = 0.14;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), materials.marble);
    pin.rotation.x = Math.PI / 2; pin.position.z = -0.15;
    follower.add(slider, bead, pin);
    for (let k = 0; k < 24; k++) fitPoints.push(at((k / 24) * TAU, RP, 0, new THREE.Vector3()));
  }, {
    cols: 160, cell: [5.5, 7.5],
    onResize: ({ W: w, H: h, camera }) => {
      W = w; H = h;
      if (W < 60 || H < 60 || !group) return;
      group.rotation.set(TILT.x, TILT.y, 0); group.updateMatrixWorld(true);
      // desktop: the dial takes the right of the panel, the readout the lower left (proximity:
      // the readout names what the follower is on). Phones: dial above, readout under it.
      const box = W < 620
        ? { l: 18, r: W - 18, t: 44, b: H - 118 }
        : { l: W * 0.34, r: W * 0.97, t: H * 0.07, b: H * 0.93 };
      fitD = fitCamera(camera, group, fitPoints, W, H, box);
      measureLabels();
    },
  });
  if (!mech) return;
  const { camera } = mech;
  measureLabels();
  if (document.fonts) document.fonts.ready.then(measureLabels, () => {});

  // ---- state: the follower's spiral parameter on a spring
  const st = { theta: thetas[0] - 1.2, vel: 0, target: thetas[0] - 1.2, hold: -1 };
  let rowHold = -1, canvasHold = -1, shown = -1, onStation = -2;
  /** The station the follower last passed (or is on). */
  const passed = (th) => { let best = 0; for (let i = 0; i < n; i++) if (thetas[i] <= th + 0.25) best = i; return best; };
  function show(i) {
    if (!readout || i === shown || i < 0) return;
    shown = i;
    readout.querySelector("[data-k]").textContent = `${ord(i)} · ${String(projects[i].org).toUpperCase()}${projects[i].placeholder ? " · PLACEHOLDER" : ""}`;
    readout.querySelector("[data-v]").textContent = projects[i].title;
  }
  function apply() {
    const i = canvasHold >= 0 ? canvasHold : rowHold;
    items.forEach((el) => el.classList.toggle("is-mech-lit", canvasHold >= 0 && index.get(el.id) === canvasHold));
    labels.forEach((L, k) => L.el.classList.toggle("is-held", k === i));
    if (i === st.hold) return;
    st.hold = i;
    if (i >= 0) { st.target = thetas[i]; show(i); }   // Doherty: the readout answers at once; the pointer follows
  }
  show(0);

  items.forEach((el) => {
    const i = index.get(el.id);
    if (i == null) return;
    el.addEventListener("pointerenter", () => { rowHold = i; apply(); });
    el.addEventListener("pointerleave", () => { if (rowHold === i) { rowHold = -1; apply(); } });
    el.addEventListener("focusin", () => { rowHold = i; apply(); });
    el.addEventListener("focusout", () => { if (rowHold === i) { rowHold = -1; apply(); } });
  });

  // stations on the panel: labels, or the nearest projected station within a generous radius (Fitts)
  const proj = thetas.map(() => [0, 0]);
  const stationAt = (e) => {
    const lab = e.target.closest?.(".dial-label");
    if (lab) return +lab.dataset.i;
    const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = 34;
    proj.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  host.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const i = stationAt(e);
    host.style.cursor = i >= 0 ? "pointer" : "";
    if (i !== canvasHold) { canvasHold = i; apply(); }
  });
  host.addEventListener("pointerleave", () => { canvasHold = -1; host.style.cursor = ""; apply(); });
  host.addEventListener("click", (e) => {
    const i = stationAt(e);
    if (i < 0) return;
    e.preventDefault();
    const id = projects[i].id;
    if (location.hash === "#" + id) document.querySelector(`.listing-row[data-id="${id}"]`)?.click();
    else location.hash = id;                    // listing.js opens the row's modal on hashchange
  });

  // ---- frame
  const pc = new THREE.Vector3();
  mech.onFrame((t, dt) => {
    if (REDUCE) { st.theta = st.target; st.vel = 0; }
    else {
      if (st.hold < 0) {
        // idle: the follower winds slowly outward; at the end of the spiral it is wound back
        st.target += dt * 0.07;
        if (st.target > END - 0.05) st.target = 0.2;
      }
      // spring in fixed sub-steps so the overshoot doesn't depend on frame rate
      const w = 9, k = w * w, c = 2 * 0.72 * w;
      for (let left = dt; left > 0; left -= 1 / 240) {
        const h = Math.min(left, 1 / 240);
        st.vel += (k * (st.target - st.theta) - c * st.vel) * h;
        st.vel = Math.max(-16, Math.min(16, st.vel));   // speed limit: long trips wind, they don't strobe
        st.theta += st.vel * h;
      }
    }
    const th = Math.max(0, Math.min(END, st.theta));
    arm.rotation.z = Math.PI / 2 - th;
    follower.position.x = rho(th);
    group.rotation.y = TILT.y + (REDUCE ? 0 : Math.sin(t * 0.15) * 0.035);   // slow sway: the eye reads depth
    camera.position.set(0, 0, fitD); camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(); group.updateMatrixWorld(true);

    // the station the follower is on turns cream (Von Restorff: one lit mark besides the bead)
    const on = passed(th), sits = Math.abs(th - thetas[on]) < 0.25 ? on : -1;
    if (sits !== onStation) {
      onStation = sits;
      studs.forEach((s, i) => { s.material = i === sits ? mats.marble : mats.gold; });
      labels.forEach((L, i) => L.el.classList.toggle("is-on", i === sits));
    }
    if (st.hold < 0 && !REDUCE) show(on);

    // labels beside their stations, away from the dial's centre, kept inside the panel
    const [cx0] = mech.project(pc.set(0, 0, FACE).applyMatrix4(group.matrixWorld));
    thetas.forEach((ts, i) => {
      const L = labels[i];
      const [x, y] = mech.project(at(ts, rho(ts), FACE + 0.18, pc).applyMatrix4(group.matrixWorld));
      proj[i][0] = x; proj[i][1] = y;
      if (!L.w) return;
      const right = x >= cx0;
      let lx = right ? x + 8 : x - 8 - L.w, ly = y - L.h / 2;
      lx = Math.max(4, Math.min(W - L.w - 4, lx)); ly = Math.max(4, Math.min(H - L.h - 4, ly));
      L.el.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
    });
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
