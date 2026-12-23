"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_pdf/tool-loading";

const MergePdf = dynamic(() => import("./merge-pdf").then((mod) => mod.MergePdf), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function MergePdfLoader() {
  return <MergePdf />;
}
