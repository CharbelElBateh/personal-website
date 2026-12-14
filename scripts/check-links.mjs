/* Checks every link in the built site (dist/). Run after `npm run build`
   (and `npm run build:editions`, when the earlier editions are part of the build):
     npm run check:links              internal links, files and #anchors
     npm run check:links -- --external   also asks every outside site whether its link still works
   Covers the pages at the top of dist/ and each earlier edition in dist/editions/<slug>/. */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
if (!existsSync(dist)) { console.error("No dist/ folder. Run `npm run build` first."); process.exit(1); }
const external = process.argv.includes("--external");
// Builds for a GitHub Pages project site prefix root links with /<repo>/ (see astro.config.mjs).
const base = (process.env.BASE_PATH || "").replace(/\/+$/, "");

const htmlIn = (dir) => readdirSync(join(dist, dir)).filter((f) => f.endsWith(".html")).map((f) => posix.join(dir, f));
const editionsDir = join(dist, "editions");
const editionSlugs = existsSync(editionsDir) ? readdirSync(editionsDir).filter((d) => statSync(join(editionsDir, d)).isDirectory()) : [];
const pages = [...htmlIn("."), ...editionSlugs.flatMap((slug) => htmlIn(`editions/${slug}`))];
const html = Object.fromEntries(pages.map((p) => [p, readFileSync(join(dist, p), "utf8")]));
const ids = Object.fromEntries(pages.map((p) => [p, new Set([...html[p].matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));

const problems = [];
const notes = [];
const outside = new Map(); // url -> pages using it
const attr = /<(a|link|script|img|source|form)\b[^>]*?\s(href|src|action)="([^"]*)"/g;
let unbuilt = 0;

/** The file in dist/ a link on `page` points at: root links lose the base, the rest resolve from the page's folder. */
function resolve(page, path) {
  if (path === "") return page;
  let target;
  if (path.startsWith("/")) {
    if (base && (path === base || path.startsWith(`${base}/`))) path = path.slice(base.length);
    target = posix.normalize(path.replace(/^\/+/, "") || ".");
  } else {
    // the 404 page carries <base href="<site root>">: its links resolve from the root
    const rooted = /<base\s[^>]*href=/i.test(html[page]);
    target = posix.normalize(posix.join(rooted ? "." : posix.dirname(page), path));
  }
  if (target === "." || path.endsWith("/")) target = posix.join(target, "index.html");
  return target;
}

for (const page of pages) {
  for (const [, tag, , raw] of html[page].matchAll(attr)) {
    const url = raw.replace(/&amp;/g, "&");
    if (!url) { problems.push(`${page}: empty ${tag} link`); continue; }
    if (/^(mailto:|tel:|data:|javascript:)/.test(url)) continue;
    if (/^https?:\/\//.test(url)) { if (!outside.has(url)) outside.set(url, new Set()); outside.get(url).add(page); continue; }
    const [pathAndQuery, hash] = url.split("#");
    const target = resolve(page, pathAndQuery.split("?")[0]);
    if (target.startsWith("..")) { problems.push(`${page}: ${tag} → ${url} (points outside the site)`); continue; }
    // `npm run build` alone leaves the earlier editions out: their links are counted, not failed
    if (!editionSlugs.length && target.startsWith("editions/")) { unbuilt++; continue; }
    if (!existsSync(join(dist, target))) { problems.push(`${page}: ${tag} → ${url} (no such file)`); continue; }
    if (hash && target.endsWith(".html") && !(ids[target] ?? new Set([...readFileSync(join(dist, target), "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))).has(hash)) problems.push(`${page}: ${url} (no element with id "${hash}")`);
  }
}

if (external) {
  const check = async (url) => {
    for (const method of ["HEAD", "GET"]) {
      try {
        const r = await fetch(url, { method, redirect: "follow", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0 link-check" } });
        if (r.ok) return null;
        if (method === "GET") return r.status;
      } catch (e) {
        if (method === "GET") return e.name === "TimeoutError" ? "timeout" : e.message;
      }
    }
  };
  const results = await Promise.all([...outside.keys()].map(async (u) => [u, await check(u)]));
  for (const [u, status] of results) {
    if (status === null) continue;
    // LinkedIn answers bots with 999 even when the page exists: worth a look, not a failure
    if (status === 999) { notes.push(`${u} can't be checked automatically (LinkedIn blocks bots); open it by hand once`); continue; }
    problems.push(`external ${u} → ${status}  [on ${[...outside.get(u)].join(", ")}]`);
  }
}

const inEditions = pages.filter((p) => p.startsWith("editions/")).length;
console.log(`Checked ${pages.length} pages${inEditions ? ` (${inEditions} of them in ${editionSlugs.length} earlier editions)` : ""}${external ? ` and ${outside.size} outside links` : ` (${outside.size} outside links skipped; add --external)`}.`);
if (unbuilt) notes.push(`${unbuilt} link(s) to earlier editions were not checked: dist/editions/ is not built (npm run build:editions)`);
if (notes.length) console.log(`\nNote:\n  ${notes.join("\n  ")}`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log("No broken links.");
