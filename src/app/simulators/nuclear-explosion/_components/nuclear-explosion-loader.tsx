"use client";

import dynamic from "next/dynamic";

const NuclearExplosion = dynamic(
  () => import("./nuclear-explosion").then((mod) => mod.NuclearExplosion),
  { ssr: false }
);

export function NuclearExplosionLoader() {
  return <NuclearExplosion />;
}
