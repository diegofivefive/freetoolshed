/**
 * Copies pdf.js's font tables and image decoders into public/pdfjs, so PDFs
 * that need them load them from this site. Run by `pnpm build` and `pnpm dev`.
 */
import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "public", "pdfjs");

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const folder of ["cmaps", "standard_fonts", "wasm"]) {
  cpSync(path.join(root, "node_modules", "pdfjs-dist", folder), path.join(target, folder), {
    recursive: true,
    dereference: true,
  });
}
