"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const JsonFormatter = dynamic(() => import("./json-formatter").then((mod) => mod.JsonFormatter), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function JsonFormatterLoader() {
  return <JsonFormatter />;
}
