"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const ImageCropper = dynamic(() => import("./image-cropper").then((mod) => mod.ImageCropper), {
  ssr: false,
  loading: () => <Workspace className="min-h-[64rem] animate-pulse lg:min-h-[46rem]" aria-busy="true" />,
});

export function ImageCropperLoader() {
  return <ImageCropper />;
}
