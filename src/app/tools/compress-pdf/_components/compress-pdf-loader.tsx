"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_pdf/tool-loading";

const CompressPdf = dynamic(() => import("./compress-pdf").then((mod) => mod.CompressPdf), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function CompressPdfLoader() {
  return <CompressPdf />;
}
