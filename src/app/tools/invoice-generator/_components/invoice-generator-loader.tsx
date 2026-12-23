"use client";

import dynamic from "next/dynamic";
import { DocumentLoading } from "@/components/shared/document/loading";

const InvoiceGenerator = dynamic(() => import("./invoice-generator").then((mod) => mod.InvoiceGenerator), {
  ssr: false,
  loading: DocumentLoading,
});

export function InvoiceGeneratorLoader() {
  return <InvoiceGenerator />;
}
