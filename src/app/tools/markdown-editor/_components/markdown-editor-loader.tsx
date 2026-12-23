"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const MarkdownEditor = dynamic(() => import("./markdown-editor").then((mod) => mod.MarkdownEditor), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function MarkdownEditorLoader() {
  return <MarkdownEditor />;
}
