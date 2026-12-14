/* Versions for the files in public/ that pages load by address.
   A file's version is a hash of its contents, so its address changes only when the file does:
   after a deploy a visitor never runs a new page with an old script, and unchanged files stay cached. */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PUBLIC = join(process.cwd(), "public");
const cache = new Map<string, string>();

/** `path` (relative to public/, e.g. "assets/shared.js") with its version: "assets/shared.js?v=1a2b3c4d". */
export function asset(path: string): string {
  let v = cache.get(path);
  if (v === undefined) {
    v = createHash("sha1").update(readFileSync(join(PUBLIC, path))).digest("hex").slice(0, 8);
    cache.set(path, v);
  }
  return `${path}?v=${v}`;
}

const source = (name: string) => readFileSync(join(PUBLIC, "assets", name), "utf8");
const IMPORT = /^import\s[^;]*?from\s+["']\.\/([\w.-]+\.js)["']/gm;
const imports = (name: string) => [...source(name).matchAll(IMPORT)].map((m) => m[1]);

/** The site's ES modules in public/assets (files with an import or export statement). */
export const siteModules: string[] = readdirSync(join(PUBLIC, "assets"))
  .filter((f) => f.endsWith(".js") && /^(import|export)\s/m.test(source(f)))
  .sort();

/** `entry` and every site module it imports, directly or through another (file names in public/assets). */
export function moduleChain(entry: string): string[] {
  const seen = new Set<string>();
  const walk = (name: string) => { if (seen.has(name)) return; seen.add(name); imports(name).forEach(walk); };
  walk(entry);
  return [...seen];
}

/** The import map: bare "three" and every site module resolve to their versioned address, so a module's
    own `import "./mech3d.js"` picks up the version without the version being written into the module. */
export function importMap(): string {
  const room = "vendor/three/addons/environments/RoomEnvironment.js";
  return JSON.stringify({
    imports: {
      three: `./${asset("vendor/three/three.module.min.js")}`,
      "three/addons/environments/RoomEnvironment.js": `./${asset(room)}`,
      "three/addons/": "./vendor/three/addons/",
      ...Object.fromEntries(siteModules.map((f) => [`./assets/${f}`, `./${asset(`assets/${f}`)}`])),
    },
  });
}

/** What a page with a 3D plate should fetch early: three.js, its room environment, and the plate's modules. */
export function platePreloads(entry: string): string[] {
  return [asset("vendor/three/three.module.min.js"), asset("vendor/three/addons/environments/RoomEnvironment.js"), ...moduleChain(entry).map((f) => asset(`assets/${f}`))];
}
