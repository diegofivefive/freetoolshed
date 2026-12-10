// Builds every standalone HTML simulator into public/embeds/.
//
// A simulator lives next to its page, in the Simulators, Tools or Adventures section:
//   src/app/simulators/<slug>/_sim/src/index.html   (plus the .js/.css files it links)
//   src/app/tools/<slug>/_sim/src/index.html
//   src/app/adventures/<slug>/_sim/src/index.html
// and is built to:
//   public/embeds/<slug>.html
//
// Local <script src="..."> and <link rel="stylesheet" href="..."> tags are
// inlined, so the output is one self-contained file. A noindex tag and a
// canonical link to its page are added after the viewport meta, so search
// engines index the page rather than the bare embed.
//
// Usage: node scripts/build-sims.mjs [slug ...]   (no slugs = build all)

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SECTIONS = ["simulators", "tools", "adventures"];
const outDir = join(root, "public/embeds");
const SITE = "https://freetoolshed.com";

const isLocal = (p) => !/^(?:[a-z]+:)?\/\//i.test(p) && !p.startsWith("data:");

function inline(html, srcDir, slug) {
  const read = (p) => {
    const file = join(srcDir, p);
    if (!existsSync(file)) throw new Error(`${slug}: ${p} not found in ${srcDir}`);
    const text = readFileSync(file, "utf8");
    if (/<\/(script|style)/i.test(text)) {
      throw new Error(`${slug}: ${p} contains a closing </script> or </style> tag`);
    }
    return text;
  };
  html = html.replace(
    /<script\s+src="([^"]+)"\s*><\/script>/g,
    (tag, p) => (isLocal(p) ? `<script>\n${read(p)}</script>` : tag),
  );
  html = html.replace(
    /<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g,
    (tag, p) => (isLocal(p) ? `<style>\n${read(p)}</style>` : tag),
  );
  return html;
}

function addSeoTags(html, slug, section) {
  const viewport = /<meta name="viewport"[^>]*>\n?/;
  if (!viewport.test(html)) throw new Error(`${slug}: index.html needs a <meta name="viewport"> tag`);
  const tags =
    `<meta name="robots" content="noindex">\n` +
    `<link rel="canonical" href="${SITE}/${section}/${slug}">\n`;
  return html.replace(viewport, (m) => (m.endsWith("\n") ? m : m + "\n") + tags);
}

const wanted = process.argv.slice(2);
const found = [];
for (const section of SECTIONS) {
  const dir = join(root, "src/app", section);
  if (!existsSync(dir)) continue;
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (d.isDirectory() && existsSync(join(dir, d.name, "_sim/src/index.html"))) {
      if (found.some((f) => f.slug === d.name)) {
        throw new Error(`Two simulators use the slug "${d.name}"; embed file names must be unique`);
      }
      found.push({ slug: d.name, section, srcDir: join(dir, d.name, "_sim/src") });
    }
  }
}
const sims = found.filter((f) => wanted.length === 0 || wanted.includes(f.slug));

for (const s of wanted) {
  if (!sims.some((f) => f.slug === s)) throw new Error(`No simulator found for "${s}"`);
}

mkdirSync(outDir, { recursive: true });
for (const { slug, section, srcDir } of sims) {
  const html = addSeoTags(
    inline(readFileSync(join(srcDir, "index.html"), "utf8"), srcDir, slug),
    slug,
    section,
  );
  writeFileSync(join(outDir, `${slug}.html`), html);
  console.log(`built public/embeds/${slug}.html (${Math.round(html.length / 1024)} KB)`);
}
if (sims.length === 0) console.log("no simulators found");
