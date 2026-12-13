/* ==========================================================================
   Plate Η (contact) — a dandelion clock beside the letter.
   A seed head of 120 seeds (directions on a Fibonacci sphere), each a fine
   stalk with a white pappus. Every field of the letter that passes releases
   a quarter of the seeds into the wind; when the letter is really sent
   (`letter:sent`, see contact.astro) the rest go. A small readout counts the
   fields that pass. Listens to the form's `letter:field` / `letter:sent`.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { stem, leaf, fitTo, samplePoints, smat, hash } from "./specimen.js";

const host = document.querySelector("[data-crank]");
const form = document.getElementById("contact-form");
const SEEDS = 120, HEAD_Y = 2.6;

if (host) {
  const seeds = [];
  let fitPts = [], stalks, pappi;
  const read = document.createElement("span"); read.className = "crank-read"; read.textContent = "0 / 4"; host.append(read);
  const mech = createMechanism(host, ({ group, scene }) => {
    group.add(stem([[0, -1.6, 0], [0.15, 0, 0.05], [-0.1, 1.4, 0], [0, HEAD_Y, 0]], 0.04, "#6aa84f"));
    for (const [y, r] of [[-1.5, 0.4], [-1.45, 2.7], [-1.5, 4.6]]) { const lf = leaf({ length: 1.2, width: 0.16, curl: 0.5 }); lf.position.set(0, y, 0); lf.rotation.set(1.15, r, 0); group.add(lf); }
    const receptacle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), smat("#c9a35a", { emissiveIntensity: 0.25 })); receptacle.position.y = HEAD_Y; group.add(receptacle);
    const stalkGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.75, 4); stalkGeo.translate(0, 0.5, 0);
    const pappusGeo = new THREE.CircleGeometry(0.085, 10); pappusGeo.rotateX(-Math.PI / 2); pappusGeo.translate(0, 0.88, 0);   // small tufts: the head stays airy
    stalks = new THREE.InstancedMesh(stalkGeo, smat("#efe6d2", { emissiveIntensity: 0.3 }), SEEDS);
    pappi = new THREE.InstancedMesh(pappusGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 1 }), SEEDS);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < SEEDS; i++) {
      const y = 1 - (2 * (i + 0.5)) / SEEDS, r = Math.sqrt(1 - y * y), a = golden * i;
      const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      seeds.push({ dir, pos: new THREE.Vector3(0, HEAD_Y, 0), vel: new THREE.Vector3(), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), free: false, life: 1, spin: hash(i) * 2 - 1 });
    }
    stalks.frustumCulled = pappi.frustumCulled = false;   // instances drift far from their first bounds
    group.add(stalks, pappi);
    const fill = new THREE.DirectionalLight(0xffffff, 1.0); fill.position.set(-2, 3, 6); scene.add(fill);
    group.rotation.set(0, 0, 0.06);
    fitPts = samplePoints(group, 30).concat([new THREE.Vector3(-1, HEAD_Y + 1, 0), new THREE.Vector3(1.1, HEAD_Y + 1, 0)]);
  }, {
    cols: 170, cell: [5, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0.1, 1).normalize(), margin: 0.82 }),
  });
  if (mech) {
    const m = new THREE.Matrix4(), s = new THREE.Vector3(), wind = new THREE.Vector3(1.1, 0.55, -0.2);
    const passed = new Set();
    const release = (n) => {
      const bound = seeds.filter((x) => !x.free);
      for (let i = 0; i < Math.min(n, bound.length); i++) {
        const x = bound[Math.floor(hash(i * 13 + bound.length) * bound.length)];
        if (x.free) continue;
        x.free = true; x.vel.copy(x.dir).multiplyScalar(0.25).addScaledVector(wind, 0.4 + hash(i) * 0.4);
      }
    };
    if (form) {
      form.addEventListener("letter:field", (e) => {
        if (!e.detail || !e.detail.ok || passed.has(e.detail.name)) return;
        passed.add(e.detail.name); read.textContent = `${passed.size} / 4`; release(Math.ceil(SEEDS / 5));
      });
      form.addEventListener("letter:sent", () => { read.classList.add("is-sent"); read.textContent = "Sent"; release(SEEDS); });
    }
    mech.onFrame((t, dt) => {
      for (let i = 0; i < SEEDS; i++) {
        const x = seeds[i];
        if (x.free && !REDUCE) {
          x.vel.y += Math.sin(t * 1.7 + i) * 0.02 * dt; x.vel.x += 0.05 * dt;
          x.pos.addScaledVector(x.vel, dt); x.life = Math.max(0, x.life - dt * 0.18);
          x.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), x.spin * dt));
        } else if (x.free) x.life = 0;
        s.setScalar(x.life < 1 ? Math.max(0.0001, x.life) : 1);
        m.compose(x.pos, x.q, s);
        stalks.setMatrixAt(i, m); pappi.setMatrixAt(i, m);
      }
      stalks.instanceMatrix.needsUpdate = true; pappi.instanceMatrix.needsUpdate = true;
      const [px, py] = mech.project(new THREE.Vector3(0, HEAD_Y - 0.6, 0).applyMatrix4(mech.group.matrixWorld));
      read.style.transform = `translate3d(${(px + 46).toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      if (!REDUCE) mech.group.rotation.z = 0.06 + Math.sin(t * 0.5) * 0.025;
    });
  }
}
