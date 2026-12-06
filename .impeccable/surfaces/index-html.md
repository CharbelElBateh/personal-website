---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["about.html","work.html","publishings.html","projects.html","curiosities.html","contact.html"]
---

# Home (index.html) — and the site shell it sets

Scope: site-wide replacement world, home page first. Mode: Persuade (home), Read (inner pages).
Audience: academic peers, recruiters, admissions readers (PRODUCT.md). Action: reach Work/Publishings/CV/contact in one step.
Constraint: all content stays placeholder exactly as written; nothing invented.
User pin (2026-10-06): "grandiose", same vibe as lusion.co. Later pin: "closer to the old style but with all the features" -> the original black/gold Greek world returns; every lusion-style feature stays.

User pin (2026-12-05): a NEW ASCII scene, not a re-render of the relics: "Antikythera Engine" chosen. Cybersigilism "very little", but visible. Follow impeccable + design-laws + ascii-rest + emil animation skills.
User pin (2026-12-05, later): "the ascii art is ... very basic not 2D and not fitting the old theme" -> every mechanism is a lit three.js 3D model drawn through a GPU ASCII shader (public/assets/mech3d.js), lit like the old reliquary.
APPROVED COMP: .impeccable/mocks/redesign/a-instrument.html ("A · The Instrument"; user, 2026-12-05). b-fragments.html was the rejected alternative.

## Direction contract

THESIS: The first computer was Greek. The site is one instrument: a bezel with ruler scales, a rail whose scale is the pages (Greek ordinals), a readout strip, and on every page a working mechanism drawn in gold ASCII from a lit 3D model. Home opens on the Antikythera Engine, whose front dial is the navigation; scrolling the first section turns its crank. Refuses both the academic default and a re-skinned 3D scene.

ENGINE: 3D gear train (three.js, triangular teeth as on the fragments, 4-spoke main wheel, meshing at true tooth ratios) rendered through the ASCII pass: faces are a density ramp lit from the upper left (solid drawing), strong edges switch to directional glyphs, a loupe under the pointer shows the lit metal. A flat front dial ring with engraved ticks carries the page ordinals (Greek) as real links outside the wheels; the marble pointer rides the main arbor. Hover/focus a label: the train springs the pointer there (small back-swing = anticipation, <4% overshoot = follow-through, interruptible); its blurb discloses in the readout (progressive disclosure). Drag cranks it with inertia. Reduced motion: still frame, links work.
MECHANISMS (one per page, same pass, same 3/4 tilt): About = bronze inscription plate fragment; Work = arch of meshing wheels, one per role; Publications = calendar ring with a pointer per paper; Projects = 5-turn spiral back dial; Look = armillary sphere + Ptolemy's epicycle; Contact = typing crank and ratchet; 404 = wheel with a broken tooth that slips; Thanks = pinion drops in; footer = rack and pinion rolled by scroll.
LAWS: Fitts (>=44px targets: rail ordinals, keys, dial labels), Hick (7 destinations + 2 actions in the chrome; one gold primary per viewport), recognition over recall (ordinals always carry a word), goal-gradient (rail pointer and dial = where you are), Doherty (pointer responds next frame), Von Restorff (only the active ordinal is cream).
SIGILS: four thorned gold corners on the fixed bezel (strokes + small filled barbs leaning back to the corner, no glow) and one barbed thorn as the rail pointer. Nowhere else.

OWN-WORLD: True black page (#000, no tinted grounds), cream text (#e8e2d1), one gold (#c9a96e). Cormorant Garamond display with gold italic emphasis, Inter text, JetBrains Mono labels (>=11px). Square keys with gold corner ticks (no pills), 1px hairline panes, Greek ordinals. Objects: bronze/gold/marble mechanism parts only, always drawn as glyphs.

STORY: Visitor meets the name, the one-line role and the Engine; hovers or drags the dial (the pages); scrolls and the crank turns while the thesis line ("Teaching machines to hesitate before they speak.") passes; then Currently, the Recently ledger with its dial, and the closing inscription. Inner pages: title and sub left, their mechanism right, then the listing.

FIRST VIEWPORT: Fixed bezel; left rail (C·B mark, 7 ordinals, thorn pointer, MMXXVI); top readout (page, name, role, Download CV, Write a letter; on home the readout key is outline so the hero CTA is the only gold). Left pane: name at display size, statement, two keys, three figures. Right pane: the Engine. Phones (<900px): the rail becomes a bottom bar, panes stack, sigils 48px.

FORM: Fixed instrument shell + per-page 3D-ASCII mechanisms. seed: none (pinned) — the 2026-12-05 Antikythera pin and the user's pick of comp A replace the concept roll.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
