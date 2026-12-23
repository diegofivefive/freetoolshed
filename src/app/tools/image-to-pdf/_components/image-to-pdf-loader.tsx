"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_pdf/tool-loading";

const ImageToPdf = dynamic(() => import("./image-to-pdf").then((mod) => mod.ImageToPdf), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function ImageToPdfLoader() {
  return <ImageToPdf />;
}
