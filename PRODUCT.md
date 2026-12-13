# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Charbel's personal research website. Primary visitors, all confirmed:

- **Academic peers**: researchers and potential collaborators. They read papers, check the research direction, and get in touch to collaborate.
- **Hiring / industry**: recruiters and hiring managers. They judge fit, download the CV, and make contact.
- **PhD / lab admissions**: committees and prospective advisors. They evaluate the research trajectory and its depth.

Casual readers of the curiosities/notes are welcome but are not a design target.

## Product Purpose

A credible and verifiable record of who Charbel is as a researcher: his work, publications, projects, and how to reach him. It succeeds when a peer, recruiter, or admissions reader can quickly understand his research identity, check it against real artifacts (papers, code, CV), and contact him.

## Positioning

**Decided (2026-12-13): applied LLM / retrieval / agents work.** The user chose this framing over the cross-stack AI-for-hardware/quantum one. Lead with it; hardware and quantum stay as supporting threads where the content already mentions them.

## Evidence on Hand

**Source of truth: `CV.pdf`** (in the repo; linked from About's "Download CV"). Content filled from it and now real:

- name spelling "Charbel Al Bateh"; email charbelelbateh@gmail.com; GitHub CharbelElBateh; LinkedIn charbel-al-bateh;
- education: BE Computer Engineering, Lebanese American University (2021 to present), minor in Mathematics;
- the full Work history in `content/work.yaml` (INMIND.AI, LAU, MERAKI, BMW Group, Invigo, Galactech.io);
- Publications: two arXiv preprints, with authors, year and abstract taken from the arXiv records (quantum state preparation, arXiv 2605.31006; MIRA-Math, arXiv 2607.07391), and two submissions in preparation (KV caching; PINNs for electronics);
- About bio, tools, "Currently", "Studying" and "Community" facts; the home "Recently" cards (one role, two papers); the home figures (2 arXiv preprints, 2 papers in preparation, 3 fields: AI, quantum, hardware).

**Still placeholder (the owner will decide):** every Project in `content/projects.yaml` (the Projects page only; no longer featured on home); the city (Beirut) and the undated availability line; Google Scholar (shown as "link coming", not linked); the reading list; the portrait (`portrait: null` in `content/about.yaml`); the "Look at this" page; the home and About voice paragraphs. Never invent facts to fill these.

## Product Principles

1. **Verifiable over impressive.** Every claim should be backed by a link to a paper, repository, or the CV. If evidence doesn't exist yet, leave the claim out rather than fake it.
2. **Research first.** Publications and research direction are the core content. Personality and curiosities are supporting texture.
3. **Fast paths per audience.** A recruiter reaches the CV and contact in one step, and an academic reaches papers and citations in one step.
4. **No dead ends.** Links, downloads, and forms must work, or be visibly marked as not yet available.

## Accessibility & Inclusion

No product-specific requirement has been established beyond baseline WCAG AA. The site uses Greek-letter section labels, so those need accessible text equivalents.
