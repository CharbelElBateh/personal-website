/* ==========================================================================
   eggs-qubit — "One qubit, on loan": a Bloch sphere drawn by the plates' own
   glyph pass (mech3d.js), in a small case at the corner of the page. Fetched
   by eggs-more.js only when someone asks for it.

   The state is |ψ⟩ = cos(θ/2)|0⟩ + e^{iφ} sin(θ/2)|1⟩: an arrow from the
   centre of the sphere, θ from the north pole (|0⟩), φ round the axis. Left
   alone it precesses (φ advances, as a spin does in a field along z). Looking
   is measuring in the computational basis: the arrow falls to |0⟩ with
   probability cos²(θ/2), otherwise to |1⟩ (the Born rule), stays there a
   moment, and is then prepared again in a new state. The case keeps a tally.

   Drag turns the sphere (mech3d's trackball); a click or tap that did not
   move is a look. Reduced motion: no precession, the arrow jumps.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism } from "./mech3d.js";
import { glow, orbit } from "./cosmos.js";

const UP = new THREE.Vector3(0, 1, 0);
const pct = (p) => `${Math.round(p * 100)}%`;

export function openQubit({ REDUCE = false, onClose } = {}) {
  const el = document.createElement("aside");
  el.className = "egg-loan";
  el.setAttribute("aria-label", "On loan: one qubit");
  el.innerHTML = `
    <div class="loan-plate" role="button" tabindex="0" aria-label="Look at the qubit (this measures it)">
      <span class="code ket k0" aria-hidden="true">|0⟩</span><span class="code ket k1" aria-hidden="true">|1⟩</span>
    </div>
    <div class="loan-text">
      <h2>One <em>qubit</em></h2>
      <p class="label">On loan from Hilbert space · undated</p>
      <p class="desc">In two states at once until somebody looks. <span class="how"></span></p>
      <p class="code read" role="status" aria-live="polite"></p>
    </div>
    <button class="egg-close" type="button" aria-label="Return the qubit"><svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M1 1l12 12M13 1L1 13"/></svg></button>`;
  document.body.append(el);
  const host = el.querySelector(".loan-plate"), read = el.querySelector(".read"), k0 = el.querySelector(".k0"), k1 = el.querySelector(".k1");
  el.querySelector(".how").textContent = matchMedia("(pointer: coarse)").matches ? "Tap it to look." : "Click it to look; drag to turn it.";

  const q = { theta: 0.3 * Math.PI, shown: 0.02, vel: 0, phi: 0.6, held: 0, n0: 0, n1: 0, flash: 0, pole: 0 };
  let arrow, cone, ring, poles = [], flashRing;
  const api = createMechanism(host, ({ group, camera }) => {
    camera.position.set(0, 1.2, 5.6); camera.lookAt(0, 0, 0);
    // each part is its own child of `group`, so the case fills from the south pole up
    group.add(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), glow("#2b3d9c", 0.2)));
    group.add(orbit(1, "#93a6ff", 0.03));
    for (const turn of [0, Math.PI / 2]) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 6, 160), glow("#5468c4"));
      m.rotation.y = turn; group.add(m);
    }
    const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.5, 6), glow("#6a76a8"));
    group.add(axis);
    for (const [y, colour] of [[1, "#bfe6ff"], [-1, "#ff9ccd"]]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), glow(colour));
      p.position.y = y; group.add(p); poles.push(p);
    }
    ring = orbit(1, "#b98a3a", 0.016); group.add(ring);                     // the circle the arrow's tip runs round
    arrow = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.84, 10), glow("#ffc44d")); shaft.position.y = 0.42;
    cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 14), glow("#fff0c2")); cone.position.y = 0.9;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), glow("#fffaf0")); tip.position.y = 1;
    arrow.add(shaft, cone, tip); group.add(arrow);
    flashRing = orbit(1, "#ffffff", 0.03); flashRing.visible = false; group.add(flashRing);
  }, { fov: 30, glow: 0.3 });
  if (!api) { el.remove(); return null; }

  const amp = () => { const p0 = Math.cos(q.theta / 2) ** 2; return `P(|0⟩) ${pct(p0)} · P(|1⟩) ${pct(1 - p0)}`; };
  const tally = () => (q.n0 + q.n1 ? ` · ${q.n0 + q.n1} ${q.n0 + q.n1 === 1 ? "look" : "looks"}: ${q.n0} × |0⟩, ${q.n1} × |1⟩` : "");
  read.textContent = amp();

  function look() {
    if (q.held > 0) return;                                 // it has just been looked at; it is still what it was found to be
    const p0 = Math.cos(q.theta / 2) ** 2, zero = Math.random() < p0;
    if (zero) q.n0 += 1; else q.n1 += 1;
    q.theta = zero ? 0 : Math.PI; q.pole = zero ? 0 : 1;
    q.held = 2.6; q.flash = 1;
    read.textContent = `Found in |${zero ? 0 : 1}⟩${tally()}`;
    if (REDUCE) q.shown = q.theta;
  }
  function prepare() {
    q.theta = (0.2 + 0.6 * Math.random()) * Math.PI;
    read.textContent = `Prepared again · ${amp()}${tally()}`;
    if (REDUCE) q.shown = q.theta;
  }
  if (REDUCE) q.shown = q.theta;

  const dir = new THREE.Vector3(), w = new THREE.Vector3();
  let last = performance.now();
  api.onFrame(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (q.held > 0) { q.held -= dt; if (q.held <= 0) prepare(); }
    if (!REDUCE) {
      // a critically damped spring carries the arrow to its new angle; precession goes on throughout
      const k = 60, c = 2 * Math.sqrt(k);
      q.vel += (k * (q.theta - q.shown) - c * q.vel) * dt; q.shown += q.vel * dt;
      q.phi += 1.15 * dt;
    }
    const st = Math.sin(q.shown), ct = Math.cos(q.shown);
    dir.set(st * Math.cos(q.phi), ct, st * Math.sin(q.phi));
    arrow.quaternion.setFromUnitVectors(UP, dir);
    ring.position.y = ct; ring.scale.setScalar(Math.max(0.001, Math.abs(st))); ring.visible = Math.abs(st) > 0.04;
    // the look itself: a ring leaves the pole it was found at, and that pole burns for a moment
    q.flash = Math.max(0, q.flash - dt / (REDUCE ? 0.01 : 0.9));
    flashRing.visible = q.flash > 0.01;
    if (flashRing.visible) {
      const e = 1 - q.flash, s = Math.sin(e * Math.PI * 0.5);
      flashRing.position.y = (q.pole ? -1 : 1) * Math.cos(s * Math.PI * 0.5); flashRing.scale.setScalar(Math.max(0.02, Math.sin(s * Math.PI * 0.5)));
      flashRing.material.color.setScalar(q.flash);
    }
    poles.forEach((p, i) => p.scale.setScalar(1 + (q.held > 0 && q.pole === i ? 1.1 * Math.min(1, q.held) : 0)));
    // the kets stay beside their poles while the sphere is turned
    [[k0, 1.24], [k1, -1.24]].forEach(([label, y0]) => {
      w.set(0, y0, 0).applyMatrix4(api.group.matrixWorld);
      const [x, y] = api.project(w);
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  });

  let down = null;
  host.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  host.addEventListener("click", (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) look(); });
  host.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); look(); } });

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    try { api.dispose(); api.renderer.forceContextLoss(); } catch { /* already gone */ }
    el.remove();
    onClose?.();
  }
  el.querySelector(".egg-close").addEventListener("click", close);
  requestAnimationFrame(() => el.classList.add("show"));
  return { close, look, el };
}
