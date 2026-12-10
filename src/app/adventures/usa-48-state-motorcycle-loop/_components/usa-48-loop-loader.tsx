"use client";

import dynamic from "next/dynamic";

const Usa48Loop = dynamic(
  () => import("./usa-48-loop").then((mod) => mod.Usa48Loop),
  { ssr: false }
);

export function Usa48LoopLoader() {
  return <Usa48Loop />;
}
