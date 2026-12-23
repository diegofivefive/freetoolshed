/** Read a number the way people type it: "1,234.50", "1.234,50", "12,5", "$40". */
export function parseAmount(text: string): number | null {
  let value = text.replace(/[^\d.,\-]/g, "");
  if (!/\d/.test(value)) return null;
  const negative = value.startsWith("-");
  value = value.replace(/-/g, "");
  const comma = value.lastIndexOf(",");
  const dot = value.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    value = comma > dot ? value.replace(/\./g, "").replace(",", ".") : value.replace(/,/g, "");
  } else if (comma >= 0) {
    const parts = value.split(",");
    // One comma with other than three digits after it is a decimal comma.
    value = parts.length === 2 && parts[1].length !== 3 ? parts.join(".") : parts.join("");
  }
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) return null;
  return negative ? -number : number;
}
