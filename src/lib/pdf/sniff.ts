/** The header may follow some junk, but has to be in the first kilobyte. */
export function looksLikePdf(data: Uint8Array): boolean {
  const limit = Math.min(data.length - 4, 1024);
  for (let i = 0; i < limit; i++) {
    if (data[i] === 0x25 && data[i + 1] === 0x50 && data[i + 2] === 0x44 && data[i + 3] === 0x46) return true;
  }
  return false;
}
