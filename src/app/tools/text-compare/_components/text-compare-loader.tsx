"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const TextCompare = dynamic(() => import("./text-compare").then((mod) => mod.TextCompare), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function TextCompareLoader() {
  return <TextCompare />;
}
