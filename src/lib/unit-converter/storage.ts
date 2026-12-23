import { z } from "zod";
import type { UnitPair } from "./types";
import { getUnit } from "./categories";

const KEY = "freetoolshed-unit-converter";
export const MAX_FAVORITES = 24;
export const MAX_RECENTS = 8;

const pair = z
  .object({ from: z.string(), to: z.string() })
  .refine(({ from, to }) => {
    const a = getUnit(from);
    const b = getUnit(to);
    return a !== undefined && b !== undefined && a.category === b.category;
  });

const list = z.array(z.unknown()).transform((items) =>
  items.flatMap((item) => {
    const parsed = pair.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  }),
);

const schema = z.object({
  current: pair.optional().catch(undefined),
  favorites: list.catch([]),
  recents: list.catch([]),
  precision: z
    .string()
    .regex(/^(auto|[sd]\d{1,2})$/)
    .catch("auto"),
});

export interface SavedState {
  current?: UnitPair;
  favorites: UnitPair[];
  recents: UnitPair[];
  precision: string;
}

/** Anything missing or unreadable falls back to a default. */
export function parseSavedState(raw: string | null): SavedState {
  let data: unknown = {};
  try {
    data = JSON.parse(raw ?? "{}");
  } catch {
    // Treat a damaged entry as empty.
  }
  const parsed = schema.safeParse(data);
  return parsed.success ? parsed.data : { favorites: [], recents: [], precision: "auto" };
}

export function loadSavedState(): SavedState {
  try {
    return parseSavedState(localStorage.getItem(KEY));
  } catch {
    return parseSavedState(null);
  }
}

export function saveState(state: SavedState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or turned off. The converter still works.
  }
}

export function samePair(a: UnitPair, b: UnitPair): boolean {
  return a.from === b.from && a.to === b.to;
}

export function addRecent(recents: UnitPair[], next: UnitPair): UnitPair[] {
  return [next, ...recents.filter((item) => !samePair(item, next))].slice(0, MAX_RECENTS);
}

export function toggleFavorite(favorites: UnitPair[], item: UnitPair): UnitPair[] {
  return favorites.some((favorite) => samePair(favorite, item))
    ? favorites.filter((favorite) => !samePair(favorite, item))
    : [...favorites, item].slice(-MAX_FAVORITES);
}
