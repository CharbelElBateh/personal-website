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

<!-- impeccable:design-map -->
Name: Charbel Al Bateh
Colors: primary: bone #ece7db; neutral: bone-dim #b4aea1; neutral: bone-muted #8f897d; neutral: true-black #000000; neutral: ground-2 #0b0b0a; neutral: hairline rgba(236, 231, 219, 0.13) (+2 more in the sidecar)
Fonts: Noto Serif Display (display, headline, title, lede, row-title); Inter (body, label, plate-label, key); JetBrains Mono (code)
Type sizes: display clamp(2.9rem, 4.6vw, 5rem), headline clamp(2.4rem, 3.7vw, 4.25rem), title clamp(1.8rem, 2.6vw, 2.6rem), lede clamp(1.4rem, 2vw, 2rem), row-title clamp(1.2rem, 1.6vw, 1.5rem) (+5 more in the frontmatter)
Spacing: gutter clamp(20px, 3vw, 48px), section clamp(96px, 11vw, 168px), top-line 64px, key-gap 12px, row-pad 24px
Radius: none 0px
North Star: "The Fragment Catalogue"
Rules:
- The No Hue Rule. There is no accent hue in the interface; the plates are full colour.
- The Specimen Sets the Colour Rule. With the shader's `uColour` uniform at 1 (the default, in `public/assets/mech3d.js`), each glyph takes its cell's own colour, saturated 1.35x, brightness from the tone, hot highlights easing toward bone.
- The Mono Is for Codes Rule. Mono appears only where the content is a code, an id or a date.
- The Plate Holds the Depth Rule. Only the glyph plate is dimensional.
- The Three-Quarter Bloom Rule. Every bloom is seen at a three-quarter angle and has irregular petals (each turned, leaned and scaled a little differently by seed), so no bloom ever reads as a regular six-pointed figure.
Don't:
- Don't introduce an accent hue in the interface, gold included; specimen colours never become CSS colours.
- Don't show a bloom face-on or with six identical petals.
- Don't use the thorned sigil anywhere but the four corners of a plate, or give it a glow.
- Don't bring back the instrument costume: bezel, rail, readout, ordinal dial, Cormorant.
- Don't set word labels in mono, or put an eyebrow or kicker above a title.
- Don't add drop shadows, rounded corners or photographic imagery.
- Don't hide content until it scrolls into view.
- Don't colour errors; no red, rose or amber.
Do:
- Do give every page one plate across seven columns and one entry in the remaining columns, then numbered rows.
- Do mark the current or primary thing with bone brightness, a bone fill or a 1px rule (in the top line, the full-width `::after` rule under code and word).
- (+7 more)
Components (10): Secondary (`.key`), Primary Key, Secondary Key, Top Line Navigation, Catalogue Row, Field, Tag, Plate Caption, Plate Label, Plate Sigil
Map: public/assets/mech3d.js
Map: public/assets/specimen.js
Map: src/components/PlateSigils.astro
Full: .impeccable/design-full.md (read a section when you need its detail)
