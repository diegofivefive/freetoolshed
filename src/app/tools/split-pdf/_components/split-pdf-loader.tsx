"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_pdf/tool-loading";

const SplitPdf = dynamic(() => import("./split-pdf").then((mod) => mod.SplitPdf), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function SplitPdfLoader() {
  return <SplitPdf />;
}
