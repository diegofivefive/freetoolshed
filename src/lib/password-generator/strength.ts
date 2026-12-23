export interface Strength {
  label: "Very weak" | "Weak" | "Fair" | "Strong" | "Very strong";
  /** 1 to 5 */
  level: number;
  advice: string;
}

export function rateStrength(bits: number): Strength {
  if (bits < 35) return { level: 1, label: "Very weak", advice: "A computer can guess this in seconds. Make it longer." };
  if (bits < 50) return { level: 2, label: "Weak", advice: "Not enough for an account that matters. Make it longer." };
  if (bits < 65) return { level: 3, label: "Fair", advice: "Fine for a site that limits sign-in attempts. Go longer for email and banking." };
  if (bits < 90) return { level: 4, label: "Strong", advice: "Good for any online account." };
  return { level: 5, label: "Very strong", advice: "Good for anything, including a password manager or an encrypted drive." };
}

export const GUESSES_PER_SECOND = 1e11;

/** Average time to find it at 100 billion guesses a second, in words. */
export function guessTime(bits: number): string {
  const seconds = 2 ** (bits - 1) / GUESSES_PER_SECOND;
  if (seconds < 1) return "less than a second";
  const units: [string, number][] = [
    ["second", 60],
    ["minute", 60],
    ["hour", 24],
    ["day", 365],
    ["year", Infinity],
  ];
  let value = seconds;
  for (const [unit, next] of units) {
    if (value < next) {
      if (unit === "year" && value >= 1e12) return "more than a trillion years";
      for (const [name, size] of [["billion", 1e9], ["million", 1e6]] as const) {
        if (value >= size) return `about ${Math.round(value / size).toLocaleString("en-US")} ${name} years`;
      }
      const rounded = value >= 1000 ? Number(value.toPrecision(2)) : Math.round(value);
      return `about ${rounded.toLocaleString("en-US")} ${unit}${rounded === 1 ? "" : "s"}`;
    }
    value /= next;
  }
  return "";
}
