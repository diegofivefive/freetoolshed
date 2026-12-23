"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Text that is kept in this browser between visits. An empty value removes the
 * stored copy. `saved` is false when the browser refuses to store it.
 */
export function useDraft(key: string, initial = "") {
  const [value, setValue] = useState<string>(() => {
    try {
      return localStorage.getItem(key) ?? initial;
    } catch {
      return initial;
    }
  });
  const [saved, setSaved] = useState(true);
  const latest = useRef(value);
  const written = useRef(value);

  const write = useCallback(() => {
    if (latest.current === written.current) return;
    try {
      if (latest.current) localStorage.setItem(key, latest.current);
      else localStorage.removeItem(key);
      written.current = latest.current;
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [key]);

  useEffect(() => {
    latest.current = value;
    const timer = setTimeout(write, 400);
    return () => clearTimeout(timer);
  }, [value, write]);

  // Don't lose the last few keystrokes when the page closes.
  useEffect(() => {
    window.addEventListener("pagehide", write);
    return () => {
      window.removeEventListener("pagehide", write);
      write();
    };
  }, [write]);

  return { value, setValue, saved };
}
