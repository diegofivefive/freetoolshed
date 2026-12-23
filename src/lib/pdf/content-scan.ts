/** Finds how large each image is drawn by reading page content streams. */

export type Matrix = [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `m` applied first, then `base`. */
export function multiply(m: Matrix, base: Matrix): Matrix {
  return [
    m[0] * base[0] + m[1] * base[2],
    m[0] * base[1] + m[1] * base[3],
    m[2] * base[0] + m[3] * base[2],
    m[2] * base[1] + m[3] * base[3],
    m[4] * base[0] + m[5] * base[2] + base[4],
    m[4] * base[1] + m[5] * base[3] + base[5],
  ];
}

const isSpace = (c: number) => c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0;
const isDelimiter = (c: number) =>
  c === 0x28 || c === 0x29 || c === 0x3c || c === 0x3e || c === 0x5b || c === 0x5d || c === 0x7b || c === 0x7d || c === 0x2f || c === 0x25;

/** Calls `onDraw` with the resource name and matrix of every XObject drawn. */
export function scanContent(
  data: Uint8Array,
  onDraw: (name: string, matrix: Matrix) => void,
  initial: Matrix = IDENTITY,
): void {
  let ctm = initial;
  const stack: Matrix[] = [];
  let operands: number[] = [];
  let lastName = "";
  let i = 0;
  const end = data.length;

  while (i < end) {
    const c = data[i];
    if (isSpace(c)) {
      i++;
    } else if (c === 0x25) {
      while (i < end && data[i] !== 10 && data[i] !== 13) i++;
    } else if (c === 0x28) {
      let depth = 1;
      i++;
      while (i < end && depth > 0) {
        if (data[i] === 0x5c) i++;
        else if (data[i] === 0x28) depth++;
        else if (data[i] === 0x29) depth--;
        i++;
      }
    } else if (c === 0x3c && data[i + 1] !== 0x3c) {
      while (i < end && data[i] !== 0x3e) i++;
      i++;
    } else if (c === 0x2f) {
      const start = ++i;
      while (i < end && !isSpace(data[i]) && !isDelimiter(data[i])) i++;
      lastName = ascii(data, start, i).replace(/#([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    } else if (isDelimiter(c)) {
      i++;
    } else {
      const start = i;
      while (i < end && !isSpace(data[i]) && !isDelimiter(data[i])) i++;
      const word = ascii(data, start, i);
      if ((c >= 0x30 && c <= 0x39) || c === 0x2d || c === 0x2b || c === 0x2e) {
        operands.push(parseFloat(word) || 0);
        continue;
      }
      if (word === "q") stack.push(ctm);
      else if (word === "Q") ctm = stack.pop() ?? ctm;
      else if (word === "cm" && operands.length >= 6) ctm = multiply(operands.slice(-6) as Matrix, ctm);
      else if (word === "Do") onDraw(lastName, ctm);
      else if (word === "ID") i = endOfInlineImage(data, i);
      operands = [];
    }
  }
}

function ascii(data: Uint8Array, start: number, end: number): string {
  let text = "";
  for (let i = start; i < end; i++) text += String.fromCharCode(data[i]);
  return text;
}

/** Inline image data ends at "EI" with white space on both sides. */
function endOfInlineImage(data: Uint8Array, from: number): number {
  for (let i = from + 1; i + 2 <= data.length; i++) {
    if (
      data[i] === 0x45 &&
      data[i + 1] === 0x49 &&
      isSpace(data[i - 1]) &&
      (i + 2 >= data.length || isSpace(data[i + 2]))
    ) {
      return i + 2;
    }
  }
  return data.length;
}

/** Drawn width and height in points of a unit square under a matrix. */
export function drawnSize([a, b, c, d]: Matrix): { width: number; height: number } {
  return { width: Math.hypot(a, b), height: Math.hypot(c, d) };
}
