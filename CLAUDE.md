# CLAUDE.md — Free Tool Shed

## Project overview
**Free Tool Shed** (freetoolshed.com) is a hub of free browser tools that replace paid software. Separate brand from thefreefix.com. Tools are individually indexable. **The site has no ads, no tracking and no sign-up. Do not add ad slots, ad scripts or space reserved for ads.**

## Tech stack
- Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS v4
- shadcn/ui, `base-nova` style, on `@base-ui/react` primitives (NOT Radix)
- `next-themes` for light/dark
- Also: qrcode-generator, diff, marked, yaml (text tools)
- Work happens in the browser: Canvas, Web Audio, pdf-lib, pdfjs-dist, jsPDF, ffmpeg.wasm (from unpkg), tesseract.js (from jsdelivr), fflate for ZIP
- Hosting: static files only (`output: "export"` writes `out/`, `wrangler.jsonc` uploads it to Cloudflare). **A push to `main` goes live.** Don't add API routes, middleware, server actions or `next/image` optimization: server rendering went over Cloudflare's CPU limit and took pages down.
- Response headers are in `public/_headers`, redirects in `public/_redirects` (not in `next.config.ts`).
- Package manager: pnpm. Commit `pnpm-lock.yaml` with any dependency change.

## Routes
`/`, `/tools` (directory), `/tools/[slug]`, `/tools/media-toolkit/[slug]`, `/simulators`, `/adventures`, `/about`, `/contact`, `/privacy`, `/terms`.

## Design system: the shed
- **Color:** plaster grey surfaces, black for the header, footer and section names (`.on-black dark`), walnut as brand and primary (brass in dark mode), brass as a sparing accent, steel blue for success, data and the homepage band. Tokens are oklch variables in `src/app/globals.css`. **No green, teal, cobalt or violet in site UI**: the owner finds them AI-looking. Never hardcode colors in site UI (document templates and canvas output may).
- **Category tints:** `--cat-pdf`, `--cat-business`, `--cat-image`, `--cat-media`, `--cat-calculator`, `--cat-text`. `<ToolIcon icon category>` applies them.
- **Type:** Besley, a Clarendon like old tool catalogs (`font-heading`, automatic on h1/h2) for headings, Geist Sans for everything else, Geist Mono for code only.
- **Status colors:** errors pink-400/500/600 (never red or rose), success `text-success` (steel blue), caution amber. Prefer `<Notice tone>`.
- **Signature:** the section board (`app/_components/tool-sections`): section names and explanations on a black column, their tools beside them. It is the homepage and `/tools`. The owner dropped the illustrated tool wall; keep the title short and the tools visible on the first screen.
- Sentence case. No all-caps labels, no eyebrow text above headings, no gradients as decoration.
- Page width is `max-w-[108rem]` so tools can use wide monitors. Cap line length on text, not on workspaces.
- Layout is designed for 1024px and up, and must work at 390px with no sideways scrolling.
- Everything interactive needs a visible focus style and a label.

### Shared building blocks (use these before writing new ones)
| Component | Use |
|---|---|
| `shared/tool-page` `<ToolPage>` | The page every tool uses: header, tool, guide, summary, features, related tools |
| `shared/tool-content` `<ToolContent>`, `generateFaqJsonLd` | Steps, comparison, limits and FAQ from data |
| `shared/workspace` | `Workspace`, `WorkspaceBar`, `WorkspaceSplit`, `Field`, `Notice`, `ProgressBar`, `Stat` |
| `shared/file-upload` `<FileUpload>` | Drop area; explains skipped files; `paste`, `compact` |
| `shared/copy-button`, `shared/confirm-button` | Copy with feedback; ask before erasing work |
| `ui/slider`, `ui/switch`, `ui/segmented`, `ui/dialog` | Controls |
| `shared/document/`, `lib/document/` | Live PDF preview, saved drafts and form parts for invoice, pay stub and resume |
| `app/tools/_pdf`, `app/tools/_text` | Parts shared by the PDF tools and by the text tools |
| `lib/download` | `downloadBlob`, `downloadText`, `downloadZip`, `formatBytes`, `stripExtension` |

- Polymorphic buttons use `render`, not `asChild`: `<Button render={<Link href="/" />} nativeButton={false}>`.
- Base UI `<Select>` shows the raw value unless you pass `items` to `Select` or children to `SelectValue`. Always show the readable label.

## Code standards
- No `any`, no `console.log`. Named exports except Next.js pages. kebab-case files. `@/` imports.
- Server components by default; `"use client"` only where needed.
- `dynamic(..., { ssr: false })` must live in a `"use client"` loader file, not in a page.
- Pure logic goes in `src/lib/[tool]/` with vitest tests in `__tests__/`.
- pdf.js assets are self-hosted: `scripts/copy-pdfjs.mjs` fills the git-ignored `public/pdfjs` before `dev` and `build`.
- Load heavy libraries with `import()` at the moment they are needed.
- Revoke object URLs, stop media tracks and close bitmaps/workers on unmount.

## Adding a tool
1. Add an entry to `TOOLS` in `src/lib/tools.ts`. The homepage, /tools, search, related tools and sitemap all read it. Add its icon to `shared/tool-icon.tsx` if new.
2. Create the files:
```
src/app/tools/[slug]/
├── page.tsx                    → metadata, JSON-LD, <ToolPage>
└── _components/
    ├── [slug]-loader.tsx       → "use client" dynamic import, ssr: false
    ├── [slug].tsx              → the tool, including <ToolGuide sections>
    └── content.ts(x)           → steps, FAQs, features
src/lib/[slug]/                 → logic + __tests__
```
3. Page metadata comes from `generateToolMetadata`; include SoftwareApplication, FAQPage and HowTo JSON-LD.
4. The tool renders `<ToolGuide sections={...}>` (3 to 8 sections) in every return path. It shows below the tool.
5. Content must be true. Say what the tool can't do. Don't invent prices, ratings or benchmarks.
6. Run `pnpm build` (runs the simulator build, tests and Next build), then check the tool in light, dark and at 390px.

### What a good tool does here
- Works from the first screen: the drop area or the input is visible without scrolling.
- Shows a live result, keeps the visitor's draft where that helps, and never erases work without asking.
- Says what went wrong and what to do about it.
- Batch jobs offer one ZIP download.

## Simulators Section (`/simulators`)
Simulators are a separate section from Tools: interactive models of science and real events (e.g. Starmind night sky, the AI agent Hugging Face incident, a planned solar system simulator). They have **no paid-alternative framing**: no "Free X — alternative to Y" title, no "Replaces Y" badge, no paid-vs-free comparison table.

- **List:** `src/lib/simulators.ts` (`SIMULATORS`, type `Simulator` in `src/types`). It feeds the `/simulators` index, the homepage, site search and the sitemap. A `badge` (e.g. "Coming Soon") keeps an entry out of the sitemap.
- **SEO:** `generateSimulatorMetadata` / `generateSimulatorJsonLd` in `src/lib/seo.ts` (canonical `/simulators/[slug]`, `EducationalApplication`).
- **Layout:** `src/app/simulators/layout.tsx`, full width, no sidebar.
- **Page order:** breadcrumbs (Home › Simulators › Name), `<h1>` (plain name, no "Free"), one-line subtitle, `<ToolByline />`, simulator loader, feature cards, `<SeoContent />` (intro, features, how-to, sources, FAQ + FAQPage JSON-LD).

```
src/app/simulators/
├── layout.tsx
├── page.tsx                        → /simulators index (cards from SIMULATORS)
└── [sim-slug]/
    ├── page.tsx                    → simulator page (see order above)
    ├── _components/
    │   ├── [name].tsx              → <SimulatorEmbed slug="[sim-slug]" title="..." /> + <ToolGuide>
    │   ├── [name]-loader.tsx       → dynamic import, ssr: false
    │   └── seo-content.tsx
    └── _sim/                       → simulator source (private folder, not routed)
        ├── README.md               → what the files are, data sources
        ├── src/index.html          → entry page; must have <meta name="viewport">
        ├── src/*.js, src/*.css     → linked from index.html with <script src> / <link rel="stylesheet">
        ├── scripts/                → optional data-packing scripts
        └── raw-data/               → optional downloads (git-ignored)
```

Standalone HTML build:
- `pnpm build:sims` (also run by `pnpm build`) runs `scripts/build-sims.mjs`. It finds every `_sim/src/index.html` under `src/app/simulators/*` (and `src/app/tools/*`), inlines its local scripts and styles into `public/embeds/[slug].html`, and adds `noindex` + a canonical link to its page. Slugs must be unique across both sections. Commit the built file along with the source.
- `src/index.html` opens directly in a browser for development; the built embed is also a standalone file that runs offline.
- `<SimulatorEmbed>` (`src/components/shared/simulator-embed.tsx`) provides the frame plus Full screen and Open in new tab buttons.
- `/embeds/*` is allowed in same-origin iframes via `public/_headers`; everything else stays `X-Frame-Options: DENY`.
- `_sim/` is excluded from ESLint and Tailwind class scanning. Simulators must not load anything from the network. Exception, approved by Diego on 2026-12-26: nuclear-explosion reads map data for places beyond its 12 stored cities from Overture Maps and GHS-POP on Amazon S3, and the page says so.
- Moving or renaming a simulator: add permanent redirects in `public/_redirects` for the old page URL and the old `/embeds/` file.

Adding a simulator: add the `SIMULATORS` entry and the folder above. The sitemap, index, homepage and search pick it up automatically.


## Create Brief command
When the user says **"create brief"**, output a fenced markdown block another session can continue from: what was built, current status, files changed, decisions, dependencies, remaining work, and whether the build passes.
