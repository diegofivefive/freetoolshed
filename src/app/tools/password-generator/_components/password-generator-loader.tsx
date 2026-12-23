"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const PasswordGenerator = dynamic(() => import("./password-generator").then((mod) => mod.PasswordGenerator), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function PasswordGeneratorLoader() {
  return <PasswordGenerator />;
}
