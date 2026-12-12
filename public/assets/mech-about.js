/* ==========================================================================
   The inscription plate (Β · About) — a fragment of a bronze cover plate in 3D,
   drawn in ASCII by mech3d.

   The mechanism was cased in wood with bronze cover plates, and the back plate
   carried an engraved Greek text describing what the dials showed (Freeth et
   al., Nature 444, 2006; Bitsakis & Jones, "The inscriptions of the Antikythera
   Mechanism", Almagest 7, 2016). What survives are fragments: a straight
   original edge or two, a ruled border, and a broken outline everywhere else.

   Here: a thick bronze fragment in two layers, so every cut is real geometry
   with walls. Its original left and bottom edges keep an engraved border; the
   rest is a jagged fracture. One inscription only: the monogram C·B (the site's
   mark, the initials of site.yaml's name), cut large enough that each stroke is
   several glyphs wide. The cuts' floors are fresh metal, the brightest thing on
   the plate; their walls catch a raking light from the upper left. Every word
   about Charbel stays real text on the page (one readable thing beats many
   unreadable ones).

   View: about 25° of yaw and 12° of pitch, so the fracture's broken face and the
   plate's thickness show (a 3D object, not a banner).

   Motion (design-laws motion.md):
   - The raking light drifts a little along the upper left (≈ 20 s a pass), so the
     cut walls catch and lose it (§10 secondary action; slow, never competing with
     reading).
   - The plate leans a degree or two toward the pointer on a damped follow
     (§13 interruptible); the loupe shows the lit metal itself.
   - Reduced motion: the light holds, no lean (§14).
   ========================================================================== */
import { createMechanism, REDUCE } from "./mech3d.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const PW = 4.4, PH = 3.0;                 // the plate before it broke, world units
const DEPTH = 0.46, CUT = 0.08;           // base slab thickness; depth of the engraving (top layer)
const YAW = 25 * DEG, PITCH = 12 * DEG;   // camera bearing: right of and above the plate
const LH = 1.6, SW = 0.36;                // monogram letter height and stroke width
const SWEEP_S = 20;

// deterministic noise: the plate is the same fragment on every visit
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const norm = ([x, y]) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const arcPts = (cx, cy, r, a0, a1, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

/** A stroke of width w along a polyline, as a closed outline (mitred corners). */
function strokeLine(pts, w) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const d0 = i > 0 ? norm([p[0] - a[0], p[1] - a[1]]) : null, d1 = i < pts.length - 1 ? norm([b[0] - p[0], b[1] - p[1]]) : null;
    const d = d0 && d1 ? norm([d0[0] + d1[0], d0[1] + d1[1]]) : d0 || d1;
    const k = w / 2 / Math.max(0.3, d0 && d1 ? d0[0] * d[0] + d0[1] * d[1] : 1);
    L.push([p[0] - d[1] * k, p[1] + d[0] * k]); R.push([p[0] + d[1] * k, p[1] - d[0] * k]);
  }
  return [...L, ...R.reverse()];
}

const root = document.querySelector(".ip");
if (root) init(root);

function init(root) {
  const host = root.querySelector(".ip-plate");
  const src = JSON.parse(root.querySelector("[data-plate-data]")?.textContent || "{}");
  if (!host || !src.name) return;
  const words = src.name.trim().split(/\s+/);
  const initials = [words[0][0], words[words.length - 1][0]].map((c) => c.toUpperCase());
  const x0 = -PW / 2, x1 = PW / 2, y0 = -PH / 2, y1 = PH / 2;

  /* ---------------------------------------------------------- outline: two original edges, one long break */
  // The fracture's course (counter-clockwise, from the bottom edge round to the top edge), roughened
  // by midpoint displacement so it reads as broken metal, not a drawn curve.
  let frac = [
    [x0 + 3.5, y0], [x0 + 3.95, y0 + 0.42], [x1 - 0.02, y0 + 0.95], [x1 - 0.12, y0 + 1.55],
    [x0 + 3.85, y0 + 1.98], [x0 + 3.3, y1 - 0.42], [x0 + 2.55, y1 - 0.16], [x0 + 1.95, y1],
  ];
  for (let level = 0, amp = 0.14, seed = 1; level < 4; level++, amp *= 0.52) {
    const next = [frac[0]];
    for (let k = 0; k < frac.length - 1; k++) {
      const [ax, ay] = frac[k], [bx, by] = frac[k + 1], len = Math.hypot(bx - ax, by - ay);
      const j = (hash(seed++ * 7.3) - 0.5) * 2 * amp * Math.min(1, len / 0.5);
      next.push([(ax + bx) / 2 - ((by - ay) / len) * j, (ay + by) / 2 + ((bx - ax) / len) * j], [bx, by]);
    }
    frac = next;
  }
  const outline = [
    [x0 + 0.05, y0], ...frac,
    [x0 + 0.28, y1], [x0 + 0.1, y1 - 0.05], [x0, y1 - 0.24],          // a chipped upper-left corner
    [x0, y0 + 0.06],
  ];

  /* ---------------------------------------------------------- the cuts */
  // the ruled border along the surviving edges, stopping short of the break
  const holes = [strokeLine([[x0 + 1.72, y1 - 0.2], [x0 + 0.22, y1 - 0.2], [x0 + 0.22, y0 + 0.22], [x0 + 3.28, y0 + 0.22]], 0.075)];
  const islands = [];
  // the monogram: geometric capitals cut as outlines (holes in the top layer); the B's counters stay as islands
  const cy = -0.08, gap = 0.2, cW = LH * 0.86, dotR = 0.14, bW = LH * 0.66;
  const left = x0 + 0.34 + (3.2 - (cW + gap + dotR * 2 + gap + bW)) / 2;
  const letters = {
    C(xl) {
      const ro = LH / 2, ri = ro - SW, open = 42 * DEG, sx = cW / (2 * ro), ccx = xl + cW / 2;
      const pts = [...arcPts(0, 0, ro, open, TAU - open, 40), ...arcPts(0, 0, ri, TAU - open, open, 40)];
      holes.push(pts.map(([x, y]) => [ccx + x * sx, cy + y]));
    },
    B(xl) {
      const yt = cy + LH / 2, yb = cy - LH / 2, hu = LH * 0.47, ymid = yt - hu;
      const ru = hu / 2, rl = (LH - hu) / 2, eu = xl + bW * 0.88, el = xl + bW;
      holes.push([
        [xl, yb], [el - rl, yb], ...arcPts(el - rl, yb + rl, rl, -Math.PI / 2, Math.PI / 2).slice(1, -1), [el - rl, ymid],
        [eu - ru, ymid], ...arcPts(eu - ru, ymid + ru, ru, -Math.PI / 2, Math.PI / 2).slice(1, -1), [eu - ru, yt], [xl, yt],
      ]);
      const wall = SW * 0.92, bar = SW * 0.42;
      const counter = (bot, top, ext) => {
        const r = (top - bot) / 2, c = ext - wall - r;
        return [[xl + SW, bot], [c, bot], ...arcPts(c, bot + r, r, -Math.PI / 2, Math.PI / 2).slice(1, -1), [c, top], [xl + SW, top]];
      };
      islands.push(counter(ymid + bar, yt - SW * 0.82, eu), counter(yb + SW * 0.82, ymid - bar, el));
    },
  };
  // only the letters drawn here can be cut; any other initials leave the plate uninscribed
  const drawable = initials.every((c) => letters[c]);
  if (drawable) {
    letters[initials[0]](left);
    holes.push(arcPts(left + cW + gap + dotR, cy, dotR, 0, TAU, 20));            // the interpunct
    letters[initials[1]](left + cW + gap + dotR * 2 + gap);
  }

  /* ---------------------------------------------------------- surface maps: patina and hammering */
  const TEX = 1024, mapCv = document.createElement("canvas"), bumpCv = document.createElement("canvas");
  for (const c of [mapCv, bumpCv]) { c.width = TEX; c.height = Math.round((TEX * PH) / PW); }
  {
    const g = mapCv.getContext("2d"), b = bumpCv.getContext("2d"), H = mapCv.height;
    g.fillStyle = "#2c7e69";   // verdigris g.fillRect(0, 0, TEX, H);
    for (let k = 0; k < 260; k++) {
      g.fillStyle = `rgba(${hash(k) < 0.55 ? "16, 60, 52" : "130, 226, 196"}, ${0.07 + hash(k * 7.7) * 0.1})`;
      g.beginPath(); g.arc(hash(k * 3.3) * TEX, hash(k * 9.1) * H, 10 + hash(k * 4.4) * 60, 0, TAU); g.fill();
    }
    // corrosion thickens toward the break (upper right)
    for (let k = 0; k < 500; k++) {
      const u = 0.45 + hash(k * 1.7) * 0.55, v = hash(k * 2.9) ** 1.5;
      if (u - 0.45 < v * 0.4) continue;
      g.fillStyle = `rgba(8, 30, 36, ${0.25 + hash(k * 6.1) * 0.35})`;
      g.beginPath(); g.arc(u * TEX, v * H, 2 + hash(k * 5.3) * 6, 0, TAU); g.fill();
    }
    // the face is worn brighter toward the upper left, where the light rakes in, and darkens toward the break
    const lit = g.createRadialGradient(TEX * 0.12, H * 0.1, 0, TEX * 0.12, H * 0.1, TEX * 0.95);
    lit.addColorStop(0, "rgba(220, 255, 236, 0.4)"); lit.addColorStop(0.45, "rgba(220, 255, 236, 0.1)"); lit.addColorStop(1, "rgba(0, 0, 0, 0.45)");
    g.fillStyle = lit; g.fillRect(0, 0, TEX, H);
    b.fillStyle = "#808080"; b.fillRect(0, 0, TEX, H);
    b.filter = "blur(1.5px)";
    for (let k = 0; k < 1400; k++) {
      b.fillStyle = hash(k * 11.3) < 0.5 ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.3)";
      b.beginPath(); b.arc(hash(k * 13.7) * TEX, hash(k * 17.1) * H, 2 + hash(k * 19.9) * 7, 0, TAU); b.fill();
    }
  }

  /* ---------------------------------------------------------- the model */
  let plateGroup, key, rake;
  const fitPts = [];
  const mech = createMechanism(host, ({ THREE, scene, group, materials: M }) => {
    plateGroup = group;
    key = scene.children.find((o) => o.isDirectionalLight);          // mech3d's warm key: it becomes the rake
    const mkShape = (pts, holePts = []) => {
      const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      for (const h of holePts) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
      return s;
    };
    const mkTex = (cv, srgb) => {
      const t = new THREE.CanvasTexture(cv);
      t.repeat.set(1 / PW, 1 / PH); t.offset.set(0.5, 0.5);         // cap UVs are world x, y (ExtrudeGeometry)
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8; return t;
    };
    // matte metals under verdigris, the cuts fresh gold: flat faces take the light and read as dense glyphs (as mech-404.js legible())
    const face = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mkTex(mapCv, true), bumpMap: mkTex(bumpCv), bumpScale: 1.4, metalness: 0.45, roughness: 0.62 });
    const walls = new THREE.MeshStandardMaterial({ color: 0x3aa58a, metalness: 0.5, roughness: 0.45, emissive: 0x0b2e28, emissiveIntensity: 1 });
    const fresh = new THREE.MeshStandardMaterial({ color: 0xf0d08e, metalness: 0.45, roughness: 0.3, emissive: 0xd8b070, emissiveIntensity: 1.7 });
    // the body's broken faces: bright, raw metal, so the thickness reads as a lit band along the break
    const body = new THREE.MeshStandardMaterial({ color: 0x56c2a4, metalness: 0.5, roughness: 0.42, emissive: 0x0f3a30, emissiveIntensity: 1 });

    // top layer: the face, with the cuts as holes; its walls are the cut walls and the fracture
    const bt = 0.03;
    const topGeo = new THREE.ExtrudeGeometry(mkShape(outline, holes), { depth: CUT, bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelSegments: 2, curveSegments: 12 });
    topGeo.translate(0, 0, -(CUT + bt));
    group.add(new THREE.Mesh(topGeo, [face, walls]));
    for (const isl of islands) {
      const g = new THREE.ExtrudeGeometry(mkShape(isl), { depth: CUT, bevelEnabled: true, bevelThickness: bt, bevelSize: bt * 0.5, bevelSegments: 2, curveSegments: 12 });
      g.translate(0, 0, -(CUT + bt)); group.add(new THREE.Mesh(g, [face, walls]));
    }
    // base slab: its front is the floor of every cut (fresh, bright metal); its sides are the body
    const bb = 0.06;
    const baseGeo = new THREE.ExtrudeGeometry(mkShape(outline), { depth: DEPTH - 2 * bb, bevelEnabled: true, bevelThickness: bb, bevelSize: 0.03, bevelSegments: 3, curveSegments: 12 });
    baseGeo.translate(0, 0, -(CUT + DEPTH - bb));
    group.add(new THREE.Mesh(baseGeo, [fresh, body]));

    // rivets on the surviving corners
    const rivet = new THREE.SphereGeometry(0.08, 20, 12);
    const gold = M.gold.clone(); gold.metalness = 0.6; gold.roughness = 0.38;
    for (const [rx, ry] of [[x0 + 0.42, y1 - 0.42], [x0 + 0.42, y0 + 0.42], [x0 + 3.05, y0 + 0.42]]) {
      const r = new THREE.Mesh(rivet, gold); r.position.set(rx, ry, 0); r.scale.z = 0.6; group.add(r);
    }

    // light: the key rakes in low from the upper left, and a near lamp there gives the face a
    // falloff (a flat face under a distant light is one even tone: in glyphs, a flat banner)
    rake = new THREE.PointLight(0xffdcae, 16, 0, 2); scene.add(rake);
    const side = new THREE.DirectionalLight(0xe0b878, 3); side.position.set(6, 3.5, 1.5); scene.add(side);  // shows the broken face
    for (const o of scene.children) if (o.isAmbientLight) o.intensity = 0.35;

    for (const [x, y] of outline) for (const z of [0, -(CUT + DEPTH)]) fitPts.push(new THREE.Vector3(x, y, z));
  }, {
    cols: 150, cell: [5.5, 8], fov: 40,
    onResize: ({ W, H, camera }) => fitView(camera, W, H),
  });
  if (!mech) return;
  // three.js marks its canvas data-engine="three.js rNNN"; boot.js looks up the home Engine's host
  // by [data-engine], so unmarked it would mount a second Engine inside this canvas (one context).
  mech.renderer.domElement.removeAttribute("data-engine");

  /** Camera on the YAW/PITCH bearing, aimed and distanced so the plate fills the panel with a margin. */
  function fitView(camera, W, H) {
    const dir = camera.position.clone().set(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
    const aim = camera.position.clone().set(0, 0, -0.1), q = aim.clone(), right = aim.clone(), up = aim.clone();
    const margin = W / H < 1.1 ? 0.92 : 0.86, tanV = Math.tan((camera.fov * Math.PI) / 360);
    let d = 12;
    for (let it = 0; it < 6; it++) {
      camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim); camera.updateMatrixWorld();
      let lx = Infinity, hx = -Infinity, ly = Infinity, hy = -Infinity;
      for (const p of fitPts) {
        q.copy(p).project(camera);
        lx = Math.min(lx, q.x); hx = Math.max(hx, q.x); ly = Math.min(ly, q.y); hy = Math.max(hy, q.y);
      }
      // recentre on the projected box (in the camera's own axes), then scale the distance to fit
      right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      aim.addScaledVector(right, ((lx + hx) / 2) * d * tanV * camera.aspect * 0.8).addScaledVector(up, ((ly + hy) / 2) * d * tanV * 0.8);
      d *= Math.max((hx - lx) / 2, (hy - ly) / 2) / margin;
    }
    camera.position.copy(aim).addScaledVector(dir, d); camera.lookAt(aim); camera.updateMatrixWorld();
  }

  let lean = [0, 0];
  mech.onFrame((t, dt) => {
    // raking light from the upper left, drifting a little along the top (cosine ease at the turns)
    const p = REDUCE ? 0.35 : 0.5 - 0.5 * Math.cos((t / SWEEP_S) * TAU);
    if (key) key.position.set(-6.5 + 2.2 * p, 4.2 - 0.8 * p, 2.2);
    if (rake) rake.position.set(-2.9 + 1.4 * p, 2.1 - 0.3 * p, 1.1);
    // lean toward the pointer, damped (≈ 140 ms), a degree or two
    const ptr = mech.pointer, r = host.getBoundingClientRect();
    const goal = ptr && !REDUCE ? [(ptr[0] / r.width - 0.5) * 0.07, (ptr[1] / r.height - 0.5) * 0.05] : [0, 0];
    const f = 1 - Math.exp(-dt * 7);
    lean = [lean[0] + (goal[0] - lean[0]) * f, lean[1] + (goal[1] - lean[1]) * f];
    plateGroup.rotation.y = lean[0]; plateGroup.rotation.x = lean[1];
  });
  host.dataset.cut = drawable ? initials.join("·") : "";
}
