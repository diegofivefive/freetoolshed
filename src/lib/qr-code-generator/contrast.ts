export function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A warning when the colors may stop a phone from reading the code, or null. */
export function contrastWarning(foreground: string, background: string | null): string | null {
  const ratio = contrastRatio(foreground, background ?? "#ffffff");
  const shown = `${ratio.toFixed(1)} to 1`;
  if (ratio < 3) {
    return `The contrast is only ${shown}, so many phones won't read this code. Use a darker code or a lighter background.`;
  }
  if (background && luminance(foreground) > luminance(background)) {
    return "The code is lighter than its background. Some scanner apps can't read reversed codes, so a dark code on a light background is safer.";
  }
  if (ratio < 4.5) {
    return `The contrast is ${shown}. It may be hard to scan in poor light, so a darker code is safer.`;
  }
  if (!background) {
    return "Place this transparent code on a light, plain surface. It won't scan on a dark one.";
  }
  return null;
}
