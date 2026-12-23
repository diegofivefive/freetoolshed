"use client";

import { useEffect, useRef, useState } from "react";

export type SaveState = "saving" | "saved" | "failed";

/** Save shortly after each change, and at once when the page is left. */
export function useAutosave<T>(data: T, save: (data: T) => boolean): SaveState {
  const [last, setLast] = useState<{ data: T; ok: boolean } | null>(null);
  const pending = useRef<T | null>(null);

  useEffect(() => {
    pending.current = data;
    const timer = setTimeout(() => {
      pending.current = null;
      setLast({ data, ok: save(data) });
    }, 400);
    return () => clearTimeout(timer);
  }, [data, save]);

  useEffect(() => {
    const flush = () => {
      if (pending.current !== null) save(pending.current);
      pending.current = null;
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [save]);

  if (last?.data !== data) return "saving";
  return last.ok ? "saved" : "failed";
}
