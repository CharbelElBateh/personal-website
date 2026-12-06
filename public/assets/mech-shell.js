/* ==========================================================================
   Shell mechanisms — the Antikythera theme carried through the shared parts.

   - Ledger dial (home "Recently"): a lit 3D calendar dial (mech3d) whose pointer
     swings to the hovered/focused entry (spring; small back-swing; ≤4% overshoot).
   - Odometer figures: numerals roll on their wheels once, when first seen.
   - Rack and pinion (footer, 3D): a pinion rolls along a toothed rack as the page
     scrolls; its angle is the distance travelled over its pitch radius.
   Reduced motion: everything still; values shown at rest.
   ========================================================================== */
import { createMechanism, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;

/* ---------------------------------------------------------- rail pointer */
// The thorn on the rail sits at the current page and swings to the hovered/focused
// ordinal: a spring with a little overshoot (follow-through), interruptible.
function railPointer() {
  const rail = document.querySelector(".rail"), ptr = rail && rail.querySelector(".rail-pointer");
  if (!ptr) return;
  const links = [...rail.querySelectorAll(".rail-scale a")];
  const home = links.find((a) => a.getAttribute("aria-current") === "page") || links[0];
  const yOf = (a) => { const r = a.getBoundingClientRect(), rr = rail.getBoundingClientRect(); return r.top - rr.top + r.height / 2 - 15; };
  let y = yOf(home), v = 0, goal = y, last = performance.now(), raf = 0;
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = 260, c = 2 * 0.78 * Math.sqrt(k);
    v += (k * (goal - y) - c * v) * dt; y += v * dt;
    ptr.style.setProperty("--py", y.toFixed(1) + "px");
    raf = Math.abs(goal - y) > 0.2 || Math.abs(v) > 0.2 ? requestAnimationFrame(step) : 0;
  };
  const go = (a) => { goal = yOf(a); if (REDUCE) { y = goal; ptr.style.setProperty("--py", y + "px"); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  links.forEach((a) => { a.addEventListener("pointerenter", () => go(a)); a.addEventListener("focus", () => go(a)); });
  rail.addEventListener("pointerleave", () => go(home));
  rail.addEventListener("focusout", (e) => { if (!rail.contains(e.relatedTarget)) go(home); });
  addEventListener("resize", () => { y = goal = yOf(home); ptr.style.setProperty("--py", y + "px"); });
  ptr.style.setProperty("--py", y + "px");
}
railPointer();

/* ---------------------------------------------------------- ledger dial (3D) */
// A small calendar dial in lit bronze: a hub wheel drives a pointer to the hovered entry.
function ledgerDial(host) {
  const rows = [...document.querySelectorAll(".ledger-row")];
  const n = rows.length || 3;
  const NUM = ["Ι", "ΙΙ", "ΙΙΙ", "ΙV", "V", "VΙ"];
  const station = (i) => Math.PI / 2 - ((i + 0.5) / n) * TAU;
  const labels = rows.map((_, i) => { const el = document.createElement("span"); el.className = "ledger-label"; el.setAttribute("aria-hidden", "true"); el.textContent = NUM[i]; host.appendChild(el); return el; });
  const R = 1.6;
  let hub, ptr, mats;
  const studs = [];
  const mech = createMechanism(host, ({ THREE, group, gear, materials }) => {
    mats = materials;
    group.rotation.set(-0.42, 0.28, 0);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.3, R + 0.3, 0.1, 96), materials.dark);
    plate.rotation.x = Math.PI / 2; plate.position.z = -0.25; group.add(plate);
    group.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 10, 140), materials.gold));
    const tg = new THREE.BoxGeometry(0.02, 0.1, 0.03);
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * TAU, t = new THREE.Mesh(tg, materials.gold);
      t.position.set(Math.cos(a) * (R - 0.1), Math.sin(a) * (R - 0.1), 0); t.rotation.z = a - Math.PI / 2; group.add(t);
    }
    hub = gear({ n: 14, module: 0.11, material: materials.gold }); hub.position.z = -0.05; group.add(hub);
    const pg = new THREE.BoxGeometry(R - 0.25, 0.05, 0.035); pg.translate((R - 0.25) / 2, 0, 0);
    ptr = new THREE.Mesh(pg, materials.marble); ptr.position.z = 0.12; group.add(ptr);
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), materials.gold);
      s.position.set(Math.cos(station(i)) * (R + 0.18), Math.sin(station(i)) * (R + 0.18), 0); group.add(s); studs.push(s);
    }
  }, { cols: 70, onResize: ({ W, H, camera }) => { camera.position.set(0, 0, 9.2 * Math.max(1, H / W)); camera.lookAt(0, 0, 0); } });
  if (!mech) return;
  let phi = station(0), vel = 0, target = phi, active = 0;
  const aim = (i) => {
    active = i;
    const goal = station(i) + TAU * Math.round((phi - station(i)) / TAU);
    if (REDUCE) phi = goal; else vel -= Math.sign(goal - phi) * 0.8;   // anticipation: a small back-swing
    target = goal;
    rows.forEach((r, k) => r.classList.toggle("is-on", k === i));
  };
  rows.forEach((r, i) => { r.addEventListener("pointerenter", () => aim(i)); r.addEventListener("focus", () => aim(i)); });
  aim(0);
  const v = new mech.THREE.Vector3();
  mech.onFrame((t, dt) => {
    if (!REDUCE) { const k = 42, c = 2 * 0.82 * Math.sqrt(k); vel += (k * (target - phi) - c * vel) * dt; phi += vel * dt; }
    ptr.rotation.z = phi; hub.rotation.z = phi * 2.2;
    studs.forEach((s, i) => { s.material = i === active ? mats.marble : mats.gold; });
    labels.forEach((el, i) => {
      v.set(Math.cos(station(i)) * (R + 0.55), Math.sin(station(i)) * (R + 0.55), 0).applyMatrix4(mech.group.matrixWorld);
      const [x, y] = mech.project(v); el.style.left = x + "px"; el.style.top = y + "px"; el.classList.toggle("is-on", i === active);
    });
  });
}

/* ---------------------------------------------------------- odometer */
function odometers() {
  const els = [...document.querySelectorAll(".figures .k")].filter((el) => /^\d{1,4}$/.test(el.textContent.trim()));
  if (!els.length) return;
  els.forEach((el) => {
    const v = el.textContent.trim();
    el.setAttribute("aria-label", v); el.textContent = ""; el.classList.add("odo");
    [...v].forEach((d) => {
      const wheel = document.createElement("span"); wheel.className = "odo-wheel"; wheel.setAttribute("aria-hidden", "true");
      const strip = document.createElement("span"); strip.className = "odo-strip";
      // one full turn then the digit: the wheel visibly rolls (exaggeration kept short)
      strip.textContent = "0123456789" + "0123456789".slice(0, Number(d) + 1);
      strip.dataset.to = String(10 + Number(d));
      wheel.appendChild(strip); el.appendChild(wheel);
    });
  });
  const settle = (s) => { s.style.transform = `translateY(${-Number(s.dataset.to)}em)`; };
  if (REDUCE) { els.forEach((el) => el.querySelectorAll(".odo-strip").forEach((s) => { s.style.transition = "none"; settle(s); })); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return; io.unobserve(en.target);
    const i = els.indexOf(en.target);
    en.target.querySelectorAll(".odo-strip").forEach((s, k) => { s.style.transitionDelay = `${i * 120 + k * 60}ms`; settle(s); }); // stagger 120ms per figure
  }), { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

/* ---------------------------------------------------------- rack and pinion (3D) */
// A gold rack along the footer; a pinion rolls on it with the page: θ = −s / r (rolling without slipping).
function rack(host) {
  // a shorter rack on narrow screens: the same tooth size, so the pinion stays big enough to read
  const M = 0.2, N = 12, r = (M * N) / 2, L = host.getBoundingClientRect().width < 600 ? 12 : 30;
  let pinion;
  const mech = createMechanism(host, ({ THREE, group, gear, materials }) => {
    group.rotation.set(-0.35, 0, 0);
    const pitch = Math.PI * M, teeth = Math.ceil(L / pitch), shape = new THREE.Shape();
    shape.moveTo(-L / 2, -0.35); shape.lineTo(-L / 2, 0);
    for (let i = 0; i < teeth; i++) { const x0 = -L / 2 + i * pitch; shape.lineTo(x0 + pitch / 2, M * 1.1); shape.lineTo(x0 + pitch, 0); }
    shape.lineTo(L / 2, -0.35); shape.closePath();
    const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), materials.gold);
    bar.position.set(0, -r - 0.05, -0.11); bar.scale.set(1, 1, 1); group.add(bar);
    pinion = gear({ n: N, module: M, material: materials.bronze }); group.add(pinion);
  }, {
    cols: 200, cell: [6.5, 8.5],
    // frame the rack edge to edge: visible width ≈ 1.02·L, so z = (1.02·L / aspect) / (2·tan(fov/2))
    onResize: ({ W, H, camera }) => {
      camera.fov = 20;
      const h = Math.max((1.02 * L) / (W / H), 2 * r + 1.2);
      camera.position.set(0, 0.15, h / (2 * Math.tan((camera.fov * Math.PI) / 360))); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    },
  });
  if (!mech) return;
  mech.onFrame(() => {
    const doc = document.documentElement;
    const p = Math.min(1, Math.max(0, scrollY / Math.max(1, doc.scrollHeight - innerHeight)));
    const x = (-L / 2 + r + 0.6) + p * (L - 2 * r - 1.2);
    pinion.position.x = x; pinion.rotation.z = -x / r;
  });
}


const dial = document.querySelector("[data-ledger-dial]");
if (dial) ledgerDial(dial);
odometers();
const rk = document.querySelector(".footer-rack");
if (rk) rack(rk);
