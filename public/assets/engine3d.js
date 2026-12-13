/* ==========================================================================
   Plate Α (home) — a bouquet of lilies, drawn in coloured glyphs by mech3d.
   Six lilies and three buds on curving stems from one gathered base. On first
   view the stems rise (mech3d's grow-in), then the lilies open one after
   another over about four seconds; a slow breeze moves the stems.
   Scrolling the head turns the bouquet a little (scroll.js calls setCrank).
   Kept as mountEngine/engine3d.js: boot.js mounts it on .engine[data-engine].
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { lily, bud, stem, leaf, onStem, BLOOMS, fitTo, samplePoints, TAU, hash, approach } from "./specimen.js";

// stem tips [x, y, z], bloom palette, size; buds have no size
const STEMS = [
  { top: [-1.55, 2.7, 0.2], b: 0, s: 0.62 },
  { top: [-0.15, 3.6, -0.1], b: 2, s: 0.66 },
  { top: [1.45, 2.95, 0.15], b: 1, s: 0.62 },
  { top: [-0.75, 2.05, 0.7], b: 3, s: 0.56 },
  { top: [0.75, 2.2, 0.75], b: 5, s: 0.56 },
  { top: [-2.15, 1.75, -0.2], b: 4, s: 0.5 },
  { top: [0.55, 4.2, -0.05], b: 2, bud: true },
  { top: [-0.95, 3.85, -0.3], b: 0, bud: true },
  { top: [2.1, 3.7, -0.2], b: 1, bud: true },
  { top: [2.25, 2.05, 0.3], b: 3, bud: true },
];
const BLOOM_AT = 1.4, BLOOM_EACH = 0.32, BLOOM_RATE = 2.2;   // s: first lily opens after the stems rise

export function mountEngine(host) {
  const lilies = [], parts = [];
  let fitPts = [], crank = 0, turn = 0;

  const mech = createMechanism(host, ({ group }) => {
    STEMS.forEach((s, i) => {
      const part = new THREE.Group();
      const [x, y, z] = s.top;
      const st = stem([[0, 0, 0], [x * 0.2, y * 0.35, z * 0.15], [x * 0.75, y * 0.78, z * 0.65], [x, y, z]], 0.026);
      part.add(st);
      for (let k = 0; k < (s.bud ? 1 : 2); k++) {
        const lf = leaf({ length: 0.65 + 0.25 * hash(i * 3 + k), width: 0.12 });
        onStem(lf, st, 0.22 + 0.28 * k); lf.rotateY(k ? 2.3 + i : -0.7 + i * 1.7); lf.rotateX(0.95); part.add(lf);
      }
      if (s.bud) {
        const b = bud({ bloom: BLOOMS[s.b], size: 0.72 }); onStem(b, st, 1); part.add(b);
      } else {
        const f = lily({ bloom: BLOOMS[s.b], size: s.s, seed: i * 7 + 1 });
        // the open face turns to the viewer, tipped along its stem's lean
        const face = new THREE.Vector3(x * 0.5, 1.1, 0.6).normalize();   // three-quarter view, never face-on
        f.group.position.set(x, y, z); f.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), face); f.group.rotateY(i * 1.3);
        part.add(f.group);
        lilies.push({ f, at: BLOOM_AT + lilies.length * BLOOM_EACH, o: REDUCE ? 1 : 0 });
      }
      part.userData.sway = { ph: hash(i + 1) * TAU, amp: 0.025 + 0.025 * hash(i + 5), sp: 0.55 + 0.3 * hash(i + 9) };
      group.add(part); parts.push(part);
    });
    group.position.y = -1.6;
    group.rotation.set(-0.08, 0.25, 0);
    fitPts = samplePoints(group, 40);                 // fitted open, so the bloom never outgrows the plate
    lilies.forEach((l) => l.f.setOpen(l.o));
  }, {
    cols: 180, cell: [4.8, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0.05, 0.1, 1).normalize(), margin: W < 600 ? 0.9 : 0.86 }),
  });
  if (!mech) return null;

  mech.onFrame((t, dt) => {
    for (const l of lilies) {
      if (t > l.at && l.o < 1) { l.o = Math.min(1, l.o + dt / BLOOM_RATE); l.f.setOpen(1 - (1 - l.o) ** 3); }
    }
    for (const p of parts) { const s = p.userData.sway; p.rotation.z = Math.sin(t * s.sp + s.ph) * s.amp; p.rotation.x = Math.cos(t * s.sp * 0.8 + s.ph) * s.amp * 0.6; }
    turn = approach(turn, crank, dt, 5);
    mech.group.rotation.y = 0.25 + turn * 0.7;
  });

  return { setCrank(v) { crank = v; }, dispose: () => mech.dispose() };
}
