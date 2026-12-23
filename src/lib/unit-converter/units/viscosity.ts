import type { LinearUnit } from "../types";

export const viscosityUnits: LinearUnit[] = [
  { id: "pascal-second", name: "Pascal Second", symbol: "Pa\u00B7s", aliases: ["pascal seconds", "pa-s", "pa*s"], category: "viscosity", factor: 1 },
  { id: "millipascal-second", name: "Millipascal Second", symbol: "mPa\u00B7s", aliases: ["millipascal seconds", "mpa-s", "mpa*s"], category: "viscosity", factor: 0.001 },
  { id: "poise", name: "Poise", symbol: "P", aliases: ["poises"], category: "viscosity", factor: 0.1 },
  { id: "centipoise", name: "Centipoise", symbol: "cP", aliases: ["cp"], category: "viscosity", factor: 0.001 },
  { id: "micropoise", name: "Micropoise", symbol: "\u00B5P", aliases: ["micropoise"], category: "viscosity", factor: 1e-7 },
  { id: "pound-per-foot-second", name: "Pound per Foot Second", symbol: "lb/(ft\u00B7s)", aliases: ["lb/ft-s"], category: "viscosity", factor: 1.4881639435695537 },
  { id: "pound-per-foot-hour", name: "Pound per Foot Hour", symbol: "lb/(ft\u00B7h)", aliases: ["lb/ft-h"], category: "viscosity", factor: 0.0004133788732137649 },
];
