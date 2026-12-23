"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const EncoderDecoder = dynamic(() => import("./encoder-decoder").then((mod) => mod.EncoderDecoder), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function EncoderDecoderLoader() {
  return <EncoderDecoder />;
}
