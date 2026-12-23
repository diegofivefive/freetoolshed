import type { CategoryDefinition, CategoryId, UnitDefinition } from "./types";
import * as units from "./units";

/** Everyday categories first, engineering ones after. */
export const CATEGORIES: CategoryDefinition[] = [
  { id: "length", label: "Length", group: "everyday", units: units.lengthUnits, defaults: ["foot", "meter"] },
  { id: "mass", label: "Weight and mass", group: "everyday", units: units.massUnits, defaults: ["pound", "kilogram"] },
  { id: "temperature", label: "Temperature", group: "everyday", units: units.temperatureUnits, defaults: ["fahrenheit", "celsius"] },
  { id: "volume", label: "Volume", group: "everyday", units: units.volumeUnits, defaults: ["us-gallon", "liter"] },
  { id: "area", label: "Area", group: "everyday", units: units.areaUnits, defaults: ["square-foot", "square-meter"] },
  { id: "speed", label: "Speed", group: "everyday", units: units.speedUnits, defaults: ["mile-per-hour", "kilometer-per-hour"] },
  { id: "time", label: "Time", group: "everyday", units: units.timeUnits, defaults: ["hour", "minute"] },
  { id: "cooking", label: "Cooking", group: "everyday", units: units.cookingUnits, defaults: ["cup-cooking", "ml-cooking"] },
  { id: "data", label: "Data size", group: "everyday", units: units.dataUnits, defaults: ["gigabyte", "megabyte"] },
  { id: "fuel-economy", label: "Fuel economy", group: "everyday", units: units.fuelEconomyUnits, defaults: ["miles-per-gallon-us", "liters-per-100km"] },
  { id: "energy", label: "Energy", group: "everyday", units: units.energyUnits, defaults: ["kilocalorie", "kilojoule"] },
  { id: "pressure", label: "Pressure", group: "everyday", units: units.pressureUnits, defaults: ["psi", "bar"] },
  { id: "power", label: "Power", group: "engineering", units: units.powerUnits, defaults: ["horsepower", "kilowatt"] },
  { id: "force", label: "Force", group: "engineering", units: units.forceUnits, defaults: ["pound-force", "newton"] },
  { id: "torque", label: "Torque", group: "engineering", units: units.torqueUnits, defaults: ["foot-pound-torque", "newton-meter"] },
  { id: "angle", label: "Angle", group: "engineering", units: units.angleUnits, defaults: ["degree", "radian"] },
  { id: "frequency", label: "Frequency", group: "engineering", units: units.frequencyUnits, defaults: ["rpm", "hertz"] },
  { id: "flow-rate", label: "Flow rate", group: "engineering", units: units.flowRateUnits, defaults: ["us-gallon-per-minute", "liter-per-minute"] },
  { id: "viscosity", label: "Viscosity (dynamic)", group: "engineering", units: units.viscosityUnits, defaults: ["centipoise", "pascal-second"] },
  { id: "kinematic-viscosity", label: "Viscosity (kinematic)", group: "engineering", units: units.kinematicViscosityUnits, defaults: ["centistokes", "square-meter-per-second"] },
  { id: "thermal-conductivity", label: "Thermal conductivity", group: "engineering", units: units.thermalConductivityUnits, defaults: ["btu-per-hour-foot-fahrenheit", "watt-per-meter-kelvin"] },
  { id: "illuminance", label: "Illuminance", group: "engineering", units: units.illuminanceUnits, defaults: ["foot-candle", "lux"] },
  { id: "electric-current", label: "Electric current", group: "engineering", units: units.electricCurrentUnits, defaults: ["milliampere", "ampere"] },
  { id: "voltage", label: "Voltage", group: "engineering", units: units.voltageUnits, defaults: ["millivolt", "volt"] },
];

export const ALL_UNITS: UnitDefinition[] = CATEGORIES.flatMap((category) => category.units);

const UNIT_BY_ID = new Map(ALL_UNITS.map((unit) => [unit.id, unit]));
const CATEGORY_BY_ID = new Map(CATEGORIES.map((category) => [category.id, category]));

export function getUnit(id: string): UnitDefinition | undefined {
  return UNIT_BY_ID.get(id);
}

export function getCategory(id: CategoryId): CategoryDefinition {
  return CATEGORY_BY_ID.get(id) ?? CATEGORIES[0];
}

/** Used in page copy, so the claims always match the data. */
export const UNIT_COUNT = ALL_UNITS.length;
export const CATEGORY_COUNT = CATEGORIES.length;
