"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_pdf/tool-loading";

const PdfToImage = dynamic(() => import("./pdf-to-image").then((mod) => mod.PdfToImage), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function PdfToImageLoader() {
  return <PdfToImage />;
}
