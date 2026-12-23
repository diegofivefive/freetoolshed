"use client";

import dynamic from "next/dynamic";
import { DocumentLoading } from "@/components/shared/document/loading";

const PayStubGenerator = dynamic(() => import("./pay-stub-generator").then((mod) => mod.PayStubGenerator), {
  ssr: false,
  loading: DocumentLoading,
});

export function PayStubGeneratorLoader() {
  return <PayStubGenerator />;
}
