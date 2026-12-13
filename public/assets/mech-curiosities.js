/* ==========================================================================
   Plate Ζ (look at this) — two things from a cabinet of curiosities:
   an amethyst cluster growing out of a grey matrix, and a branch of red
   coral, side by side. Crystals are six-sided prisms with pyramid tips; the
   coral branches by a small L-system (each twig forks at a fixed angle and
   shortens by 0.72). The cabinet turns very slowly.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { fitTo, samplePoints, pinLabels, smat, hash, TAU } from "./specimen.js";

const host = document.querySelector("[data-cabinet]");

function crystal(h, r, colour) {
  const g = new THREE.Group();
  const prism = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 6), colour);
  prism.position.y = h / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.6, 6), colour); tip.position.y = h + r * 0.8;
  g.add(prism, tip);
  return g;
}

if (host) {
  let fitPts = [];
  const spinners = [];
  const coralTips = [];
  const mech = createMechanism(host, ({ group, scene }) => {
    // amethyst: pale lilac at the root to deep violet at the tips (two materials, one per depth)
    const deep = new THREE.MeshStandardMaterial({ color: 0x9b4dff, roughness: 0.18, metalness: 0.05, emissive: 0x6a1fd0, emissiveIntensity: 0.35, flatShading: true });
    const pale = new THREE.MeshStandardMaterial({ color: 0xe2c6ff, roughness: 0.2, metalness: 0.05, emissive: 0xb47cff, emissiveIntensity: 0.25, flatShading: true });
    const geode = new THREE.Group();
    const matrix = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.95, flatShading: true, emissive: 0x3a3836, emissiveIntensity: 0.3 }));
    matrix.scale.set(1.25, 0.55, 0.95); geode.add(matrix);
    for (let k = 0; k < 17; k++) {
      const a = hash(k) * TAU, tilt = 0.15 + hash(k + 40) * 0.75, h = 0.55 + hash(k + 7) * 1.1;
      const c = crystal(h, 0.11 + hash(k + 3) * 0.1, k % 3 ? deep : pale);
      c.position.set(Math.cos(a) * 0.5 * hash(k + 11), 0.25, Math.sin(a) * 0.4 * hash(k + 13));
      c.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
      geode.add(c);
    }
    geode.position.set(-1.55, -0.3, 0); geode.rotation.y = 0.4;
    group.add(geode); spinners.push(geode);

    // coral: recursive forking twigs, thick at the foot
    const coralMat = smat("#ff4a3d", { emissive: "#ff2a1a", emissiveIntensity: 0.3, roughness: 0.6 });
    const coral = new THREE.Group();
    const twig = (from, dir, len, rad, depth, seed) => {
      const to = from.clone().addScaledVector(dir, len);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.72, rad, len, 7), coralMat);
      mesh.position.copy(from).addScaledVector(dir, len / 2);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      coral.add(mesh);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.75, 8, 6), coralMat); knot.position.copy(to); coral.add(knot);
      if (depth === 0) { coralTips.push(to); return; }
      for (const s of [-1, 1]) {
        const turn = 0.45 + hash(seed * 3 + s) * 0.3, twist = hash(seed + s * 5) * TAU;
        const nd = dir.clone().applyAxisAngle(new THREE.Vector3(Math.cos(twist), 0, Math.sin(twist)), s * turn).normalize();
        twig(to, nd, len * 0.72, rad * 0.72, depth - 1, seed * 2 + (s > 0 ? 1 : 0));
      }
    };
    twig(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 0.8, 0.2, 5, 1);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 0.8, emissive: 0x1a1612, emissiveIntensity: 0.3 }));
    foot.position.y = -0.09; coral.add(foot);
    coral.position.set(1.5, -0.95, 0); coral.scale.setScalar(1.3);
    group.add(coral); spinners.push(coral);

    const fill = new THREE.DirectionalLight(0xffffff, 1.1); fill.position.set(1, 3, 6); scene.add(fill);
    fitPts = samplePoints(group, 40);
  }, {
    cols: 180, cell: [5, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0.22, 1).normalize(), margin: W < 560 ? 0.86 : 0.8 }),
  });
  if (mech) {
    pinLabels(host, mech, [
      { k: "αʹ", v: "Amethyst", at: (o) => o.set(-1.55, -1.0, 0.6).applyMatrix4(mech.group.matrixWorld) },
      { k: "βʹ", v: "Red coral", at: (o) => o.set(1.45, -1.2, 0.6).applyMatrix4(mech.group.matrixWorld) },
    ]);
    mech.onFrame((t) => { if (!REDUCE) { spinners[0].rotation.y = 0.4 + t * 0.12; spinners[1].rotation.y = -t * 0.08; } });
    host.classList.add("is-live");
  }
}
