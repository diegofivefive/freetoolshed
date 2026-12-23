"use client";

import { useEffect, useRef, useState } from "react";
import { errorMessage, PdfError } from "@/lib/pdf/errors";
import type { PdfView } from "@/lib/pdf/view";

interface OpenProblem {
  message: string;
  /** Set when the file could be opened with a password. */
  needsPassword?: File;
}

/** One open PDF at a time, closed again when it is replaced or the page goes away. */
export function usePdf({ edit }: { edit: boolean }) {
  const [view, setView] = useState<PdfView | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [problem, setProblem] = useState<OpenProblem | null>(null);
  const current = useRef<PdfView | null>(null);
  const request = useRef(0);

  useEffect(
    () => () => {
      request.current++;
      current.current?.destroy();
      current.current = null;
    },
    [],
  );

  const replace = (next: PdfView | null) => {
    current.current?.destroy();
    current.current = next;
    setView(next);
  };

  const open = async (file: File, password?: string): Promise<PdfView | null> => {
    const id = ++request.current;
    setOpening(file.name);
    setProblem(null);
    try {
      const { openPdf } = await import("@/lib/pdf/view");
      const next = await openPdf(file, { edit, password });
      if (id !== request.current) {
        next.destroy();
        return null;
      }
      replace(next);
      return next;
    } catch (error) {
      if (id !== request.current) return null;
      const locked = error instanceof PdfError && (error.kind === "password" || error.kind === "wrong-password");
      setProblem({
        message: errorMessage(error, `${file.name} couldn't be opened. Reload the page and try again.`),
        needsPassword: locked ? file : undefined,
      });
      return null;
    } finally {
      if (id === request.current) setOpening(null);
    }
  };

  const close = () => {
    request.current++;
    setOpening(null);
    setProblem(null);
    replace(null);
  };

  return { view, opening, problem, open, close };
}
