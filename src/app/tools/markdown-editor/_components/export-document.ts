import DOMPurify from "dompurify";
import { standaloneHtml } from "@/lib/markdown-editor/html";
import { renderDocument, renderPreview } from "@/lib/markdown-editor/render";

// Own instance, so the link rule below doesn't affect other tools.
const purifier = DOMPurify(window);
purifier.addHook("afterSanitizeAttributes", (node) => {
  const href = node.getAttribute("href");
  if (node.tagName === "A" && href && !href.startsWith("#")) {
    node.setAttribute("rel", "noopener noreferrer");
    node.setAttribute("target", "_blank");
  }
});

const RULES = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ["style", "form", "button", "textarea", "select", "dialog"],
  ADD_ATTR: ["target"],
};

export function previewHtml(source: string): string {
  return purifier.sanitize(renderPreview(source), RULES);
}

export function documentHtml(title: string, source: string): string {
  return standaloneHtml(title, purifier.sanitize(renderDocument(source), RULES));
}

/** Open the print window for the document alone. The text in the PDF stays selectable. */
export async function printDocument(title: string, source: string): Promise<void> {
  const frame = document.createElement("iframe");
  frame.title = "Document to print";
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  // No scripts can run in it; same-origin access is what lets this page call print().
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  const loaded = new Promise<void>((resolve) => {
    // Also waits for the document's images. Don't wait for a slow one forever.
    frame.onload = () => resolve();
    setTimeout(resolve, 8000);
  });
  frame.srcdoc = documentHtml(title, source);
  document.body.appendChild(frame);
  await loaded;
  const view = frame.contentWindow;
  if (!view) {
    frame.remove();
    throw new Error("The print window couldn't be opened. Export HTML and print that page instead.");
  }
  // Browsers suggest the page title as the file name.
  const pageTitle = document.title;
  document.title = title;
  const restore = () => {
    document.title = pageTitle;
    setTimeout(() => frame.remove(), 1000);
  };
  view.addEventListener("afterprint", restore, { once: true });
  view.focus();
  view.print();
  // Safari doesn't always report afterprint for frames.
  setTimeout(() => {
    if (document.title === title) document.title = pageTitle;
  }, 60_000);
}
