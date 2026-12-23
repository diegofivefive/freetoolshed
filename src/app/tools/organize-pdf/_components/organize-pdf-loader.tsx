"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_pdf/tool-loading";

const OrganizePdf = dynamic(() => import("./organize-pdf").then((mod) => mod.OrganizePdf), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function OrganizePdfLoader() {
  return <OrganizePdf />;
}
