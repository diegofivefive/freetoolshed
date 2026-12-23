import type { LinearUnit } from "../types";

// Kinematic viscosity (area per time). It can't be converted to dynamic
// viscosity (Pa·s, cP) without the fluid's density, so it is its own category.
export const kinematicViscosityUnits: LinearUnit[] = [
  { id: "square-meter-per-second", name: "Square Meter per Second", symbol: "m\u00B2/s", aliases: ["m2/s"], category: "kinematic-viscosity", factor: 1 },
  { id: "square-millimeter-per-second", name: "Square Millimeter per Second", symbol: "mm\u00B2/s", aliases: ["mm2/s"], category: "kinematic-viscosity", factor: 1e-6 },
  { id: "stokes", name: "Stokes", symbol: "St", aliases: ["stoke"], category: "kinematic-viscosity", factor: 1e-4 },
  { id: "centistokes", name: "Centistokes", symbol: "cSt", aliases: ["centistoke"], category: "kinematic-viscosity", factor: 1e-6 },
  { id: "square-foot-per-second", name: "Square Foot per Second", symbol: "ft\u00B2/s", aliases: ["ft2/s"], category: "kinematic-viscosity", factor: 0.09290304 },
  { id: "square-inch-per-second", name: "Square Inch per Second", symbol: "in\u00B2/s", aliases: ["in2/s"], category: "kinematic-viscosity", factor: 6.4516e-4 },
];
