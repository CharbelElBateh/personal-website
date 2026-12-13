/* ==========================================================================
   Plate Β (about) — a monarch butterfly, pinned as a specimen.
   Fore and hind wings are bezier outlines with a painted texture (orange
   cells, black veins, a black margin set with white spots, after Danaus
   plexippus); the body is velvet black, dotted white; a steel pin runs
   through the thorax. The wings breathe open and shut very slowly.
   ========================================================================== */
import * as THREE from "three";
import { createMechanism, REDUCE } from "./mech3d.js";
import { fitTo, samplePoints, smat } from "./specimen.js";

const host = document.querySelector(".ip-plate") || document.querySelector(".ip");

/** Paint one wing into a canvas covering x 0..2.6, y −1.8..1.8 (shape coordinates). */
function wingTexture() {
  const S = 512, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d"), X = (x) => (x / 2.6) * S, Y = (y) => S - ((y + 1.8) / 3.6) * S;
  const grad = g.createRadialGradient(X(0), Y(0), 10, X(0), Y(0), S * 0.9);
  grad.addColorStop(0, "#ffb347"); grad.addColorStop(0.55, "#ff7b1a"); grad.addColorStop(1, "#d94e00");
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  // veins: black lines fanning from the root
  g.strokeStyle = "#140b05"; g.lineCap = "round";
  for (let k = 0; k < 11; k++) {
    const a = -1.35 + k * 0.27, L = 2.6;
    g.lineWidth = 7 - (k % 3);
    g.beginPath(); g.moveTo(X(0.05), Y(0)); g.quadraticCurveTo(X(Math.cos(a) * L * 0.5), Y(Math.sin(a) * L * 0.45), X(Math.cos(a) * L), Y(Math.sin(a) * L)); g.stroke();
  }
  // cross veins closing the cells
  g.lineWidth = 5; g.beginPath(); g.ellipse(X(0.2), Y(0), X(1.05), S * 0.2, 0, -1.2, 1.2); g.stroke();
  // the black margin with two rows of white spots
  g.lineWidth = 46; g.strokeStyle = "#0c0705";
  g.beginPath(); g.ellipse(X(0), Y(0), X(2.45), S * 0.48, 0, -1.5, 1.5); g.stroke();
  g.fillStyle = "#fff8ea";
  for (let row = 0; row < 2; row++) for (let k = 0; k < 14; k++) {
    const a = -1.3 + k * 0.2, rx = X(2.45) - 10 + row * 14, ry = S * 0.48 - 10 + row * 14;
    g.beginPath(); g.arc(X(0) + Math.cos(a) * rx, Y(0) - Math.sin(a) * ry, row ? 4 : 6, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function wingGeometry(points) {
  const s = new THREE.Shape(); s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 3) s.bezierCurveTo(...points[i], ...points[i + 1], ...points[i + 2]);
  const geo = new THREE.ShapeGeometry(s, 32), pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 2.6, (pos.getY(i) + 1.8) / 3.6);
  return geo;
}

if (host) {
  const wings = [];
  let fitPts = [];
  const mech = createMechanism(host, ({ group, scene }) => {
    const tex = wingTexture();
    const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 });
    const fore = wingGeometry([[0.05, 0.05], [0.6, 0.9], [1.6, 1.75], [2.45, 1.55], [2.6, 1.1], [2.3, 0.45], [1.9, 0.05], [1.3, -0.1], [0.5, -0.05], [0.05, 0.05]]);
    const hind = wingGeometry([[0.05, -0.05], [0.7, -0.15], [1.7, -0.45], [1.9, -1.0], [1.85, -1.55], [1.1, -1.75], [0.55, -1.3], [0.25, -0.8], [0.1, -0.35], [0.05, -0.05]]);
    for (const side of [1, -1]) {
      const pivot = new THREE.Group(); pivot.scale.x = side;
      pivot.add(new THREE.Mesh(fore, mat), new THREE.Mesh(hind, mat));
      group.add(pivot); wings.push({ pivot, side });
    }
    // body: head, thorax, abdomen; velvet black with white dots
    const black = smat("#1a1410", { emissiveIntensity: 0.05, roughness: 0.9 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), black); head.position.y = 0.52;
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), black); thorax.scale.set(1, 1.9, 1); thorax.position.y = 0.12;
    const abdomen = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 1.0, 6, 12), black); abdomen.position.y = -0.75;
    group.add(head, thorax, abdomen);
    const dot = smat("#fff8ea", { emissiveIntensity: 0.6 });
    for (let k = 0; k < 6; k++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), dot); d.position.set((k % 2 ? 1 : -1) * 0.1, 0.42 - k * 0.12, 0.1); group.add(d); }
    // antennae with clubbed tips
    for (const side of [1, -1]) {
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(side * 0.05, 0.6, 0.05), new THREE.Vector3(side * 0.25, 1.2, 0.1), new THREE.Vector3(side * 0.62, 1.55, 0.05));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.012, 5), black));
      const club = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), black); club.position.copy(c.getPoint(1)); group.add(club);
    }
    // the pin: through the thorax, its head toward the viewer
    const steel = new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: 0.9, roughness: 0.25, emissive: 0x9aa3b0, emissiveIntensity: 0.2 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.2, 8), steel); shaft.rotation.x = Math.PI / 2; shaft.position.set(0, 0.12, -0.6);
    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), steel); pinHead.position.set(0, 0.12, 0.5);
    group.add(shaft, pinHead);
    group.rotation.set(-0.35, 0.18, 0.08);
    const fill = new THREE.DirectionalLight(0xffffff, 1.2); fill.position.set(0, 2, 6); scene.add(fill);
    fitPts = samplePoints(group, 60);
  }, {
    cols: 170, cell: [5, 7],
    onResize: ({ W, H, camera }) => fitTo(camera, fitPts, W, H, { dir: new THREE.Vector3(0, 0.05, 1).normalize(), margin: 0.86 }),
  });
  if (mech) mech.onFrame((t) => {
    const a = REDUCE ? 0.25 : 0.25 + Math.sin(t * 0.6) * 0.32;          // wings breathe: half closed to nearly flat
    for (const w of wings) w.pivot.rotation.y = -w.side * a;
  });
}
