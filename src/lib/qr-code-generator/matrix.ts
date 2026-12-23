import qrcode from "qrcode-generator";

export type ErrorLevel = "L" | "M" | "Q" | "H";

export interface QrMatrix {
  size: number;
  /** 1 to 40 */
  version: number;
  isDark: (row: number, col: number) => boolean;
}

const encoder = new TextEncoder();

export function utf8Length(text: string): number {
  return encoder.encode(text).length;
}

/** Returns null when the text doesn't fit in the largest code. */
export function createMatrix(text: string, level: ErrorLevel): QrMatrix | null {
  // The library's default cuts every character to one byte.
  qrcode.stringToBytes = (value) => Array.from(encoder.encode(value));
  const mode = /^\d+$/.test(text)
    ? "Numeric"
    : /^[0-9A-Z $%*+\-./:]+$/.test(text)
      ? "Alphanumeric"
      : "Byte";
  try {
    const code = qrcode(0, level);
    code.addData(text, mode);
    code.make();
    const size = code.getModuleCount();
    return { size, version: (size - 17) / 4, isDark: (row, col) => code.isDark(row, col) };
  } catch {
    // The library throws (a string) when the data is too long.
    return null;
  }
}
