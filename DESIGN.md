---
name: Charbel Al Bateh
description: A research site built as one engraved instrument in black, cream and one gold, where every page runs a lit bronze mechanism drawn in ASCII glyphs.
colors:
  gold: "#c9a96e"
  gold-burnished: "#b3925a"
  gold-deep: "#5e4a2b"
  bronze: "#8c6a3c"
  iron: "#2a2419"
  cream: "#e8e2d1"
  cream-dim: "#9e9887"
  cream-muted: "#8c8676"
  true-black: "#000000"
  ledger-ink: "#0b0a08"
  hairline: "rgba(232, 226, 209, 0.12)"
  hairline-strong: "rgba(232, 226, 209, 0.26)"
  gold-wash: "rgba(201, 169, 110, 0.08)"
  error-rose: "#e7a98f"
typography:
  display:
    fontFamily: "Cormorant Garamond, EB Garamond, Georgia, serif"
    fontSize: "clamp(3.6rem, 7.4vw, 8.6rem)"
    fontWeight: 400
    lineHeight: 0.86
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Cormorant Garamond, EB Garamond, Georgia, serif"
    fontSize: "clamp(3rem, 5.4vw, 6.4rem)"
    fontWeight: 400
    lineHeight: 0.92
    letterSpacing: "-0.03em"
  inscription:
    fontFamily: "Cormorant Garamond, EB Garamond, Georgia, serif"
    fontSize: "clamp(2.2rem, 5.4vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Cormorant Garamond, EB Garamond, Georgia, serif"
    fontSize: "clamp(1.5rem, 2.4vw, 2.4rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.012em"
  statement:
    fontFamily: "Cormorant Garamond, EB Garamond, Georgia, serif"
    fontSize: "clamp(1.15rem, 1.5vw, 1.5rem)"
    fontWeight: 400
    lineHeight: 1.32
  ordinal:
    fontFamily: "Cormorant Garamond, EB Garamond, Georgia, serif"
    fontSize: "1.4rem"
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.7rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.16em"
  label-key:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.7rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.18em"
  label-min:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.16em"
rounded:
  square: "0px"
spacing:
  inset: "14px"
  rail: "104px"
  readout: "52px"
  key-height: "40px"
  target-min: "44px"
  pane-x: "clamp(24px, 3vw, 52px)"
  pane-y: "clamp(36px, 5vh, 64px)"
  inscription-y: "clamp(48px, 8vw, 120px)"
components:
  key:
    backgroundColor: "transparent"
    textColor: "{colors.cream}"
    typography: "{typography.label-key}"
    rounded: "{rounded.square}"
    height: "40px"
    padding: "0 18px"
  key-hover:
    backgroundColor: "{colors.gold-wash}"
  key-gold:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.true-black}"
    typography: "{typography.label-key}"
    rounded: "{rounded.square}"
    height: "40px"
    padding: "0 18px"
  key-gold-hover:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.true-black}"
  rail-ordinal:
    backgroundColor: "{colors.true-black}"
    textColor: "{colors.cream-dim}"
    typography: "{typography.label}"
    padding: "6px 8px"
    height: "44px"
  rail-ordinal-active:
    textColor: "{colors.cream}"
  readout:
    backgroundColor: "{colors.true-black}"
    textColor: "{colors.cream-dim}"
    typography: "{typography.label}"
    height: "52px"
    padding: "0 28px"
  ledger-row-active:
    backgroundColor: "{colors.ledger-ink}"
    textColor: "{colors.cream}"
---

# Design System: Charbel Al Bateh

## Overview

**Creative North Star: "The Instrument"**

The first computer was Greek, and this site is built as one. Every page sits inside the same fixed, engraved instrument: a thin bezel with gold ruler scales along its top and right edges, four thorned gold sigils at its corners, a left rail where the pages are a dial scale of Greek ordinals with a thorn pointer, and a mono readout strip across the top. Under that shell each page opens in two panes: copy on the left, a working mechanism on the right. The mechanism is the page's identity: the Antikythera Engine on home, an inscription plate on About, an arch of role wheels on Work, a calendar ring on Publications, a spiral back dial on Projects, an armillary and epicycle on Look, a typing crank on Contact, a slipping wheel on 404, a pinion that drops in on Thanks, and a rack and pinion rolled by scroll in every footer.

Every mechanism is a lit three.js model (gold, bronze, dark iron and marble parts; warm key light from the upper left, gold rim, room reflections) drawn through one GPU ASCII pass: tone-mapped luminance picks a glyph from the ramp ` .:-=+*#%@`, strong edges switch to directional strokes `| / - \`, and the ink runs from deep burnished gold in shade through gold to cream in highlight. A loupe under the pointer shows the lit metal itself, ringed in gold. The result reads as engraving on black: solid, lit and mechanical, never flat ASCII art and never a raw 3D render. Each glyph casts a faint gold glow on the ground round it; sparse gold and cream stars (`.` `+` `*`) drift a cell at a time and twinkle on the empty ground. On first view each mechanism grows in (about 3 s): its parts swell, rise and turn into place from the bottom up, behind a glyph front that climbs the panel with a band of scrambled glyphs just ahead of it (a decode). Reduced motion skips it.

Density is low and deliberate: one gold primary per viewport, one lit (cream) entry per dial, scale or list, hairline rules instead of surfaces. The voice is Cormorant set large and tight with a gold italic phrase; the instrument speaks in small tracked JetBrains Mono. Motion is physical: springs with a small back-swing and under 4% overshoot, cranks with inertia, and still frames under reduced motion.

**Key Characteristics:**
- True black ground, cream text, one gold; no tinted grounds, no second accent.
- A fixed instrument shell (bezel, ruler scales, rail, readout) on every page.
- Two-pane page heads: copy left (5fr), mechanism right (7fr).
- Every object is a lit bronze/gold/marble 3D model drawn as gold glyphs.
- Square keys with gold corner ticks; 1px hairline panes; Greek ordinals as wayfinding.
- Spring motion that answers on the next frame and can be interrupted.
- Content is never invented: unconfirmed content stays a visible placeholder.

## Colors

Black, cream and one gold; the mechanisms add bronze and iron only as lit material, and only as glyph ink.

### Primary
- **Antikythera Gold** (`gold`): the only accent. Ordinals, ruler scales, sigils, the rail thorn, key corner ticks, the one filled primary key, captions, italic emphasis, dial and part labels, focus outlines, and the mid-tone of the glyph ink.
- **Burnished Gold** (`gold-burnished`): the darker gold step kept in the token set for pressed or secondary gold edges.
- **Shadow Gold** (`gold-deep`): the glyph ink in shade, the low end of the ASCII ink ramp. Shader only.

### Secondary
- **Bronze** (`bronze`) and **Dark Iron** (`iron`): 3D material colours for mechanism parts. They tint the glyph ink slightly (a 35% mix); they never appear as interface fills.

### Neutral
- **Bone Cream** (`cream`): primary text, the active ordinal or label, the marble pointer and dial ticks, glyph highlights, and the gold key's hover fill.
- **Cream Dim** (`cream-dim`): secondary text, readout facts, inactive rail words, subs and paragraphs.
- **Cream Muted** (`cream-muted`): tertiary text, dates, the rail's year, inactive meta.
- **True Black** (`true-black`): every ground, including the rail, readout and mechanism panels.
- **Ledger Ink** (`ledger-ink`): the one raised step, the band behind a hovered or lit ledger row.
- **Hairline** (`hairline`) and **Strong Hairline** (`hairline-strong`): the 1px rules that divide panes, figures, readout cells and rows, and the bezel ring itself.
- **Gold Wash** (`gold-wash`): the hover fill of an outline key.
- **Error Rose** (`error-rose`): form errors only (message and field ring).

### Named Rules
**The One Gold Rule.** Gold is the only chromatic colour in the interface. Bronze and iron exist only as 3D material inside the glyph pass.

**The True Black Rule.** Grounds are #000, never tinted or graded. Panes are separated by 1px cream hairlines, not by lighter surfaces.

**The Lit Word Rule.** In any scale, dial or list, inactive entries are gold (or dim cream) and exactly one entry, the current or hovered one, turns cream.

**The One Primary Rule.** One filled gold key per viewport. On home the readout's letter key drops to an outline key so the hero key is the only gold.

**The Error Exception.** Error Rose is the one sanctioned non-gold hue and appears only when a field is invalid.

## Typography

**Display Font:** Cormorant Garamond (with EB Garamond, Georgia)
**Body Font:** Inter (with system-ui)
**Label/Mono Font:** JetBrains Mono (with ui-monospace)

**Character:** a carved classical serif for everything that speaks, set large and tight with gold italic emphasis; a tracked uppercase mono for everything that measures, like the engraved legends on an instrument. Inter carries running text quietly between them. All three are self-hosted.

### Hierarchy
- **Display** (400, line-height 0.86, -0.035em): the name on home; the second word in gold italic.
- **Headline** (400, 0.92): inner page titles in the copy pane.
- **Inscription** (400, 0.98, max 18ch, balanced): engraved lines across the instrument between rules (the home thesis line; the closing line, right-aligned).
- **Title** (400, 1.04): ledger titles and readout values.
- **Statement** (400, 1.32, max 30ch): the one-line role under the name.
- **Ordinal** (italic 400): Greek ordinals on the rail, dials, ledger and listing rows (Α Β Γ Δ Ε Ζ Η; Ι ΙΙ ΙΙΙ ΙV in rows).
- **Body** (Inter 400, 17px, 16px under 560px, 1.55): paragraphs and subs, 34 to 60ch.
- **Label** (Mono 400, uppercase, tracked): readout, rail words, figure captions, mechanism keys, page captions.
- **Key label** (Mono 500, uppercase, tracked wider): key text.
- **Minimum label** (Mono, 0.6875rem): labels projected onto mechanisms; the floor for any mono text.

### Named Rules
**The Gold Italic Rule.** Emphasis in a Cormorant line is a gold italic `em`, one phrase per line. Bold is never the emphasis device in display type.

**The Speaks / Measures Rule.** Voice (name, titles, statements, inscriptions, ordinals) is Cormorant. Instrument (keys, readout, labels, dates, captions) is uppercase tracked JetBrains Mono.

**The Eleven Pixel Floor.** No mono text below 0.6875rem (11px), including labels projected onto mechanisms.

## Layout

The page is framed by a fixed shell. The body is padded by the inset plus the readout height on top and the inset plus the rail width on the left, so content never slides under the chrome. The rail runs the full height on the left: the C·B mark at top, seven ordinals (each a Greek letter over a mono word, at least 44px tall) centred on a vertical hairline, the thorn pointer riding its right edge, the year (MMXXVI) at the foot. The readout runs across the top: current page (gold ordinal + name), name and role as hairline-divided cells, then the two actions (Download CV, Write a letter) pinned right on every page.

Page heads are a two-pane grid (5fr copy | 7fr mechanism), at least one viewport tall, divided by hairlines. The copy pane holds the title and sub at the top and a mono caption (a gold "+" then the caption) or the figures row at the bottom. On home the head and the thesis inscription share the left column while the Engine panel stays sticky on the right across both, and scrolling through that section turns its crank. Below the head come inscription bands (rules above and below, gold "+" registration marks at the top corners), the Recently ledger beside its calendar dial, listings, and the footer with its rack and pinion.

Responsive: under 1100px the readout drops the role cell. Under 900px the rail becomes a 64px bottom bar of ordinals (words hidden), the ruler scales and the pointer are removed, panes stack (copy first, then the mechanism up to 112vw or 520px tall), the ledger dial moves above its rows, and the sigils shrink to 48px. Under 560px the readout keeps only the page and the letter key. Glyph cells are at least 6.5px wide on desktop and 4.4px under 600px.

### Named Rules
**The Instrument Frame Rule.** The bezel, scales, rail and readout are fixed and identical on every page. Pages change what is inside the frame, never the frame.

**The Two Pane Rule.** Every page head is copy on the left and its mechanism on the right (stacked on phones, copy first). The 404 and Thanks pages keep the pairing in a simpler grid: heading across, sub-line beside the mechanism, the way on beneath.

## Elevation & Depth

The interface is flat. Depth belongs to the mechanisms: real lighting on real geometry, translated into glyph density, so the only shading on the page is the shading of the metal. Surfaces are separated by 1px hairlines and one raised step (Ledger Ink), not by drop shadows. The bezel is itself an inset 1px strong-hairline ring.

### Shadow Vocabulary
- **Glyph halo** (`text-shadow: 0 0 4px #000, 0 0 10px #000, 0 0 18px #000`): on every label laid over a glyph field (dial, ledger and part labels) so text lifts off the texture. Small projected labels use the lighter `0 0 6px #000, 0 0 2px #000`.
- **Hairline ring** (`box-shadow: inset 0 0 0 1px rgba(232, 226, 209, 0.26)`): outline keys, the bezel and framed plates.

### Named Rules
**The Lit Metal Rule.** Shading lives in the mechanism's light, not in the interface. No drop shadows, glows or blurs on interface elements.

**The Halo Rule.** Any text placed over glyphs carries the black halo; legibility beats ornament.

## Shapes

Square everywhere: keys, panes, plates and panels have no radius. Corners are marked, not rounded. A key carries two 8px gold L-ticks at its top-left and bottom-right. The bezel carries four thorned sigils: a corner bracket and two curved stems set with small filled barbs leaning back toward the corner (84px on desktop, 48px on phones, no glow). The rail pointer is one barbed thorn. Ruler scales are 1px gold ticks every 12px with a longer tick every 60px. Inscriptions mark their corners with a mono gold "+". Mechanism geometry is triangular-toothed gears (as on the surviving fragments), spoked wheels and engraved dial rings.

### Named Rules
**The Square Key Rule.** No pills and no rounded corners on controls. A key is a square outline with gold corner ticks.

**The Thorns on the Frame Rule.** Thorned sigils appear on the four bezel corners and as the rail pointer, nowhere else.

## Components

### Buttons (Keys)
- **Shape:** square, 40px tall, gold corner ticks at top-left and bottom-right.
- **Outline key:** transparent with a strong-hairline inset ring and a cream mono label; hover fills Gold Wash.
- **Gold key:** solid gold, black label, cream corner ticks; hover turns the fill cream. One per viewport.
- **Press / focus:** press scales to 0.97; focus is a 2px gold outline offset 3px. Colour changes run 150ms ease-out.

### Navigation (Rail and Readout)
- **Rail:** a Greek ordinal (Cormorant italic, gold) over a mono word (cream dim). The current page turns both cream. The thorn pointer springs to the current ordinal and to the hovered or focused one (stiffness 260, damping ratio 0.78). Focus is a 2px gold outline, inset. On phones the rail is a bottom bar of ordinals only.
- **Readout:** mono uppercase cells divided by hairlines; the page cell is cream with a gold ordinal; the two keys sit at the right.

### Mechanism Panel (signature)
A host filled by one WebGL canvas drawn through the ASCII pass (glyph cells 2:1 tall, at least 6.5px wide; a loupe of about 20% of the panel's short side that follows the pointer with exponential smoothing). Each page builds its mechanism from the shared gear, material and lighting kit at the same 3/4 tilt. DOM labels are projected from 3D points onto it as real links or captions: mono gold, cream when lit, black halo, 44px hit areas for navigation labels. Without WebGL the panel falls back to a dark gold radial plate; under reduced motion it renders one still frame and every link still works.

### The Engine Dial (home, signature)
The Antikythera train (28/12/18/9 teeth, a 4-spoke main wheel, meshing at true ratios) behind a flat front dial ring with engraved ticks. The page ordinals sit outside the ring as real links; the marble pointer rides the main arbor. Hovering or focusing a label springs the pointer there (stiffness 38, damping ratio 0.8, a small back-swing first, under 4% overshoot, interruptible) and its blurb appears in the readout under the panel. Dragging cranks the train with inertia; scrolling through the home head turns it.

### Ledger (home)
Ruled rows (strong hairlines): an italic gold ordinal, a gold mono chip, a Cormorant title with a dim sub, and a mono date. Hover or the dial's pointer lights one row (Ledger Ink band, title slides 10px). Beside it a sticky calendar dial with projected italic labels follows the lit row on a spring (stiffness 42, damping ratio 0.82).

### Listing Rows
Work, Publications and Projects rows: italic gold ordinal, title, org, date and a chevron. Each is a button that opens the item's modal and deep-links by id. The hovered or focused row's ordinal turns cream; a wheel or station hovered on the mechanism marks its row with a 2px gold inset rule.

### Figures (home)
Three odometer figures in a hairline-divided row. Each numeral sits in a wheel window between two hairlines and rolls into place (1100ms, `cubic-bezier(0.16, 1, 0.3, 1)`); captions are mono. Under reduced motion they settle at once.

### Footer
A rack and pinion rolled by scroll above a large Cormorant call to action and four short link columns (Write, Elsewhere, Read, Wander). Links without an address read "link coming" rather than pointing nowhere.

## Do's and Don'ts

### Do:
- **Do** keep the ground true black and use 1px cream hairlines to divide panes, rows and figures.
- **Do** draw every object as a lit 3D model through the shared ASCII pass (ramp ` .:-=+*#%@`, edge strokes `| / - \`, ink deep gold to gold to cream).
- **Do** give every page a mechanism in the right pane at the shared 3/4 tilt.
- **Do** pair every Greek ordinal with a word (recognition over recall), and light exactly one entry cream.
- **Do** use square keys with gold corner ticks, and one gold key per viewport.
- **Do** put the black halo behind any text laid over glyphs, and keep mono text at 0.6875rem or larger.
- **Do** keep rail ordinals, keys and dial labels at 44px or larger, and focus outlines at 2px gold.
- **Do** move with springs (stiffness about 38 to 42, damping ratio about 0.8, a small back-swing, at most 4% overshoot) that can be interrupted, and answer the pointer on the next frame.
- **Do** render still frames and snap springs under reduced motion; links must still work.
- **Do** leave unconfirmed content as a visible placeholder; never invent facts.

### Don't:
- **Don't** use pills, rounded corners, frosted glass or drop shadows on interface elements.
- **Don't** tint the ground or add a second accent hue; bronze and iron stay inside the glyph pass.
- **Don't** place thorned sigils anywhere but the four bezel corners and the rail pointer, and never give them a glow.
- **Don't** show a raw 3D render outside the loupe, or flat hand-typed ASCII art in place of a lit model.
- **Don't** put a kicker or eyebrow label above a title; the rail and readout already name the page.
- **Don't** add destinations or actions to the chrome beyond the seven pages and the two actions.

## Open Items

- Every project in `content/projects.yaml` is still an owner placeholder; each carries `placeholder: true`, which shows a gold mono "Placeholder" tag on its row, in its dialog and in the dial readout. Remove the flag when real projects replace them.
- The home Engine centre is dense at about 5px glyph cells.
- The About inscription plate's thickness shows only as a thin band.
- `public/assets/instrument.css` still layers about 20 `!important` overrides over `site.css` (19 in that file); folding them in is pending.
- Retired old-site rules (intro, relic stage, dropdown menu, glass layer) remain in `site.css`, hidden rather than removed. The surfaces that still render (listing modal, contact letter and fields, About ledger card, chips, arrow buttons) are re-cut in `instrument.css` as black panes with hairlines, square corners and gold corner ticks.
