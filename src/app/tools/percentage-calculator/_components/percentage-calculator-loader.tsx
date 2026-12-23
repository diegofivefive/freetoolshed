"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const PercentageCalculator = dynamic(() => import("./percentage-calculator").then((mod) => mod.PercentageCalculator), {
  ssr: false,
  loading: () => <Workspace className="min-h-[64rem] animate-pulse lg:min-h-[44rem]" aria-busy="true" />,
});

export function PercentageCalculatorLoader() {
  return <PercentageCalculator />;
}
