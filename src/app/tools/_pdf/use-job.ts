"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/pdf/errors";

export type ReportProgress = (value: number | undefined, label: string) => void;

/** Runs one export at a time and keeps its progress and error for the screen. */
export function useJob<Result>() {
  const [progress, setProgress] = useState<{ value?: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const run = async (label: string, work: (report: ReportProgress) => Promise<Result>, fallback: string) => {
    setProgress({ label });
    setError(null);
    setResult(null);
    // Lets the progress bar paint before the heavy work starts.
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      setResult(await work((value, text) => setProgress({ value, label: text })));
    } catch (cause) {
      setError(errorMessage(cause, fallback));
    } finally {
      setProgress(null);
    }
  };

  /** Call when the input changes, so an old result isn't taken for a new one. */
  const reset = () => {
    setError(null);
    setResult(null);
  };

  return { busy: progress !== null, progress, error, result, run, reset };
}
