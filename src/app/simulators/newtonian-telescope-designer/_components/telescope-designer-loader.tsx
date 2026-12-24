"use client";

import dynamic from "next/dynamic";

const TelescopeDesigner = dynamic(
  () => import("./telescope-designer").then((mod) => mod.TelescopeDesigner),
  { ssr: false }
);

export function TelescopeDesignerLoader() {
  return <TelescopeDesigner />;
}
