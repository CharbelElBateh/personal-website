/* ==========================================================================
   eggs-dig — "Below the floor": a section drawing of what a web page stands
   on, from the page itself down to the electrons, as a trench cut under the
   footer. Fetched by eggs-more.js only when someone digs.

   The drawing is made the way the plates are (mech3d.js): a small picture,
   one cell per glyph, each glyph in its cell's own colour, heavier glyphs for
   brighter cells, a soft copy of the picture glowing behind. Here the picture
   is computed, not rendered: seven strata with folded boundaries and one
   fault, each with the texture of the thing it stands for.

     L0 the page       lines of type
     L1 software       indented source
     L2 architecture   blocks of registers and cache on a bus
     L3 logic          a routing fabric of wires and nodes
     L4 circuits       traces and pads, with one buried DIP package
     L5 silicon        a crystal lattice with a few dopant atoms
     L6 quantum        two-slit interference; each cell is lit with the
                       probability the pattern gives it, sampled again a few
                       times a second (still under reduced motion)
   ========================================================================== */
export const LAYERS = [
  { code: "L0", name: "The page", desc: "What you were just reading. Type on black.", to: 0.075, lo: [150, 146, 136], hi: [236, 231, 219] },
  { code: "L1", name: "Software", desc: "Markup, a renderer, a few thousand lines of script. Some of it written with a language model.", to: 0.215, lo: [92, 70, 220], hi: [206, 180, 255] },
  { code: "L2", name: "Architecture", desc: "Registers, caches, an instruction set: the agreed fiction that a chip is a machine that follows orders.", to: 0.365, lo: [30, 110, 235], hi: [130, 215, 255] },
  { code: "L3", name: "Logic", desc: "Gates and the wiring between them. On an FPGA this layer can be redrawn after lunch.", to: 0.52, lo: [20, 150, 80], hi: [170, 255, 150] },
  { code: "L4", name: "Circuits", desc: "Transistors, traces, a stray capacitance. Everything above is this, switching.", to: 0.675, lo: [215, 95, 20], hi: [255, 215, 130] },
  { code: "L5", name: "Silicon", desc: "A crystal lattice with a few atoms deliberately out of place.", to: 0.83, lo: [90, 110, 150], hi: [225, 236, 255] },
  { code: "L6", name: "Quantum", desc: "Electrons deciding where to be. Nobody has dug further.", to: 1, lo: [150, 30, 200], hi: [255, 90, 170] },
];
const CELL_ASPECT = 1.75;
const fract = (x) => x - Math.floor(x);
const h1 = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Smooth 1D value noise, 0…1. */
function n1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }

/** What is at cell (cx, cy) of a cols × rows section: null (nothing), or { k: layer, tone, m: palette mix, rgb?: override }. */
function sample(cx, cy, cols, rows, tick) {
  const u = cx / cols, v = cy / rows;
  // the cut is not a clean rectangle: ragged sides, and the bottom crumbles away
  const left = (1.5 + 3.5 * n1(v * 11 + 3)) / cols, right = 1 - (1.5 + 3.5 * n1(v * 9 + 40)) / cols;
  if (u < left || u > right) return null;
  if (v > 0.9 && h2(cx + 0.5, cy) < (v - 0.9) / 0.1 * (0.55 + 0.45 * n1(u * 14))) return null;
  // folded beds, displaced along one fault
  const fold = (0.05 * (n1(u * 2.3 + 1.7) - 0.5) + 0.018 * (n1(u * 7.1 + 9) - 0.5)) * smooth(0.0, 0.16, v);
  const fault = u > 0.64 + 0.05 * (v - 0.5) ? 0.024 * smooth(0.04, 0.2, v) : 0;
  const vv = v - fold - fault;
  let k = 0;
  while (k < LAYERS.length - 1 && vv >= LAYERS[k].to + 0.006 * (n1(u * 17 + k * 31) - 0.5)) k++;
  const top = k ? LAYERS[k - 1].to : 0, thick = LAYERS[k].to - top;
  const d = Math.max(0, (vv - top) / thick), lr = Math.max(1, thick * rows), r = Math.floor(d * lr);
  let tone = 0, m = 0.5, rgb = null;
  if (k === 0) {                                            // lines of type; the floor itself is the first row
    if (cy === 0) { tone = 1; m = 1; }
    else if (cy % 2 === 0) { const word = h2(Math.floor((cx + 7 * h1(cy)) / (2 + (cy % 3))), cy); tone = word > 0.28 ? 0.72 : 0; m = 0.8; }
  } else if (k === 1) {                                     // source: every row a line with its own indent and length
    // files side by side, each of its own width; a row's indent and length belong to its file
    const file = Math.floor(cx / 61 + 0.3 * h1(Math.floor(cx / 61))), x = cx - Math.round((file - 0.3 * h1(file)) * 61), row = cy + file * 37;
    const indent = 2 * Math.floor(h1(row * 1.7) * 5), len = h1(row * 2.3) < 0.14 ? 0 : 5 + Math.floor(h1(row * 3.1) * 44);
    const tok = h2(Math.floor(x / (2 + Math.floor(h1(row * 5.3) * 3))), row);
    if (x >= indent && x < indent + len && tok > 0.22) { tone = 0.42 + 0.55 * tok; m = tok; } else tone = 0.05;
  } else if (k === 2) {                                     // blocks on a bus
    const bw = 16, bh = 5, bx = cx % bw, by = cy % bh, id = h2(Math.floor(cx / bw), Math.floor(cy / bh));
    if (by === 0) { tone = cx % 2 ? 0.3 : 0.06; m = 0.2; }
    else if (bx >= 1 && bx < bw - 1) { tone = (0.3 + 0.65 * id) * (bx % 2 ? 1 : 0.78); m = id; }
    else tone = 0.04;
  } else if (k === 3) {                                     // routing fabric
    const px = 6, py = 3, gx = Math.floor(cx / px), gy = Math.floor(cy / py), onX = cx % px === 0, onY = cy % py === 0;
    if (onX && onY) { tone = 1; m = 1; }
    else if (onY && h2(gx, gy * 1.3) > 0.42) { tone = 0.58; m = 0.55; }
    else if (onX && h2(gx * 1.7, gy + 50) > 0.5) { tone = 0.58; m = 0.55; }
    else if (h2(gx, gy + 9) > 0.78) { tone = 0.3; m = 0.15; }
    else tone = 0.04;
  } else if (k === 4) {                                     // traces and pads, and a buried DIP package
    const c0 = Math.round(cols * 0.2), c1 = c0 + Math.max(18, Math.round(cols * 0.17)), r0 = Math.round(lr * 0.3), r1 = Math.max(r0 + 2, Math.round(lr * 0.72));
    if (cx >= c0 && cx <= c1 && r >= r0 - 1 && r <= r1 + 1) {
      if (r === r0 - 1 || r === r1 + 1) { tone = (cx - c0) % 3 === 1 ? 1 : 0; m = 1; rgb = [232, 236, 240]; }           // pins
      else if (r === r0 + 1 && cx > c0 + 2 && cx < c1 - 2) { tone = h2(cx, 3) > 0.35 ? 0.6 : 0.1; rgb = [190, 196, 204]; } // the part number
      else { tone = cx === c0 || cx === c1 ? 0.5 : 0.2; rgb = [120, 126, 138]; }                                           // the body
    } else {
      const seg = 9 + Math.floor(h1(cy + 5) * 15), x = cx + Math.floor(31 * h1(cy)), s = Math.floor(x / seg), at = x % seg;
      if (cy % 2 === 0 && h2(s, cy) > 0.4) { const pad = at === 0 || at === seg - 2; tone = at === seg - 1 ? 0 : pad ? 1 : 0.62; m = pad ? 1 : 0.35; }
      else tone = 0.04;
    }
  } else if (k === 5) {                                     // lattice, bulk, dopants
    const atom = (cx + (cy % 2) * 2) % 4 === 0;
    const bulk = 0.16 + 0.1 * n1(u * 6 + v * 20);
    if (atom) {
      tone = 0.82 + 0.18 * n1(u * 9 + cy); m = 0.9;
      const q = h2(cx * 1.3, cy * 2.1);
      if (q > 0.975) { tone = 1; rgb = q > 0.988 ? [255, 96, 150] : [120, 255, 190]; }   // an acceptor, a donor
    } else { tone = bulk; m = 0.15; }
  } else {                                                  // two slits in the bed above; fringes fan out below
    const ax = (cols * 0.4 - cx), bx = (cols * 0.6 - cx), y = (r + 1.5) * CELL_ASPECT;
    const ra = Math.hypot(ax, y), rb = Math.hypot(bx, y);
    const I = Math.cos((ra - rb) * 0.3) ** 2 * (0.45 + 0.55 * Math.exp(-(((cx - cols / 2) / (cols * 0.5)) ** 2)));
    const lit = h2(cx + 0.31 * tick, cy + 7.7 * tick) < 0.1 + 0.9 * I;
    tone = lit ? 0.4 + 0.6 * I : 0.07; m = I;
    if (lit && I > 0.82) rgb = [150, 235, 255];              // the bright fringes run cold
  }
  if (k > 0) {
    if (r === 0) { tone = Math.max(tone, 0.5 + 0.4 * h2(cx, k)); m = Math.max(m, 0.7); rgb = null; }   // the top of each bed is a crust
    else if (r >= Math.floor(lr) - 1 && k < LAYERS.length - 1) tone *= 0.25;                            // and its foot is in shadow
  }
  tone *= 0.55 + 0.45 * smooth(0, 0.05, Math.min(u - left, right - u));
  return { k, tone, m, rgb };
}

function inkOf(s) {
  const L = LAYERS[s.k], b = 0.3 + 0.7 * s.tone;
  const c = s.rgb || [L.lo[0] + (L.hi[0] - L.lo[0]) * s.m, L.lo[1] + (L.hi[1] - L.lo[1]) * s.m, L.lo[2] + (L.hi[2] - L.lo[2]) * s.m];
  return [Math.min(255, c[0] * b * 1.12) | 0, Math.min(255, c[1] * b * 1.12) | 0, Math.min(255, c[2] * b * 1.12) | 0];
}

export function openDig({ REDUCE = false, RAMP = " .:-=+*xoaO#%&8@", onClose } = {}) {
  const sec = document.createElement("section");
  sec.className = "egg-dig"; sec.id = "bedrock";
  sec.setAttribute("aria-labelledby", "egg-dig-title");
  const centres = LAYERS.map((L, i) => ((i ? LAYERS[i - 1].to : 0) + L.to) / 2);
  sec.innerHTML = `
    <div class="dig-head">
      <h2 id="egg-dig-title">Below the <em>floor</em></h2>
      <p>You kept going past the end. This is a section through what the page stands on, top to bottom, drawn in the same glyphs as the plates.</p>
      <button type="button" class="key">Fill it back in</button>
    </div>
    <div class="dig-body">
      <div class="dig-plate" aria-hidden="true"><canvas></canvas><canvas></canvas></div>
      <ol class="dig-key">${LAYERS.map((L, i) => `<li style="--at:${(centres[i] * 100).toFixed(2)}%"><span class="code">${L.code}</span><span class="name">${L.name}</span><span class="desc">${L.desc}</span></li>`).join("")}</ol>
    </div>`;
  (document.querySelector(".site-footer") || document.body.lastElementChild).after(sec);

  const plate = sec.querySelector(".dig-plate"), [base, live] = plate.querySelectorAll("canvas");
  const g = base.getContext("2d"), gl = live.getContext("2d");
  let cols = 0, rows = 0, cw = 0, ch = 0, dpr = 1, grid = [], tick = 0, shown = 0, raf = 0, timer = 0, inView = true, closed = false, drawnW = 0;

  function glyphOf(tone, cx, cy) {
    if (tone < 0.03) return "";
    if (tone < 0.13) return RAMP[1 + (h2(cx, cy + 3) > 0.5 ? 1 : 0)];
    return RAMP[Math.min(RAMP.length - 1, Math.floor(3 + (RAMP.length - 3.01) * tone ** 0.85))];
  }
  function setFont(c) { c.font = `500 ${(ch * 0.86).toFixed(2)}px "JetBrains Mono", ui-monospace, monospace`; c.textAlign = "center"; c.textBaseline = "middle"; }
  function drawCell(c, s, cx, cy) {
    const ch_ = glyphOf(s.tone, cx, cy);
    if (!ch_) return;
    const [r, gr, b] = inkOf(s);
    c.fillStyle = `rgb(${r},${gr},${b})`;
    c.fillText(ch_, (cx + 0.5) * cw, (cy + 0.55) * ch);
  }
  /** The soft picture behind the glyphs, for rows r0 ≤ r < r1. */
  function underlay(r0, r1) {
    const small = document.createElement("canvas"); small.width = cols; small.height = r1 - r0;
    const sg = small.getContext("2d"), img = sg.createImageData(cols, r1 - r0);
    for (let cy = r0; cy < r1; cy++) for (let cx = 0; cx < cols; cx++) {
      const s = grid[cy * cols + cx]; if (!s || s.tone < 0.03) continue;
      const [r, gr, b] = inkOf(s), i = ((cy - r0) * cols + cx) * 4;
      img.data[i] = r; img.data[i + 1] = gr; img.data[i + 2] = b; img.data[i + 3] = 255 * Math.min(1, 0.25 + s.tone);
    }
    sg.putImageData(img, 0, 0);
    g.save(); g.globalAlpha = 0.2; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(small, 0, 0, cols, r1 - r0, 0, r0 * ch, cols * cw, (r1 - r0) * ch);
    g.restore();
  }
  function drawRows(r0, r1) {
    underlay(r0, r1);
    for (let cy = r0; cy < r1; cy++) for (let cx = 0; cx < cols; cx++) {
      const s = grid[cy * cols + cx];
      if (s && s.k !== LAYERS.length - 1) drawCell(g, s, cx, cy);
    }
  }
  function drawQuantum() {
    gl.clearRect(0, 0, live.width, live.height);
    for (let cy = 0; cy < Math.min(rows, shown); cy++) for (let cx = 0; cx < cols; cx++) {
      const s0 = grid[cy * cols + cx];
      if (!s0 || s0.k !== LAYERS.length - 1) continue;
      const s = tick ? sample(cx, cy, cols, rows, tick) : s0;
      if (s && s.k === s0.k) drawCell(gl, s, cx, cy);
    }
  }
  function layout() {
    const w = plate.clientWidth, h = plate.clientHeight;
    if (!w || !h) return;
    drawnW = w;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const cellCss = innerWidth < 600 ? 3.9 : 4.7;
    cols = Math.floor(w / cellCss); cw = (w * dpr) / cols; ch = cw * CELL_ASPECT; rows = Math.floor((h * dpr) / ch);
    for (const cv of [base, live]) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    setFont(g); setFont(gl);
    grid = new Array(cols * rows);
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) grid[cy * cols + cx] = sample(cx, cy, cols, rows, 0);
  }
  function step() {
    if (closed) return;
    if (shown < rows) {
      const next = Math.min(rows, shown + Math.max(1, Math.ceil(rows / 80)));   // the trench is dug in about a second and a half
      drawRows(shown, next); shown = next; drawQuantum();
      raf = requestAnimationFrame(step);
    }
  }
  function paint(animate) {
    cancelAnimationFrame(raf);
    layout();
    if (!cols) return;
    g.clearRect(0, 0, base.width, base.height);
    if (animate && !REDUCE) { shown = 0; raf = requestAnimationFrame(step); }
    else { shown = rows; drawRows(0, rows); drawQuantum(); }
  }
  const fontReady = document.fonts ? document.fonts.load(`500 12px "JetBrains Mono"`).catch(() => {}) : Promise.resolve();
  fontReady.then(() => { if (!closed) paint(true); });

  const ro = new ResizeObserver(() => { if (plate.clientWidth && Math.abs(plate.clientWidth - drawnW) > 1 && drawnW) paint(false); });
  ro.observe(plate);
  const io = new IntersectionObserver(([en]) => { inView = en.isIntersecting; });
  io.observe(plate);
  if (!REDUCE) timer = setInterval(() => { if (!inView || document.hidden || shown < rows) return; tick += 1; drawQuantum(); }, 150);

  const reveal = () => sec.scrollIntoView({ block: "start", behavior: REDUCE ? "auto" : "smooth" });
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf); clearInterval(timer); ro.disconnect(); io.disconnect();
    sec.remove();
    onClose?.();
  }
  sec.querySelector(".dig-head .key").addEventListener("click", close);
  requestAnimationFrame(reveal);
  return { close, reveal, el: sec };
}
