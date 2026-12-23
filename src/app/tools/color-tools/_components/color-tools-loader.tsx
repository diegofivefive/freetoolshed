"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const ColorTools = dynamic(() => import("./color-tools").then((mod) => mod.ColorTools), {
  ssr: false,
  loading: () => <Workspace className="min-h-[84rem] animate-pulse lg:min-h-[46rem]" aria-busy="true" />,
});

export function ColorToolsLoader() {
  return <ColorTools />;
}
