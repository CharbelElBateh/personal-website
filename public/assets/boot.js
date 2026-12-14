/* Home: mounts the black-hole plate (engine3d.js) on .engine[data-engine].
   The address of engine3d.js and of everything it imports comes from the page's import map,
   which gives each module its version (src/lib/build.ts). */
const host = document.querySelector(".engine[data-engine]");
if (host) {
  try {
    const { mountEngine } = await import("./engine3d.js");
    window.__engine = mountEngine(host);          // scroll.js tips the view through __engine.setCrank
  } catch (e) { console.warn("engine:", e); }
}
