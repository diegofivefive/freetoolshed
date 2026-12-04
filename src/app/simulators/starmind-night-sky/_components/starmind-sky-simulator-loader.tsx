"use client";

import dynamic from "next/dynamic";

const StarmindSkySimulator = dynamic(
  () =>
    import("./starmind-sky-simulator").then((mod) => mod.StarmindSkySimulator),
  { ssr: false }
);

export function StarmindSkySimulatorLoader() {
  return <StarmindSkySimulator />;
}
