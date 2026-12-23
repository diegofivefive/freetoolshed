"use client";

import dynamic from "next/dynamic";
import { Workspace } from "@/components/shared/workspace";

const LoanCalculator = dynamic(() => import("./loan-calculator").then((mod) => mod.LoanCalculator), {
  ssr: false,
  loading: () => <Workspace className="min-h-[80rem] animate-pulse lg:min-h-[52rem]" aria-busy="true" />,
});

export function LoanCalculatorLoader() {
  return <LoanCalculator />;
}
