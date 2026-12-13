/* ==========================================================================
   Plate Δ (papers) — a small bouquet, one stem per paper.
   A preprint is an open lily; a paper still in preparation is a bud on its
   stem. Stems fan out in the bib's order, left to right. Each carries a
   label from the bib (year or PREP · short key). Hovering a row or an entry
   in the key lights its stem's flower. Reads [data-pubdial-data], which the
   page derives from content/publications.bib (nothing here is invented).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { lily, bud, stem, leaf, BLOOMS, fitTo, samplePoints, pinLabels, linkRows, approach, hash, TAU } from "./specimen.js";

const root = document.querySelector("[data-pubdial]");
const host = root && root.querySelector(".pd-dial");
const papers = (() => { try { return JSON.parse(root.querySelector("[data-pubdial-data]").textContent); } catch (e) { return []; } })();

if (host && papers.length) {
  const N = papers.length, heads = [];
  let fitPts = [];
  const mech = createMechanism(host, ({ group }) => {
    papers.forEach((p, i) => {
      const u = N === 1 ? 0 : i / (N - 1) - 0.5;                       // −0.5 … 0.5 across the fan
      const open = p.status === "preprint";
      const top = new THREE.Vector3(u * 3.4, 2.4 + (open ? 0.5 : 0.9) - Math.abs(u) * 0.8, 0.2 * Math.cos(u * 3));
      const part = new THREE.Group();
      part.add(stem([[0, 0, 0], [top.x * 0.25, top.y * 0.4, 0], [top.x * 0.8, top.y * 0.8, top.z], [top.x, top.y, top.z]], 0.03));
      const lf = leaf({ length: 0.7, width: 0.13 }); lf.position.set(top.x * 0.3, top.y * 0.35, 0);
      lf.rotation.set(0.9, i * 1.9, u * 1.4); part.add(lf);
      const bloom = BLOOMS[[2, 1, 4, 5, 3, 0][i % 6]];
      let head, mat;
      if (open) {
        const f = lily({ bloom, size: 0.66, seed: i * 5 + 2 });
        f.group.position.copy(top);
        f.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(u * 1.0, 1.1, 0.6).normalize());
        f.group.rotateY(hash(i) * TAU);
        head = f.group; mat = f.mat;
      } else {
        head = bud({ bloom, size: 0.7 }); head.position.copy(top).add(new THREE.Vector3(0, -0.05, 0)); head.rotation.z = -u * 0.6;
        mat = head.material;
      }
      part.add(head); group.add(part);
      heads.push({ id: p.id, head, mat, top, s: 1, base: mat.emissiveIntensity, label: { k: p.label.replace("·", " · "), v: open ? "Preprint" : "In preparation" } });
    });
    group.position.y = -1.4;
    fitPts = samplePoints(group, 30);
  }, {
    cols: 170, cell: [5, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0.12, 1).normalize(), margin: 0.74 }),
  });
  if (mech) {
    pinLabels(host, mech, heads.map((h) => ({
      k: h.label.k, v: h.label.v, href: `#${h.id}`,
      at: (out) => out.copy(h.top).add(new THREE.Vector3(0, 0.78, 0)).applyMatrix4(mech.group.matrixWorld),
    })));
    const lit = linkRows(() => {});
    mech.onFrame((t, dt) => {
      const id = lit();
      for (const h of heads) {
        const on = id === h.id;
        h.s = approach(h.s, id ? (on ? 1.25 : 0.9) : 1, dt, 10);
        h.head.scale.setScalar(h.s);
        h.mat.emissiveIntensity = approach(h.mat.emissiveIntensity, on ? 0.45 : h.base, dt, 10);
      }
      if (!REDUCE) mech.group.rotation.y = Math.sin(t * 0.18) * 0.12;
    });
  }
}
