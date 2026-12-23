"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const WordCounter = dynamic(() => import("./word-counter").then((mod) => mod.WordCounter), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function WordCounterLoader() {
  return <WordCounter />;
}
