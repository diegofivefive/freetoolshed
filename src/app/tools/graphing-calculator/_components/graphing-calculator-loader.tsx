"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const GraphingCalculator = dynamic(
  () => import("./graphing-calculator").then((mod) => mod.GraphingCalculator),
  {
    ssr: false,
    loading: () => <Workspace className="min-h-[56rem] animate-pulse lg:min-h-[44rem]" aria-busy="true" />,
  },
);

export function GraphingCalculatorLoader() {
  return <GraphingCalculator />;
}
