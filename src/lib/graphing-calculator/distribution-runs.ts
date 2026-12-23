import {
  binompdf, chi2cdf, chi2pdf, invNorm, invT, normalcdf, normalpdf, poissonpdf, tcdf, tpdf,
} from "./distributions";

export type DistributionId = "normal" | "t" | "chi2" | "binomial" | "poisson";
export type Region = "between" | "below" | "above" | "exactly" | "inverse";

interface Distribution {
  name: string;
  discrete: boolean;
  parameters: { key: string; label: string; hint?: string }[];
  regions: Region[];
}

export const DISTRIBUTIONS: Record<DistributionId, Distribution> = {
  normal: {
    name: "Normal",
    discrete: false,
    parameters: [{ key: "mean", label: "Mean" }, { key: "sd", label: "Standard deviation" }],
    regions: ["between", "below", "above", "inverse"],
  },
  t: {
    name: "Student t",
    discrete: false,
    parameters: [{ key: "df", label: "Degrees of freedom" }],
    regions: ["between", "below", "above", "inverse"],
  },
  chi2: {
    name: "Chi-square",
    discrete: false,
    parameters: [{ key: "df", label: "Degrees of freedom" }],
    regions: ["above", "below", "between"],
  },
  binomial: {
    name: "Binomial",
    discrete: true,
    parameters: [{ key: "n", label: "Trials (n)", hint: "Up to 1,000." }, { key: "p", label: "Chance of success (p)" }],
    regions: ["exactly", "below", "above", "between"],
  },
  poisson: {
    name: "Poisson",
    discrete: true,
    parameters: [{ key: "lambda", label: "Average count (λ)", hint: "Up to 500." }],
    regions: ["exactly", "below", "above", "between"],
  },
};

export interface DistributionResult {
  value: number;
  label: string;
  percent: boolean;
  /** The matching TI-84 command. */
  ti: string;
  points: { x: number; y: number; inside: boolean }[];
}

const short = (value: number) => (Number.isFinite(value) ? String(Number(value.toPrecision(6))) : value > 0 ? "1E99" : "-1E99");

/** Find a probability, or the x for a given area. */
export function runDistribution(
  id: DistributionId,
  region: Region,
  v: Record<string, number>,
): DistributionResult | { error: string } {
  const { parameters, discrete } = DISTRIBUTIONS[id];
  const needed = [
    ...parameters.map(({ key }) => key),
    ...(region === "between" ? ["low", "high"] : region === "below" ? ["high"] : region === "inverse" ? ["area"] : ["low"]),
  ];
  if (needed.some((key) => !Number.isFinite(v[key]))) return { error: "Fill in every box with a number." };
  if (id === "normal" && v.sd <= 0) return { error: "The standard deviation has to be more than 0." };
  if ((id === "t" || id === "chi2") && v.df <= 0) return { error: "The degrees of freedom have to be more than 0." };
  if (id === "binomial" && (!Number.isInteger(v.n) || v.n < 1 || v.n > 1000)) return { error: "Trials has to be a whole number from 1 to 1,000." };
  if (id === "binomial" && (v.p < 0 || v.p > 1)) return { error: "The chance of success has to be between 0 and 1." };
  if (id === "poisson" && (v.lambda <= 0 || v.lambda > 500)) return { error: "The average count has to be more than 0 and at most 500." };
  if (region === "between" && v.low > v.high) return { error: "From has to be smaller than To." };
  if (region === "inverse" && (v.area <= 0 || v.area >= 1)) return { error: "The area has to be between 0 and 1." };
  if (discrete && needed.some((key) => (key === "low" || key === "high") && !Number.isInteger(v[key]))) {
    return { error: "Counts have to be whole numbers." };
  }

  if (discrete) return runDiscrete(id as "binomial" | "poisson", region, v);

  const floor = id === "chi2" ? 0 : -Infinity;
  const inverse = region !== "inverse" ? NaN : id === "normal" ? invNorm(v.area, v.mean, v.sd) : invT(v.area, v.df);
  const low = region === "below" || region === "inverse" ? floor : Math.max(floor, v.low);
  const high = region === "above" ? Infinity : region === "inverse" ? inverse : Math.max(floor, v.high);
  const pdf = (x: number) => (id === "normal" ? normalpdf(x, v.mean, v.sd) : id === "t" ? tpdf(x, v.df) : chi2pdf(x, v.df));
  const area =
    id === "normal" ? normalcdf(low, high, v.mean, v.sd) : id === "t" ? tcdf(low, high, v.df) : chi2cdf(low, high, v.df);

  const [center, spread] = id === "normal" ? [v.mean, v.sd] : id === "t" ? [0, v.df > 2 ? Math.min(3, Math.sqrt(v.df / (v.df - 2))) : 3] : [v.df, Math.sqrt(2 * v.df)];
  const from = id === "chi2" ? 0 : center - 4 * spread;
  const to = center + (id === "chi2" ? 5 : 4) * spread;
  const xs = Array.from({ length: 241 }, (_, i) => from + ((to - from) * i) / 240);
  // The exact edges of the shaded part.
  for (const edge of [low, high]) if (edge > from && edge < to) xs.push(edge);
  xs.sort((a, b) => a - b);
  const ceiling = Math.max(...xs.slice(3).map(pdf).filter(Number.isFinite));
  const points = xs.map((x) => {
    const y = pdf(x);
    return { x, y: Number.isFinite(y) ? Math.min(y, ceiling * 1.2) : ceiling * 1.2, inside: x >= low && x <= high };
  });

  if (region === "inverse") {
    return {
      value: inverse,
      label: `x with ${short(v.area)} of the area to its left`,
      percent: false,
      ti: id === "normal" ? `invNorm(${short(v.area)}, ${short(v.mean)}, ${short(v.sd)})` : `invT(${short(v.area)}, ${short(v.df)})`,
      points,
    };
  }
  const bounds = `${short(low)}, ${short(high)}`;
  return {
    value: Math.max(0, Math.min(1, area)),
    label: region === "between" ? `P(${short(v.low)} ≤ X ≤ ${short(v.high)})` : region === "below" ? `P(X ≤ ${short(v.high)})` : `P(X ≥ ${short(v.low)})`,
    percent: true,
    ti:
      id === "normal" ? `normalcdf(${bounds}, ${short(v.mean)}, ${short(v.sd)})` : `${id === "t" ? "tcdf" : "χ²cdf"}(${bounds}, ${short(v.df)})`,
    points,
  };
}

function runDiscrete(id: "binomial" | "poisson", region: Region, v: Record<string, number>): DistributionResult {
  const pdf = (k: number) => (id === "binomial" ? binompdf(v.n, v.p, k) : poissonpdf(v.lambda, k));
  const low = region === "below" ? 0 : Math.max(0, v.low);
  const high = region === "above" ? Infinity : region === "exactly" ? v.low : v.high;
  const last = id === "binomial" ? v.n : Math.ceil(v.lambda + 12 * Math.sqrt(v.lambda) + 20);
  let value = 0;
  if (region === "exactly") value = v.low < 0 || (id === "binomial" && v.low > v.n) ? 0 : pdf(v.low);
  else for (let k = low; k <= Math.min(high, last); k++) value += pdf(k);

  const center = id === "binomial" ? v.n * v.p : v.lambda;
  const spread = Math.sqrt(id === "binomial" ? v.n * v.p * (1 - v.p) : v.lambda);
  const from = Math.max(0, Math.floor(center - 5 * spread - 2));
  const to = Math.min(id === "binomial" ? v.n : Infinity, Math.ceil(center + 5 * spread + 2));
  const points = Array.from({ length: to - from + 1 }, (_, i) => {
    const x = from + i;
    return { x, y: pdf(x), inside: x >= low && x <= high };
  });
  const name = id === "binomial" ? "binom" : "poisson";
  const args = id === "binomial" ? `${v.n}, ${short(v.p)}` : short(v.lambda);
  const ti =
    region === "exactly"
      ? `${name}pdf(${args}, ${v.low})`
      : region === "below"
        ? `${name}cdf(${args}, ${v.high})`
        : region === "above"
          ? `1 - ${name}cdf(${args}, ${v.low - 1})`
          : `${name}cdf(${args}, ${v.high}) - ${name}cdf(${args}, ${v.low - 1})`;
  const label = {
    exactly: `P(X = ${v.low})`,
    below: `P(X ≤ ${v.high})`,
    above: `P(X ≥ ${v.low})`,
    between: `P(${v.low} ≤ X ≤ ${v.high})`,
    inverse: "",
  }[region];
  return { value: Math.min(1, value), label, percent: true, ti, points };
}
