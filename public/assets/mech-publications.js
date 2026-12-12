/* ==========================================================================
   The calendar ring (Δ · Publications) — the Antikythera front dial in 3D,
   drawn in ASCII by mech3d.

   The front dial carried two concentric scales: a fixed zodiac ring and, outside
   it, a movable Egyptian calendar ring of 365 days, twelve months of thirty days
   plus five "epagomenal" days that belonged to no month (Freeth et al.,
   "Decoding the ancient Greek astronomical calculator known as the Antikythera
   Mechanism", Nature 444, 2006). Here the raised calendar ring carries the months
   spanned by the bib's years, and the epagomenal idea becomes an honest undated
   sector (PREP, in dark bronze): work in preparation has no date, so it points
   there and never at a month.

   One pointer per paper on the central arbor: a solid gold arm = preprint at its
   arXiv month; a chain of beads = in preparation. A sun bead and the moon's phase
   ball orbit inside the zodiac, the moon at the mechanism's 254/19 ratio
   (254 sidereal months in 19 years), its ball turned to show the phase as on the
   original's lunar display.

   Behaviour (design-laws motion.md): hover or focus a key entry or a listing row
   and the ring springs that pointer to the fixed 12 o'clock index — a small
   back-swing first (§5 anticipation), ≤ 4% overshoot (§6 follow-through), a
   retargetable spring so a new hover mid-flight only changes the goal (§13
   interruptible). The aimed arm turns marble (cream): the one lit mark on the
   dial (Von Restorff). Idle: only the sun and moon move (§10 secondary action).
   Reduced motion: still; aiming jumps without travel (§14).
   ========================================================================== */
import { createMechanism, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MOON_PER_SUN = 254 / 19;             // sidereal months per year, the ratio cut into the train
const SUN_PERIOD_S = 360;                  // idle sun: one turn in six minutes (secondary, quiet)

// Spring for the ring: ζ = 0.72 gives e^(−ζπ/√(1−ζ²)) ≈ 3.8% overshoot (follow-through ≤ 4%);
// ω = √k ≈ 11 rad/s settles in ≈ 0.45 s, inside the 300–500 ms "travel" band (motion §1).
const K = 120, C = 2 * 0.72 * Math.sqrt(K);
const KICK = 0.9;                          // rad/s backwards on retarget → ≈ 3° wind-up

// Dial geometry, world units (the plate faces +z; y is up)
const R_PLATE = 2.42, R_OUT = 2.12, R_IN = 1.7;      // plate; calendar band R_IN … R_OUT
const R_ZO = 1.5, R_ZI = 1.3;                        // fixed zodiac band
const R_SUN = 1.02, R_MOON = 0.66;                   // orbits of the sun bead and the moon ball
const BAND_Z = 0.12;                                 // top of the raised calendar ring

const root = document.querySelector("[data-pubdial]");
if (root) init(root);

function init(root) {
  const data = JSON.parse(root.querySelector("[data-pubdial-data]")?.textContent || "[]");
  const host = root.querySelector(".pd-dial");
  if (!host || !data.length) return;

  /* ---------------------------------------------------------- the calendar, from the data */
  const dated = data.filter((d) => d.year && d.month);
  const undated = data.filter((d) => !(d.year && d.month));
  const years = dated.map((d) => d.year);
  const y0 = years.length ? Math.min(...years) : null;
  const y1 = years.length ? Math.max(...years) : null;
  const nMonths = y0 ? (y1 - y0 + 1) * 12 : 0;
  const nUndated = undated.length ? undated.length + 1 : 0;   // sector width, in month units
  const U = Math.max(nMonths + nUndated, 1);
  // unit position of each entry on the ring (month centres; undated spread across their sector)
  const units = data.map((d) => {
    if (d.year && d.month) return (d.year - y0) * 12 + d.month - 0.5;
    return nMonths + (undated.indexOf(d) + 1) * (nUndated / (undated.length + 1));
  });
  // angle in the ring's own frame: unit 0 at 12 o'clock, running clockwise like a clock
  const ringAngle = (u) => Math.PI / 2 - (u / U) * TAU;

  /* ---------------------------------------------------------- DOM labels (projected) */
  const layer = document.createElement("div");
  layer.className = "pd-labels"; layer.setAttribute("aria-hidden", "true");
  const mk = (cls, text) => { const s = document.createElement("span"); s.className = cls; s.textContent = text; layer.append(s); return s; };
  const monthLabels = [];
  for (let u = 0; u < nMonths; u++) {
    const m = u % 12;
    monthLabels.push({ el: mk("pd-mon" + (m === 0 ? " is-year" : ""), m === 0 ? `${MONTHS[m]} ${y0 + u / 12}` : MONTHS[m]), u: u + 0.5, month: u });
  }
  if (nUndated) monthLabels.push({ el: mk("pd-mon is-prep", "PREP"), u: nMonths + nUndated / 2, month: -1 });
  const indexTag = mk("pd-index", "");
  const readout = document.createElement("p");
  readout.className = "pd-readout"; readout.setAttribute("aria-hidden", "true");
  readout.innerHTML = '<span class="pd-readout-k"></span><span class="pd-readout-v"></span>';
  host.append(layer, readout);
  const nPre = data.filter((d) => d.status === "preprint").length, nPrep = data.length - nPre;
  const idleK = [y0 && (y1 !== y0 ? `${y0}–${y1}` : String(y0)), nPre && `${nPre} preprint${nPre > 1 ? "s" : ""}`, nPrep && `${nPrep} in preparation`].filter(Boolean).join(" · ");

  /* ---------------------------------------------------------- the model */
  let cal, sun, moon, moonBall, materials;
  const arms = [];
  const mech = createMechanism(host, ({ THREE, group, materials: M }) => {
    materials = M;
    group.rotation.set(-0.46, 0.3, 0.03);              // 3/4 view, as the home Engine
    const annulus = (r0, r1, a0, a1, depth, mat) => {
      const s = new THREE.Shape();
      if (a1 - a0 >= TAU - 1e-6) { s.absarc(0, 0, r1, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, r0, 0, TAU, true); s.holes.push(h); }
      else { s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath(); }
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 160 });
      return new THREE.Mesh(g, mat);
    };
    const torus = (r, tube, mat, z) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 180), mat); m.position.z = z; return m; };

    // back plate with a bronze lip. Near-black and matte, so it draws as blank ground and the
    // raised parts read against it in glyphs (figure/ground: one luminance step per layer).
    const ground = new THREE.MeshStandardMaterial({ color: 0x05070d, metalness: 0.0, roughness: 1.0 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(R_PLATE, R_PLATE, 0.12, 128), ground);
    plate.rotation.x = Math.PI / 2; plate.position.z = -0.08; group.add(plate);
    group.add(torus(R_PLATE, 0.05, M.bronze, -0.02));

    // fixed zodiac band: a low, patinated annulus cut into twelve signs by grooves. Kept a step
    // darker than the gold so the pointers that cross it stay the brightest marks.
    const patina = new THREE.MeshStandardMaterial({ color: 0x1f5f8a, metalness: 0.7, roughness: 0.62 });
    group.add(annulus(R_ZI, R_ZO, 0, TAU, 0.04, patina));
    const groove = new THREE.BoxGeometry(R_ZO - R_ZI - 0.02, 0.03, 0.03);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU, g = new THREE.Mesh(groove, ground);
      g.position.set((Math.cos(a) * (R_ZI + R_ZO)) / 2, (Math.sin(a) * (R_ZI + R_ZO)) / 2, 0.06); g.rotation.z = a; group.add(g);
    }
    group.add(torus(R_ZO, 0.02, M.bronze, 0.055), torus(R_ZI, 0.016, M.bronze, 0.055));

    // the calendar ring (turns): months in gold, the undated PREP sector in dark bronze, gold
    // lips on both edges, months cut apart by dark grooves, four day notches per month
    cal = new THREE.Group(); group.add(cal);
    if (nMonths) cal.add(annulus(R_IN, R_OUT, ringAngle(nMonths), ringAngle(0), 0.1, M.gold));
    if (nUndated) cal.add(annulus(R_IN, R_OUT, ringAngle(U), ringAngle(nMonths), 0.07, M.dark));
    cal.add(torus(R_OUT, 0.055, M.gold, BAND_Z - 0.01), torus(R_IN, 0.04, M.gold, BAND_Z - 0.01));
    const div = new THREE.BoxGeometry(R_OUT - R_IN - 0.04, 0.1, 0.06);
    const tick = new THREE.BoxGeometry(0.14, 0.04, 0.05);
    const divider = (u) => {
      const a = ringAngle(u), d = new THREE.Mesh(div, ground);
      d.position.set((Math.cos(a) * (R_IN + R_OUT)) / 2, (Math.sin(a) * (R_IN + R_OUT)) / 2, BAND_Z + 0.0); d.rotation.z = a; cal.add(d);
    };
    for (let u = 0; u <= nMonths; u++) {
      divider(u);
      if (u < nMonths) for (let s = 1; s < 5; s++) {
        const as = ringAngle(u + s / 5), tk = new THREE.Mesh(tick, ground);
        tk.position.set(Math.cos(as) * (R_OUT - 0.12), Math.sin(as) * (R_OUT - 0.12), BAND_Z + 0.01); tk.rotation.z = as; cal.add(tk);
      }
    }
    if (nUndated && nMonths) divider(U);

    // one pointer per paper, stacked on the arbor like the original's hands
    const armLen = R_IN - 0.08;
    data.forEach((d, i) => {
      const arm = new THREE.Group(), parts = [];
      arm.position.z = 0.3 + i * 0.05; arm.rotation.z = ringAngle(units[i]);
      if (d.status === "preprint") {
        const bar = new THREE.BoxGeometry(armLen - 0.42, 0.13, 0.07); bar.translate(0.22 + (armLen - 0.42) / 2, 0, 0);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 4), M.gold);
        tip.rotation.z = -Math.PI / 2; tip.position.x = armLen - 0.12;
        parts.push(new THREE.Mesh(bar, M.gold), tip);
      } else {
        // a chain of beads: the dotted pointer, undated
        const bead = new THREE.SphereGeometry(0.066, 12, 8);
        for (let r = 0.34; r < armLen - 0.16; r += 0.17) { const b = new THREE.Mesh(bead, M.gold); b.position.x = r; parts.push(b); }
        const end = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 10), M.gold); end.position.x = armLen - 0.07; parts.push(end);
      }
      parts.forEach((p) => arm.add(p));
      cal.add(arm); arms.push({ arm, parts });
    });
    // hub on the arbor
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.62, 32), M.gold);
    hub.rotation.x = Math.PI / 2; hub.position.z = 0.24; group.add(hub);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 12), M.bronze); cap.position.z = 0.56; group.add(cap);

    // sun bead with a ring of rays, and the moon's phase ball (half gold, half dark)
    sun = new THREE.Group(); sun.position.z = 0.13;
    sun.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), M.gold), new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 40), M.gold));
    const rayG = new THREE.BoxGeometry(0.1, 0.03, 0.03);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, ray = new THREE.Mesh(rayG, M.gold); ray.position.set(Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0); ray.rotation.z = a; sun.add(ray); }
    moon = new THREE.Group(); moon.position.z = 0.13; moonBall = new THREE.Group();
    moonBall.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14, 0, Math.PI), M.gold), new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14, Math.PI, Math.PI), M.dark));
    moon.add(moonBall);
    group.add(sun, moon);

    // fixed index at 12 o'clock, pointing in at the ring
    const ix = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), M.gold);
    ix.rotation.z = Math.PI; ix.position.set(0, R_PLATE + 0.08, BAND_Z); group.add(ix);
  }, {
    cols: 170,
    onResize: ({ W, H, camera }) => {
      // fit the plate and its labels: by height on wide panels, by width on tall ones (phones).
      // On wide panels the dial sits right of centre, leaving the lower left to the readout.
      const fit = Math.max(1, (H / W) * 1.08), dist = 10.3 * fit;
      const visW = 2 * dist * Math.tan((camera.fov * Math.PI) / 360) * (W / H);
      const dx = W / H > 1.3 ? -0.08 * visW : 0;
      camera.position.set(dx, -0.1, dist); camera.lookAt(dx, -0.1, 0);
    },
  });
  if (!mech) return;
  // three.js marks its canvas data-engine="three.js rNNN"; boot.js looks up the home Engine's host
  // by [data-engine], so unmarked it would mount a second Engine inside this canvas (one context).
  mech.renderer.domElement.removeAttribute("data-engine");
  const { THREE } = mech;

  /* ---------------------------------------------------------- state */
  let theta = REDUCE ? 0 : -0.42, vel = 0, target = 0;   // first view: the ring winds in to rest
  let aimed = -1, canvasHover = -1, litShown = -2;
  const lit = () => (aimed >= 0 ? aimed : canvasHover);
  const idx = new Map(data.map((d, i) => [d.id, i]));
  const keyEntries = [...document.querySelectorAll(".pd-entry[data-id]")];
  const kEl = readout.querySelector(".pd-readout-k"), vEl = readout.querySelector(".pd-readout-v");

  function showLit() {
    const on = lit();
    if (on === litShown) return; litShown = on;
    arms.forEach(({ parts }, i) => parts.forEach((p) => { p.material = i === on ? materials.marble : materials.gold; }));
    keyEntries.forEach((el) => el.classList.toggle("is-lit", idx.get(el.dataset.id) === on));
    monthLabels.forEach((m) => m.el.classList.toggle("is-lit", on >= 0 && (m.month >= 0 ? Math.floor(units[on]) === m.month : units[on] >= nMonths)));
    kEl.textContent = on >= 0 ? data[on].meta : idleK;
    vEl.textContent = on >= 0 ? data[on].title : "";
    indexTag.textContent = on >= 0 ? data[on].label : "";
    indexTag.classList.toggle("is-on", on >= 0);
  }

  function aim(i) {
    aimed = i;
    // bring pointer i to 12 o'clock by the shortest turn
    let goal = (units[i] / U) * TAU;
    goal += TAU * Math.round((theta - goal) / TAU);
    if (REDUCE) { theta = target = goal; vel = 0; }
    else {
      const d = goal - target;
      if (Math.abs(d) > 0.15) vel -= Math.sign(d) * KICK;   // anticipation: a small back-swing
      target = goal;
    }
    showLit();
  }
  function release(i) { if (aimed === i) { aimed = -1; showLit(); } }

  const triggers = [...document.querySelectorAll(".listing-row[data-id]"), ...keyEntries];
  triggers.forEach((el) => {
    const i = idx.get(el.dataset.id);
    if (i == null) return;
    el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") aim(i); });
    el.addEventListener("focus", () => aim(i));
    el.addEventListener("pointerleave", () => release(i));
    el.addEventListener("blur", () => release(i));
  });

  /* ---------------------------------------------------------- per frame */
  const v = new THREE.Vector3(), tips = data.map(() => [-1e4, -1e4]);
  const place = (el, x, y) => { el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`; };
  mech.onFrame((t, dt) => {
    if (REDUCE) theta = target;
    else for (let s = 0; s < 2; s++) { vel += (K * (target - theta) - C * vel) * (dt / 2); theta += vel * (dt / 2); }   // semi-implicit Euler
    cal.rotation.z = theta;
    const sunA = REDUCE ? 2.4 : Math.PI / 2 + 0.8 - (t / SUN_PERIOD_S) * TAU;
    const moonA = REDUCE ? 0.9 : Math.PI / 2 - 0.6 - ((t * MOON_PER_SUN) / SUN_PERIOD_S) * TAU;
    sun.position.set(Math.cos(sunA) * R_SUN, Math.sin(sunA) * R_SUN, sun.position.z);
    sun.rotation.z = -t * 0.2;
    moon.position.set(Math.cos(moonA) * R_MOON, Math.sin(moonA) * R_MOON, moon.position.z);
    moonBall.rotation.y = moonA - sunA - Math.PI;            // full when opposite the sun, new when with it
    mech.group.rotation.y = 0.3 + (REDUCE ? 0 : Math.sin(t * 0.15) * 0.05);   // slow sway: the eye reads depth
    mech.group.updateMatrixWorld(true);

    // labels ride the ring just outside its gold lip
    for (const m of monthLabels) {
      const a = ringAngle(m.u);
      v.set(Math.cos(a) * (R_PLATE + 0.22), Math.sin(a) * (R_PLATE + 0.22), BAND_Z).applyMatrix4(cal.matrixWorld);
      const [x, y] = mech.project(v); place(m.el, x, y);
    }
    v.set(0, R_PLATE + 0.48, BAND_Z).applyMatrix4(mech.group.matrixWorld);
    { const [x, y] = mech.project(v); place(indexTag, x, y); }
    arms.forEach(({ arm }, i) => { v.set(R_IN - 0.12, 0, 0).applyMatrix4(arm.matrixWorld); tips[i] = mech.project(v); });
  });
  showLit();

  // Pointing at a pointer's tip on the dial lights it (no rotation under the cursor) and a click
  // opens that paper. Mouse-only extra; the key and the rows are the accessible path.
  const pick = (e) => {
    const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = 30;
    tips.forEach(([tx, ty], i) => { const d = Math.hypot(tx - x, ty - y); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  host.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const i = pick(e);
    if (i !== canvasHover) { canvasHover = i; host.style.cursor = i >= 0 ? "pointer" : ""; showLit(); }
  });
  host.addEventListener("pointerleave", () => { if (canvasHover >= 0) { canvasHover = -1; host.style.cursor = ""; showLit(); } });
  host.addEventListener("click", (e) => {
    const i = pick(e);
    if (i < 0 || !window.openModal) return;
    const id = data[i].id;
    window.openModal("modal-" + id, document.querySelector('.listing-row[data-id="' + id + '"]'));
  });
}
