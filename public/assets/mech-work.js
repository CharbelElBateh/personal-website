/* ==========================================================================
   Work (Γ) — "The train of roles", in 3D, drawn in ASCII by mech3d.js.

   One wheel per role in content/work.yaml, meshing in chronological order
   along an arch on a bronze rail; the present role (newest,
   at the right foot) drives and turns the past. Gear geometry is mech3d's:
   triangular teeth as on the surviving fragments (Freeth et al., "Decoding the
   ancient Greek astronomical calculator known as the Antikythera Mechanism",
   Nature 444, 2006), one module for the whole train, pitch radius r = m·N/2,
   and ω_c = −ω_p · N_p / N_c at every mesh.

   Tooth count encodes time held: N = 8 + 0.6·months (clamped 9–18), parsed
   from each item's `date`. An unparseable date gets a neutral 12; nothing is
   invented.

   Laws (design-laws): Von Restorff — one wheel is gold (the hovered role, or
   the present one at rest), the rest bronze; one label is cream. Fitts — a
   wheel's whole disc plus a module is its target, and each label is ≥ 44 px
   tall; keyboard focus on a row drives the same highlight as hover. Doherty —
   material, label and readout change on the next frame; the camera follows.
   Motion (motion.md): the idle turn is slow (§0); framing eases on a
   critically damped spring, no overshoot, retargetable mid-flight (§6, §13);
   scroll cranks through a damped follower. Reduced motion: the train stands
   still and framing snaps; highlights still update (§14).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, meshAngle, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const TILT = { x: -0.34, y: 0.14 };    // 3/4 view: enough to show rims and depth, faces stay round
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const M = 0.13;                       // module: the home engine's, so teeth read the same in glyphs
const T = M * 2.1;                    // wheel thickness: deep enough that the 3/4 view shows the rims

/* ------------------------------------------------------------ data */
/** Parse "Mon YYYY — Mon YYYY|Present" spans joined by "·". Returns {start, end, months, present} or null. */
function parseSpan(date) {
  const now = new Date();
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  let total = 0, start = Infinity, end = -Infinity, ok = false;
  for (const part of String(date).split("·")) {
    const ends = part.split(/\s*[—–-]\s*/);
    if (ends.length !== 2) continue;
    const at = (s) => {
      if (/present/i.test(s)) return nowIdx;
      const m = s.trim().match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{4})$/);
      return m && m[1].toLowerCase() in MONTHS ? +m[2] * 12 + MONTHS[m[1].toLowerCase()] : null;
    };
    const a = at(ends[0]), b = at(ends[1]);
    if (a == null || b == null || b < a) continue;
    ok = true; total += b - a + 1; start = Math.min(start, a); end = Math.max(end, b);
  }
  return ok ? { start, end, months: total, present: end === nowIdx && /present/i.test(date) } : null;
}

/** Short org for a mono label: initials for long multi-word names, else the name. */
function shortOrg(org) {
  const s = String(org).trim();
  const words = s.split(/\s+/);
  if (s.length > 12 && words.length > 2) return words.filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join("");
  return s.toUpperCase();
}
function yearsLabel(span) {
  if (!span) return "";
  const a = Math.floor(span.start / 12), b = Math.floor(span.end / 12);
  const tail = span.present ? "NOW" : String(b);
  return a === b && !span.present ? String(a) : `${a}–${tail}`;
}

function readRoles() {
  const el = document.getElementById("mech-work-data");
  if (!el) return [];
  const items = JSON.parse(el.textContent || "[]");
  const roles = items.map((it, i) => {
    const span = parseSpan(it.date);
    const teeth = span ? Math.max(9, Math.min(18, Math.round(8 + 0.6 * span.months))) : 12;
    return { id: it.id, title: it.title, org: shortOrg(it.org), years: yearsLabel(span), teeth, start: span ? span.start : Infinity, order: i };
  });
  // chronological, oldest first; undated roles keep their file order at the end
  return roles.sort((a, b) => a.start - b.start || a.order - b.order);
}

/* ------------------------------------------------------------ geometry */
/**
 * Lay the train along an arch: the line of centres turns by a constant step, so the wheels run
 * up, over and down, oldest at the left foot, newest at the right. The arch flattens until no
 * non-neighbouring pair comes within two modules of touching.
 */
function arch(roles, maxSpan) {
  const n = roles.length;
  for (let span = maxSpan; span > 0; span -= 0.1) {
    const step = n > 1 ? span / (n - 1) : 0;
    const g = roles.map((r) => ({ ...r, r: (M * r.teeth) / 2, x: 0, y: 0 }));
    const dirs = [];
    for (let k = 0; k < n - 1; k++) {
      const d = span / 2 - step * (k + 0.5);
      dirs.push(d);
      g[k + 1].x = g[k].x + (g[k].r + g[k + 1].r) * Math.cos(d);
      g[k + 1].y = g[k].y + (g[k].r + g[k + 1].r) * Math.sin(d);
    }
    let clash = false;
    for (let i = 0; i < n && !clash; i++)
      for (let j = i + 2; j < n; j++)
        if (Math.hypot(g[i].x - g[j].x, g[i].y - g[j].y) < g[i].r + g[j].r + 4 * M) { clash = true; break; }
    if (clash) continue;
    const xs = g.flatMap((w) => [w.x - w.r, w.x + w.r]), ys = g.flatMap((w) => [w.y - w.r, w.y + w.r]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    g.forEach((w, i) => {
      w.x -= cx; w.y -= cy;
      // outward normal = left normal of the direction of travel (the arch runs clockwise)
      const a = n === 1 ? 0 : i === 0 ? dirs[0] : i === n - 1 ? dirs[n - 2] : (dirs[i - 1] + dirs[i]) / 2;
      w.nx = Math.cos(a + Math.PI / 2); w.ny = Math.sin(a + Math.PI / 2);
      w.at = i < n - 1 ? dirs[i] + Math.PI : 0;     // line of centres from the parent (next, newer wheel) to this one
    });
    return g;
  }
  return null;
}

/** Annular sector (the rail under the arch). */
function sectorShape(rIn, rOut, a0, a1) {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, a0, a1, false);
  s.absarc(0, 0, rIn, a1, a0, true);
  s.closePath();
  return s;
}

/**
 * Fit the camera to group-space points inside a pixel box: dolly until the projected extent
 * fills the box, then offset the view so the extent's centre lands on the box's centre.
 */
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
  const host = document.querySelector("[data-mech-work]");
  const roles = readRoles();
  if (!host || !roles.length) return;
  // a horseshoe arch: the most compact gentle curve for eight wheels, so each is as large as
  // the panel allows (a straight line would leave them a third the size)
  const g = arch(roles, 3.1);
  if (!g) return;
  // a portrait panel (a phone) turns the arch on its side, crown to the left: the train then runs
  // down the panel's long side, newest at the top as in the listing below
  const hr = host.getBoundingClientRect();
  if (hr.width / Math.max(1, hr.height) < 0.85) {
    g.forEach((w) => {
      [w.x, w.y] = [-w.y, w.x]; [w.nx, w.ny] = [-w.ny, w.nx];
      w.at += Math.PI / 2;
    });
  }
  const n = g.length, driver = n - 1;
  const items = [...document.querySelectorAll(".listing-item")];
  const byId = new Map(items.map((el) => [el.id, el]));
  const readout = host.querySelector("[data-readout]");

  // ---- labels: links to each row's deep link, placed by projection every frame.
  // The listing rows are the accessible targets; these are pointer shortcuts (out of the tab order).
  const layer = document.createElement("div");
  layer.className = "train-labels"; layer.setAttribute("aria-hidden", "true");
  const labels = g.map((w) => {
    const a = document.createElement("a");
    a.className = "train-label"; a.href = "#" + w.id; a.tabIndex = -1; a.dataset.role = w.id;
    const b = document.createElement("b"); b.textContent = w.org;
    const s = document.createElement("span"); s.textContent = w.years;
    a.append(b, s); layer.append(a);
    return { el: a, w: 0, h: 0, shown: true };
  });
  host.append(layer);
  const measureLabels = () => labels.forEach((L) => { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; });

  let mats, deep, group, W = 1, H = 1, fitD = 20;
  const wheels = [], fitPoints = [];
  const mech = createMechanism(host, ({ group: grp, gear, materials }) => {
    mats = materials; group = grp;
    group.rotation.set(TILT.x, TILT.y, 0);
    const zRail = -T / 2 - 0.26;
    // alternate wheels in verdigris and copper and a little forward/back on their arbors (the teeth still
    // overlap by over half the face width, so they stay in mesh): neighbours then part along an
    // occlusion edge and a change of tone, which the glyph pass can draw; flush and same-toned
    // they merge into one band
    deep = new THREE.MeshStandardMaterial({ color: 0xc8582e, metalness: 0.8, roughness: 0.46 });   // copper, against the verdigris
    g.forEach((w, i) => {
      w.z = (i % 2 ? -1 : 1) * T * 0.22;
      w.mat = i % 2 ? deep : materials.bronze;
      const spokes = w.teeth >= 16 ? 4 : w.teeth >= 13 ? 3 : 0;
      const mesh = gear({ n: w.teeth, module: M, thickness: T, spokes, material: w.mat });
      mesh.position.set(w.x, w.y, w.z);
      // unspoked wheels carry a raised ring inside the rim, so even small wheels read as wheels
      if (!spokes && w.r > 4 * M) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(w.r - 2.5 * M, M * 0.22, 8, 64), w.mat);
        ring.position.z = T / 2 + M * 0.12; mesh.add(ring);
      }
      // arbor: a marble shaft from the rail through the wheel, with a collar in front
      const len = w.z + T / 2 + 0.16 - zRail;
      const arbor = new THREE.Mesh(new THREE.CylinderGeometry(M * 0.5, M * 0.5, len, 18), materials.marble);
      arbor.rotation.x = Math.PI / 2; arbor.position.set(w.x, w.y, zRail + len / 2);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(M * 0.9, M * 0.9, M * 0.4, 24), materials.marble);
      collar.rotation.x = Math.PI / 2; collar.position.set(w.x, w.y, w.z + T / 2 + 0.12);
      group.add(mesh, arbor, collar);
      wheels.push({ mesh, collar, lift: 0 });
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        fitPoints.push(new THREE.Vector3(w.x + Math.cos(a) * (w.r + M), w.y + Math.sin(a) * (w.r + M), w.z));
      }
    });
    // the rail: a narrow bronze bar arched under the arbors (on the circle through the first,
    // middle and last), over a dark web. Narrow, so the teeth stand against black rather than a
    // lit plate: the glyph pass draws silhouettes.
    const A = g[0], B = g[Math.floor(n / 2)], C = g[n - 1];
    const det = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
    let pcx = 0, pcy = -60;
    if (Math.abs(det) > 1e-6) {
      const a2 = A.x * A.x + A.y * A.y, b2 = B.x * B.x + B.y * B.y, c2 = C.x * C.x + C.y * C.y;
      pcx = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / det;
      pcy = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / det;
    }
    let rMid = 0, a0 = Infinity, a1 = -Infinity;
    g.forEach((w) => {
      const d = Math.hypot(w.x - pcx, w.y - pcy), a = Math.atan2(w.y - pcy, w.x - pcx);
      rMid += d / n;
      a0 = Math.min(a0, a - (w.r * 0.55) / d); a1 = Math.max(a1, a + (w.r * 0.55) / d);
    });
    const rail = new THREE.Mesh(
      new THREE.ExtrudeGeometry(sectorShape(rMid - 2.2 * M, rMid + 2.2 * M, a0, a1), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 160 }),
      materials.bronze);
    rail.position.set(pcx, pcy, zRail - 0.04);
    const web = new THREE.Mesh(
      new THREE.ExtrudeGeometry(sectorShape(rMid - 1.1 * M, rMid + 1.1 * M, a0 - 0.02, a1 + 0.02), { depth: 0.04, bevelEnabled: false, curveSegments: 160 }),
      materials.dark);
    web.position.set(pcx, pcy, zRail - 0.12);
    group.add(rail, web);
    // the rail's two ends rest on marble posts
    for (const a of [a0, a1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(M * 1.1, M * 1.3, 0.5, 20), materials.marble);
      post.rotation.x = Math.PI / 2; post.position.set(pcx + Math.cos(a) * rMid, pcy + Math.sin(a) * rMid, zRail - 0.3);
      group.add(post);
    }
  }, {
    // finer glyphs than the home engine (6.5–9 px): eight wheels share the panel, and every
    // tooth wants two cells across
    cols: 170, cell: [5.5, 7],
    onResize: ({ W: w, H: h, camera }) => {
      W = w; H = h;
      if (W < 60 || H < 60 || !group) return;
      host.classList.toggle("is-narrow", W < 620);
      group.rotation.set(TILT.x, TILT.y, 0); group.updateMatrixWorld(true);
      // room round the arch for its labels and the key; the readout sits inside the arch
      const box = W < 620
        ? (W / H < 0.85 ? { l: 84, r: W - 44, t: 56, b: H - 84 } : { l: 40, r: W - 40, t: 60, b: H - 72 })
        : { l: W * 0.12, r: W * 0.87, t: Math.max(96, H * 0.17), b: H - Math.max(28, H * 0.05) };
      fitD = fitCamera(camera, group, fitPoints, W, H, box);
      measureLabels();
    },
  });
  if (!mech) return;
  const { camera } = mech;
  measureLabels();
  if (document.fonts) document.fonts.ready.then(measureLabels, () => {});

  // ---- which role is lit
  let rowLit = null, canvasLit = null, lit = -2;
  const index = new Map(g.map((w, i) => [w.id, i]));
  function apply() {
    const id = canvasLit || rowLit;
    const i = id != null && index.has(id) ? index.get(id) : -1;
    items.forEach((el) => el.classList.toggle("is-mech-lit", el.id === canvasLit));
    if (i === lit) return;
    lit = i;
    const shown = i >= 0 ? i : driver;               // at rest the present role is the lit wheel
    wheels.forEach((wh, k) => { const m = k === shown ? mats.gold : g[k].mat; wh.mesh.traverse((o) => { if (o.isMesh) o.material = m; }); });
    labels.forEach((L, k) => L.el.classList.toggle("is-on", k === shown));
    if (readout) {
      readout.querySelector("[data-k]").textContent = [g[shown].org, g[shown].years].filter(Boolean).join(" · ");
      readout.querySelector("[data-v]").textContent = g[shown].title || "";
    }
  }
  apply();

  // rows → wheels: hover and keyboard focus drive the same highlight
  items.forEach((el) => {
    el.addEventListener("pointerenter", () => { rowLit = el.id; apply(); });
    el.addEventListener("pointerleave", () => { if (rowLit === el.id) { rowLit = null; apply(); } });
    el.addEventListener("focusin", () => { rowLit = el.id; apply(); });
    el.addEventListener("focusout", () => { if (rowLit === el.id) { rowLit = null; apply(); } });
  });

  // wheels and labels → rows: hover lights the role; click opens it (listing.js deep link)
  const open = (id) => {
    if (location.hash === "#" + id) byId.get(id)?.querySelector(".listing-row")?.click();
    else location.hash = id;                         // listing.js opens the row's modal on hashchange
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitP = new THREE.Vector3(), inv = new THREE.Matrix4();
  const wheelAt = (e) => {
    const r = host.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.ray.applyMatrix4(inv.copy(group.matrixWorld).invert());   // into the train's plane, z = 0
    if (!ray.ray.intersectPlane(plane, hitP)) return null;
    let best = null, bd = Infinity;
    // Fitts: the whole disc plus a module and a half is the target, holes and all
    g.forEach((w) => { const d = Math.hypot(hitP.x - w.x, hitP.y - w.y) - w.r; if (d < 1.5 * M && d < bd) { bd = d; best = w.id; } });
    return best;
  };
  host.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const lab = e.target.closest?.(".train-label");
    const id = lab ? lab.dataset.role : wheelAt(e);
    host.style.cursor = id ? "pointer" : "";
    if (id !== canvasLit) { canvasLit = id; apply(); }
  });
  host.addEventListener("pointerleave", () => { canvasLit = null; host.style.cursor = ""; apply(); });
  host.addEventListener("click", (e) => {
    const lab = e.target.closest?.(".train-label");
    const id = lab ? lab.dataset.role : wheelAt(e);
    if (!id) return;
    e.preventDefault(); open(id);
  });

  // scroll adds crank, through a damped follower (smooth and interruptible, motion.md §13)
  let crank = 0, follow = 0, lastY = scrollY;
  addEventListener("scroll", () => { if (!REDUCE) crank += (scrollY - lastY) * 0.004; lastY = scrollY; }, { passive: true });

  // ---- frame
  const half = Math.max(...g.map((w) => Math.abs(w.x) + w.r)) || 1;
  const fr = { yaw: TILT.y, pan: 0, dolly: 0, vyaw: 0, vpan: 0, vdolly: 0 };
  const ease = (key, target, dt) => {                 // critically damped (ζ = 1): it frames, never overshoots
    if (REDUCE) { fr[key] = target; fr["v" + key] = 0; return; }
    const k = 20, c = 2 * Math.sqrt(k);
    fr["v" + key] += (k * (target - fr[key]) - c * fr["v" + key]) * dt; fr[key] += fr["v" + key] * dt;
  };
  const pc = new THREE.Vector3(), pe = new THREE.Vector3();
  const order = g.map((_, k) => k);
  let phi = 0;
  mech.onFrame((t, dt) => {
    // the train: the present role's wheel drives, the rest follow at their tooth ratios
    if (!REDUCE) { phi += dt * 0.14; follow += (crank - follow) * (1 - Math.exp(-dt * 7)); }
    const ang = []; ang[driver] = phi + follow;
    for (let k = driver - 1; k >= 0; k--) ang[k] = meshAngle(g[k + 1].teeth, g[k].teeth, ang[k + 1], g[k].at);
    // framing: the train turns so the lit wheel's side swings toward the viewer, and the camera
    // leans in toward it (retargetable mid-flight, motion.md §13)
    const focus = lit >= 0 ? g[lit].x / half : 0;
    ease("yaw", TILT.y - 0.3 * focus, dt);
    ease("pan", lit >= 0 ? g[lit].x * 0.12 : 0, dt);
    ease("dolly", lit >= 0 ? 0.07 : 0, dt);
    group.rotation.y = fr.yaw + (REDUCE ? 0 : Math.sin(t * 0.15) * 0.03);   // slow sway: the eye reads depth
    wheels.forEach((wh, k) => {
      wh.mesh.rotation.z = ang[k];
      // the lit wheel slides forward on its arbor, still in mesh
      const to = k === lit ? T * 0.5 : 0;
      wh.lift += (to - wh.lift) * (REDUCE ? 1 : 1 - Math.exp(-dt * 12));
      wh.mesh.position.z = g[k].z + wh.lift; wh.collar.position.z = g[k].z + T / 2 + 0.12 + wh.lift;
    });
    camera.position.set(fr.pan, 0, fitD * (1 - fr.dolly)); camera.lookAt(fr.pan, 0, 0);
    camera.updateMatrixWorld(); group.updateMatrixWorld(true);

    // labels just outside each rim along the arch's outward normal, inside the panel; the lit one
    // first, and any label that would overlap one already placed steps back
    const boxes = [];
    order.sort((a, b) => (a === lit ? -1 : b === lit ? 1 : a === driver ? -1 : b === driver ? 1 : 0));
    for (const k of order) {
      const L = labels[k], w = g[k];
      if (!L.w) continue;
      const z = w.z + wheels[k].lift;
      const [x0, y0] = mech.project(pc.set(w.x, w.y, z).applyMatrix4(group.matrixWorld));
      const [x1, y1] = mech.project(pe.set(w.x + w.nx * (w.r + M * 1.4), w.y + w.ny * (w.r + M * 1.4), z).applyMatrix4(group.matrixWorld));
      let sx = x1 - x0, sy = y1 - y0; const len = Math.hypot(sx, sy) || 1; sx /= len; sy /= len;
      let cx = x1 + sx * (L.w / 2 - 4), cy = y1 + sy * (L.h / 2 - 8);
      cx = Math.max(L.w / 2 + 6, Math.min(W - L.w / 2 - 6, cx));
      cy = Math.max(L.h / 2 + 4, Math.min(H - L.h / 2 - 4, cy));
      const box = { l: cx - L.w / 2, r: cx + L.w / 2, t: cy - L.h / 2 + 8, b: cy + L.h / 2 - 8 };
      const show = k === lit || !boxes.some((o) => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t);
      if (show) boxes.push(box);
      if (show !== L.shown) { L.shown = show; L.el.classList.toggle("is-hidden", !show); }
      L.el.style.transform = `translate3d(${(cx - L.w / 2).toFixed(1)}px, ${(cy - L.h / 2).toFixed(1)}px, 0)`;
    }
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
