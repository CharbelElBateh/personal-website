/* ==========================================================================
   404 plate — a lily that has lost a petal.
   Five petals stay; the sixth drifts down, rocking like a leaf, and comes to
   rest below the flower; a few seconds later it starts again from the gap.
   Loaded as a module from 404.html (rooted, so "./mech3d.js" resolves from
   /assets/ at any depth).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { lily, stem, leaf, onStem, BLOOMS, fitTo, samplePoints } from "./specimen.js";

const host = document.querySelector("[data-missing-tooth]");
const FALL_S = 6, REST_S = 2.5, TOP = new THREE.Vector3(0.2, 2.4, 0.2), FLOOR = -1.5;

if (host) {
  let fitPts = [], fallen, gapPetal, f;
  const mech = createMechanism(host, ({ group }) => {
    const st = stem([[0, FLOOR, 0], [0.25, 0, 0.1], [0.05, 1.5, 0.05], [TOP.x, TOP.y, TOP.z]], 0.03);
    group.add(st);
    const lf = leaf({ length: 0.8, width: 0.14 }); onStem(lf, st, 0.3); lf.rotateX(1.0); lf.rotateY(0.6); group.add(lf);
    f = lily({ bloom: BLOOMS[2], size: 1.25, seed: 404 });
    f.group.position.copy(TOP); f.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.75, 0.9, 0.55).normalize());
    group.add(f.group);
    gapPetal = f.petals[0].mesh;
    gapPetal.visible = false;                                      // the missing one
    fallen = new THREE.Mesh(gapPetal.geometry, f.mat); group.add(fallen);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.2), new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 1, emissive: 0x111111, emissiveIntensity: 0.4 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR; group.add(ground);
    fitPts = samplePoints(group, 40);
  }, {
    cols: 160, cell: [5, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0.1, 0.25, 1).normalize(), margin: 0.84 }),
  });
  if (mech) {
    const start = TOP.clone().add(new THREE.Vector3(0.1, 0.2, 0.3)), end = new THREE.Vector3(0.9, FLOOR + 0.02, 0.35);
    mech.onFrame((t) => {
      const k = REDUCE ? 1 : Math.min(1, (t % (FALL_S + REST_S)) / FALL_S), e = 1 - (1 - k) ** 2;
      fallen.position.lerpVectors(start, end, e);
      fallen.position.x += Math.sin(k * 9) * 0.25 * (1 - k);
      fallen.rotation.set(k < 1 ? Math.sin(k * 8) * 0.6 + 1.2 : -Math.PI / 2 + 0.1, k * 2.2, Math.cos(k * 7) * 0.5 * (1 - k));
      fallen.scale.setScalar(0.85);
    });
  }
}
