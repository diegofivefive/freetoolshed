"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const HashGenerator = dynamic(() => import("./hash-generator").then((mod) => mod.HashGenerator), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function HashGeneratorLoader() {
  return <HashGenerator />;
}
