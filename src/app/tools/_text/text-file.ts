/** Read a file as text. Throws an Error with a message fit for the visitor. */
export async function readTextFile(file: File, maxMB = 5): Promise<string> {
  if (file.size > maxMB * 1024 * 1024) {
    throw new Error(`${file.name} is larger than ${maxMB} MB. Open a smaller file.`);
  }
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new Error(`${file.name} couldn't be read. Check that it still exists and try again.`);
  }
  return decodeTextBytes(bytes, file.name);
}

export function decodeTextBytes(bytes: Uint8Array, name: string): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes.subarray(0, 8192).includes(0)) {
    throw new Error(`${name} isn't a text file. Choose a plain text file such as .txt, .md or .csv.`);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older Windows files are rarely UTF-8.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
