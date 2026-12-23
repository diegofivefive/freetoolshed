/** Save a blob to the visitor's device. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking at once can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function downloadText(text: string, filename: string, type = "text/plain"): void {
  downloadBlob(new Blob([text], { type: `${type};charset=utf-8` }), filename);
}

/** Zip several files and download them together. Repeated names get a number. */
export async function downloadZip(
  files: { name: string; blob: Blob }[],
  zipName: string,
): Promise<void> {
  const { zip } = await import("fflate");
  const used = new Set<string>();
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const { name, blob } of files) {
    let unique = name;
    for (let n = 2; used.has(unique.toLowerCase()); n++) {
      const dot = name.lastIndexOf(".");
      unique = dot > 0 ? `${name.slice(0, dot)}-${n}${name.slice(dot)}` : `${name}-${n}`;
    }
    used.add(unique.toLowerCase());
    // Images, media and PDFs are already compressed, so store them as they are.
    entries[unique] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  const data = await new Promise<Uint8Array>((resolve, reject) => {
    zip(entries, (error, result) => (error ? reject(error) : resolve(result)));
  });
  downloadBlob(new Blob([data as Uint8Array<ArrayBuffer>], { type: "application/zip" }), zipName);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** "report.final.pdf" becomes "report.final". */
export function stripExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}
