"use client";

import dynamic from "next/dynamic";

const OrbitSimulator = dynamic(
  () => import("./orbit-simulator").then((mod) => mod.OrbitSimulator),
  { ssr: false }
);

export function OrbitSimulatorLoader() {
  return <OrbitSimulator />;
}
