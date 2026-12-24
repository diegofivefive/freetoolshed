import { DAY_COUNT } from "./plan";

/**
 * The chosen starting day, shared by the page and the map in its frame. Both read and write
 * this key, and the browser tells each about the other's changes with a "storage" event.
 * The map's side is in _sim/src/app.js; keep the key and format the same.
 */
const KEY = "usa-48-loop-start";
const CHANGED = "usa-48-loop-start-changed";
let fallback = 1; // used when the browser blocks storage

function parse(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= DAY_COUNT ? n : 1;
}

export function readStart(): number {
  try {
    return parse(window.localStorage.getItem(KEY));
  } catch {
    return fallback;
  }
}

export function writeStart(day: number): void {
  fallback = day;
  try {
    window.localStorage.setItem(KEY, String(day));
  } catch {
    // Storage is blocked: the choice still applies on this page.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function subscribeStart(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(CHANGED, listener);
  };
}
