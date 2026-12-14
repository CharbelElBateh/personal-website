/* Builds the earlier editions of the site into dist/editions/<slug>/.
   Each edition is a commit listed in src/data/editions.json. Run after `npm run build`:
     npm run build:editions
   For every edition: `git archive <commit>` into a temp folder (no worktrees, no refs touched),
   `npm ci`, `astro build` with BASE_PATH = <site base>/editions/<slug>/, then every page gets a
   noindex tag and a small "Earlier edition" bar that leads back to the current site.
   The site base comes from BASE_PATH (empty locally), as in astro.config.mjs.

   Kept fast: finished builds are cached in .cache/editions/ (an edition is a fixed commit, so
   its build only changes with the base path), and node_modules is installed once per distinct
   package-lock.json and handed from one edition to the next. */
import { spawn, execSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const cacheRoot = join(root, ".cache", "editions");
const { editions } = JSON.parse(readFileSync(join(root, "src/data/editions.json"), "utf8"));
const base = (process.env.BASE_PATH || "").replace(/\/+$/, ""); // "" or "/personal-website"
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const fresh = process.argv.includes("--fresh"); // ignore the cache

if (!existsSync(join(dist, "index.html"))) { console.error("No dist/index.html. Run `npm run build` first."); process.exit(1); }

const sha1 = (text) => createHash("sha1").update(text).digest("hex");
const run = (cmd, cwd, env = {}) => execSync(cmd, { cwd, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, ...env } });
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const secs = (t0) => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** `git archive <sha> | tar -x` into dir (tar runs in dir, so no drive-letter paths reach it). */
function extract(sha, dir) {
  return new Promise((resolve, reject) => {
    const archive = spawn("git", ["archive", "--format=tar", sha], { cwd: root, stdio: ["ignore", "pipe", "inherit"] });
    const tar = spawn("tar", ["-xf", "-"], { cwd: dir, stdio: ["pipe", "inherit", "inherit"] });
    archive.stdout.pipe(tar.stdin);
    archive.on("error", reject);
    tar.on("error", reject);
    let archiveCode = null;
    archive.on("close", (code) => { archiveCode = code; });
    tar.on("close", (code) => (code === 0 && archiveCode === 0 ? resolve() : reject(new Error(`git archive ${sha} | tar failed (${archiveCode}, ${code})`))));
  });
}

function htmlFiles(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) htmlFiles(join(dir, e.name), out);
    else if (e.name.endsWith(".html")) out.push(join(dir, e.name));
  }
  return out;
}

/** The bar carries its own styles: it must look the same on every edition's CSS. */
function bar(ed) {
  const ink = "color:#ece7db;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(236,231,219,.45)";
  return `<div id="edition-bar" role="note" style="all:initial;position:fixed;left:12px;bottom:12px;z-index:2147483647;box-sizing:border-box;max-width:calc(100vw - 24px);display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:9px 12px;background:rgba(0,0,0,.88);border:1px solid rgba(236,231,219,.3);color:#b4aea1;font:500 11px/1.35 ui-monospace,'JetBrains Mono','SF Mono',Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;cursor:auto">`
    + `<span style="all:unset">Earlier edition · ${esc(ed.name)} · ${esc(ed.date)}</span>`
    + `<span aria-hidden="true" style="all:unset">—</span>`
    + `<a href="${base}/" style="all:unset;cursor:pointer;${ink}">Return to the current site</a>`
    + `<button type="button" aria-label="Hide this note" onclick="this.parentNode.remove()" style="all:unset;cursor:pointer;padding:0 2px 0 6px;color:#8f897d;font-size:14px;line-height:1">×</button>`
    + `</div>`;
}

function stamp(dir, ed) {
  for (const file of htmlFiles(dir)) {
    let html = readFileSync(file, "utf8");
    html = html.replace(/<meta name="robots"[^>]*>/gi, "");
    html = html.replace(/<head([^>]*)>/i, `<head$1><meta name="robots" content="noindex">`);
    html = html.includes("</body>") ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, `${bar(ed)}</body>`) : html + bar(ed);
    writeFileSync(file, html);
  }
  // Only the live site answers for these; a 404 page in a sub-folder is never served.
  for (const f of ["robots.txt", "sitemap.xml", "404.html"]) rmSync(join(dir, f), { force: true });
}

const size = (dir) => readdirSync(dir, { withFileTypes: true, recursive: true })
  .reduce((n, e) => (e.isFile() ? n + statSync(join(e.parentPath, e.name)).size : n), 0);

const t0 = Date.now();
const todo = editions.filter((e) => !only.length || only.includes(e.slug));
const rootLock = existsSync(join(root, "package-lock.json")) ? sha1(readFileSync(join(root, "package-lock.json"))) : "";
let work = null;      // temp folder, made on the first cache miss
let modules = null;   // { lock, dir, linked }: the node_modules folder currently installed

for (const ed of todo) {
  const t1 = Date.now();
  let sha;
  try { sha = git("rev-parse", "--verify", "--quiet", `${ed.commit}^{commit}`); }
  catch { console.error(`Edition "${ed.slug}": commit ${ed.commit} is not in this clone (CI needs actions/checkout with fetch-depth: 0).`); process.exit(1); }
  const editionBase = `${base}/editions/${ed.slug}/`;
  const cached = join(cacheRoot, `${ed.slug}-${sha.slice(0, 10)}-${sha1(editionBase).slice(0, 8)}`);
  let how = "cached";

  if (fresh || !existsSync(join(cached, "index.html"))) {
    work ??= mkdtempSync(join(tmpdir(), "site-editions-"));
    const dir = join(work, ed.slug);
    mkdirSync(dir);
    await extract(sha, dir);

    const lock = sha1(readFileSync(join(dir, "package-lock.json")));
    const target = join(dir, "node_modules");
    if (modules?.lock === lock && !modules.linked) {
      renameSync(join(modules.dir, "node_modules"), target); // same lock file: hand the install over
      how = "built, node_modules reused";
    } else if (lock === rootLock && existsSync(join(root, "node_modules", "astro"))) {
      symlinkSync(join(root, "node_modules"), target, "junction"); // same lock as the checkout itself
      how = "built, node_modules shared with the checkout";
    } else {
      // --ignore-scripts: the repo's `prepare` script sets a git hooks path, which has no place here
      run("npm ci --no-audit --no-fund --ignore-scripts --prefer-offline", dir);
      how = "built, npm ci";
    }
    modules = { lock, dir, linked: lock === rootLock && how.includes("shared") };

    run("npm run build", dir, { BASE_PATH: editionBase, ASTRO_TELEMETRY_DISABLED: "1" });
    rmSync(cached, { recursive: true, force: true });
    mkdirSync(cacheRoot, { recursive: true });
    cpSync(join(dir, "dist"), cached, { recursive: true });
  }

  const out = join(dist, "editions", ed.slug);
  rmSync(out, { recursive: true, force: true });
  cpSync(cached, out, { recursive: true });
  stamp(out, ed);
  console.log(`edition ${ed.n} ${ed.slug.padEnd(11)} ${ed.commit}  ${(size(out) / 1048576).toFixed(2)} MB  ${secs(t1)}  (${how})`);
}

if (work) {
  // a junction to the checkout's node_modules is unlinked, never followed
  if (modules?.linked) { try { unlinkSync(join(modules.dir, "node_modules")); } catch { rmSync(join(modules.dir, "node_modules"), { force: true }); } }
  try { rmSync(work, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { console.warn(`left ${work} behind: ${e.message}`); }
}
console.log(`${todo.length} edition(s) in dist/editions/ (${secs(t0)}).`);
