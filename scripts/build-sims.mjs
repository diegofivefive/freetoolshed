// Builds every standalone HTML simulator into public/embeds/.
//
// A simulator lives next to its tool page:
//   src/app/tools/<slug>/_sim/src/index.html   (plus the .js/.css files it links)
// and is built to:
//   public/embeds/<slug>.html
//
// Local <script src="..."> and <link rel="stylesheet" href="..."> tags are
// inlined, so the output is one self-contained file. A noindex tag and a
// canonical link to the tool page are added after the viewport meta, so search
// engines index the tool page rather than the bare embed.
//
// Usage: node scripts/build-sims.mjs [slug ...]   (no slugs = build all)

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const toolsDir = join(root, "src/app/tools");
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

function addSeoTags(html, slug) {
  const viewport = /<meta name="viewport"[^>]*>\n?/;
  if (!viewport.test(html)) throw new Error(`${slug}: index.html needs a <meta name="viewport"> tag`);
  const tags =
    `<meta name="robots" content="noindex">\n` +
    `<link rel="canonical" href="${SITE}/tools/${slug}">\n`;
  return html.replace(viewport, (m) => (m.endsWith("\n") ? m : m + "\n") + tags);
}

const wanted = process.argv.slice(2);
const slugs = readdirSync(toolsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(toolsDir, d.name, "_sim/src/index.html")))
  .map((d) => d.name)
  .filter((s) => wanted.length === 0 || wanted.includes(s));

for (const s of wanted) {
  if (!slugs.includes(s)) throw new Error(`No simulator found for "${s}"`);
}

for (const slug of slugs) {
  const srcDir = join(toolsDir, slug, "_sim/src");
  const html = addSeoTags(inline(readFileSync(join(srcDir, "index.html"), "utf8"), srcDir, slug), slug);
  writeFileSync(join(outDir, `${slug}.html`), html);
  console.log(`built public/embeds/${slug}.html (${Math.round(html.length / 1024)} KB)`);
}
if (slugs.length === 0) console.log("no simulators found");
