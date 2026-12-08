// Copies the built Orbit solar system simulator into public/embeds/.
//
// Orbit is built in its own project (three.js + esbuild, `npm run build` there),
// which inlines every texture and data table into one offline HTML file. Its
// source and raw data stay in that project; only the finished page is copied
// here. A noindex tag and a canonical link to its page are added after the
// viewport meta, as scripts/build-sims.mjs does for the other simulators.
//
// Usage: node scripts/import-orbit.mjs [path to Orbit2/orbit.html]
//   default: ~/Desktop/Fable Orbit/Orbit2/orbit.html

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SLUG = "orbit-solar-system";
const SITE = "https://freetoolshed.com";
const src = process.argv[2] ?? join(homedir(), "Desktop/Fable Orbit/Orbit2/orbit.html");

if (!existsSync(src)) throw new Error(`Orbit build not found at ${src}; run "npm run build" in Orbit2 first`);
let html = readFileSync(src, "utf8");

const viewport = /<meta name="viewport"[^>]*>\n?/;
if (!viewport.test(html)) throw new Error("orbit.html has no <meta name=\"viewport\"> tag");
if (html.includes('name="robots"')) throw new Error("orbit.html already has a robots tag");
const tags =
  `<meta name="robots" content="noindex">\n` +
  `<link rel="canonical" href="${SITE}/simulators/${SLUG}">\n`;
html = html.replace(viewport, (m) => (m.endsWith("\n") ? m : m + "\n") + tags);

// Cloudflare serves static files up to 25 MiB.
const mib = Buffer.byteLength(html) / 1024 / 1024;
if (mib > 24) throw new Error(`orbit.html is ${mib.toFixed(1)} MiB, too close to Cloudflare's 25 MiB file limit`);

const out = join(root, "public/embeds", `${SLUG}.html`);
writeFileSync(out, html);
console.log(`copied ${src}\n    -> public/embeds/${SLUG}.html (${mib.toFixed(1)} MiB)`);
