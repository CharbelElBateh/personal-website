/* ==========================================================================
   Plate Γ (work) — a flowering branch, one bloom per role.
   The branch climbs from the lower left; the oldest role blooms at its base,
   the newest at its tip, and two buds above that are what comes next. Each
   bloom carries a label (organisation · years). Hovering or focusing a row
   below lights its bloom: it swells and brightens, the rest dim a little.
   Reads only id, org and date from #mech-work-data (content/work.yaml).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { lily, bud, stem, leaf, onStem, BLOOMS, fitTo, samplePoints, pinLabels, linkRows, approach, hash, TAU } from "./specimen.js";

const host = document.querySelector("[data-mech-work]");
const roles = (() => { try { return JSON.parse(document.getElementById("mech-work-data").textContent); } catch (e) { return []; } })();

/** "Oct 2025 — Present" → "2025–NOW"; "Aug 2024 — Dec 2024" → "2024". */
function years(date) {
  const ys = String(date).match(/\d{4}/g) || [], now = /present|now/i.test(date);
  const a = ys[0] ?? "", b = now ? "NOW" : ys[ys.length - 1] ?? a;
  return a === b ? a : `${a}–${b}`;
}

if (host && roles.length) {
  const order = roles.slice().reverse();                 // oldest first: base of the branch
  const N = order.length, blooms = [];
  let fitPts = [];

  const mech = createMechanism(host, ({ group }) => {
    // the branch: a long, gently S-curved bough from lower left to upper right
    const branch = stem([[-2.6, -1.6, 0], [-1.3, -0.6, 0.15], [-0.2, 0.3, -0.05], [0.9, 1.0, 0.1], [2.1, 1.9, 0], [2.7, 2.6, -0.05]], 0.045, "#4f8a3c");
    group.add(branch);
    const curve = branch.userData.curve;
    order.forEach((r, i) => {
      const t = 0.1 + (0.78 * i) / Math.max(1, N - 1), side = i % 2 ? 1 : -1;
      const p = curve.getPoint(t), tan = curve.getTangent(t);
      const normal = new THREE.Vector3(-tan.y, tan.x, 0).normalize().multiplyScalar(side);
      const tip = p.clone().addScaledVector(normal, 0.55).add(new THREE.Vector3(0, 0.2, 0.15));
      const part = new THREE.Group();
      part.add(stem([[p.x, p.y, p.z], [p.x + normal.x * 0.25, p.y + normal.y * 0.25 + 0.12, 0.05], [tip.x, tip.y, tip.z]], 0.022));
      const lf = leaf({ length: 0.5, width: 0.1 }); lf.position.copy(p);
      lf.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().multiplyScalar(-1).add(new THREE.Vector3(0, 0.6, 0.3)).normalize());
      part.add(lf);
      const now = /present|now/i.test(r.date);
      const f = lily({ bloom: BLOOMS[(i * 2 + 1) % BLOOMS.length], size: now ? 0.5 : 0.44, seed: i * 11 + 3 });
      f.group.position.copy(tip);
      f.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.9, 0.55)).normalize());
      f.group.rotateY(hash(i) * TAU);
      part.add(f.group); group.add(part);
      blooms.push({ id: r.id, f, tip, normal, s: 1, label: { k: r.org, v: years(r.date) } });
    });
    // what comes next: two buds past the newest bloom
    [0.93, 0.99].forEach((t, k) => { const b = bud({ bloom: BLOOMS[2], size: 0.42 }); onStem(b, branch, t); b.rotateZ(k ? -0.4 : 0.5); group.add(b); });
    group.rotation.set(-0.1, 0.12, 0);
    fitPts = samplePoints(group, 30);
  }, {
    cols: 180, cell: [5, 7],
    onResize: ({ W, H, camera }) => {
      host.classList.toggle("is-narrow", W < 620);
      // room round the branch for the labels, which sit just beyond each bloom
      fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0.05, 0.08, 1).normalize(), margin: 0.78 });
    },
  });
  if (mech) {
    pinLabels(host, mech, blooms.map((b) => ({
      k: b.label.k, v: b.label.v, href: `#${b.id}`, side: b.normal.x < 0 ? "l" : "r",
      at: (out) => out.copy(b.tip).addScaledVector(b.normal, 0.42).applyMatrix4(mech.group.matrixWorld),
    })));
    const lit = linkRows(() => {});
    mech.onFrame((t, dt) => {
      const id = lit();
      for (const b of blooms) {
        const on = id === b.id, to = id ? (on ? 1.28 : 0.9) : 1;
        b.s = approach(b.s, to, dt, 10);
        b.f.group.scale.setScalar(b.s);
        b.f.mat.emissiveIntensity = approach(b.f.mat.emissiveIntensity, on ? 0.45 : 0.16, dt, 10);
      }
      if (!REDUCE) mech.group.rotation.y = 0.12 + Math.sin(t * 0.2) * 0.05;
    });
  }
}
