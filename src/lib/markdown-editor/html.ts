/**
 * Styles for rendered Markdown. The preview maps the --md variables to the
 * site's theme; exported files use the values in EXPORT_CSS.
 */
export const MARKDOWN_CSS = `
.md-body { color: var(--md-text); font-size: 1rem; line-height: 1.65; overflow-wrap: break-word; }
.md-body > :first-child, .md-body > span[data-offset]:first-child + * { margin-top: 0; }
.md-body h1, .md-body h2, .md-body h3, .md-body h4, .md-body h5, .md-body h6 { margin: 1.6em 0 0.5em; font-weight: 650; line-height: 1.25; }
.md-body h1 { font-size: 2em; } .md-body h2 { font-size: 1.5em; } .md-body h3 { font-size: 1.22em; }
.md-body h4 { font-size: 1.05em; } .md-body h5, .md-body h6 { font-size: 1em; } .md-body h6 { color: var(--md-muted); }
.md-body p, .md-body ul, .md-body ol, .md-body blockquote, .md-body pre, .md-body table { margin: 0 0 1em; }
.md-body ul { list-style: disc; padding-left: 1.6em; } .md-body ol { list-style: decimal; padding-left: 1.6em; }
.md-body li { margin: 0.25em 0; } .md-body li > ul, .md-body li > ol { margin: 0.25em 0; }
.md-body li:has(> input[type="checkbox"]), .md-body li:has(> p > input[type="checkbox"]) { list-style: none; margin-left: -1.4em; }
.md-body input[type="checkbox"] { margin: 0 0.45em 0 0; vertical-align: -0.1em; }
.md-body a { color: var(--md-link); text-decoration: underline; text-underline-offset: 2px; }
.md-body blockquote { padding: 0.1em 0 0.1em 1em; border-left: 3px solid var(--md-border); color: var(--md-muted); }
.md-body blockquote > :last-child { margin-bottom: 0; }
.md-body code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.88em; background: var(--md-code); padding: 0.15em 0.35em; border-radius: 4px; }
.md-body pre { background: var(--md-code); padding: 0.9em 1em; border-radius: 8px; overflow-x: auto; line-height: 1.5; }
.md-body pre code { background: none; padding: 0; }
.md-body table { display: block; width: max-content; max-width: 100%; overflow-x: auto; border-collapse: collapse; }
.md-body th, .md-body td { border: 1px solid var(--md-border); padding: 0.4em 0.75em; text-align: left; }
.md-body th[align="center"], .md-body td[align="center"] { text-align: center; }
.md-body th[align="right"], .md-body td[align="right"] { text-align: right; }
.md-body th { font-weight: 650; background: var(--md-code); }
.md-body hr { border: 0; border-top: 1px solid var(--md-border); margin: 2em 0; }
.md-body img { max-width: 100%; height: auto; }
`.trim();

const EXPORT_CSS = `
:root { color-scheme: light; --md-text: #1c2333; --md-muted: #5b6478; --md-border: #d5d9e3; --md-code: #f2f4f8; --md-link: #2447c8; }
body { margin: 0; background: #fff; font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
.md-body { max-width: 46rem; margin: 0 auto; padding: 3rem 1.5rem; }
@page { margin: 2cm; }
@media print {
  .md-body { max-width: none; padding: 0; font-size: 11pt; }
  .md-body pre { white-space: pre-wrap; }
  .md-body table { display: table; width: auto; }
  .md-body h1, .md-body h2, .md-body h3, .md-body h4 { break-after: avoid; }
  .md-body pre, .md-body blockquote, .md-body tr, .md-body img { break-inside: avoid; }
  .md-body th, .md-body pre, .md-body code { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`.trim();

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A complete page that needs no other files. `body` must already be sanitized. */
export function standaloneHtml(title: string, body: string): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${EXPORT_CSS}
${MARKDOWN_CSS}
</style>
</head>
<body>
<main class="md-body">
${body.trim()}
</main>
</body>
</html>
`;
}
