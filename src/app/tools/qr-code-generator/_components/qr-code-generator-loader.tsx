"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const QrCodeGenerator = dynamic(() => import("./qr-code-generator").then((mod) => mod.QrCodeGenerator), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function QrCodeGeneratorLoader() {
  return <QrCodeGenerator />;
}
