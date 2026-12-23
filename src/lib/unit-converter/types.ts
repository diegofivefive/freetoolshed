export type CategoryId =
  | "length"
  | "mass"
  | "temperature"
  | "volume"
  | "area"
  | "speed"
  | "time"
  | "cooking"
  | "data"
  | "fuel-economy"
  | "energy"
  | "pressure"
  | "power"
  | "force"
  | "torque"
  | "angle"
  | "frequency"
  | "flow-rate"
  | "viscosity"
  | "kinematic-viscosity"
  | "thermal-conductivity"
  | "illuminance"
  | "electric-current"
  | "voltage";

export interface LinearUnit {
  id: string;
  name: string;
  symbol: string;
  aliases: string[];
  category: CategoryId;
  /** How many base units one of this unit is. */
  factor: number;
}

export interface FunctionUnit {
  id: string;
  name: string;
  symbol: string;
  aliases: string[];
  category: CategoryId;
  toBase: (value: number) => number;
  fromBase: (value: number) => number;
}

export type UnitDefinition = LinearUnit | FunctionUnit;

export function isFunctionUnit(unit: UnitDefinition): unit is FunctionUnit {
  return "toBase" in unit;
}

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  group: "everyday" | "engineering";
  units: UnitDefinition[];
  /** Units shown first: from, to. */
  defaults: [string, string];
}

/** A from/to pair, used for favorites and recents. */
export interface UnitPair {
  from: string;
  to: string;
}

export interface BatchRow {
  input: string;
  /** Undefined when the line could not be read. */
  value?: number;
  result?: number;
}

/** "auto" is 8 significant digits; "s4" is 4 significant digits; "d2" is 2 decimals. */
export type Precision = "auto" | `s${number}` | `d${number}`;
