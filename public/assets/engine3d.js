/* ==========================================================================
   Antikythera Engine (home) — the mechanism in 3D, drawn in ASCII by mech3d.

   Main wheel b1 (four spokes) with three meshing wheels on their own arbors,
   spread around it so every wheel has black around its silhouette. In front: a
   flat gold dial annulus enclosing the whole train, with 24 ticks cut through
   it (every 3rd a longer marble inlay), and a marble pointer on the main arbor.
   The dial's ordinals are real links placed OUTSIDE the ring by projecting its
   circle, so no label ever sits on a wheel.
   Hover/focus a link: the train springs the pointer there (small back-swing =
   anticipation, ≤4% overshoot = follow-through, interruptible). Drag cranks it
   with momentum. Scroll through the home head cranks it too (setCrank).
   Idle: a slow turn. Reduced motion: still.
   ========================================================================== */
import { createMechanism, meshAngle, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;

export function mountEngine(host, { nav, readout } = {}) {
  const links = nav ? [...nav.querySelectorAll("a")] : [];
  const n = Math.max(links.length, 1);
  const labelAngle = (i) => Math.PI / 2 - (i * TAU) / n;      // from 12 o'clock, clockwise
  const M = 0.13;                                                // module: big teeth read in glyphs
  // b1 at the dial centre; the others mesh with it at true tooth ratios, spread round it
  // (big wheel upper left, in the key light; small wheels right and below) on staggered depths.
  const train = [
    { n: 28, at: 0, z: 0, spokes: 4, mat: "gold" },
    { n: 18, at: 2.5, z: -0.28, spokes: 3, mat: "bronze", parent: 0 },
    { n: 12, at: 0.15, z: 0.22, spokes: 0, mat: "copper", parent: 0 },
    { n: 9, at: -1.75, z: 0.22, spokes: 0, mat: "steel", parent: 0 },
  ];
  const rOf = (w) => (M * w.n) / 2;
  train.forEach((w, i) => {
    if (i === 0) { w.x = 0; w.y = 0; return; }
    const p = train[w.parent], d = rOf(p) + rOf(w);
    w.x = p.x + d * Math.cos(w.at); w.y = p.y + d * Math.sin(w.at);
  });
  // the dial encloses every wheel (tip radius + a margin for depth/tilt parallax)
  const reach = Math.max(...train.map((w) => Math.hypot(w.x, w.y) + rOf(w) + M));
  const rIn = reach + 0.32, rOut = rIn + 0.42, ringZ = 0.45;
  const rLabel = rOut + 0.12;                                    // label anchor: just outside the ring
  let wheels = [], pointerMesh;

  const mech = createMechanism(host, ({ THREE, scene, group, gear, materials: shared }) => {
    // matte metal: diffuse shading carries the light gradient across the flat faces
    const materials = {};
    for (const [k, v] of Object.entries(shared)) materials[k] = v.clone();
    materials.gold.metalness = 0.38; materials.gold.roughness = 0.5;
    materials.bronze.metalness = 0.35; materials.bronze.roughness = 0.55;
    materials.copper.metalness = 0.4; materials.copper.roughness = 0.5;
    materials.steel.metalness = 0.4; materials.steel.roughness = 0.45;
    materials.marble.roughness = 0.45;
    // light: one warm spot key from the upper left, aimed above-left of centre with a full penumbra,
    // so its falloff runs across the train (upper-left faces at the dense end of the ramp, lower-right
    // down to . and :). The shared lights and room reflections stay as a dim floor.
    scene.environmentIntensity = 0.12;
    scene.children.forEach((o) => {
      if (o.isDirectionalLight) o.intensity *= o.position.x < 0 ? 0.14 : 0.35;
      if (o.isAmbientLight) o.intensity = 0.08;
    });
    const key = new THREE.SpotLight(0xffe6c0, 2600, 0, 0.75, 1, 2);
    key.position.set(-5, 5, 7); key.target.position.set(-1.2, 1.2, 0); scene.add(key, key.target);

    group.rotation.set(-0.3, 0.24, 0.04);   // nearer face-on: wheels read as wheels, depth still shows
    train.forEach((w) => {
      const mesh = gear({ n: w.n, module: M, spokes: w.spokes, material: materials[w.mat] });
      mesh.position.set(w.x, w.y, w.z);
      const arbor = new THREE.Mesh(new THREE.CylinderGeometry(M * 0.55, M * 0.55, 0.7, 20), materials.marble);
      arbor.rotation.x = Math.PI / 2; arbor.position.set(w.x, w.y, w.z + 0.1);
      group.add(mesh, arbor);
      wheels.push(mesh);
    });
    // b1 reads as a four-spoke wheel: a broader inner rim, spokes and hub on its web (they turn with it)
    {
      const w = train[0], r = rOf(w), rimIn = r - 3 * M, depth = M * 1.5, b1 = wheels[0];
      const band = new THREE.Shape(); band.absarc(0, 0, rimIn + 0.04, 0, TAU, false);
      const bh = new THREE.Path(); bh.absarc(0, 0, rimIn - 0.16, 0, TAU, true); band.holes.push(bh);
      const bandGeo = new THREE.ExtrudeGeometry(band, { depth, bevelEnabled: false, curveSegments: 64 });
      bandGeo.translate(0, 0, -depth / 2);
      b1.add(new THREE.Mesh(bandGeo, materials.gold));
      const spokeLen = rimIn - 0.3;
      for (let k = 0; k < 4; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(spokeLen, 0.3, depth), materials.gold);
        const a = (k / 4) * TAU; sp.position.set(Math.cos(a) * (0.3 + spokeLen / 2), Math.sin(a) * (0.3 + spokeLen / 2), 0); sp.rotation.z = a;
        b1.add(sp);
      }
      const hubGeo = new THREE.CylinderGeometry(0.5, 0.5, depth, 40); hubGeo.rotateX(Math.PI / 2);
      b1.add(new THREE.Mesh(hubGeo, materials.gold));
    }

    // front dial: a flat gold annulus, four ticks per page cut through it; a longer marble inlay at each page's label
    const ringShape = new THREE.Shape(); ringShape.absarc(0, 0, rOut, 0, TAU, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, rIn, 0, TAU, true); ringShape.holes.push(hole);
    const TICKS = n * 4, tw = 0.11, tickAngle = (k) => Math.PI / 2 - (k / TICKS) * TAU;   // same origin and sense as labelAngle
    for (let k = 0; k < TICKS; k++) {
      if (k % 4 === 0) continue;
      const a = tickAngle(k), c = Math.cos(a), s = Math.sin(a), r0 = rIn + 0.09, r1 = rOut - 0.07;
      const slot = new THREE.Path();
      slot.moveTo(c * r0 - s * tw, s * r0 + c * tw); slot.lineTo(c * r0 + s * tw, s * r0 - c * tw);
      slot.lineTo(c * r1 + s * tw, s * r1 - c * tw); slot.lineTo(c * r1 - s * tw, s * r1 + c * tw); slot.closePath();
      ringShape.holes.push(slot);
    }
    const ringGeo = new THREE.ExtrudeGeometry(ringShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 96 });
    const ring = new THREE.Mesh(ringGeo, materials.gold); ring.position.z = ringZ; group.add(ring);
    const longGeo = new THREE.BoxGeometry(0.2, rOut - rIn + 0.3, 0.08);
    for (let k = 0; k < TICKS; k += 4) {
      const a = tickAngle(k), rm = (rIn - 0.24 + rOut - 0.04) / 2;
      const tk = new THREE.Mesh(longGeo, materials.marble);
      tk.position.set(Math.cos(a) * rm, Math.sin(a) * rm, ringZ + 0.1); tk.rotation.z = a - Math.PI / 2;
      group.add(tk);
    }

    // pointer on the main arbor: a marble lancet with a diamond tip that reaches the ring, a short tail
    const L = rIn - 0.04, p = new THREE.Shape();
    p.moveTo(-0.85, 0); p.lineTo(-0.7, 0.22); p.lineTo(0, 0.17); p.lineTo(L - 0.62, 0.11);
    p.lineTo(L - 0.5, 0.27); p.lineTo(L, 0); p.lineTo(L - 0.5, -0.27); p.lineTo(L - 0.62, -0.11);
    p.lineTo(0, -0.17); p.lineTo(-0.7, -0.22); p.closePath();
    const pg = new THREE.ExtrudeGeometry(p, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 1 });
    // the pointer glows faintly so it stays the brightest part of the dial wherever it points
    const pointerMat = materials.marble.clone(); pointerMat.emissive.set(0xe8e2d1); pointerMat.emissiveIntensity = 0.45;
    pointerMesh = new THREE.Mesh(pg, pointerMat); pointerMesh.position.z = ringZ + 0.22; group.add(pointerMesh);
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 32), pointerMat);
    boss.rotation.x = Math.PI / 2; boss.position.z = ringZ + 0.3; group.add(boss);
  }, {
    cols: 190, cell: [4.8, 7],   // finer grid: the teeth and spoke holes need several cells each
    onResize: ({ W, H, camera }) => {
      // fit the label circle, leaving room outside it for the labels themselves
      const small = W < 600, mx = small ? 40 : 150, my = small ? 36 : 64;
      const t = Math.tan((camera.fov * Math.PI) / 360);
      const d = Math.max(rLabel / (t * (1 - (2 * my) / H)), rLabel / (t * camera.aspect * (1 - (2 * mx) / W)));
      camera.position.set(0, 0, d + ringZ); camera.lookAt(0, 0, 0);
    },
  });
  if (!mech) return null;
  const { THREE } = mech;

  // ---- behaviour: spring-driven main wheel
  let phi = labelAngle(0), vel = 0, target = phi, hoverIdx = -1, active = -1, scrollTurn = 0;
  let dragging = false, dragA = 0, dragV = 0;
  const nearest = (a) => a + TAU * Math.round((phi - a) / TAU);
  const setActive = (i) => {
    if (i === active) return; active = i;
    links.forEach((a, k) => a.classList.toggle("is-on", k === i));
    if (readout && links[i]) {
      readout.querySelector("[data-k]").textContent = `${links[i].dataset.greek} · ${links[i].dataset.label}`;
      readout.querySelector("[data-v]").textContent = links[i].dataset.blurb || "";
    }
  };
  links.forEach((a, i) => {
    // aim at the label wherever the scroll crank has turned the train
    const aim = () => {
      hoverIdx = i; const goal = nearest(labelAngle(i));
      if (!REDUCE) vel -= Math.sign(goal - phi) * 0.9;
      target = goal - scrollTurn; if (REDUCE) phi = goal;
    };
    a.addEventListener("pointerenter", aim); a.addEventListener("focus", aim);
    a.addEventListener("pointerleave", () => { hoverIdx = -1; }); a.addEventListener("blur", () => { hoverIdx = -1; });
  });
  const centre = new THREE.Vector3();
  const angleAt = (e) => {
    const r = host.getBoundingClientRect(); const [cx, cy] = mech.project(centre);
    return Math.atan2(-(e.clientY - r.top - cy), e.clientX - r.left - cx);
  };
  host.addEventListener("pointerdown", (e) => {
    if (REDUCE || e.target.closest("a")) return;
    dragging = true; dragA = angleAt(e); dragV = 0; host.setPointerCapture(e.pointerId); host.classList.add("is-cranking");
  });
  host.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    let d = angleAt(e) - dragA; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
    dragA += d; target += d; dragV = d * 60;
  });
  const release = () => { dragging = false; host.classList.remove("is-cranking"); };
  host.addEventListener("pointerup", release); host.addEventListener("pointercancel", release);

  const tmp = new THREE.Vector3();
  mech.onFrame((t, dt) => {
    if (!dragging) {
      if (Math.abs(dragV) > 0.01) { target += dragV * dt; dragV *= Math.exp(-dt * 2.2); }
      else if (hoverIdx < 0 && !REDUCE) target -= dt * 0.08;
    }
    const k = 38, c = 2 * 0.8 * Math.sqrt(k);
    vel += (k * (target + scrollTurn - phi) - c * vel) * dt; phi += vel * dt;
    if (REDUCE) phi = target + scrollTurn;
    // the train: b1 at phi, others meshed at tooth ratios
    const ang = [phi];
    train.forEach((w, i) => { if (i > 0) ang[i] = meshAngle(train[w.parent].n, w.n, ang[w.parent], w.at); wheels[i].rotation.z = ang[i]; });
    pointerMesh.rotation.z = phi;
    mech.group.rotation.y = 0.24 + Math.sin(t * 0.15) * 0.05;     // slow sway: the eye reads depth
    mech.group.updateMatrixWorld();
    // labels sit outside the projected ring: anchor on the circle, box pushed outward along the radius
    links.forEach((a, i) => {
      const la = labelAngle(i), cs = Math.cos(la), sn = Math.sin(la);
      tmp.set(cs * rLabel, sn * rLabel, ringZ).applyMatrix4(mech.group.matrixWorld);
      const [x, y] = mech.project(tmp);
      a.style.left = x + "px"; a.style.top = y + "px";
      a.style.setProperty("--tx", (-50 + 50 * cs).toFixed(1) + "%");
      a.style.setProperty("--ty", (-50 - 50 * sn).toFixed(1) + "%");
    });
    let best = -1, bd = 0.35;
    links.forEach((_, i) => { const d = Math.abs(((phi - labelAngle(i) + Math.PI) % TAU + TAU) % TAU - Math.PI); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) setActive(best);
  });

  const crank = (p) => { scrollTurn = REDUCE ? 0 : -p * TAU * 0.75; };
  return {
    /** Scroll progress 0..1 through the home head turns the crank (the spring follows). */
    setCrank: crank,
    setScroll: crank,
    center() { return mech.project(centre); },
    dispose() { mech.dispose(); },
  };
}
