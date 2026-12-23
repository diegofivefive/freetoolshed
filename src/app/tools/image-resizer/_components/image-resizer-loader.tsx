"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const ImageResizer = dynamic(() => import("./image-resizer").then((mod) => mod.ImageResizer), {
  ssr: false,
  loading: () => <Workspace className="min-h-[60rem] animate-pulse lg:min-h-[34rem]" aria-busy="true" />,
});

export function ImageResizerLoader() {
  return <ImageResizer />;
}
