"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const DateCalculator = dynamic(() => import("./date-calculator").then((mod) => mod.DateCalculator), {
  ssr: false,
  loading: () => <Workspace className="min-h-[46rem] animate-pulse lg:min-h-[34rem]" aria-busy="true" />,
});

export function DateCalculatorLoader() {
  return <DateCalculator />;
}
