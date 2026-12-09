"use client";

import dynamic from "next/dynamic";

const WorldPopulation = dynamic(
  () => import("./world-population").then((mod) => mod.WorldPopulation),
  { ssr: false }
);

export function WorldPopulationLoader() {
  return <WorldPopulation />;
}
