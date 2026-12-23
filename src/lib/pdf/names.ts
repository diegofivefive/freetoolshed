/** A safe file name with the extension, from whatever was typed. */
export function outputName(typed: string, fallback: string, extension = "pdf"): string {
  const clean = Array.from(typed.replace(/[\\/:*?"<>|]/g, "-"))
    .filter((c) => c >= " ")
    .join("")
    .trim()
    .replace(new RegExp(`\\.${extension}$`, "i"), "")
    .replace(/^\.+/, "")
    .slice(0, 150)
    .trim();
  return `${clean || fallback}.${extension}`;
}

/** 7 of 120 becomes "007", so files sort in page order. */
export function padNumber(n: number, total: number): string {
  return String(n).padStart(String(total).length, "0");
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}
