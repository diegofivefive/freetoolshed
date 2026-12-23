"use client";

import dynamic from "next/dynamic";
import { DocumentLoading } from "@/components/shared/document/loading";

const ResumeBuilder = dynamic(() => import("./resume-builder").then((mod) => mod.ResumeBuilder), {
  ssr: false,
  loading: DocumentLoading,
});

export function ResumeBuilderLoader() {
  return <ResumeBuilder />;
}
