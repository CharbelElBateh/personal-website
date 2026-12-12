/* ==========================================================================
   Ζ · Look at this — "The cabinet": two old instruments on one shelf, in 3D
   (drawn in glyphs by mech3d.js, one WebGL context for both). Seen from about
   22° above, so every ring reads as an ellipse at its own tilt, never as a disc.

   αʹ An armillary sphere. A fixed frame (meridian ring standing in a horizon
      ring, both bronze bands) on four legs and a foot holds the polar axis;
      inside it the sky turns slowly about that axis: the celestial equator,
      a colure (a great circle through the poles), and the ecliptic band
      tilted 23.44° to the equator (the obliquity of the ecliptic). A marble
      Earth at the centre.
   βʹ Ptolemy's deferent and epicycle (Almagest): a planet rides a small circle
      (epicycle) whose centre rides a large one (deferent):
         P(θ) = R_d·(cos θ, sin θ) + r_e·(cos kθ, sin kθ)
      With k·r_e > R_d the planet's path loops backwards (retrograde) k − 1
      times per turn. The deferent is an inclined graduated ring round the
      Earth; the epicycle rides it on an arm, the planet on the epicycle.

   Rings have round sections (tori) or real band thickness, so the key light
   runs a highlight along them, and a black fog dims the far half of each ring:
   in glyphs, near is dense and far is sparse (depth, not outline).

   Labels are DOM text (mono, gold, black halo) placed by projecting points on
   the rings, just outside the ring they name. Motion is slow and continuous (a
   decorative loop, so it stops off-screen: mech3d's IntersectionObserver;
   motion.md §14). Reduced motion: one still pose.
   Scale makes the armillary the focal piece (Von Restorff); the shared shelf
   makes the two pieces one cabinet (uniform connectedness).
   ========================================================================== */
import { createMechanism, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const OBLIQUITY = 23.44 * DEG;
const YAW = -12 * DEG, PITCH = 22 * DEG;  // camera bearing: a little left of and above the shelf
const ARM = [-1.3, 0.3, 0];               // armillary centre
const ARM_TURN = 32 * DEG;                // meridian plane turned so the pole leans toward the viewer: equator and meridian both open ellipses (~0.7)
const R_SKY = 1.42, R_FRAME = 1.72;
const POLE_TILT = 0.72;                   // polar axis from vertical, in the meridian plane
const SHELF_Y = -2.5;
const EPI = [2.45, -1.0, 0.25];           // deferent centre
const EPI_INCLINE = 24 * DEG;             // deferent plane, tipped from horizontal toward the viewer
const R_DEF = 1.12, R_EPI = 0.42, K = 4;  // deferent, epicycle, epicycle turns per deferent turn
const W_SKY = 0.12, W_DEF = 0.16;         // rad/s: slow (a vitrine, not a toy)

/** Shared metals made less mirror-like so ring faces take the key light and read as glyphs (as mech-404.js). */
function legible(THREE, scene, shared) {
  const m = {};
  for (const [k, v] of Object.entries(shared)) m[k] = v.clone();
  m.gold.metalness = 0.5; m.gold.roughness = 0.55;   // broad, even highlights: fewer stray edge glyphs inside a ring
  m.bronze.metalness = 0.55; m.bronze.roughness = 0.46; m.bronze.color.set(0x2a8a74);   // the fixed frame a step darker than the gold sky it holds (figure/ground)
  m.marble.emissive = new THREE.Color(0x2a2418);
  const fill = new THREE.DirectionalLight(0xffe2b8, 1.1); fill.position.set(1.5, 1, 8); scene.add(fill);
  return m;
}

export function mountCabinet(host) {
  const labels = Object.fromEntries([...host.querySelectorAll("[data-anchor]")].map((el) => [el.dataset.anchor, el]));
  const P = {};
  const fitPts = [];
  let T, scene3;

  /** Camera on the YAW/PITCH bearing, aimed and distanced so the cabinet fills the panel; black fog behind. */
  function fitView(camera, W, H) {
    const dir = new T.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
    const aim = new T.Vector3(0.5, -0.6, 0), q = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3();
    const tanV = Math.tan((camera.fov * Math.PI) / 360), margin = W < 560 ? 0.94 : 0.9;
    let d = 14;
    for (let it = 0; it < 6; it++) {
      camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim); camera.updateMatrixWorld();
      let lx = Infinity, hx = -Infinity, ly = Infinity, hy = -Infinity;
      for (const p of fitPts) { q.copy(p).project(camera); lx = Math.min(lx, q.x); hx = Math.max(hx, q.x); ly = Math.min(ly, q.y); hy = Math.max(hy, q.y); }
      // recentre on the projected box (in the camera's own axes), then scale the distance to fit
      right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      aim.addScaledVector(right, ((lx + hx) / 2) * d * tanV * camera.aspect * 0.8).addScaledVector(up, ((ly + hy) / 2) * d * tanV * 0.8);
      d *= Math.max((hx - lx) / 2, (hy - ly) / 2) / margin;
    }
    camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim); camera.updateMatrixWorld();
    // depth: the far half of every ring fades toward black (sparser glyphs), the near half stays dense
    scene3.fog = new T.Fog(0x000000, d - 0.4, d + 7);
  }

  const mech = createMechanism(host, ({ THREE, scene, group, materials: shared }) => {
    T = THREE; scene3 = scene;
    const mat = legible(THREE, scene, shared);
    /** A round-section ring in the XY plane. */
    const torus = (r, tube, m) => new THREE.Mesh(new THREE.TorusGeometry(r, tube, 14, 160), m);
    /** A flat band (washer) in the XY plane: radial width w, thickness t, bevelled edges. */
    const band = (r, w, t, m) => {
      const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false);
      const h = new THREE.Path(); h.absarc(0, 0, r - w, 0, TAU, true); s.holes.push(h);
      const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: t * 0.25, bevelSize: t * 0.25, bevelSegments: 2, curveSegments: 120 });
      g.translate(0, 0, -t / 2);
      return new THREE.Mesh(g, m);
    };
    /** A hoop (short cylinder wall) about the Y axis: the ecliptic's zodiac band. */
    const hoop = (r, w, t, m) => new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(r - t, -w / 2), new THREE.Vector2(r, -w / 2), new THREE.Vector2(r, w / 2), new THREE.Vector2(r - t, w / 2), new THREE.Vector2(r - t, -w / 2),
    ], 160), m);
    /** A rod between two points. */
    const rod = (a, b, r, m) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 14), m);
      mesh.position.copy(A).add(B).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return mesh;
    };
    /** Graduation ticks round a ring of radius r in the XY plane. */
    const ticks = (r, n, len, m) => {
      const g = new THREE.Group();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, t = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.05), m);
        t.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); t.rotation.z = a; g.add(t);
      }
      return g;
    };

    /* ---- αʹ armillary sphere */
    const arm = new THREE.Group(); arm.position.set(...ARM); arm.rotation.y = ARM_TURN; group.add(arm);
    // fixed frame: the meridian band stands in the horizon band
    P.meridian = band(R_FRAME, 0.16, 0.12, mat.bronze); arm.add(P.meridian);
    P.horizon = band(R_FRAME + 0.18, 0.17, 0.1, mat.bronze); P.horizon.rotation.x = Math.PI / 2; arm.add(P.horizon);
    const hTicks = ticks(R_FRAME + 0.085, 36, 0.12, mat.gold); hTicks.rotation.x = Math.PI / 2; hTicks.position.y = 0.045; arm.add(hTicks);
    // stand: four legs from the foot to the horizon band, a column to the meridian's foot
    const footY = SHELF_Y - ARM[1];
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.14, 48), mat.bronze); foot.position.y = footY + 0.07; arm.add(foot);
    for (let k = 0; k < 4; k++) {
      const a = TAU * (k / 4 + 0.125), rr = R_FRAME + 0.08;
      arm.add(rod([Math.cos(a) * 0.34, footY + 0.12, Math.sin(a) * 0.34], [Math.cos(a) * rr, 0, Math.sin(a) * rr], 0.045, mat.bronze));
    }
    arm.add(rod([0, footY + 0.12, 0], [0, -R_FRAME - 0.06, 0], 0.07, mat.bronze));
    // the sky: tilted so its pole lies in the meridian plane, turning about that pole
    P.sky = new THREE.Group(); P.sky.rotation.z = POLE_TILT; arm.add(P.sky);
    P.sky.add(rod([0, -R_FRAME - 0.1, 0], [0, R_FRAME + 0.1, 0], 0.03, mat.marble));
    for (const s of [1, -1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), mat.gold); cap.position.y = s * (R_FRAME - 0.02); P.sky.add(cap); }
    P.spin = new THREE.Group(); P.sky.add(P.spin);
    P.equator = torus(R_SKY, 0.11, mat.gold); P.equator.rotation.x = Math.PI / 2; P.spin.add(P.equator);
    // one colure (the solstitial, through the poles), not two: at glyph size a second ring only crowds the sphere
    const colure = torus(R_SKY - 0.01, 0.07, mat.gold); colure.rotation.y = Math.PI / 2; P.spin.add(colure);   // YZ plane: through the solstices (the ecliptic tilts about X)
    P.ecliptic = hoop(R_SKY + 0.07, 0.3, 0.07, mat.gold); P.ecliptic.rotation.x = OBLIQUITY; P.spin.add(P.ecliptic);
    P.spin.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 48, 32), mat.marble));

    /* ---- βʹ deferent and epicycle (Ptolemy) */
    // a frame whose XY plane is the deferent plane, inclined toward the viewer
    const ep = new THREE.Group(); ep.position.set(...EPI); ep.rotation.x = -Math.PI / 2 + EPI_INCLINE; group.add(ep);
    P.deferent = band(R_DEF + 0.07, 0.15, 0.09, mat.gold); ep.add(P.deferent);
    ep.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 20), mat.marble));          // the Earth
    P.arm = new THREE.Group(); ep.add(P.arm);
    P.arm.add(rod([0, 0, 0], [R_DEF, 0, 0], 0.04, mat.gold));
    P.epi = new THREE.Group(); P.epi.position.x = R_DEF; P.arm.add(P.epi);
    P.epicycle = torus(R_EPI, 0.075, mat.gold); P.epi.add(P.epicycle);
    P.epi.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), mat.bronze));
    P.planetArm = new THREE.Group(); P.epi.add(P.planetArm);
    const planetMat = mat.marble.clone(); planetMat.emissive.set(0x8a2a3a);       // the planet: the brightest point in the case
    P.planetArm.add(rod([0, 0, 0], [R_EPI, 0, 0], 0.018, mat.gold));
    P.planet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), planetMat); P.planet.position.x = R_EPI; P.planetArm.add(P.planet);
    // stand: a column from a foot on the shelf up to the Earth
    group.add(rod([EPI[0], SHELF_Y + 0.1, EPI[2]], [EPI[0], EPI[1] - 0.17, EPI[2]], 0.05, mat.bronze));
    const epFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.12, 40), mat.bronze); epFoot.position.set(EPI[0], SHELF_Y + 0.06, EPI[2]); group.add(epFoot);
    // the shelf both stand on (uniform connectedness)
    // a dark, matte board: it grounds the pieces as a few sparse glyph rows, not a lit slab
    const board = mat.dark.clone(); board.color.set(0x16224a); board.metalness = 0.2; board.roughness = 0.85;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(EPI[0] - ARM[0] + 3.2, 0.1, 1.2), board);
    shelf.position.set((ARM[0] + EPI[0]) / 2, SHELF_Y - 0.05, 0.1); group.add(shelf);

    group.updateMatrixWorld(true);
    // fit to the instruments' own vertices (a box's corners overshoot a round thing), plus label room
    const w = new THREE.Vector3();
    for (const root of [arm, ep]) root.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 300));
      for (let i = 0; i < pos.count; i += step) fitPts.push(w.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone());
    });
    fitPts.push(new THREE.Vector3(ARM[0] - R_FRAME - 0.75, ARM[1], 0), new THREE.Vector3(EPI[0] + R_DEF + 0.9, EPI[1], 0));
  }, {
    cell: [5.5, 8], cols: 180, fov: 32,
    onResize: ({ W, H, camera }) => fitView(camera, W, H),
  });
  if (!mech) { host.classList.add("is-still"); return null; }

  // Labels sit just outside the rings they name, at the ring's leftmost or rightmost projected
  // point (found by sampling), so text never lies over the glyphs it explains.
  const v = new T.Vector3();
  const put = (el, x, y, side = 0) => {
    if (!el) return;
    el.dataset.side = side < 0 ? "l" : side > 0 ? "r" : "c";
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };
  const at = (obj, x, y, z) => { v.set(x, y, z).applyMatrix4(obj.matrixWorld); return mech.project(v); };
  /** Extreme projected point of a curve param(a) in obj's frame: side −1 = leftmost, +1 = rightmost, 2 = topmost. */
  const extreme = (obj, param, side) => {
    let best = null;
    for (let i = 0; i <= 64; i++) {
      const p = at(obj, ...param((i / 64) * TAU));
      if (!best || (side === 2 ? p[1] < best[1] : side * p[0] > side * best[0])) best = p;
    }
    return best;
  };
  const flat = (r) => (a) => [r * Math.cos(a), r * Math.sin(a), 0];
  const ring = (r) => (a) => [r * Math.cos(a), 0, r * Math.sin(a)];
  mech.onFrame((t) => {
    const time = REDUCE ? 0 : t;
    const th = 0.9 + time * W_DEF;
    P.spin.rotation.y = 0.4 + time * W_SKY;
    P.arm.rotation.z = th;
    P.planetArm.rotation.z = (K - 1) * th;   // relative to the arm, so the planet is at kθ in the deferent frame
    mech.group.updateMatrixWorld(true);
    // the armillary frame's projected bounds, so its side labels clear every ring
    const fl = Math.min(extreme(P.meridian, flat(R_FRAME), -1)[0], extreme(P.horizon, flat(R_FRAME + 0.18), -1)[0]);
    const fr = Math.max(extreme(P.meridian, flat(R_FRAME), 1)[0], extreme(P.horizon, flat(R_FRAME + 0.18), 1)[0]);
    const m = extreme(P.meridian, flat(R_FRAME), 2); put(labels.meridian, m[0], m[1] - 16, 0);
    const e = extreme(P.equator, flat(R_SKY), -1); put(labels.equator, fl - 14, e[1], -1);
    const c = extreme(P.ecliptic, ring(R_SKY + 0.06), 1); put(labels.ecliptic, fr + 14, c[1], 1);
    // the epicycle model: deferent at its right extreme; the epicycle on its outer side (away from the
    // Earth), so its label mostly clears the deferent; the planet's label pushed out from the epicycle's centre
    const d = extreme(P.deferent, flat(R_DEF + 0.07), 1); put(labels.deferent, d[0] + 14, d[1], 1);
    const dc = at(P.arm, 0, 0, 0), pc = at(P.epi, 0, 0, 0), pl = at(P.planet, 0, 0, 0);
    const sE = pc[0] < dc[0] ? -1 : 1, ex = extreme(P.epicycle, flat(R_EPI), sE);
    const ux = pl[0] - pc[0], uy = pl[1] - pc[1], ul = Math.hypot(ux, uy) || 1;
    const sP = Math.abs(ux / ul) < 0.4 ? 0 : Math.sign(ux);
    const py = pl[1] + (uy / ul) * 20 - (sP ? 0 : 6);
    let ey = ex[1] + 14;
    if (sP === sE && Math.abs(py - ey) < 18) ey = py + (ey >= py ? 18 : -18);   // the two never stack on one line
    put(labels.epicycle, ex[0] + sE * 12, ey, sE);
    put(labels.planet, pl[0] + (ux / ul) * 20, py, sP);
    // plates on the shelf's front edge, under each instrument
    const a = at(mech.group, ARM[0], SHELF_Y - 0.1, 0.7); put(labels.armillary, a[0], a[1] + 16, 0);
    const b = at(mech.group, EPI[0], SHELF_Y - 0.1, 0.7); put(labels.epicycles, b[0], b[1] + 16, 0);
  });
  host.classList.add("is-live");
  return mech;
}

const host = document.querySelector("[data-cabinet]");
if (host) mountCabinet(host);
