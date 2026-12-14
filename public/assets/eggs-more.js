/* ==========================================================================
   eggs-more — a second set of hidden things, none of them a way into the
   earlier editions (those live in eggs.js). Loaded as a module on every page
   (Base.astro). Styles: src/styles/eggs-more.css. The two heavy ones are
   separate modules, fetched only when found: eggs-dig.js and eggs-qubit.js.

     · night watch     type "lights" or "torch"; ?lights=off; or leave the page alone for 2½ minutes
     · no running      scroll very fast
     · below the floor keep pushing past the end of a page; type "dig"; #bedrock
     · one qubit       type "qubit"; ?loan=qubit           (click it to measure it)
     · wall label      press and hold on a plate
     · the ramp        press and hold the ASCII key
     · admission       type "ticket"; ?ticket               (carries an "on this day" line)
     · typesetting     type "decode"
     · reproduction    copy a passage
     · colophon        print a page (eggs-more.css)
     · staff entrance  museum.help() in the console

   Rules, as in eggs.js: typed keys are ignored inside form fields and with
   Ctrl/Alt/Meta held; no network requests; nothing is stored but a visitor
   number (localStorage "visitor-no", made up on this device, sent nowhere)
   and two session counters; everything can be dismissed with Escape; nothing
   takes the focus or blocks a link; motion is off under prefers-reduced-motion.
   ========================================================================== */

const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
const COARSE = matchMedia("(pointer: coarse)").matches;
const RAMP = " .:-=+*xoaO#%&8@";                       // the plates' glyph ramp (mech3d.js)
const params = new URLSearchParams(location.search);
const root = document.documentElement;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const inField = (t) => t instanceof Element && t.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])") !== null;
const session = {
  get(k) { try { return Number(sessionStorage.getItem(k)) || 0; } catch { return 0; } },
  bump(k) { const n = this.get(k) + 1; try { sessionStorage.setItem(k, String(n)); } catch { /* not kept */ } return n; },
};

/* ---------------------------------------------------------------- toast
   The same status line eggs.js uses (one live region for the whole page). */
let toastTimer = 0, toastMark = "";
function toastRoot() {
  let el = document.querySelector(".egg-toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "egg-toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("aria-atomic", "true");
    document.body.append(el);
  }
  return el;
}
function toast(code, lines, { hint = "", ms = 4400 } = {}) {
  const el = toastRoot(), list = [].concat(lines);
  clearTimeout(toastTimer);
  el.classList.remove("show", "steps");
  el.innerHTML = `<span class="code">${esc(code)}</span><span class="msg">${list.map((l) => `<span>${esc(l)}</span>`).join("")}</span>${hint ? `<span class="hint">${esc(hint)}</span>` : ""}`;
  toastMark = el.innerHTML;
  void el.offsetWidth;
  el.classList.toggle("steps", list.length > 1);
  el.classList.add("show");
  // only take down our own message: eggs.js may have put up another since
  toastTimer = setTimeout(() => { if (el.innerHTML === toastMark) el.classList.remove("show"); }, ms + (list.length - 1) * 650);
}

/* ---------------------------------------------------------------- night watch
   The lights go out and the page is read by torch. By hand ("lights"), the beam
   follows the pointer or a finger. Left alone, a guard does the rounds: the beam
   wanders by itself until the visitor moves. The page under it works as always. */
const IDLE_MS = 150000;
const night = { on: false, auto: false, el: null, key: null, x: 0, y: 0, tx: 0, ty: 0, raf: 0, t0: 0, last: 0 };
let lastPointer = null;

function nightBuild() {
  night.el = document.createElement("div");
  night.el.className = "egg-night";
  night.el.setAttribute("aria-hidden", "true");
  night.key = document.createElement("button");
  night.key.type = "button";
  night.key.className = "key egg-lights";
  night.key.textContent = "Lights on";
  night.key.hidden = true;
  night.key.addEventListener("click", () => nightOff());
  document.body.append(night.el, night.key);
}
function nightPaint() {
  night.el.style.setProperty("--x", `${night.x.toFixed(1)}px`);
  night.el.style.setProperty("--y", `${night.y.toFixed(1)}px`);
}
function nightFrame(now) {
  if (!night.on) return;
  night.raf = requestAnimationFrame(nightFrame);
  const dt = Math.min(0.05, (now - night.last) / 1000); night.last = now;
  if (night.auto) {
    // the guard's round: a slow, uneven loop over the room
    const t = (now - night.t0) / 1000;
    night.tx = innerWidth * (0.5 + 0.34 * Math.sin(t * 0.31 + 0.4) + 0.06 * Math.sin(t * 1.3));
    night.ty = innerHeight * (0.5 + 0.27 * Math.sin(t * 0.43 + 1.9) + 0.05 * Math.sin(t * 1.7));
  }
  const k = 1 - Math.exp(-dt * (night.auto ? 2.2 : 11));
  night.x += (night.tx - night.x) * k; night.y += (night.ty - night.y) * k;
  nightPaint();
}
function nightAim(x, y) {
  night.tx = x; night.ty = y;
  if (REDUCE) { night.x = x; night.y = y; nightPaint(); }
}
function nightOn(auto = false) {
  if (night.on) return;
  if (!night.el) nightBuild();
  night.on = true; night.auto = auto;
  const [x, y] = !auto && lastPointer ? lastPointer : [innerWidth / 2, innerHeight * (COARSE ? 0.38 : 0.45)];
  night.x = night.tx = x; night.y = night.ty = y;
  nightPaint();
  void night.el.offsetWidth;
  root.classList.add("egg-dark");
  night.el.classList.toggle("is-rounds", auto);
  night.key.hidden = auto;
  if (auto) toast("Closing time", "The lights are down. A guard is doing the rounds.", { hint: "Move, and they come back", ms: 6000 });
  else toast("After hours", "Lights out. You have the torch.", { hint: COARSE ? "Drag to look around" : "Esc brings the lights back", ms: 5200 });
  if (!REDUCE) { night.t0 = night.last = performance.now(); night.raf = requestAnimationFrame(nightFrame); }
}
function nightOff(line, quiet = false) {
  if (!night.on) return false;
  const wasAuto = night.auto;
  night.on = false; night.auto = false;
  cancelAnimationFrame(night.raf);
  root.classList.remove("egg-dark");
  night.key.hidden = true;
  if (!quiet) toast(wasAuto ? "Guard" : "Lights", line || (wasAuto ? "Still here? Good. The lights are back on." : "Lights on."), { ms: 2600 });
  armIdle();
  return true;
}
const toggleNight = () => { if (!nightOff()) nightOn(false); };

let idleTimer = 0;
function armIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const busy = document.hidden || night.on || document.querySelector("dialog[open], .modal-backdrop.open") || inField(document.activeElement);
    if (busy) armIdle(); else nightOn(true);
  }, IDLE_MS);
}
function stir(e) {
  if (e && e.type === "pointermove") {
    const p = [e.clientX, e.clientY], moved = lastPointer ? Math.hypot(p[0] - lastPointer[0], p[1] - lastPointer[1]) : 99;
    lastPointer = p;
    if (night.on && !night.auto) nightAim(p[0], p[1]);
    if (moved < 3) return;                              // a resting mouse still reports a pixel now and then
  }
  if (e && e.type === "touchmove" && e.touches[0] && night.on && !night.auto) nightAim(e.touches[0].clientX, e.touches[0].clientY);
  if (e && e.type === "touchstart" && e.touches[0] && night.on && !night.auto) nightAim(e.touches[0].clientX, e.touches[0].clientY);
  if (night.on && night.auto) nightOff();
  else if (!night.on) armIdle();
}
for (const type of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "touchmove", "scroll"]) addEventListener(type, stir, { passive: true, capture: true });
document.addEventListener("visibilitychange", () => { if (!night.on) armIdle(); });
armIdle();
if (params.get("lights") === "off") nightOn(false);

/* ---------------------------------------------------------------- no running
   A scroll of more than a room and a half in half a second, by the visitor's own hand. */
const strides = [];
let lastHand = 0, ranHere = false, hushUntil = 0;       // hush: the page is moving itself (to the trench)
const SCROLL_KEYS = new Set(["End", "Home", "PageDown", "PageUp", " "]);
for (const type of ["wheel", "touchmove"]) addEventListener(type, () => { lastHand = performance.now(); }, { passive: true, capture: true });
addEventListener("keydown", (e) => { if (SCROLL_KEYS.has(e.key) && !inField(e.target)) lastHand = performance.now(); }, { passive: true, capture: true });
function onStride() {
  const now = performance.now();
  strides.push([now, scrollY]);
  while (strides.length > 1 && strides[0][0] < now - 500) strides.shift();
  if (ranHere || now < 2500 || now < hushUntil || now - lastHand > 1500 || night.on) return;
  if (Math.abs(scrollY - strides[0][1]) < Math.max(1400, innerHeight * (COARSE ? 1.9 : 1.6))) return;   // a thrown page on a phone, not a flick
  ranHere = true;
  const n = session.bump("egg-ran");
  if (n <= 3) toast("Notice", n === 1 ? "No running in the galleries." : n === 2 ? "Walk, please. The plates are older than they look." : "The guard has stopped asking.");
}

/* ---------------------------------------------------------------- below the floor
   Keep pushing at the end of a page and the floor gives: a section through what
   the page stands on, drawn in glyphs (eggs-dig.js). */
const dig = { open: false, loading: false, api: null };
async function openDig() {
  hushUntil = performance.now() + 2500;
  if (dig.open || dig.loading) { dig.api?.reveal(); return; }
  dig.loading = true;
  try {
    const mod = await import("./eggs-dig.js");
    dig.api = mod.openDig({ REDUCE, RAMP, onClose: () => { dig.open = false; dig.api = null; if (location.hash === "#bedrock") history.replaceState(null, "", location.pathname + location.search); } });
    dig.open = true;
    toast("Trench 1", "The floor gave way. There is a section drawing under the footer.", { ms: 4200 });
  } catch (e) { console.warn("dig:", e); }
  dig.loading = false;
}
const atBottom = () => scrollY + innerHeight >= root.scrollHeight - 2;
let pushes = 0, lastWheel = 0, lastPush = 0, bottomSince = 0, touchFrom = null;
function push() {
  if (dig.open || dig.loading || night.on) return;
  const now = performance.now();
  if (now - lastPush > 4500) pushes = 0;
  lastPush = now;
  pushes += 1;
  if (pushes === 3) toast("Notice", "The floor sounds hollow here.", { ms: 3200 });
  if (pushes >= 5) { pushes = 0; openDig(); }
}
addEventListener("scroll", () => {
  onStride();
  if (!atBottom()) bottomSince = 0; else if (!bottomSince) bottomSince = performance.now();
}, { passive: true });
if (atBottom()) bottomSince = performance.now();
addEventListener("wheel", (e) => {
  if (e.deltaY <= 0 || e.ctrlKey || !atBottom()) return;
  const now = performance.now();
  // one push per separate turn of the wheel; a trackpad's coasting is one long turn
  if (now - lastWheel > 220 && bottomSince && now - bottomSince > 500) push();
  lastWheel = now;
}, { passive: true });
addEventListener("touchstart", (e) => { touchFrom = e.touches.length === 1 && atBottom() && bottomSince && performance.now() - bottomSince > 500 ? e.touches[0].clientY : null; }, { passive: true });
addEventListener("touchend", (e) => {
  if (touchFrom === null) return;
  const t = e.changedTouches[0];
  if (t && touchFrom - t.clientY > 50) push();
  touchFrom = null;
}, { passive: true });
if (location.hash === "#bedrock") openDig();
addEventListener("hashchange", () => { if (location.hash === "#bedrock") openDig(); });

/* ---------------------------------------------------------------- one qubit, on loan
   A Bloch sphere in the plates' own glyphs (eggs-qubit.js, which brings mech3d
   and three with it). Looking at it is measuring it. */
const loan = { open: false, loading: false, api: null };
async function openQubit() {
  if (loan.loading) return;
  if (loan.open) { loan.api?.close(); return; }
  loan.loading = true;
  try {
    const mod = await import("./eggs-qubit.js");
    loan.api = mod.openQubit({ REDUCE, onClose: () => { loan.open = false; loan.api = null; } });
    loan.open = !!loan.api;
    if (!loan.api) toast("On loan", "One qubit was due here, but this browser cannot draw it.");
  } catch (e) { console.warn("qubit:", e); toast("On loan", "The qubit did not arrive. Couriers."); }
  loan.loading = false;
}
if (params.get("loan") === "qubit") openQubit();

/* ---------------------------------------------------------------- wall label
   Press and hold on a plate: the label a museum would have put beside it. */
let labelEl = null, labelTimer = 0, press = null;
function glyphCount(panel) {
  const cv = panel.querySelector("canvas");
  if (!cv || !cv.width) return 0;
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  const cw = Math.max(6, Math.round((innerWidth < 600 ? 3.6 : 4.4) * dpr));   // as mech3d sizes a cell
  return Math.round(cv.width / cw) * Math.round(cv.height / Math.round(cw * 1.75));
}
function hideLabel() { clearTimeout(labelTimer); labelEl?.classList.remove("show"); }
function showLabel(panel, x, y) {
  if (!labelEl) {
    labelEl = document.createElement("div");
    labelEl.className = "egg-label";
    labelEl.setAttribute("aria-hidden", "true");        // the caption it shows is already in the page for screen readers
    document.body.append(labelEl);
  }
  const cap = panel.closest("figure")?.querySelector("figcaption")?.textContent.trim() || document.title.split("·")[0].trim();
  const n = glyphCount(panel), plain = root.dataset.glyphs === "off";
  const medium = plain ? "Plain render. The glyphs are resting; the ASCII key wakes them."
    : n ? `About ${n.toLocaleString("en")} glyphs on black, from a ramp of sixteen characters. Redrawn every frame.`
      : "Glyphs on black, from a ramp of sixteen characters.";
  labelEl.innerHTML = `<p class="t">${esc(cap)}</p><p class="m">${esc(medium)}</p><p class="n">Please do not touch. You are touching.</p>`;
  labelEl.classList.remove("show");
  labelEl.style.left = "0px"; labelEl.style.top = "0px";
  const r = labelEl.getBoundingClientRect(), pad = 12;
  const left = x + 22 + r.width > innerWidth - pad ? Math.max(pad, x - 22 - r.width) : x + 22;
  const top = Math.min(Math.max(pad, y - r.height - 14), innerHeight - r.height - pad);
  labelEl.style.left = `${Math.round(left)}px`; labelEl.style.top = `${Math.round(top < pad + 60 && y < 200 ? y + 26 : top)}px`;
  void labelEl.offsetWidth;
  labelEl.classList.add("show");
  clearTimeout(labelTimer);
  labelTimer = setTimeout(hideLabel, 6200);
}
/** The click that ends a long press is not a click on what was under it. */
function swallowClick() {
  const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
  addEventListener("click", stop, { capture: true, once: true });
  setTimeout(() => removeEventListener("click", stop, { capture: true }), 700);
}
function endPress() { if (press) { clearTimeout(press.timer); press = null; } }
addEventListener("pointerdown", (e) => {
  endPress(); hideLabel();
  if (e.button || !(e.target instanceof Element)) return;
  const key = e.target.closest("[data-glyphs-toggle]");
  const panel = key ? null : e.target.closest(".ihead-panel");
  if (!key && (!panel || e.target.closest("a, button, .spec-label"))) return;
  const x = e.clientX, y = e.clientY;
  press = {
    x, y, held: false,
    timer: setTimeout(() => {
      if (!press) return;
      press.held = true;
      if (key) toast("Ramp", RAMP.trim().split("").join(" "), { hint: "Sixteen characters, light to heavy. The first is a space.", ms: 6000 });
      else showLabel(panel, x, y);
    }, key ? 750 : 650),
  };
}, true);
addEventListener("pointermove", (e) => { if (press && !press.held && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) endPress(); }, { passive: true, capture: true });
addEventListener("pointerup", () => { if (press?.held) swallowClick(); endPress(); }, true);
addEventListener("pointercancel", endPress, true);
addEventListener("scroll", () => { endPress(); hideLabel(); }, { passive: true });
// a long press on a touch screen must not open the browser's own menu over the label
addEventListener("contextmenu", (e) => { if (press?.held) e.preventDefault(); }, true);

/* ---------------------------------------------------------------- typesetting
   Every heading on screen is set again, glyph by glyph, from the plates' ramp.
   Each letter keeps its own width while it turns, so no line moves. */
let decoding = false;
function decode() {
  if (decoding) return;
  if (REDUCE) { toast("Typesetting", "Reduced motion is on, so the type stays put. It was set by hand anyway."); return; }
  const heads = [...document.querySelectorAll("main h1, main h2, .site-footer .footer-cta")].filter((h) => {
    const r = h.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < innerHeight && !h.closest("dialog, [hidden]");
  }).slice(0, 8);
  if (!heads.length) { toast("Typesetting", "Nothing here to set. Scroll to a heading."); return; }
  decoding = true;
  const cells = [], undo = [], swaps = [], range = document.createRange();
  for (const h of heads) {
    const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    if (!h.hasAttribute("aria-label")) { h.setAttribute("aria-label", h.textContent.replace(/\s+/g, " ").trim()); undo.push(() => h.removeAttribute("aria-label")); }
    for (const node of nodes) {
      const text = node.nodeValue;
      if (!text.trim() || node.parentElement.closest("svg")) continue;
      const frag = document.createElement("span");
      frag.className = "egg-dec"; frag.setAttribute("aria-hidden", "true");
      let word = null;
      [...text].forEach((ch, i) => {
        if (/\s/.test(ch)) { frag.append(ch); word = null; return; }
        range.setStart(node, i); range.setEnd(node, i + ch.length);
        const w = range.getBoundingClientRect().width;
        if (!word) { word = document.createElement("span"); word.className = "w"; frag.append(word); }
        const c = document.createElement("span");
        c.className = "c"; c.style.width = `${w.toFixed(2)}px`; c.textContent = ch;
        word.append(c);
        cells.push({ c, ch, x: range.getBoundingClientRect().left, y: range.getBoundingClientRect().top });
      });
      swaps.push(() => node.replaceWith(frag));
      undo.push(() => frag.replaceWith(node));
    }
  }
  // measure first, swap after: replacing a node would move the ones still to be measured
  for (const swap of swaps) swap();
  if (!cells.length) { decoding = false; undo.forEach((f) => f()); return; }
  // reading order, with a little raggedness: the front runs left to right, top to bottom
  const ys = cells.map((q) => q.y), y0 = Math.min(...ys), ySpan = Math.max(1, Math.max(...ys) - y0);
  for (const q of cells) q.at = 0.15 + 0.62 * (0.55 * (q.y - y0) / ySpan + 0.45 * q.x / innerWidth) + 0.1 * Math.random();
  const T = 1500, t0 = performance.now(), dense = RAMP.slice(7);
  for (const q of cells) q.c.classList.add("on");
  (function frame(now) {
    const k = (now - t0) / T;
    let left = 0;
    for (const q of cells) {
      if (q.done) continue;
      if (k >= q.at) { q.c.textContent = q.ch; q.c.classList.remove("on"); q.done = true; continue; }
      left += 1;
      if (Math.random() < 0.34) q.c.textContent = dense[(Math.random() * dense.length) | 0];
    }
    if (left && k < 1.2) requestAnimationFrame(frame);
    else { undo.reverse().forEach((f) => f()); decoding = false; }
  })(t0);
}

/* ---------------------------------------------------------------- admission ticket */
const ALMANAC = { // month-day (local) → [year, what happened]
  "1-1": [1970, "Unix time began counting. It has not stopped to look at anything since."],
  "3-13": [1781, "William Herschel found a new planet with a home-made telescope: Uranus."],
  "3-14": [1879, "Albert Einstein was born, on what later turned out to be pi day."],
  "4-10": [2019, "The first picture of a black hole was published: M87*, a ring of light round nothing."],
  "4-14": [0, "World Quantum Day, for the first digits of Planck's constant: 4.14 × 10⁻¹⁵ eV·s."],
  "4-23": [1858, "Max Planck was born. The quantum was his, reluctantly."],
  "4-24": [1990, "The Hubble Space Telescope was launched, slightly short-sighted, later given glasses."],
  "4-30": [1916, "Claude Shannon was born. He would work out what a bit is."],
  "5-11": [1918, "Richard Feynman was born. He would ask whether a computer could be built from quantum parts."],
  "6-12": [2017, "“Attention Is All You Need” was posted to arXiv."],
  "6-23": [1912, "Alan Turing was born."],
  "7-4": [2012, "CERN announced a new particle that looked very much like the Higgs boson."],
  "7-20": [1969, "Two people walked on the Moon, guided by a computer with 4 kilobytes of erasable memory."],
  "8-6": [1991, "The first website went public. This one came later."],
  "8-12": [1887, "Erwin Schrödinger was born. The cat is a later invention."],
  "9-9": [1947, "A moth was taped into the Harvard Mark II logbook: “first actual case of bug being found.”"],
  "9-12": [1958, "Jack Kilby showed the first integrated circuit working at Texas Instruments."],
  "9-14": [2015, "LIGO heard two black holes merge, the first gravitational wave ever detected."],
  "10-4": [1957, "Sputnik 1 went into orbit and beeped."],
  "10-7": [1885, "Niels Bohr was born."],
  "11-2": [1815, "George Boole was born. True and false have been his ever since."],
  "11-15": [1971, "Intel announced the 4004, a whole processor on one chip."],
  "11-30": [2022, "ChatGPT was released, and everyone started talking to computers."],
  "12-5": [1901, "Werner Heisenberg was born, at a definite time and, presumably, place."],
  "12-9": [1906, "Grace Hopper was born. Compilers, and the word “bug” in polite use, followed."],
  "12-10": [1815, "Ada Lovelace was born."],
  "12-15": [1965, "Gemini 6A and Gemini 7 flew a foot apart, the first rendezvous in orbit."],
  "12-16": [1947, "The first transistor amplified a signal at Bell Labs."],
  "12-25": [2021, "The James Webb Space Telescope was launched."],
  "12-26": [1791, "Charles Babbage was born."],
  "12-28": [1903, "John von Neumann was born."],
};
function visitorNo() {
  let n = "";
  try { n = localStorage.getItem("visitor-no") || ""; } catch { /* storage blocked: a number for this view only */ }
  if (!/^\d{6}$/.test(n)) {
    const buf = new Uint32Array(1); crypto.getRandomValues(buf);
    n = String(1 + (buf[0] % 999998)).padStart(6, "0");
    try { localStorage.setItem("visitor-no", n); } catch { /* fine */ }
  }
  return n;
}
/** Bar widths (1 to 3 units, alternating ink and gap) from the digits of `s`. */
function bars(s) {
  const out = [1, 1, 1];                                 // guard bars
  for (const d of s.replace(/\D/g, "")) { const v = Number(d); out.push(1 + (v % 3), 1 + ((v >> 1) % 3), 1 + ((v * 7) % 3), 1 + ((v + 1) % 2)); }
  out.push(1, 1, 1);
  return out;
}
function barGradient(widths, dir) {
  const total = widths.reduce((a, b) => a + b, 0), stops = [];
  let at = 0;
  widths.forEach((w, i) => {
    const c = i % 2 === 0 ? "var(--fg)" : "transparent", a = (at / total) * 100, b = ((at + w) / total) * 100;
    stops.push(`${c} ${a.toFixed(2)}% ${b.toFixed(2)}%`); at += w;
  });
  return `linear-gradient(${dir}, ${stops.join(", ")})`;
}
let ticketEl = null;
function ticketFacts() {
  const now = new Date(), pad = (v) => String(v).padStart(2, "0");
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const day = ALMANAC[`${now.getMonth() + 1}-${now.getDate()}`];
  const gallery = document.querySelector(".tl-nav [aria-current='page']")?.lastChild?.textContent?.trim()
    || (document.querySelector(".tl-name[aria-current='page']") ? "Home" : document.title.split("·")[0].trim());
  const house = document.querySelector(".tl-name")?.textContent.trim() || "The catalogue";
  const late = now.getHours() < 5 || now.getHours() >= 22;
  return { date, day, gallery, house, no: visitorNo(), valid: late ? "After hours. Mind the guard." : "Until closing. There is no closing." };
}
function ticketText(f) {
  const W = 46, line = (s = "") => `| ${s.padEnd(W)} |`, rule = `+${"-".repeat(W + 2)}+`;
  const wrap = (s) => { const out = []; let cur = ""; for (const w of s.split(" ")) { if ((cur + " " + w).trim().length > W) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); } if (cur) out.push(cur); return out; };
  const code = bars(f.no + f.date).map((w, i) => (i % 2 ? " " : "|").repeat(w)).join("").slice(0, W);
  return [
    rule, line(f.house.toUpperCase()), line("ADMIT ONE  ·  GENERAL ADMISSION"), line(),
    line(`Visitor   No. ${f.no}`), line(`Date      ${f.date}`), line(`Gallery   ${f.gallery}`), line(`Valid     ${f.valid}`),
    ...(f.day ? [line(), ...wrap(`On this day${f.day[0] ? `, ${f.day[0]}` : ""}: ${f.day[1]}`).map(line)] : []),
    line(), line(code), rule,
  ].join("\n");
}
function openTicket() {
  if (ticketEl?.open) { ticketEl.close(); return; }
  const f = ticketFacts(), widths = bars(f.no + f.date);
  ticketEl?.remove();
  const d = ticketEl = document.createElement("dialog");
  d.className = "egg-ticket";
  d.setAttribute("aria-labelledby", "egg-ticket-title");
  d.setAttribute("data-lenis-prevent", "");
  d.innerHTML = `
    <div class="tk">
      <div class="tk-main">
        <h2 id="egg-ticket-title">General <em>admission</em></h2>
        <p class="label">Admit one · ${esc(f.house)}</p>
        <dl>
          <div><dt>Visitor</dt><dd class="code">No. ${f.no}</dd></div>
          <div><dt>Date</dt><dd class="code">${f.date}</dd></div>
          <div><dt>Gallery</dt><dd>${esc(f.gallery)}</dd></div>
          <div><dt>Valid</dt><dd>${esc(f.valid)}</dd></div>
        </dl>
        ${f.day ? `<p class="tk-day"><span class="label">On this day${f.day[0] ? ` · <span class="code">${f.day[0]}</span>` : ""}</span>${esc(f.day[1])}</p>` : ""}
      </div>
      <div class="tk-stub" aria-hidden="true"><span class="tk-bars"></span><span class="code">${f.no}</span></div>
    </div>
    <div class="tk-keys">
      <button type="button" class="key key-gold" data-act="copy">Copy as text</button>
      <button type="button" class="key" data-act="close">Hand it back</button>
      <p>The number was made up on this device and is kept only here.</p>
    </div>`;
  const stub = d.querySelector(".tk-bars");
  stub.style.setProperty("--bars-x", barGradient(widths, "to right"));
  stub.style.setProperty("--bars-y", barGradient(widths, "to bottom"));
  d.addEventListener("click", async (e) => {
    if (e.target === d) { d.close(); return; }            // the backdrop
    const act = e.target instanceof Element ? e.target.closest("[data-act]")?.dataset.act : null;
    if (act === "close") d.close();
    if (act === "copy") {
      try { await navigator.clipboard.writeText(ticketText(f)); d.close(); toast("Ticket", "Copied. It is just as valid in plain text."); }
      catch { console.log(ticketText(f)); d.close(); toast("Ticket", "The clipboard said no, so the ticket is in the console instead."); }
    }
  });
  document.body.append(d);
  d.showModal();
}
if (params.has("ticket")) openTicket();

/* ---------------------------------------------------------------- reproduction */
document.addEventListener("copy", (e) => {
  if (inField(e.target) || (e.target instanceof Element && e.target.closest("dialog"))) return;
  const text = String(getSelection?.() || "");
  if (text.trim().length < 80 || session.get("egg-copied")) return;   // an address or a title is not a passage
  session.bump("egg-copied");
  toast("Reproduction", "Copied. Reproduction is permitted; a citation is the customary fee.");
});

/* ---------------------------------------------------------------- typed words */
const WORDS = { lights: toggleNight, torch: toggleNight, dig: openDig, qubit: openQubit, ticket: openTicket, decode };
const LONGEST = Math.max(...Object.keys(WORDS).map((w) => w.length));
let typed = "";
addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    // one thing at a time, the nearest first; a dialog closes itself
    if (labelEl?.classList.contains("show")) { hideLabel(); return; }
    if (document.querySelector("dialog[open]")) return;
    if (night.on && nightOff()) return;
    if (loan.open) loan.api?.close();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || inField(e.target)) { typed = ""; return; }
  if (!e.repeat && atBottom() && bottomSince && performance.now() - bottomSince > 500
    && (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "End" || (e.key === " " && !(e.target instanceof Element && e.target.closest("a, button, summary, [role='button']"))))) push();
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key.length !== 1 || !/[a-z0-9]/.test(key)) { if (key !== "Shift") typed = ""; return; }
  typed = (typed + key).slice(-LONGEST);
  for (const word of Object.keys(WORDS)) {
    if (!typed.endsWith(word)) continue;
    typed = "";
    WORDS[word]();
    break;
  }
}, true);

/* ---------------------------------------------------------------- staff entrance (the console) */
if (!("museum" in window)) {
  const staff = {
    lights: () => { toggleNight(); return night.on ? "Lights out." : "Lights on."; },
    guard: () => { nightOff("", true); nightOn(true); return "The guard is on the rounds. Move the pointer to send him off."; },
    dig: () => { openDig(); return "Mind the edge."; },
    qubit: () => { openQubit(); return "Signed out to you. Try not to look at it."; },
    ticket: () => { openTicket(); return `Visitor No. ${visitorNo()}.`; },
    decode: () => { decode(); return "Setting the headings again."; },
    ramp: RAMP,
  };
  staff.help = () => {
    console.table({
      "museum.lights()": "the lights, off and on (the page types it as: lights)",
      "museum.guard()": "send the guard round now, without waiting",
      "museum.dig()": "open the floor (dig)",
      "museum.qubit()": "one qubit, on loan (qubit)",
      "museum.ticket()": "your admission ticket (ticket)",
      "museum.decode()": "set the headings again (decode)",
      "museum.ramp": "the sixteen characters the plates are drawn with",
    });
    return "Also: hold a plate, hold the ASCII key, run in the galleries, keep going past the end, print a page.";
  };
  window.museum = Object.freeze(staff);
  console.log("%cStaff entrance: museum.help()", "font: 12px/1.25 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace; color: #8f897d;");
}
