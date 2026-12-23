"use client";

import dynamic from "next/dynamic";
import { ToolLoading } from "../../_text/tool-loading";

const RegexTester = dynamic(() => import("./regex-tester").then((mod) => mod.RegexTester), {
  ssr: false,
  loading: () => <ToolLoading />,
});

export function RegexTesterLoader() {
  return <RegexTester />;
}
