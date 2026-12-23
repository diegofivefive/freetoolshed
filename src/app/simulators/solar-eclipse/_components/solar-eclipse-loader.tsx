"use client";

import dynamic from "next/dynamic";

const SolarEclipse = dynamic(
  () => import("./solar-eclipse").then((mod) => mod.SolarEclipse),
  { ssr: false }
);

export function SolarEclipseLoader() {
  return <SolarEclipse />;
}
