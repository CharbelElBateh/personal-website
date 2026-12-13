---
name: Charbel Al Bateh
description: A research site laid out as a museum catalogue of fragments, where every page is one entry, a full-colour glyph-drawn natural-history specimen plate on true black beside a short bone-ink entry, then numbered rows.
colors:
  true-black: "#000000"
  ground-2: "#0b0b0a"
  bone: "#ece7db"
  bone-dim: "#b4aea1"
  bone-muted: "#8f897d"
  hairline: "rgba(236, 231, 219, 0.13)"
  hairline-strong: "rgba(236, 231, 219, 0.3)"
  lit-wash: "rgba(236, 231, 219, 0.04)"
typography:
  display:
    fontFamily: "Noto Serif Display, Georgia, serif"
    fontSize: "clamp(2.9rem, 4.6vw, 5rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Noto Serif Display, Georgia, serif"
    fontSize: "clamp(2.4rem, 3.7vw, 4.25rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Noto Serif Display, Georgia, serif"
    fontSize: "clamp(1.8rem, 2.6vw, 2.6rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  lede:
    fontFamily: "Noto Serif Display, Georgia, serif"
    fontSize: "clamp(1.4rem, 2vw, 2rem)"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  row-title:
    fontFamily: "Noto Serif Display, Georgia, serif"
    fontSize: "clamp(1.2rem, 1.6vw, 1.5rem)"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "\"ss01\", \"cv11\""
  label:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.14em"
  plate-label:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "0.12em"
  key:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.1em"
  code:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    letterSpacing: "0.1em"
    fontFeature: "\"tnum\""
rounded:
  none: "0px"
spacing:
  gutter: "clamp(20px, 3vw, 48px)"
  section: "clamp(96px, 11vw, 168px)"
  top-line: "64px"
  key-gap: "12px"
  row-pad: "24px"
components:
  key-primary:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.true-black}"
    typography: "{typography.key}"
    rounded: "{rounded.none}"
    padding: "0 20px"
    height: "44px"
  key-primary-hover:
    backgroundColor: "{colors.true-black}"
    textColor: "{colors.bone}"
  key-secondary:
    backgroundColor: "{colors.true-black}"
    textColor: "{colors.bone}"
    typography: "{typography.key}"
    rounded: "{rounded.none}"
    padding: "0 20px"
    height: "44px"
  key-ext:
    textColor: "{colors.bone}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "36px"
  nav-link:
    textColor: "{colors.bone-dim}"
    height: "44px"
  nav-link-current:
    textColor: "{colors.bone}"
  catalogue-row:
    textColor: "{colors.bone}"
    padding: "24px 0"
    height: "72px"
  catalogue-row-lit:
    backgroundColor: "{colors.lit-wash}"
  field-input:
    backgroundColor: "{colors.true-black}"
    textColor: "{colors.bone}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "12px 0"
    height: "48px"
  spec-label:
    textColor: "{colors.bone}"
    typography: "{typography.plate-label}"
    padding: "4px 6px"
  plate-sigil:
    textColor: "{colors.bone-dim}"
    size: "34px"
  tag:
    textColor: "{colors.bone-dim}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "6px 10px"
---

# Design System: Charbel Al Bateh

## Overview
**Creative North Star: "The Fragment Catalogue"**

The site is a museum catalogue of fragments. Each page is one entry: a large, quiet plate (a natural-history specimen modelled in 3D and rendered as ASCII glyphs in the specimen's own colours) holds seven of twelve columns at full viewport height, sticky while the entry beside it scrolls, with a caption beneath ("Plate <Greek code> · …"). The entry itself is a display-serif title, one statement, at most two keys and a few fact rows. Below the entry sit the page's numbered catalogue rows (Γ.01, Γ.02 …), ruled by hairlines.

The interface is monochrome by conviction and the specimens are not. Chrome is bone ink on true black, in three strengths, with hairlines of the same bone; whatever is current or primary is marked by brightness, fill and a rule, never by colour. Colour lives only inside the plates: lilies, a nautilus, a monarch, amethyst and coral, each glyph taking its cell's own saturated colour. The one ornament is a small thorned bracket (the cybersigil) on each corner of every plate. The world rejects both the dev-portfolio template and the previous instrument costume: no bezel, rail, readout, ordinal dial, gold or engraved Garamond.

Motion is quiet and one-off. The title rises line by line once, the plate grows itself in behind a band of scrambled glyphs that decode into the specimen, which then does one small natural thing (a bouquet blooms, a lily opens, a dandelion sheds seeds), and stars drift on the empty ground. Scrolled content is never hidden; it only drifts into place.

**Key Characteristics:**
- One plate and one entry per page, then numbered rows.
- Bone ink in three strengths on true black for the interface; full colour only inside the plates.
- Square corners, 1px bone hairlines, no shadows.
- Noto Serif Display for the voice, Inter for text and caps labels, JetBrains Mono only for codes, ids and dates.
- The glyph plate is the only image; it is a drawn specimen, not a photograph.

## Colors
A single warm bone ink at three strengths on true black, with bone hairlines as the only structure; the plates alone carry colour.

### Primary
- **Bone** (#ece7db): the ink. Headings, body emphasis, current nav item, primary key fill, focus outline, selection background, the 2px error rule.

### Neutral
- **Bone Dim** (#b4aea1, 9.5:1 on black): secondary prose, statements, row meta, nav links at rest, footer links.
- **Bone Muted** (#8f897d, 5.9:1 on black): labels, codes, dates, row indices, placeholders. It is the floor for small text; nothing smaller or dimmer carries meaning.
- **True Black** (#000000): the ground everywhere, including modals and the mobile menu. Text on a bone fill is true black.
- **Ground 2** (#0b0b0a): reserved second ground; rarely used.
- **Hairline** (rgba(236, 231, 219, 0.13)) and **Hairline Strong** (rgba(236, 231, 219, 0.3)): every rule, border and key outline. Strong rules open a list; plain rules separate its rows.
- **Lit Wash** (rgba(236, 231, 219, 0.04)): the faint fill on a row whose mechanism part is lit.

### Named Rules
**The No Hue Rule.** There is no accent hue in the interface; the plates are full colour. Primary, current and error states are expressed with brightness, a bone fill, an underline or a thicker rule. Legacy token names (`--accent`, `--gold`) and the `.key-gold` class resolve to bone; the names are history, not a hue. No specimen colour leaves the plate as a CSS colour.

**The Specimen Sets the Colour Rule.** With the shader's `uColour` uniform at 1 (the default, in `public/assets/mech3d.js`), each glyph takes its cell's own colour, saturated 1.35x, brightness from the tone, hot highlights easing toward bone. The colour comes from the specimen's vertex colours in `public/assets/specimen.js` (bloom palettes, stem and leaf greens). `uColour` 0 restores the bone ramp (shade ≈ #3d3c38, mid ≈ #a8a396, highlight ≈ bone). Specimen colours are plate material, never palette tokens.

## Typography
**Display Font:** Noto Serif Display (Georgia fallback), 400 and italic 400. The voice: names, entry titles, section titles, ledes, row titles, the closing line. Italic is the only emphasis inside it.
**Body Font:** Inter (system-ui fallback), 400 and 500, with `ss01` and `cv11`. Prose, and every word label, set in caps with wide tracking, like the keys.
**Mono Font:** JetBrains Mono, 400 and 500. Codes, ids, Greek plate codes, row indices, dates and the years line of a plate label only, with tabular figures.

### Hierarchy
- **Display** (400, clamp(2.9rem, 4.6vw, 5rem), 1, -0.025em): the home name only.
- **Headline** (400, clamp(2.4rem, 3.7vw, 4.25rem), 1, -0.025em, balanced): entry titles; lines rise in one at a time.
- **Title** (400, clamp(1.8rem, 2.6vw, 2.6rem), 1.05, -0.02em): section titles and modal titles. The next-page title runs to 3rem, the closing line to 3.4rem (clamp(1.9rem, 3.4vw, 3.4rem)) and the footer CTA to 3.6rem (clamp(2rem, 3.8vw, 3.6rem)).
- **Lede** (400, clamp(1.4rem, 2vw, 2rem), 1.3, max 32ch): the Now paragraph and modal ledes.
- **Row Title** (400, clamp(1.2rem, 1.6vw, 1.5rem), 1.2): catalogue row titles.
- **Body** (Inter 400, 17px, 1.6): prose; statements run clamp(1.05rem, 1.25vw, 1.2rem) at max 34ch in bone dim.
- **Label** (Inter 500, 0.6875rem, 0.14em, uppercase, bone muted): field labels, footer heads, modal subheads, tags.
- **Plate Label** (Inter 500, 0.6875rem, 1.15, 0.12em, uppercase, bone): labels pinned to specimen parts; a second line in mono at 0.06em, bone dim, carries dates or years.
- **Code** (JetBrains Mono 400, 0.6875rem, 0.1em, uppercase, tabular): plate codes, nav codes, row indices, dates (dates at 0.75rem).

### Named Rules
**The Mono Is for Codes Rule.** Mono appears only where the content is a code, an id or a date. A word label is Inter caps, never mono.

## Layout
A 12-column grid with gutters of clamp(20px, 3vw, 48px). The top line is 64px, sticky, true black at 92% with a bottom hairline; it hides on scroll down. The entry fills `100svh` minus the top line: the plate spans columns 1 to 7, bleeds to the left edge, is sticky with a right hairline and a 52px caption bar; the entry text sits in columns 8 to 12, vertically centred. The entry text pads clamp(48px, 8vh, 96px) top and bottom; the statement sits clamp(26px, 3.4vh, 40px) under the title, keys clamp(36px, 5vh, 52px) below, facts clamp(48px, 7vh, 80px) below. Sections pad clamp(96px, 11vw, 168px); section heads sit clamp(36px, 4vw, 56px) above their content. Catalogue rows are a grid of index (7ch), title, meta (0.55fr), date (15ch) and a 20px chevron, gap clamp(14px, 2vw, 32px), at least 72px tall with 24px padding.

Breakpoints: at 1080px the nav and CV key fold into a disclosure menu; at 900px the entry stacks with the entry text first and the plate below (min(100vw, 560px) tall); at 760px rows collapse to index, title and chevron with meta and date beneath, and the footer drops to two columns; at 620px plate labels drop their dates line; at 600px plate sigils shrink to 24px, 10px from the corners; at 560px form rows go single.

## Elevation & Depth
Flat. There are no drop shadows; depth lives only in the plate, where each glyph casts a soft glow on the ground around it. The one text-shadow is the black halo behind plate labels (0 0 6px, 0 0 2px and 0 0 12px #000), there for legibility over glyphs, not for lift. Layering is by tone: the sticky top line and modal backdrop are true black at 92% and 84%. Modals are true black with a strong hairline border.

### Named Rules
**The Plate Holds the Depth Rule.** Only the glyph plate is dimensional. Interface surfaces stay flat and hairline-ruled.

**The Three-Quarter Bloom Rule.** Every bloom is seen at a three-quarter angle and has irregular petals (each turned, leaned and scaled a little differently by seed), so no bloom ever reads as a regular six-pointed figure.

## Shapes
Square everywhere (0px radius): keys, inputs, tags, modals, the next-page "go" box. Borders are 1px bone hairlines; fields are a single bottom rule. The mobile menu glyph is two 1px rules that close together when open. The only curved form in the chrome is the plate sigil: a 34px thorned bracket (two 1.2px edges, a curved stem, barbs leaning back toward the corner), drawn once and mirrored to each corner.

## Components
**Keys.** Square, cool and typographic. 44px tall, 0 20px padding, 1px strong hairline, Inter 500 0.75rem caps at 0.1em.
- Primary (`.key-gold`, bone filled): bone fill, true black text; hover empties to a bone outline with bone text.
- Secondary (`.key`): outline only; hover brightens the border to bone.
- External link key (`.ext`): 36px, 0 12px, 0.6875rem.
- Active scales to 0.98 over 120ms; disabled is 50% opacity with a progress cursor; focus is a 1px bone outline offset 3px.

**Navigation (top line).** Name in Noto Serif Display 1.25rem on the left; seven pages in words, each with a small mono code, in bone dim; CV key on the right. Current page: bone, and a full-width 1px rule drawn by `::after` under the whole link (code and word), 11px above the link's bottom; the same rule scales in from the left over 260ms on hover. Never `text-decoration`. Below 1080px a `details` disclosure opens a full-height black list of display-size links.

**Plate (signature).** The page's natural-history specimen, built from `public/assets/specimen.js` (procedural lilies with irregular petals, buds, stems, leaves; `fitTo` camera fit; `pinLabels`; `linkRows`) and drawn by `mech3d.js` as ASCII glyphs in full colour, with glyph glow, drifting stars, a loupe under the pointer, and a first-view grow-in where a band of scrambled glyphs decodes into the specimen. Subjects: home, a lily bouquet that blooms; work, a flowering branch with one bloom per role; papers, one stem per paper (open lily = preprint, bud = in preparation); projects, a sectioned nautilus with one chamber per project; about, a pinned monarch; curiosities, an amethyst cluster and a red coral; contact, a dandelion that sheds seeds as form fields pass; 404, a lily missing a petal; thanks, a lily that opens. Hovering a row lights its part (`linkRows`). Caption bar beneath: "Plate <Greek code>" in code style (bone dim), then the caption.

**Plate labels (`.spec-label`).** DOM labels pinned to specimen parts and re-projected every frame: Inter caps per Plate Label, bone, on a black halo, 4px 6px padding; an optional mono dates line in bone dim. Labels hang left, right or centred from their point and are clamped 10px inside the plate's width and 16px inside its height, so none is ever cut off. A label that links underlines in bone on hover.

**Plate sigils (`.plate-sigil`, `src/components/PlateSigils.astro`).** The cybersigil, kept small: one thorned bracket on each of the four corners of every plate, 14px in from the edges, bone dim, no glow, decorative (`aria-hidden`). It appears nowhere else.

**Catalogue rows.** Index (mono, muted), display-serif title, dim meta, mono date, chevron. Lists open with a strong hairline and separate rows with plain ones. Hover underlines the title in bone and nudges the chevron 4px right; a row tied to a lit mechanism part gets the lit wash and an underlined title.

**Fact rows.** Under the entry: a display-serif figure (1.5rem, lining figures) in a 7ch column and a dim description, 14px padding, ruled by hairlines.

**Inputs.** Transparent field on a single strong bottom rule, 48px, Inter 1.05rem; focus brightens the rule to bone. Error: the rule doubles to 2px bone and the message is written below in bone, prefixed "! " in mono. No hue.

**Modals.** True black, strong hairline, max 760px, rise 12px into place; 44px square close; Inter caps subheads; square-bullet lists; tags as square hairline chips.

**Next page and colophon.** A large display title with a 52px square "go" box that fills bone on hover; footer CTA at display size underlines on hover; four columns of caps-labelled links.

## Do's and Don'ts
### Do:
- **Do** give every page one plate across seven columns and one entry in the remaining columns, then numbered rows.
- **Do** mark the current or primary thing with bone brightness, a bone fill or a 1px rule (in the top line, the full-width `::after` rule under code and word).
- **Do** show every bloom at a three-quarter angle with irregular petals (each petal turned, leaned and scaled a little differently), so no bloom reads as a regular six-pointed figure.
- **Do** keep colour inside the plates, and keep plate labels clamped inside the plate.
- **Do** keep small text at bone muted (#8f897d) or brighter.
- **Do** set codes, ids and dates in JetBrains Mono, and word labels in Inter caps.
- **Do** keep corners square and structure in 1px bone hairlines.
- **Do** let scrolled content drift into place (24px on a view timeline) and stay visible without it; honour reduced motion.
- **Do** signal errors with a 2px bone rule and a worded message.

### Don't:
- **Don't** introduce an accent hue in the interface, gold included; specimen colours never become CSS colours.
- **Don't** show a bloom face-on or with six identical petals.
- **Don't** use the thorned sigil anywhere but the four corners of a plate, or give it a glow.
- **Don't** bring back the instrument costume: bezel, rail, readout, ordinal dial, Cormorant.
- **Don't** set word labels in mono, or put an eyebrow or kicker above a title.
- **Don't** add drop shadows, rounded corners or photographic imagery.
- **Don't** hide content until it scrolls into view.
- **Don't** colour errors; no red, rose or amber.
