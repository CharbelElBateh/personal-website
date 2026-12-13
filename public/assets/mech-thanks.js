/* ==========================================================================
   Thanks plate — a bud that opens.
   The letter went; the lily on this plate opens once, over about three
   seconds after the stem has grown in, then sways on its stem (peak-end:
   one clear moment, then stillness).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { lily, stem, leaf, onStem, BLOOMS, fitTo, samplePoints } from "./specimen.js";

const host = document.querySelector("[data-home-gear]");
const TOP = new THREE.Vector3(0, 2.3, 0.1), OPEN_AT = 1.6, OPEN_S = 3;

if (host) {
  let fitPts = [], f, part;
  const mech = createMechanism(host, ({ group }) => {
    part = new THREE.Group();
    const st = stem([[0, -1.4, 0], [-0.2, 0, 0.05], [0.15, 1.3, 0], [TOP.x, TOP.y, TOP.z]], 0.032);
    part.add(st);
    for (const [t, r] of [[0.25, 0.4], [0.45, 2.8]]) { const lf = leaf({ length: 0.85, width: 0.15 }); onStem(lf, st, t); lf.rotateY(r); lf.rotateX(1.0); part.add(lf); }
    f = lily({ bloom: BLOOMS[5], size: 1.35, seed: 7 });
    f.group.position.copy(TOP); f.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.6, 1.0, 0.6).normalize());
    part.add(f.group); group.add(part);
    fitPts = samplePoints(group, 40);
    f.setOpen(REDUCE ? 1 : 0);
  }, {
    cols: 160, cell: [5, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0.15, 1).normalize(), margin: 0.84 }),
  });
  if (mech && !REDUCE) mech.onFrame((t) => {
    const k = Math.min(1, Math.max(0, (t - OPEN_AT) / OPEN_S));
    f.setOpen(1 - (1 - k) ** 3);
    part.rotation.z = Math.sin(t * 0.6) * 0.03;
  });
}
