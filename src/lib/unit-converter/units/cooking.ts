import type { LinearUnit } from "../types";

// Base unit: milliliter (mL)
export const cookingUnits: LinearUnit[] = [
  { id: "ml-cooking", name: "Milliliter", symbol: "mL", aliases: ["milliliters", "ml", "cc"], category: "cooking", factor: 1 },
  { id: "liter-cooking", name: "Liter", symbol: "L", aliases: ["liters", "l"], category: "cooking", factor: 1000 },
  { id: "teaspoon", name: "Teaspoon", symbol: "tsp", aliases: ["teaspoons"], category: "cooking", factor: 4.92892159375 },
  { id: "tablespoon", name: "Tablespoon", symbol: "tbsp", aliases: ["tablespoons", "tbs"], category: "cooking", factor: 14.78676478125 },
  { id: "fluid-ounce-cooking", name: "Fluid Ounce (US)", symbol: "fl oz", aliases: ["fluid ounces"], category: "cooking", factor: 29.5735295625 },
  { id: "cup-cooking", name: "Cup (US)", symbol: "cup", aliases: ["cups"], category: "cooking", factor: 236.5882365 },
  { id: "pint-cooking", name: "Pint (US)", symbol: "pt", aliases: ["pints"], category: "cooking", factor: 473.176473 },
  { id: "quart-cooking", name: "Quart (US)", symbol: "qt", aliases: ["quarts"], category: "cooking", factor: 946.352946 },
  { id: "gallon-cooking", name: "Gallon (US)", symbol: "gal", aliases: ["gallons"], category: "cooking", factor: 3785.411784 },
  { id: "metric-cup", name: "Metric Cup", symbol: "metric cup", aliases: ["metric cups"], category: "cooking", factor: 250 },
  { id: "drop", name: "Drop", symbol: "drop", aliases: ["drops", "gtt"], category: "cooking", factor: 0.05 },
  { id: "dash", name: "Dash", symbol: "dash", aliases: ["dashes"], category: "cooking", factor: 4.92892159375 / 8 },
  { id: "pinch", name: "Pinch", symbol: "pinch", aliases: ["pinches"], category: "cooking", factor: 4.92892159375 / 16 },
  { id: "smidgen", name: "Smidgen", symbol: "smidgen", aliases: ["smidgens"], category: "cooking", factor: 4.92892159375 / 32 },
  { id: "stick-butter", name: "Stick of Butter", symbol: "stick", aliases: ["sticks", "stick of butter"], category: "cooking", factor: 118.29411825 },
];
