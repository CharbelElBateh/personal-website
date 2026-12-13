/* ==========================================================================
   Plate Ε (projects) — a nautilus shell, cut in half to show its chambers.
   The shell is a logarithmic spiral (r = e^(bθ), b = ln 3 / 2π: each whorl
   three times the last, near the real animal's), its tube just touching the
   whorl inside it (tube radius κ·r with κ = (g−1)/(g+1), g = 3). Septa wall
   off the chambers; the outermost chambers, one per project in file order
   from the centre out, are numbered. Hovering a project's row lights its
   chamber's walls. Reads id and title from #mech-projects-data.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { fitTo, samplePoints, pinLabels, linkRows, approach, TAU } from "./specimen.js";

const host = document.querySelector("[data-mech-projects]");
const items = (() => { try { return JSON.parse(document.getElementById("mech-projects-data").textContent); } catch (e) { return []; } })();

const G = 3, B = Math.log(G) / TAU, K = (G - 1) / (G + 1);
const TH0 = -4.2 * Math.PI, TH1 = 0;                  // a little over two whorls
const R = (th) => Math.exp(B * th);
const centre = (th, out = new THREE.Vector3()) => out.set(Math.cos(th) * R(th), Math.sin(th) * R(th), 0);
/** A point on the shell wall: φ = 0 at the outer side, π at the inner, the back half only (z ≤ 0). */
function wall(th, phi, out = new THREE.Vector3()) {
  const r = R(th), rho = K * r, c = Math.cos(th), s = Math.sin(th);
  return out.set(c * (r + rho * Math.cos(phi)), s * (r + rho * Math.cos(phi)), -rho * Math.sin(phi));
}

function shellGeometry() {
  const NT = 260, NP = 28, pos = [], col = [], idx = [], c = new THREE.Color(), v = new THREE.Vector3();
  const nacre = [new THREE.Color("#fff3ea"), new THREE.Color("#ffc9b8"), new THREE.Color("#c9e8ff"), new THREE.Color("#ffe6a8")];
  for (let i = 0; i <= NT; i++) {
    const th = TH0 + (TH1 - TH0) * (i / NT);
    for (let j = 0; j <= NP; j++) {
      const phi = Math.PI * (j / NP);
      wall(th, phi, v); pos.push(v.x, v.y, v.z);
      // mother-of-pearl: bands shift through cream, peach, ice and gold across the wall and along the spiral
      const k = (Math.sin(phi * 3 + th * 0.9) * 0.5 + 0.5) * 3;
      c.copy(nacre[Math.floor(k)]).lerp(nacre[Math.min(3, Math.floor(k) + 1)], k % 1);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) {
    const a = i * (NP + 1) + j, b = a + NP + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
/** A septum at θ: a half disc across the tube, bowed toward the centre of the spiral (concave forward). */
function septumGeometry(th) {
  const NR = 6, NP = 20, pos = [], idx = [], v = new THREE.Vector3(), cen = centre(th);
  const tan = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
  for (let i = 0; i <= NR; i++) {
    const rr = i / NR;
    for (let j = 0; j <= NP; j++) {
      wall(th, Math.PI * (j / NP), v).sub(cen).multiplyScalar(rr).add(cen);
      v.addScaledVector(tan, -(1 - rr * rr) * K * R(th) * 0.35);
      pos.push(v.x, v.y, v.z);
    }
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NP; j++) { const a = i * (NP + 1) + j, b = a + NP + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

if (host && items.length) {
  const N = items.length, chambers = [];
  let fitPts = [];
  const mech = createMechanism(host, ({ group }) => {
    const shellMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.1, emissive: 0xffe8dc, emissiveIntensity: 0.12 });
    group.add(new THREE.Mesh(shellGeometry(), shellMat));
    // septa every ~0.42 rad through the inner whorls; the last N chambers before the living chamber are the projects
    const step = 0.42, last = TH1 - 1.2, septa = [];
    for (let th = TH0 + 1.6; th <= last + 1e-6; th += step) septa.push(th);
    const plain = new THREE.MeshStandardMaterial({ color: 0xf4ead8, side: THREE.DoubleSide, roughness: 0.4, emissive: 0xf4ead8, emissiveIntensity: 0.1 });
    septa.forEach((th, k) => {
      const projectWall = k >= septa.length - N - 1;
      const m = projectWall ? plain.clone() : plain;
      const mesh = new THREE.Mesh(septumGeometry(th), m); group.add(mesh);
      septa[k] = { th, m };
    });
    for (let i = 0; i < N; i++) {
      const a = septa[septa.length - N - 1 + i], b = septa[septa.length - N + i];
      const mid = (a.th + b.th) / 2;
      chambers.push({ id: items[i].id, walls: [a.m, b.m], at: centre(mid).clone().add(new THREE.Vector3(0, 0, -K * R(mid) * 0.4)), k: String(i + 1).padStart(2, "0"), title: items[i].title });
    }
    group.rotation.set(0.32, -0.42, 0.25);
    fitPts = samplePoints(group, 400);
  }, {
    cols: 170, cell: [5, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0, 1), margin: 0.84 }),
  });
  if (mech) {
    const short = (t) => String(t).split(/\s+[—–-]\s+/)[0];
    pinLabels(host, mech, chambers.map((c) => ({ k: c.k, v: W_SMALL() ? "" : short(c.title), href: `#${c.id}`, at: (out) => out.copy(c.at).applyMatrix4(mech.group.matrixWorld) })));
    const lit = linkRows(() => {});
    const coral = new THREE.Color("#ff6a4d"), base = new THREE.Color(0xf4ead8);
    mech.onFrame((t, dt) => {
      const id = lit();
      for (const c of chambers) for (const m of c.walls) {
        const on = id === c.id;
        m.emissive.lerp(on ? coral : base, 1 - Math.exp(-dt * 10));
        m.emissiveIntensity = approach(m.emissiveIntensity, on ? 0.7 : 0.1, dt, 10);
      }
      if (!REDUCE) mech.group.rotation.z = 0.25 + Math.sin(t * 0.15) * 0.06;
    });
  }
}
function W_SMALL() { return innerWidth < 600; }
