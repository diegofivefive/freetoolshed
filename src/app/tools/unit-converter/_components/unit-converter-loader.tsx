"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const UnitConverter = dynamic(() => import("./unit-converter").then((mod) => mod.UnitConverter), {
  ssr: false,
  loading: () => <Workspace className="min-h-[52rem] animate-pulse lg:min-h-[44rem]" aria-busy="true" />,
});

export function UnitConverterLoader() {
  return <UnitConverter />;
}
