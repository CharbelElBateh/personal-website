/* ==========================================================================
   prefs — visitor preferences. Classic script, loaded early in <head>, so the
   state is on <html> before any plate starts.

   One preference so far: whether the 3D plates are drawn as ASCII glyphs (the
   default) or shown as the plain render underneath.

   API
     window.sitePrefs.glyphs            → boolean (true = glyphs). Assign to change it:
     window.sitePrefs.glyphs = false      stores it, updates <html> and every toggle, sends the event.
     window.sitePrefs.toggleGlyphs(origin?) → the new boolean. `origin` is an optional
                                          [clientX, clientY] the transition spreads from.
   Event (on window, only when the value changes)
     "glyphs:change", detail { on: boolean, origin: [clientX, clientY] | null }
   State on the page
     <html data-glyphs="on|off">
     any <button data-glyphs-toggle> is wired here: a click toggles, and its
     aria-pressed follows the state (pressed = glyphs on).
   Storage
     localStorage "glyphs" = "on" | "off" (absent = on)
   For checking
     ?glyphs=off or ?glyphs=on in the URL sets the state for that page view only
     (nothing is stored unless the visitor then uses the toggle).
   ========================================================================== */
(function () {
  "use strict";
  var KEY = "glyphs", root = document.documentElement, on = true;
  try { on = localStorage.getItem(KEY) !== "off"; } catch (e) { /* storage blocked: default */ }
  var forced = /[?&]glyphs=(on|off)\b/.exec(location.search);
  if (forced) on = forced[1] === "on";
  root.dataset.glyphs = on ? "on" : "off";

  function paint() {
    var keys = document.querySelectorAll("[data-glyphs-toggle]");
    for (var i = 0; i < keys.length; i++) keys[i].setAttribute("aria-pressed", on ? "true" : "false");
  }
  function set(value, origin) {
    value = !!value;
    if (value === on) return on;
    on = value;
    root.dataset.glyphs = on ? "on" : "off";
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* not stored; still applies to this page */ }
    paint();
    window.dispatchEvent(new CustomEvent("glyphs:change", { detail: { on: on, origin: origin || null } }));
    return on;
  }
  window.sitePrefs = {
    get glyphs() { return on; },
    set glyphs(value) { set(value, null); },
    toggleGlyphs: function (origin) { return set(!on, origin); },
  };

  document.addEventListener("click", function (e) {
    var key = e.target && e.target.closest && e.target.closest("[data-glyphs-toggle]");
    if (!key) return;
    // a keyboard "click" has no position: spread from the key itself
    var r = key.getBoundingClientRect();
    var at = e.detail > 0 ? [e.clientX, e.clientY] : [r.left + r.width / 2, r.top + r.height / 2];
    set(!on, at);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paint); else paint();
  // another tab changed it
  window.addEventListener("storage", function (e) { if (e.key === KEY && !forced) set(e.newValue !== "off", null); });
})();
