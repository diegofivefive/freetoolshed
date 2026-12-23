let frame: HTMLIFrameElement | null = null;

/** Open the print dialog for a PDF. Falls back to a new tab where PDFs can't be embedded. */
export function printPdf(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
  if (!navigator.pdfViewerEnabled) {
    window.open(url, "_blank");
    return;
  }
  frame?.remove();
  const next = document.createElement("iframe");
  frame = next;
  next.title = "Print";
  next.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  next.onload = () => {
    try {
      next.contentWindow?.focus();
      next.contentWindow?.print();
    } catch {
      window.open(url, "_blank");
    }
  };
  next.src = url;
  document.body.appendChild(next);
}
