/** Read values out of old or imported data without trusting their types. */

export type Raw = Record<string, unknown>;

export const asRecord = (value: unknown): Raw =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};

export const asString = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : fallback;

export const asNumber = (value: unknown, fallback = 0): number => {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) ? number : fallback;
};

export const asBoolean = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

export const asOneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** Only images already stored as data; a remote address would be fetched on load. */
export const asImage = (value: unknown): string | null =>
  typeof value === "string" && value.startsWith("data:image/") ? value : null;

export const asColor = (value: unknown, fallback: string): string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;

export const newId = (): string => crypto.randomUUID();
