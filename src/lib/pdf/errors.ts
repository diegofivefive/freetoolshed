export type PdfErrorKind = "password" | "wrong-password" | "restricted" | "damaged" | "not-pdf";

/** A problem with a file, worded for the visitor. */
export class PdfError extends Error {
  constructor(
    readonly kind: PdfErrorKind,
    fileName: string,
  ) {
    super(MESSAGES[kind](fileName));
    this.name = "PdfError";
  }
}

const MESSAGES: Record<PdfErrorKind, (name: string) => string> = {
  password: (name) =>
    `${name} needs a password to open. Save a copy without the password in the app you normally open it with, then add that copy. PDF to Image can open it with the password.`,
  "wrong-password": (name) => `That password didn't open ${name}. Check it and try again.`,
  restricted: (name) =>
    `${name} opens without a password, but its owner has locked it against changes. Ask for an unlocked copy. PDF to Image can still save its pages as pictures.`,
  damaged: (name) =>
    `${name} is damaged or incomplete, so it can't be read. Try downloading it again, or open it in a PDF viewer and print it to a new PDF.`,
  "not-pdf": (name) => `${name} isn't a PDF, even if its name says so. Check that you picked the right file.`,
};

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof PdfError) return error.message;
  if (error instanceof RangeError || (error instanceof Error && /memory|allocation/i.test(error.message))) {
    return "The browser ran out of memory. Close other tabs, or try fewer or smaller files.";
  }
  return fallback;
}
