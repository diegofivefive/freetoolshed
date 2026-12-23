"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_pdf/tool-loading";

const SignPdf = dynamic(() => import("./sign-pdf").then((mod) => mod.SignPdf), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function SignPdfLoader() {
  return <SignPdf />;
}
