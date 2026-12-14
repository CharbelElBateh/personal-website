/* ==========================================================================
   eggs — the hidden doors. Loaded as a module on every page (Base.astro).
   Styles: src/styles/eggs.css. The list of earlier editions is printed by the
   footer as JSON (#editions-data, from src/data/editions.json); the editions
   themselves are built into editions/<slug>/ by scripts/build-editions.mjs.

   Ways in to the earlier editions
     · the Konami code, the word "editions", or #editions in the address → the drawer
     · each edition's own word, typed anywhere (see `word` in editions.json) → that edition
     · ?edition=<slug | word | number> → straight there
     · the "Ed. 6" mark in the footer → editions.html
     · the console greeting, and editions() typed in the console
   Smaller things
     · words: hello, claude, agent, attention, sudo, 42; "glyphs" / "ascii" flip the plates
     · tapping a plate over and over
     · the sky calendar and the after-hours line in the footer

   Rules: typed keys are ignored inside form fields and with Ctrl/Alt/Meta held;
   no single-letter shortcuts; no network requests; nothing flashes; toasts are a
   polite live region; motion is off under prefers-reduced-motion (eggs.css).
   ========================================================================== */

const dataEl = document.getElementById("editions-data");
let data = null;
try { data = dataEl ? JSON.parse(dataEl.textContent) : null; } catch { /* no list: the edition doors stay shut */ }
const editions = data?.editions ?? [];
const current = data?.current ?? { n: editions.length + 1, name: "" };

const edNo = (n) => `Ed. ${String(n).padStart(2, "0")}`;
// document.baseURI: pages sit at the site root, and the 404 page sets <base> to it
const urlOf = (ed) => new URL(`editions/${ed.slug}/index.html`, document.baseURI).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/* ---------------------------------------------------------------- ?edition=… */
const asked = new URLSearchParams(location.search).get("edition");
if (asked) {
  const q = asked.trim().toLowerCase();
  const hit = editions.find((e) => e.slug === q || e.word === q || String(e.n) === q || e.name.toLowerCase() === q);
  if (hit) location.replace(urlOf(hit));
}

/* ---------------------------------------------------------------- toast */
let toastEl = null, toastTimer = 0, pending = null; // pending: a jump that Escape can still call off

function toastRoot() {
  if (toastEl) return toastEl;
  toastEl = document.createElement("div");
  toastEl.className = "egg-toast";
  toastEl.setAttribute("role", "status");
  toastEl.setAttribute("aria-live", "polite");
  toastEl.setAttribute("aria-atomic", "true");
  document.body.append(toastEl);
  return toastEl;
}
// the live region is in the page before its first message, so screen readers announce that one too
if (document.body) toastRoot();

/** Show a toast. `lines` is a string or up to three strings (shown as steps). */
function toast(code, lines, { hint = "", ms = 4200 } = {}) {
  const el = toastRoot();
  const list = [].concat(lines);
  clearTimeout(toastTimer);
  el.classList.remove("show", "steps");
  el.innerHTML = `<span class="code">${esc(code)}</span><span class="msg">${list.map((l) => `<span>${esc(l)}</span>`).join("")}</span>${hint ? `<span class="hint">${esc(hint)}</span>` : ""}`;
  void el.offsetWidth; // restart the step animation when one toast replaces another
  el.classList.toggle("steps", list.length > 1);
  el.classList.add("show");
  toastTimer = setTimeout(() => el.classList.remove("show"), ms + (list.length - 1) * 650);
}
function hideToast() { clearTimeout(toastTimer); toastEl?.classList.remove("show"); }

function jump(ed) {
  cancelJump();
  toast(edNo(ed.n), `${ed.name}, ${ed.date}. Opening the old edition…`, { hint: "Esc to stay", ms: 2600 });
  pending = setTimeout(() => { pending = null; location.href = urlOf(ed); }, 1700);
}
function cancelJump() {
  if (pending === null) return false;
  clearTimeout(pending); pending = null; hideToast();
  return true;
}

/* ---------------------------------------------------------------- the editions drawer */
let drawer = null;

function buildDrawer() {
  const d = document.createElement("dialog");
  d.className = "egg-drawer";
  d.setAttribute("aria-labelledby", "egg-drawer-title");
  d.setAttribute("data-lenis-prevent", ""); // the page's smooth scroll leaves the drawer's own scrolling alone
  const rows = [...editions].reverse().map((e) => `
    <li><a href="${esc(urlOf(e))}">
      <span class="code">${edNo(e.n)}</span>
      <span class="name">${esc(e.name)}</span>
      <span class="desc">${esc(e.description)}</span>
      <span class="when">${esc(e.date)} · type <kbd>${esc(e.word)}</kbd></span>
    </a></li>`).join("");
  d.innerHTML = `
    <header>
      <div><p class="code">Deaccessioned · ${edNo(current.n)} is on view</p><h2 id="egg-drawer-title">Earlier <em>editions</em></h2></div>
      <button class="egg-close" type="button" aria-label="Close"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M1 1l12 12M13 1L1 13"/></svg></button>
    </header>
    <p class="egg-lede">You found the storage room. Every earlier design of this site is kept here, whole, and still runs.</p>
    <ol>${rows}</ol>
    <div class="egg-foot"><a class="key" href="${esc(new URL("editions.html", document.baseURI).href)}">The full record</a><p>Each edition answers to its word, typed anywhere on the site.</p></div>`;
  d.querySelector(".egg-close").addEventListener("click", () => d.close());
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // the backdrop
  d.addEventListener("close", () => {
    if (location.hash === "#editions") history.replaceState(null, "", location.pathname + location.search);
  });
  document.body.append(d);
  return d;
}

function openDrawer() {
  if (!editions.length) return;
  cancelJump(); hideToast();
  drawer ??= buildDrawer();
  if (!drawer.open) drawer.showModal();
}

if (location.hash === "#editions") openDrawer();
addEventListener("hashchange", () => { if (location.hash === "#editions") openDrawer(); });

/* ---------------------------------------------------------------- typed words and the Konami code */
const WORDS = {
  editions: openDrawer,
  hello: () => toast("Hello", "Hello to you too. The letterbox is on the Contact page."),
  claude: () => toast("Colophon", "Claude helped set these glyphs. The taste, and the blame, are Charbel's."),
  agent: () => toast("Agent", ["Thought: the visitor typed “agent”.", "Action: say hello.", "Observation: hello."], { ms: 4600 }),
  attention: () => toast("Vaswani et al., 2017", "Attention is all you need. You have mine."),
  sudo: () => toast("Denied", "Permission denied. This incident will be catalogued."),
  42: () => toast("42", "The answer. The question is still being computed."),
  glyphs: flipGlyphs,
  ascii: flipGlyphs,
};
for (const e of editions) if (e.word) WORDS[e.word] = () => jump(e);
const LONGEST = Math.max(...Object.keys(WORDS).map((w) => w.length));

function flipGlyphs() {
  const prefs = window.sitePrefs;
  if (!prefs || typeof prefs.toggleGlyphs !== "function") return;
  const on = prefs.toggleGlyphs([innerWidth / 2, innerHeight / 2]);
  toast("Plates", on ? "Glyphs on. The plates are typeset again." : "Glyphs off. This is what the glyphs were drawing.");
}

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
let konamiAt = 0, typed = "";

const inField = (t) => t instanceof Element && (t.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])") !== null);

addEventListener("keydown", (e) => {
  if (e.key === "Escape") { if (cancelJump()) e.stopPropagation(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || inField(e.target)) { konamiAt = 0; typed = ""; return; }

  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  konamiAt = key === KONAMI[konamiAt] ? konamiAt + 1 : key === KONAMI[0] ? 1 : 0;
  if (konamiAt === KONAMI.length) { konamiAt = 0; typed = ""; openDrawer(); return; }

  if (key.length !== 1 || !/[a-z0-9]/.test(key)) { if (key !== "Shift") typed = ""; return; }
  typed = (typed + key).slice(-LONGEST);
  for (const word of Object.keys(WORDS)) {
    if (!typed.endsWith(word)) continue;
    typed = "";
    WORDS[word]();
    break;
  }
}, true);

/* ---------------------------------------------------------------- tapping the glass */
let taps = 0, lastTap = 0, downAt = null;
addEventListener("pointerdown", (e) => { downAt = [e.clientX, e.clientY]; }, true);
addEventListener("click", (e) => {
  if (!(e.target instanceof Element) || !e.target.closest(".ihead-panel")) return;
  // a spin of the plate ends in a click too: only count taps that stayed put
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8) return;
  const now = performance.now();
  taps = now - lastTap < 600 ? taps + 1 : 1;
  lastTap = now;
  if (taps === 6) toast("Notice", "Please do not tap the glass.");
  if (taps === 12) {
    taps = 0;
    if (editions.length) { toast("Notice", "You tapped something loose."); setTimeout(openDrawer, 900); }
    else toast("Notice", "The glass holds. Well done, glass.");
  }
});

/* ---------------------------------------------------------------- the sky calendar, and after hours */
const SKY = { // month-day (local) → what is overhead tonight
  "1-3": "the Quadrantids peak tonight", "1-4": "the Quadrantids peak tonight",
  "3-14": "π day: 3.14159 26535 89793",
  "4-22": "the Lyrids peak tonight",
  "5-5": "the Eta Aquariids peak tonight", "5-6": "the Eta Aquariids peak tonight",
  "8-12": "the Perseids peak tonight", "8-13": "the Perseids peak tonight",
  "10-21": "the Orionids peak tonight",
  "11-17": "the Leonids peak tonight",
  "12-13": "the Geminids peak tonight", "12-14": "the Geminids peak tonight",
  "12-21": "the longest night of the northern year",
};
const today = new Date();
const sky = SKY[`${today.getMonth() + 1}-${today.getDate()}`];
const late = today.getHours() < 5;
const whisper = sky ? `Sky calendar: ${sky}${sky.includes("peak") ? ". Look up." : "."}`
  : late ? "After hours. The galleries are dark, the catalogue stays open." : "";
const footBase = document.querySelector(".site-footer .footer-base");
if (whisper && footBase) {
  const p = document.createElement("p");
  p.className = "egg-whisper";
  p.textContent = whisper;
  footBase.after(p);
}

/* ---------------------------------------------------------------- for whoever opens the console */
const mono = "font: 12px/1.25 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace;";
console.log(
  "%c" + [
    "           .   ·       ˙      .",
    "     ˙        .-~~~~~~-.         ·",
    "  ·       .-~   .--.    ~-.",
    "  ═══════(     (    )      )═══════",
    "      .   `-.   `--'   .-'     ˙",
    "   ˙         `-~~~~~~-'    .",
    "        ·         .          ·",
  ].join("\n") + `\n\n%cCharbel Al Bateh · ${edNo(current.n)}${current.name ? ` · ${current.name}` : ""}\n%c`
  + (editions.length
    ? `${editions.length} earlier editions of this site are in storage.\nRun editions() here, or try ↑ ↑ ↓ ↓ ← → ← → B A on the page.${sky ? `\nSky calendar: ${sky}.` : ""}`
    : "You read consoles. So do I."),
  `${mono} color: #ece7db;`,
  `${mono} color: #ece7db; font-weight: 600;`,
  `${mono} color: #8f897d;`,
);
if (editions.length && !("editions" in window)) {
  window.editions = () => {
    console.table(editions.map((e) => ({ edition: edNo(e.n), name: e.name, date: e.date, word: e.word, url: urlOf(e) })));
    openDrawer();
    return "The drawer is open on the page.";
  };
}
