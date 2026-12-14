/* ==========================================================================
   404 plate — a world with a piece gone missing.
   An ocean planet caught just after it broke: the crust has parted along
   fracture lines into rigid plates that drift off a white-hot core, and one
   great piece has left altogether, tumbling away with its rubble and a plume
   of cooling embers. Every plate is real geometry cut from one sphere
   (a warped spherical Voronoi diagram), so the pieces would fit back exactly:
   press and hold and gravity closes the world again; let go and it parts.

   What carries the picture in glyphs is colour: blue seas and green land in
   sunlight, against the black-body glow of the interior (walls run from cold
   rock at the surface to yellow heat at depth, as a geotherm does).

   Loaded as a module from 404.html (rooted, so the relative imports resolve
   from /assets/ at any depth).
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE, lagging } from "./mech3d.js";
import { fitTo, approach } from "./specimen.js";
import { cloud, heat, hash, TAU } from "./cosmos.js";

const host = document.querySelector("[data-missing-tooth]");
const PHONE = innerWidth < 600, COARSE = matchMedia("(pointer: coarse)").matches;
const R_IN = 0.66, R_CORE = 0.6;                       // underside of the crust, radius of the core (surface = 1)
const DETAIL = PHONE ? 26 : 40;                        // icosphere subdivisions: 20·(n+1)² faces
const N_EMBER = PHONE ? 1100 : 3000, N_RUBBLE = PHONE ? 40 : 80;
const MISS_OFF = PHONE ? 0.8 : 1.15, FIT_R = PHONE ? 1.75 : 1.62;
const M = new THREE.Vector3(0.56, 0.46, 0.69).normalize();   // where the missing piece was, and the way it left

/* ---------------------------------------------------------------- noise */
const fr = (x) => x - Math.floor(x);
const h3 = (x, y, z) => fr(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  return mix(
    mix(mix(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), mix(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy),
    mix(mix(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), mix(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}
function fbm(x, y, z, oct) {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, y, z); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; z = z * 2.03 + 5.3; a *= 0.5; }
  return s / n;
}

/* ---------------------------------------------------------------- the world, cut into plates */
function fractureSeeds() {
  const seeds = [M.clone()];
  const u = new THREE.Vector3(0, 1, 0).cross(M).normalize(), v = M.clone().cross(u);
  // a ring of small shards round the hole, then the big plates of the far side
  for (let k = 0; k < 7; k++) {
    const th = 0.92 + (hash(k * 3.3) - 0.5) * 0.16, az = (k / 7) * TAU + (hash(k * 5.1) - 0.5) * 0.4;
    seeds.push(M.clone().multiplyScalar(Math.cos(th)).addScaledVector(u, Math.sin(th) * Math.cos(az)).addScaledVector(v, Math.sin(th) * Math.sin(az)));
  }
  for (let k = 0; k < 18; k++) {
    const y = 1 - (2 * (k + 0.5)) / 18, r = Math.sqrt(1 - y * y), a = k * 2.39996;
    const p = new THREE.Vector3(Math.cos(a) * r + (hash(k * 7.7) - 0.5) * 0.3, y, Math.sin(a) * r + (hash(k * 9.1) - 0.5) * 0.3).normalize();
    if (p.angleTo(M) > 1.3) seeds.push(p);
  }
  return seeds;
}

const PAL = {
  deep: new THREE.Color("#1050c0"), shallow: new THREE.Color("#2f9fe6"), beach: new THREE.Color("#dcc88e"), green: new THREE.Color("#62b848"),
  forest: new THREE.Color("#23803c"), tan: new THREE.Color("#cfa258"), rock: new THREE.Color("#8f7d6c"), snow: new THREE.Color("#f3f7fb"),
  char: new THREE.Color("#120b08"), wall: new THREE.Color("#3a2c25"),
};

function buildPlates() {
  const base = new THREE.IcosahedronGeometry(1, DETAIL).attributes.position, nF = base.count / 3;
  const seeds = fractureSeeds(), nP = seeds.length;
  // unique vertices
  const ids = new Map(), dirs = [], vid = new Int32Array(base.count);
  for (let i = 0; i < base.count; i++) {
    const x = base.getX(i), y = base.getY(i), z = base.getZ(i), key = `${Math.round(x * 4e3)},${Math.round(y * 4e3)},${Math.round(z * 4e3)}`;
    let id = ids.get(key);
    if (id === undefined) { id = dirs.length; ids.set(key, id); dirs.push(new THREE.Vector3(x, y, z).normalize()); }
    vid[i] = id;
  }
  const nV = dirs.length, w = new THREE.Vector3();
  // nearest fracture seed of a (noise-warped) direction: jagged, not straight, fracture lines
  const nearest = (n, out) => {
    w.set(n.x + 0.12 * (vnoise(n.x * 3.1 + 5, n.y * 3.1, n.z * 3.1) - 0.5) + 0.04 * (vnoise(n.x * 11, n.y * 11 + 3, n.z * 11) - 0.5),
      n.y + 0.12 * (vnoise(n.x * 3.1, n.y * 3.1 + 9, n.z * 3.1) - 0.5) + 0.04 * (vnoise(n.x * 11 + 7, n.y * 11, n.z * 11) - 0.5),
      n.z + 0.12 * (vnoise(n.x * 3.1, n.y * 3.1, n.z * 3.1 + 13) - 0.5) + 0.04 * (vnoise(n.x * 11, n.y * 11, n.z * 11 + 5) - 0.5));
    let d1 = 9, d2 = 9, id = 0;
    for (let k = 0; k < nP; k++) { const d = w.distanceTo(seeds[k]) * (k === 0 ? 0.74 : 1); if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d; }
    out.id = id; out.edge = d2 - d1;
  };
  // surface: height, colour, wetness, and the heat showing through the cracks
  const top = new Float32Array(nV * 3), bot = new Float32Array(nV * 3), col = new Float32Array(nV * 3), fx = new Float32Array(nV * 2), nor = new Float32Array(nV * 3);
  const c = new THREE.Color(), q = {};
  for (let i = 0; i < nV; i++) {
    const n = dirs[i];
    const e = fbm(n.x * 1.7 + 3.1, n.y * 1.7 + 1.3, n.z * 1.7 + 7.7, 5), d = fbm(n.x * 6 + 20, n.y * 6 + 4, n.z * 6 + 11, 3);
    const arid = fbm(n.x * 2.4 + 40, n.y * 2.4, n.z * 2.4 + 8, 3), land = e + (d - 0.5) * 0.07 - 0.5;
    let h = 0, wet = 0;
    if (land > 0) {
      h = 0.01 + land * 0.42;
      {
        c.copy(PAL.green).lerp(PAL.forest, sstep(0.02, 0.07, land) * (1 - sstep(0.45, 0.6, arid)));
        c.lerp(PAL.tan, sstep(0.54, 0.66, arid) * 0.85);
        c.lerp(PAL.rock, sstep(0.08, 0.13, land)).lerp(PAL.snow, sstep(0.13, 0.17, land + (d - 0.5) * 0.05));
      }
    } else { c.copy(PAL.deep).lerp(PAL.shallow, sstep(-0.09, 0, land)); wet = 1; }
    if (Math.abs(n.y) + (d - 0.5) * 0.35 > 0.86) { c.copy(PAL.snow); h += 0.008; wet = 0.25; }   // ice caps
    nearest(n, q);
    const crack = 1 - sstep(0.0, 0.042, q.edge);
    c.lerp(PAL.char, Math.min(1, crack * 1.25)); wet *= 1 - crack;
    const r = 1 + h - crack * 0.012;
    top.set([n.x * r, n.y * r, n.z * r], i * 3);
    const rb = R_IN * (1 + 0.05 * (d - 0.5));
    bot.set([n.x * rb, n.y * rb, n.z * rb], i * 3);
    col.set([c.r, c.g, c.b], i * 3); fx.set([Math.pow(crack, 1.3) * 0.9, wet], i * 2);
  }
  // faces → plates; adjacency by edge
  const plateOf = new Int32Array(nF), edges = new Map(), cen = new THREE.Vector3();
  const ek = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let f = 0; f < nF; f++) {
    const a = vid[f * 3], b = vid[f * 3 + 1], cc = vid[f * 3 + 2];
    cen.copy(dirs[a]).add(dirs[b]).add(dirs[cc]).normalize(); nearest(cen, q); plateOf[f] = q.id;
    for (const [i, j] of [[a, b], [b, cc], [cc, a]]) { const k = ek(i, j), g = edges.get(k); if (g === undefined) edges.set(k, [f, -1]); else g[1] = f; }
    A.fromArray(top, a * 3); B.fromArray(top, b * 3); Cc.fromArray(top, cc * 3);
    fn.copy(B).sub(A).cross(Cc.sub(A));                                    // area-weighted, for smooth shading
    for (const i of [a, b, cc]) { nor[i * 3] += fn.x; nor[i * 3 + 1] += fn.y; nor[i * 3 + 2] += fn.z; }
  }
  for (let i = 0; i < nV; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; nor[i * 3] /= l; nor[i * 3 + 1] /= l; nor[i * 3 + 2] /= l; }

  const bufs = Array.from({ length: nP }, () => ({ p: [], n: [], c: [], f: [], cen: new THREE.Vector3(), k: 0 }));
  const W = PAL.wall;
  for (let f = 0; f < nF; f++) {
    const a = vid[f * 3], b = vid[f * 3 + 1], cc = vid[f * 3 + 2], P = bufs[plateOf[f]];
    for (const i of [a, b, cc]) {                                          // the surface
      P.p.push(top[i * 3], top[i * 3 + 1], top[i * 3 + 2]); P.n.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      P.c.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); P.f.push(fx[i * 2], fx[i * 2 + 1], 1);
      P.cen.x += top[i * 3]; P.cen.y += top[i * 3 + 1]; P.cen.z += top[i * 3 + 2]; P.k++;
    }
    for (const i of [a, cc, b]) {                                          // the underside, facing the core
      const n = dirs[i];
      P.p.push(bot[i * 3], bot[i * 3 + 1], bot[i * 3 + 2]); P.n.push(-n.x, -n.y, -n.z); P.c.push(W.r, W.g, W.b); P.f.push(1, 0, 0);
    }
    for (const [i, j] of [[a, b], [b, cc], [cc, a]]) {                     // walls along the fracture
      const g = edges.get(ek(i, j)), other = g[0] === f ? g[1] : g[0];
      if (other >= 0 && plateOf[other] === plateOf[f]) continue;
      A.fromArray(top, i * 3); B.fromArray(top, j * 3); fn.copy(B).sub(A).cross(dirs[i]).normalize();
      for (const [m, deep] of [[i, 0], [i, 1], [j, 0], [j, 0], [i, 1], [j, 1]]) {
        const src = deep ? bot : top;
        P.p.push(src[m * 3], src[m * 3 + 1], src[m * 3 + 2]); P.n.push(fn.x, fn.y, fn.z); P.c.push(W.r, W.g, W.b); P.f.push(deep, 0, 0);
      }
    }
  }
  return bufs.filter((P) => P.k > 0).map((P, idx) => {
    P.cen.multiplyScalar(1 / P.k);
    for (let i = 0; i < P.p.length; i += 3) { P.p[i] -= P.cen.x; P.p[i + 1] -= P.cen.y; P.p[i + 2] -= P.cen.z; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P.p, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(P.n, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(P.c, 3)); geo.setAttribute("aFx", new THREE.Float32BufferAttribute(P.f, 3));
    return { geo, cen: P.cen, missing: idx === 0 };
  });
}

/* ---------------------------------------------------------------- materials */
const LAVA = /* glsl */ `
  // black-body-like ramp: dull red → orange → yellow-white, brightness rising steeply with heat
  vec3 lava(float h) {
    vec3 c = mix(vec3(0.5, 0.02, 0.0), vec3(1.3, 0.2, 0.01), smoothstep(0.15, 0.45, h));
    c = mix(c, vec3(1.9, 0.72, 0.07), smoothstep(0.4, 0.75, h));
    c = mix(c, vec3(2.6, 1.6, 0.4), smoothstep(0.75, 1.0, h));
    return c * h * (0.3 + 0.7 * h);
  }`;
function crustMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aFx; varying vec3 vFx; varying vec3 vOPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFx = aFx; vOPos = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vFx; varying vec3 vOPos; uniform float uTime, uSeal;\n${LAVA}`)
      // walls: rock strata, darkening with depth
      .replace("#include <color_fragment>", `#include <color_fragment>
        if (vFx.z < 0.5) diffuseColor.rgb = mix(vec3(0.2, 0.15, 0.125), vec3(0.05, 0.03, 0.025), vFx.x) * (0.8 + 0.2 * sin(vFx.x * 34.0));`)
      // seas are smooth and catch the sun
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, vFx.y * vFx.z);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float hh = vFx.z > 0.5 ? vFx.x * (0.78 + 0.16 * uSeal) : 0.12 * step(0.03, vFx.x) + 0.88 * smoothstep(0.02, 0.8, vFx.x);
        hh *= 0.86 + 0.14 * sin(uTime * 1.9 + vOPos.x * 9.0 + vOPos.y * 7.0 + vOPos.z * 8.0);
        totalEmissiveRadiance += lava(clamp(hh, 0.0, 1.0)) + diffuseColor.rgb * 0.1 * vFx.z;
        // what is left of the air: a blue limb on the surface
        float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += vec3(0.2, 0.48, 1.0) * fres * 0.8 * vFx.z * (1.0 - hh);`);
  };
  return mat;
}
function coreMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vP; uniform float uTime, uSeal;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float vn(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.02 + vec3(7.1, 3.3, 5.7); a *= .5; } return s / .9375; }
      void main() {
        // convection: a slow large-scale flow carries finer cells; dark rafts of cooling crust between bright upwellings
        vec3 p = normalize(vP);
        float w = fbm(p * 2.2 + vec3(0., uTime * .03, 0.));
        float c = fbm(p * 5.5 + w * 2.2 + vec3(uTime * .05, 0., -uTime * .04));
        float tt = smoothstep(.36, .82, c);
        vec3 col = mix(vec3(.32, .02, .0), vec3(1.1, .16, .01), smoothstep(0., .3, tt));
        col = mix(col, vec3(1.9, .7, .07), smoothstep(.25, .65, tt));
        col = mix(col, vec3(2.5, 1.4, .3), smoothstep(.7, 1., tt));
        gl_FragColor = vec4(col * (1. + .5 * uSeal), 1.);
      }`,
  });
}
function haloTexture(hot = "255,190,110", mid = "255,120,40") {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const g = cv.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${hot},1)`); gr.addColorStop(0.3, `rgba(${mid},0.55)`); gr.addColorStop(0.6, "rgba(220,60,10,0.16)"); gr.addColorStop(1, "rgba(160,30,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
function rubbleGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 1), pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = 0.7 + 0.6 * h3(Math.round(v.x * 50), Math.round(v.y * 50), Math.round(v.z * 50));
    pos.setXYZ(i, v.x * k * 1.3, v.y * k, v.z * k * 0.85);
  }
  g.computeVertexNormals(); return g;
}

/* ---------------------------------------------------------------- mount */
if (host) {
  const uniforms = { uTime: { value: 0 }, uSeal: { value: 0 } };
  const plates = [], rubble = [], embers = [], fitPts = [];
  let core, halo, wound, glowLight, rubbleMesh, emberPts, liveEmbers = N_EMBER, slow = 0;
  const dummy = new THREE.Object3D(), q0 = new THREE.Quaternion(), col = new THREE.Color(), v0 = new THREE.Vector3();

  const mech = createMechanism(host, ({ group, scene }) => {
    // one hard sun, a cool fill from behind, almost no room light: the far side belongs to the glow of the core
    scene.environmentIntensity = 0.1;
    scene.children.forEach((o) => { if (o.isDirectionalLight) o.intensity = o.position.z < 0 ? 1.3 : 0; else if (o.isLight) o.intensity *= 0.6; });
    const sun = new THREE.DirectionalLight(0xfff2de, 4.8); sun.position.set(-4, 3.2, 7); scene.add(sun);

    core = new THREE.Mesh(new THREE.SphereGeometry(R_CORE, 48, 32), coreMaterial(uniforms)); group.add(core);
    glowLight = new THREE.PointLight(0xff7a2a, 4, 0, 2); group.add(glowLight);
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
    halo.scale.setScalar(3.3); group.add(halo);
    // light spilling out of the wound: hidden by the body when the wound is turned away
    wound = new THREE.Sprite(halo.material.clone()); wound.material.map = haloTexture("255,96,24", "235,60,10"); wound.position.copy(M).multiplyScalar(1.06); wound.scale.setScalar(1.9); group.add(wound);

    const mat = crustMaterial(uniforms);
    buildPlates().forEach(({ geo, cen, missing }, i) => {
      const mesh = new THREE.Mesh(geo, mat), dir = cen.clone().normalize(), near = Math.max(0, dir.dot(M));
      const ring = dir.angleTo(M) < 1.12;
      const axis = new THREE.Vector3(hash(i * 3.7) - 0.5, hash(i * 5.3) - 0.5, hash(i * 8.9) - 0.5).normalize();
      plates.push({
        mesh, cen, missing, axis,
        dir: missing ? M.clone() : dir.addScaledVector(M, ring ? -0.45 : 0).normalize(),   // the shards round the hole open outward, like a crown
        off: missing ? MISS_OFF : ring ? 0.1 + 0.16 * hash(i * 2.9) : 0.04 + 0.06 * hash(i * 4.1) + 0.06 * near,
        ang: missing ? 0.85 : ring ? 0.06 + 0.14 * hash(i * 6.1) : 0.02 + 0.04 * hash(i * 7.3),
        w: 0.15 + 0.3 * hash(i * 1.9), ph: hash(i * 9.7) * TAU,
      });
      group.add(mesh);
    });

    // rubble: most of it in the wake of the missing piece
    rubbleMesh = new THREE.InstancedMesh(rubbleGeometry(), new THREE.MeshStandardMaterial({ color: 0x77665a, roughness: 1, flatShading: true, emissive: 0x2c0f04 }), N_RUBBLE);
    rubbleMesh.frustumCulled = false;
    for (let i = 0; i < N_RUBBLE; i++) {
      const d = new THREE.Vector3(hash(i * 1.7) - 0.5, hash(i * 2.9) - 0.5, hash(i * 4.3) - 0.5).normalize();
      const trail = hash(i * 6.7) < 0.85; if (trail) d.multiplyScalar(0.3).add(M).normalize();
      rubble.push({ d, r: trail ? 1.0 + hash(i * 3.1) * (MISS_OFF + 0.35) : 1.1 + 0.4 * hash(i * 3.1), s: (0.01 + 0.062 * Math.pow(hash(i * 5.9), 5)) * (PHONE ? 1.25 : 1),
        axis: new THREE.Vector3(hash(i * 7.1) - 0.5, hash(i * 8.3) - 0.5, hash(i * 9.9) - 0.5).normalize(), w: 0.3 + hash(i * 11.3) * 1.2, orbit: (hash(i * 12.7) - 0.5) * 0.1 });
    }
    group.add(rubbleMesh);

    // embers: melt thrown out through the gaps, cooling as it goes
    emberPts = cloud(new Float32Array(N_EMBER * 3), new Float32Array(N_EMBER * 3), PHONE ? 0.052 : 0.044, 1); group.add(emberPts);
    for (let i = 0; i < N_EMBER; i++) {
      const d = new THREE.Vector3(hash(i * 1.31) - 0.5, hash(i * 2.47) - 0.5, hash(i * 3.71) - 0.5).normalize();
      d.multiplyScalar(0.25 + 0.6 * hash(i * 5.3)).add(M).normalize();      // they can only leave through the wound
      embers.push({ d, v: 0.5 + 1.1 * hash(i * 6.1), rate: 0.07 + 0.12 * hash(i * 7.9), ph: hash(i * 8.7), swirl: (hash(i * 9.3) - 0.5) * 0.9,
        axis: new THREE.Vector3(hash(i * 10.1) - 0.5, hash(i * 11.9) - 0.5, hash(i * 13.3) - 0.5).normalize() });
    }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; fitPts.push(new THREE.Vector3(Math.cos(a) * FIT_R, Math.sin(a) * FIT_R, 0)); }
    pose(1, 0, 0, 0);          // real bounds for the grow-in
  }, {
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0, 1), margin: 0.95 }),
  });

  /* s: how far the world has come apart (0 sealed, 1 at rest, more when shaken); sx, sy: sway of the loose parts */
  function pose(s, t, sx, sy) {
    const e = Math.max(0, s);
    for (const p of plates) {
      const drift = p.missing ? 1 + 0.05 * Math.sin(t * 0.21) : 1 + 0.06 * Math.sin(t * p.w + p.ph);
      const k = p.off * e * drift, loose = p.missing ? 1 : p.off * 0.6;
      p.mesh.position.copy(p.cen).addScaledVector(p.dir, k); p.mesh.position.x += sx * loose * e; p.mesh.position.y += sy * loose * e;
      p.mesh.quaternion.setFromAxisAngle(p.axis, e * (p.ang + (p.missing ? 0.45 * Math.sin(t * 0.17) + 0.1 * Math.sin(t * 0.41) : 0.05 * Math.sin(t * p.w * 1.3 + p.ph))));
    }
    rubble.forEach((b, i) => {
      const r = mix(0.84, b.r, Math.min(1.6, e)), loose = Math.max(0, r - 1);
      q0.setFromAxisAngle(b.axis, t * b.orbit); v0.copy(b.d).applyQuaternion(q0).multiplyScalar(r);
      dummy.position.set(v0.x + sx * loose, v0.y + sy * loose, v0.z);
      dummy.quaternion.setFromAxisAngle(b.axis, t * b.w + i); dummy.scale.setScalar(b.s * Math.min(1, e * 3));
      dummy.updateMatrix(); rubbleMesh.setMatrixAt(i, dummy.matrix);
    });
    rubbleMesh.instanceMatrix.needsUpdate = true;
    const pos = emberPts.geometry.attributes.position, cc = emberPts.geometry.attributes.color;
    for (let i = 0; i < liveEmbers; i++) {
      const b = embers[i], age = fr(t * b.rate + b.ph), r = R_CORE + 0.12 + b.v * age * (0.8 + 0.4 * e);
      q0.setFromAxisAngle(b.axis, b.swirl * age); v0.copy(b.d).applyQuaternion(q0).multiplyScalar(r);
      const loose = Math.max(0, r - 1) * 0.6;
      pos.setXYZ(i, v0.x + sx * loose, v0.y + sy * loose, v0.z);
      heat(col, 0.1 + age * 0.8); const g = 3 * Math.pow(1 - age, 1.2) * Math.min(1, age * 30);
      cc.setXYZ(i, col.r * g, col.g * g, col.b * g);
    }
    pos.needsUpdate = cc.needsUpdate = true;
  }

  if (mech) {
    // state: the break-up is a damped spring toward `target`; pressing and holding sets the target to 0 (sealed)
    let s = REDUCE ? 1 : 0, vs = 0, armed = false, armT = 0, hold = false, press = null, sx = 0, sy = 0, tiltX = 0, tiltY = 0, kickT = 0;
    const kick = (amount) => { if (armed && !hold && performance.now() - kickT > 450) { vs += amount; kickT = performance.now(); } };
    if (!REDUCE) {
      const isUi = (el) => el && el.closest && el.closest("a, button, input, textarea, label, .spec-label");
      host.addEventListener("pointerdown", (e) => { if (!isUi(e.target)) press = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), moved: false }; });
      addEventListener("pointermove", (e) => { if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { press.moved = true; hold = false; } }, { passive: true });
      const up = (e) => {
        if (!press || (e.pointerId !== undefined && e.pointerId !== press.id)) return;
        if (!press.moved && e.type === "pointerup" && performance.now() - press.t < 260) kick(2.6);   // a tap knocks it further apart
        press = null; hold = false;
      };
      addEventListener("pointerup", up); addEventListener("pointercancel", up);
      host.addEventListener("contextmenu", (e) => { if (COARSE) e.preventDefault(); });
      if (COARSE) {
        // phones: tilting sways everything that is loose (the far piece, rubble, embers) against the body; a shake scatters it
        addEventListener("deviceorientation", (e) => {
          if (e.gamma == null) return;
          tiltX = Math.max(-1, Math.min(1, e.gamma / 30)); tiltY = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 30));
        }, { passive: true });
        let gPrev = null;
        const onMotion = (e) => {
          const a = e.acceleration && e.acceleration.x != null ? e.acceleration : null, g = e.accelerationIncludingGravity;
          let m = 0;
          if (a) m = Math.hypot(a.x, a.y, a.z);
          else if (g && g.x != null) { if (gPrev) m = Math.hypot(g.x - gPrev[0], g.y - gPrev[1], g.z - gPrev[2]) * 2; gPrev = [g.x, g.y, g.z]; }
          if (m > 13) kick(Math.min(5, m * 0.2));
        };
        if (window.DeviceMotionEvent) {
          if (typeof DeviceMotionEvent.requestPermission === "function") {
            host.addEventListener("click", () => { DeviceMotionEvent.requestPermission().then((r) => { if (r === "granted") addEventListener("devicemotion", onMotion, { passive: true }); }, () => {}); }, { once: true });
          } else addEventListener("devicemotion", onMotion, { passive: true });
        }
      }
    }
    mech.onFrame((t, dt) => {
      const tt = REDUCE ? 7.3 : t;
      if (!REDUCE) {
        // weak GPUs and busy phones: if frames run long, thin the embers (down to a quarter)
        if (liveEmbers > N_EMBER / 4) { slow = lagging(dt) ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { slow = 0; liveEmbers = Math.round(liveEmbers * 0.6); emberPts.geometry.setDrawRange(0, liveEmbers); } }
        // the world arrives whole (the grow-in), holds for a beat, then breaks
        if (!armed && (host.dataset.grow === "done" || host.dataset.grow === undefined)) { armT += dt; if (armT > 0.45) armed = true; }
        if (press && !press.moved && performance.now() - press.t > 260) hold = true;
        const target = !armed || hold ? 0 : 1, k = hold ? 11 : 15, c = hold ? 6.5 : 4.6;
        vs += (k * (target - s) - c * vs) * dt; s += vs * dt;
        if (s < 0) { s = 0; vs = Math.abs(vs) * 0.25; }                  // the plates meet and bounce a little
        sx = approach(sx, -tiltX * 0.3, dt, 3); sy = approach(sy, tiltY * 0.3, dt, 3);
      }
      const seal = 1 - Math.min(1, Math.max(0, s));
      uniforms.uTime.value = tt; uniforms.uSeal.value = seal;
      const flash = Math.min(1, Math.max(0, vs) * 0.5);
      halo.material.opacity = 0.42 + 0.3 * seal + 0.5 * flash + 0.04 * Math.sin(tt * 1.3);
      halo.scale.setScalar(3.3 + 1.2 * flash);
      wound.material.opacity = (0.2 + 0.6 * flash) * Math.min(1, Math.max(0, s) * 2);
      glowLight.intensity = 4 + 5 * flash + 2 * seal;
      // a broken body no longer turns cleanly: it rocks about its old axis
      mech.group.rotation.set(0.06 * Math.sin(tt * 0.11), 0.3 * Math.sin(tt * 0.13 - 0.9) - 0.05, 0.04 * Math.sin(tt * 0.07));
      pose(s, tt, sx, sy);
    });
  }
}
