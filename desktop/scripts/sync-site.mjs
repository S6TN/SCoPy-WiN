// Copies the static site from the repo root into desktop/site so the
// packaged app can serve it from a local HTTP origin (the pages use
// absolute paths like /assets/style.css, which need a real origin).
import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.join(here, "..");
const repo = path.join(desktop, "..");
const dest = path.join(desktop, "site");

const INCLUDE = [
  "index.html",
  "favicon.svg",
  "robots.txt",
  "sitemap.xml",
  "assets",
  "fonts",
  "icons",
  "images",
  "sounds",
  "videos",
  "tools",
  "press",
  "privacy",
];

await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });

for (const item of INCLUDE) {
  const src = path.join(repo, item);
  if (!existsSync(src)) {
    console.warn(`sync-site: skipping missing entry "${item}"`);
    continue;
  }
  await cp(src, path.join(dest, item), { recursive: true });
}

console.log(`sync-site: wrote ${path.relative(repo, dest)}`);
